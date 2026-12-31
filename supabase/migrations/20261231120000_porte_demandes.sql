-- Porte blindée, suite (demande de Max, 31/12) : un nouvel appareil demande l'entrée au téléphone déjà relié.
-- Le téléphone voit la demande (numéro à comparer, appareil, adresse) et choisit :
--   « Ajouter une clé »     : la clé du nouvel appareil est approuvée et il entre ;
--   « Cette fois seulement »: il entre sans clé, 12 heures au plus (le verrou d'inactivité s'applique quand même) ;
--   « Refuser ».
-- À appliquer APRÈS 20261225140000_porte_blindee.

-- 1. Portes « cette fois seulement » : méthode temporaire et limite dure ---------------------------
alter table public.nido_porte drop constraint if exists nido_porte_methode_check;
alter table public.nido_porte add constraint nido_porte_methode_check check (methode in ('cle', 'code', 'temporaire'));
alter table public.nido_porte add column if not exists limite timestamptz;

create or replace function public.nido_porte_passee() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.nido_porte p
    left join public.nido_appareils a on a.id = p.appareil_id
    where p.session_id = public.nido_session_id()
      and p.user_id = (select auth.uid())
      and p.ouverte_jusqua > now()
      and (p.limite is null or p.limite > now())
      and (p.methode in ('code', 'temporaire') or a.etat = 'approuve'))
$$;

create or replace function public.nido_porte_prolonger() returns timestamptz
language plpgsql volatile security definer set search_path = '' as $$
declare v timestamptz;
begin
  update public.nido_porte p
     set ouverte_jusqua = least(now() + make_interval(mins => public.nido_porte_delai()), coalesce(p.limite, 'infinity'))
   where p.session_id = public.nido_session_id() and p.user_id = (select auth.uid()) and p.ouverte_jusqua > now()
     and (p.limite is null or p.limite > now())
     and (p.methode in ('code', 'temporaire')
          or exists (select 1 from public.nido_appareils a where a.id = p.appareil_id and a.etat = 'approuve'))
  returning ouverte_jusqua into v;
  return v;
end $$;

-- L'écran sait comment la porte a été ouverte (seule une porte ouverte par clé ou par code peut en ouvrir d'autres).
create or replace function public.nido_porte_etat() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'ouverte', public.nido_porte_passee(),
    'jusqua', (select ouverte_jusqua from public.nido_porte
                where session_id = public.nido_session_id() and user_id = (select auth.uid())),
    'methode', (select methode from public.nido_porte
                 where session_id = public.nido_session_id() and user_id = (select auth.uid())),
    'delai', public.nido_porte_delai(),
    'approuves', (select count(*) from public.nido_appareils where user_id = (select auth.uid()) and etat = 'approuve'),
    'en_attente', (select count(*) from public.nido_appareils where user_id = (select auth.uid()) and etat = 'en_attente'))
$$;

-- 2. Demandes d'entrée ----------------------------------------------------------------------------
create table if not exists public.nido_porte_demandes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  session_id uuid not null,                 -- session qui demande (jamais montrée)
  appareil_id uuid references public.nido_appareils (id) on delete cascade,  -- sa clé en attente, s'il en a une
  nom text not null check (char_length(nom) between 1 and 60),
  navigateur text,
  ip text,
  nombre smallint not null check (nombre between 10 and 99),
  etat text not null default 'attente' check (etat in ('attente', 'cle', 'temporaire', 'refusee', 'annulee')),
  cree_le timestamptz not null default now(),
  repondu_le timestamptz
);
create index if not exists nido_porte_demandes_user on public.nido_porte_demandes (user_id, cree_le desc);
alter table public.nido_porte_demandes enable row level security;
revoke all on public.nido_porte_demandes from anon, authenticated;
-- Lecture de ses propres demandes, pour le temps réel du téléphone (sans l'identifiant de session).
drop policy if exists "mes demandes" on public.nido_porte_demandes;
create policy "mes demandes" on public.nido_porte_demandes for select to authenticated
  using (user_id = (select auth.uid()));
grant select (id, user_id, appareil_id, nom, navigateur, nombre, etat, cree_le) on public.nido_porte_demandes to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables
                      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'nido_porte_demandes') then
    alter publication supabase_realtime add table public.nido_porte_demandes;
  end if;
end $$;

-- Le nouvel appareil demande (porte fermée). Une demande vivante par session, 10 par heure et par compte.
create or replace function public.nido_porte_demander(p_nom text, p_appareil uuid default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_session uuid := public.nido_session_id();
  v_nombre smallint;
  v_id uuid;
begin
  if v_user is null or v_session is null then raise exception 'connexion requise'; end if;
  if public.nido_porte_passee() then raise exception 'porte déjà ouverte'; end if;
  if not exists (select 1 from public.nido_appareils where user_id = v_user and etat = 'approuve') then
    raise exception 'aucun appareil relié : utilise ton code ou demande à l''administrateur';
  end if;
  if p_appareil is not null and not exists (
       select 1 from public.nido_appareils where id = p_appareil and user_id = v_user and etat = 'en_attente') then
    raise exception 'clé introuvable';
  end if;
  if (select count(*) from public.nido_porte_demandes where user_id = v_user and cree_le > now() - interval '1 hour') >= 10 then
    raise exception 'trop de demandes, réessaie dans une heure';
  end if;
  -- La demande précédente de cette session est annulée (elle compte quand même dans la limite).
  update public.nido_porte_demandes set etat = 'annulee', repondu_le = now() where session_id = v_session and etat = 'attente';
  -- Un numéro différent de ceux des autres demandes en cours, pour ne pas confondre deux appareils.
  select n into v_nombre from generate_series(10, 99) n
   where n not in (select nombre from public.nido_porte_demandes
                    where user_id = v_user and etat = 'attente' and cree_le > now() - interval '5 minutes')
   order by random() limit 1;
  insert into public.nido_porte_demandes (user_id, session_id, appareil_id, nom, navigateur, ip, nombre)
  values (v_user, v_session, p_appareil, left(coalesce(nullif(btrim(p_nom), ''), 'Nouvel appareil'), 60),
          left(nullif(current_setting('request.headers', true), '')::json ->> 'user-agent', 200),
          public.portail_ip_appel(), v_nombre)
  returning id into v_id;
  return jsonb_build_object('id', v_id, 'nombre', v_nombre);
end $$;

-- Le nouvel appareil suit sa demande.
create or replace function public.nido_porte_demande_etat(p_id uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case when d.etat = 'attente' and d.cree_le < now() - interval '5 minutes' then 'expiree' else d.etat end
    from public.nido_porte_demandes d
   where d.id = p_id and d.user_id = (select auth.uid()) and d.session_id = public.nido_session_id()
$$;

-- Le téléphone relié : demandes en cours (5 minutes) des autres sessions du compte.
create or replace function public.nido_porte_demandes_attente() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.nido_porte_passee() then raise exception 'porte fermée'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', d.id, 'nom', d.nom, 'navigateur', d.navigateur, 'ip', d.ip,
                                        'nombre', d.nombre, 'cree_le', d.cree_le, 'avec_cle', d.appareil_id is not null)
                     order by d.cree_le)
      from public.nido_porte_demandes d
     where d.user_id = (select auth.uid()) and d.etat = 'attente' and d.cree_le > now() - interval '5 minutes'
       and d.session_id <> public.nido_session_id()), '[]'::jsonb);
end $$;

-- Réponse du téléphone : seulement depuis une porte ouverte par clé (appareil approuvé) ou par code.
create or replace function public.nido_porte_repondre(p_id uuid, p_choix text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  d public.nido_porte_demandes%rowtype;
begin
  if not public.nido_porte_passee() then raise exception 'porte fermée'; end if;
  if not exists (select 1 from public.nido_porte p where p.session_id = public.nido_session_id()
                    and p.user_id = v_user and p.methode in ('cle', 'code')) then
    raise exception 'seul un appareil relié peut répondre';
  end if;
  if p_choix not in ('cle', 'temporaire', 'refuser') then raise exception 'choix inconnu'; end if;
  select * into d from public.nido_porte_demandes
   where id = p_id and user_id = v_user and etat = 'attente' and cree_le > now() - interval '5 minutes'
   for update;
  if d.id is null then raise exception 'demande introuvable ou expirée'; end if;
  if d.session_id = public.nido_session_id() then raise exception 'demande de cet appareil'; end if;

  if p_choix = 'refuser' then
    update public.nido_porte_demandes set etat = 'refusee', repondu_le = now() where id = d.id;
    return;
  end if;
  if p_choix = 'cle' then
    if d.appareil_id is null then raise exception 'cet appareil n''a pas de clé : choisis « Cette fois seulement »'; end if;
    update public.nido_appareils set etat = 'approuve', approuve_le = now(), approuve_par = v_user
     where id = d.appareil_id and user_id = v_user;
    insert into public.nido_porte (session_id, user_id, appareil_id, methode, ouverte_jusqua, limite)
    values (d.session_id, v_user, d.appareil_id, 'cle', now() + make_interval(mins => public.nido_porte_delai()), null)
    on conflict (session_id) do update set appareil_id = excluded.appareil_id, methode = 'cle', ouverte_le = now(),
      ouverte_jusqua = excluded.ouverte_jusqua, limite = null
    where public.nido_porte.user_id = excluded.user_id;
  else
    insert into public.nido_porte (session_id, user_id, appareil_id, methode, ouverte_jusqua, limite)
    values (d.session_id, v_user, null, 'temporaire', now() + make_interval(mins => public.nido_porte_delai()), now() + interval '12 hours')
    on conflict (session_id) do update set appareil_id = null, methode = 'temporaire', ouverte_le = now(),
      ouverte_jusqua = excluded.ouverte_jusqua, limite = excluded.limite
    where public.nido_porte.user_id = excluded.user_id;
  end if;
  update public.nido_porte_demandes set etat = p_choix, repondu_le = now() where id = d.id;
end $$;

revoke all on function public.nido_porte_demander(text, uuid), public.nido_porte_demande_etat(uuid),
  public.nido_porte_demandes_attente(), public.nido_porte_repondre(uuid, text) from public, anon;
grant execute on function public.nido_porte_demander(text, uuid), public.nido_porte_demande_etat(uuid),
  public.nido_porte_demandes_attente(), public.nido_porte_repondre(uuid, text) to authenticated;

-- 3. Le verrou de l'API laisse passer la demande, son suivi et la visite de l'accueil -------------
create or replace function public.nido_porte_libre(p_chemin text) returns boolean
language sql immutable set search_path = '' as $$
  select p_chemin in (
           '/rpc/nido_porte_etat', '/rpc/nido_porte_prolonger', '/rpc/nido_porte_fermer',
           '/rpc/nido_porte_ouvrir_par_code', '/rpc/nido_porte_passee', '/rpc/nido_porte_delai',
           '/rpc/nido_porte_demander', '/rpc/nido_porte_demande_etat',
           '/nido_appareils', '/rpc/portail_statut', '/rpc/portail_inscription_mode', '/rpc/portail_visite')
      or p_chemin like '/homy\_%'      or p_chemin like '/rpc/homy\_%'     -- Homy : travail de Léa
      or p_chemin like '/banque\_%'    or p_chemin like '/rpc/banque\_%'   -- Banque : déjà en aal2
$$;

-- 4. Ménage : demandes de plus d'un jour ----------------------------------------------------------
create or replace function public.nido_porte_menage() returns void
language sql volatile security definer set search_path = '' as $$
  delete from public.nido_porte_defis where cree_le < now() - interval '10 minutes';
  delete from public.nido_porte where ouverte_jusqua < now() - interval '1 day';
  delete from public.nido_porte_demandes where cree_le < now() - interval '1 day';
$$;
