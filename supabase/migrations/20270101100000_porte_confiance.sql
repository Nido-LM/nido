-- Porte blindée : appareil de confiance (demande de Max, 01/01/2027).
-- Après Face ID (ou le code), Nido reste ouvert sur CET appareil pendant 7 jours (réglable de 0 à 30),
-- sans fenêtre « Utiliser la clé d'accès » ni Face ID. Deux niveaux :
--   - porte « forte »  : ouverte_jusqua, fenêtre glissante de 5 minutes ouverte par Face ID ou le code et
--                        prolongée par l'activité (comme avant). Exigée pour l'administration.
--   - confiance        : confiance_jusqua, 7 jours depuis le dernier Face ID ou code ; suffit pour le reste.
-- Banque et Homy : hors de la porte (inchangés ; Banque garde le Face ID de son coffre).

alter table public.nido_porte add column if not exists confiance_jusqua timestamptz;
alter table public.nido_porte_reglages add column if not exists confiance_jours int not null default 7;
alter table public.nido_porte_reglages drop constraint if exists nido_porte_reglages_confiance_check;
alter table public.nido_porte_reglages add constraint nido_porte_reglages_confiance_check check (confiance_jours between 0 and 30);

create or replace function public.nido_porte_confiance_jours() returns int
language sql stable security definer set search_path = '' as $$
  select coalesce((select confiance_jours from public.nido_porte_reglages where user_id = (select auth.uid())), 7)
$$;

-- Chaque vraie ouverture (Face ID ou code, nouvelle valeur de ouverte_le) repart pour N jours de confiance.
-- Un déclencheur, pour que la fonction Edge « porte », le code de secours et les demandes n'aient rien à changer.
-- Une porte « cette fois seulement » n'a jamais de confiance. Prolonger ou refermer ne touche pas à ouverte_le.
create or replace function public.nido_porte_poser_confiance() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_jours int;
begin
  if tg_op = 'UPDATE' and new.ouverte_le is not distinct from old.ouverte_le and new.methode = old.methode then
    return new;
  end if;
  if new.methode = 'temporaire' then
    new.confiance_jusqua := null;
    return new;
  end if;
  select coalesce((select confiance_jours from public.nido_porte_reglages where user_id = new.user_id), 7) into v_jours;
  new.confiance_jusqua := case when v_jours > 0 then new.ouverte_le + make_interval(days => v_jours) end;
  return new;
end $$;
revoke all on function public.nido_porte_poser_confiance() from public, anon, authenticated;
drop trigger if exists nido_porte_confiance on public.nido_porte;
create trigger nido_porte_confiance before insert or update on public.nido_porte
  for each row execute function public.nido_porte_poser_confiance();

-- Porte passée = fenêtre forte OU confiance (jamais pour une porte « cette fois seulement »).
create or replace function public.nido_porte_passee() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.nido_porte p
    left join public.nido_appareils a on a.id = p.appareil_id
    where p.session_id = public.nido_session_id()
      and p.user_id = (select auth.uid())
      and (p.ouverte_jusqua > now() or (p.methode <> 'temporaire' and p.confiance_jusqua > now()))
      and (p.limite is null or p.limite > now())
      and (p.methode in ('code', 'temporaire') or a.etat = 'approuve'))
$$;

-- Porte forte : Face ID ou code depuis moins de 5 minutes d'inactivité (pour l'administration).
create or replace function public.nido_porte_forte() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.nido_porte p
    left join public.nido_appareils a on a.id = p.appareil_id
    where p.session_id = public.nido_session_id()
      and p.user_id = (select auth.uid())
      and p.ouverte_jusqua > now()
      and p.methode in ('cle', 'code')
      and (p.methode = 'code' or a.etat = 'approuve'))
$$;

create or replace function public.portail_is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.portail_admins where user_id = (select auth.uid()))
     and public.nido_porte_forte()
$$;

-- Activité : prolonge la fenêtre forte si elle est encore ouverte ; rend l'échéance tant que la porte est passée.
create or replace function public.nido_porte_prolonger() returns timestamptz
language plpgsql volatile security definer set search_path = '' as $$
declare v timestamptz;
begin
  if not public.nido_porte_passee() then return null; end if;
  update public.nido_porte p
     set ouverte_jusqua = least(now() + make_interval(mins => public.nido_porte_delai()), coalesce(p.limite, 'infinity'))
   where p.session_id = public.nido_session_id() and p.user_id = (select auth.uid()) and p.ouverte_jusqua > now();
  select greatest(p.ouverte_jusqua, case when p.methode <> 'temporaire' then p.confiance_jusqua end) into v
    from public.nido_porte p where p.session_id = public.nido_session_id() and p.user_id = (select auth.uid());
  return v;
end $$;

-- Fermer : referme la fenêtre forte ; la confiance de l'appareil reste. p_tout = tout oublier (verrouiller pour de bon).
drop function if exists public.nido_porte_fermer();
create or replace function public.nido_porte_fermer(p_tout boolean default false) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if p_tout then
    delete from public.nido_porte where session_id = public.nido_session_id() and user_id = (select auth.uid());
  else
    update public.nido_porte set ouverte_jusqua = least(ouverte_jusqua, now())
     where session_id = public.nido_session_id() and user_id = (select auth.uid());
  end if;
end $$;

-- « Ajouter une clé » depuis le téléphone relié : le nouvel appareil a fait Face ID en créant sa clé, il a la confiance.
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
  -- Laisser entrer un autre appareil demande un Face ID récent ; refuser, non.
  if p_choix <> 'refuser' and not public.nido_porte_forte() then
    raise exception 'confirme d''abord avec Face ID ou ton code';
  end if;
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

-- Réglage de la durée de confiance (Réglages › Sécurité), porte forte exigée.
create or replace function public.nido_porte_regler_confiance(p_jours int) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.nido_porte_forte() then raise exception 'confirme d''abord avec Face ID ou ton code'; end if;
  if p_jours is null or p_jours not between 0 and 30 then raise exception 'entre 0 et 30 jours'; end if;
  insert into public.nido_porte_reglages (user_id, confiance_jours) values ((select auth.uid()), p_jours)
  on conflict (user_id) do update set confiance_jours = excluded.confiance_jours;
  -- Raccourcir la durée s'applique tout de suite à toutes ses portes.
  update public.nido_porte set confiance_jusqua = least(confiance_jusqua, coalesce(ouverte_le, now()) + make_interval(days => p_jours))
   where user_id = (select auth.uid()) and confiance_jusqua is not null;
end $$;

create or replace function public.nido_porte_etat() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'ouverte', public.nido_porte_passee(),
    'forte', public.nido_porte_forte(),
    'jusqua', (select ouverte_jusqua from public.nido_porte
                where session_id = public.nido_session_id() and user_id = (select auth.uid())),
    'confiance_jusqua', (select case when methode <> 'temporaire' and confiance_jusqua > now() then confiance_jusqua end
                          from public.nido_porte where session_id = public.nido_session_id() and user_id = (select auth.uid())),
    'confiance_jours', public.nido_porte_confiance_jours(),
    'methode', (select methode from public.nido_porte
                 where session_id = public.nido_session_id() and user_id = (select auth.uid())),
    'delai', public.nido_porte_delai(),
    'approuves', (select count(*) from public.nido_appareils where user_id = (select auth.uid()) and etat = 'approuve'),
    'en_attente', (select count(*) from public.nido_appareils where user_id = (select auth.uid()) and etat = 'en_attente'))
$$;

revoke all on function public.nido_porte_confiance_jours(), public.nido_porte_forte(),
  public.nido_porte_fermer(boolean), public.nido_porte_regler_confiance(int) from public, anon;
grant execute on function public.nido_porte_confiance_jours(), public.nido_porte_forte(),
  public.nido_porte_fermer(boolean), public.nido_porte_regler_confiance(int) to authenticated;

-- Actions sensibles : Face ID ou code récent exigé (la confiance ne suffit pas).
create or replace function public.nido_porte_regler(p_minutes int) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.nido_porte_forte() then raise exception 'confirme d''abord avec Face ID ou ton code'; end if;
  if p_minutes is null or p_minutes not between 1 and 60 then raise exception 'délai entre 1 et 60 minutes'; end if;
  insert into public.nido_porte_reglages (user_id, delai_minutes) values ((select auth.uid()), p_minutes)
  on conflict (user_id) do update set delai_minutes = excluded.delai_minutes;
end $$;

create or replace function public.nido_appareil_approuver(p_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_user uuid; v_admin boolean;
begin
  select user_id into v_user from public.nido_appareils where id = p_id and etat = 'en_attente';
  if v_user is null then raise exception 'appareil introuvable ou déjà approuvé'; end if;
  if not public.nido_porte_forte() then raise exception 'confirme d''abord avec Face ID ou ton code'; end if;
  v_admin := v_user <> (select auth.uid());
  if v_admin and not public.portail_is_admin() then raise exception 'réservé à l''administrateur'; end if;
  update public.nido_appareils set etat = 'approuve', approuve_le = now(), approuve_par = (select auth.uid()) where id = p_id;
  if v_admin then
    insert into public.portail_admin_journal (admin_id, action, cible_user, details)
    values ((select auth.uid()), 'approuver_appareil', v_user, jsonb_build_object('appareil', p_id));
  end if;
end $$;

-- Ménage : on garde les portes encore de confiance.
create or replace function public.nido_porte_menage() returns void
language sql volatile security definer set search_path = '' as $$
  delete from public.nido_porte_defis where cree_le < now() - interval '10 minutes';
  delete from public.nido_porte where ouverte_jusqua < now() - interval '1 day'
    and (confiance_jusqua is null or confiance_jusqua < now());
  delete from public.nido_porte_demandes where cree_le < now() - interval '1 day';
$$;
revoke all on function public.nido_porte_menage() from public, anon, authenticated;

create or replace function public.nido_porte_libre(p_chemin text) returns boolean
language sql immutable set search_path = '' as $$
  select p_chemin in (
           '/rpc/nido_porte_etat', '/rpc/nido_porte_prolonger', '/rpc/nido_porte_fermer',
           '/rpc/nido_porte_ouvrir_par_code', '/rpc/nido_porte_passee', '/rpc/nido_porte_delai',
           '/rpc/nido_porte_forte', '/rpc/nido_porte_demander', '/rpc/nido_porte_demande_etat',
           '/nido_appareils', '/rpc/portail_statut', '/rpc/portail_inscription_mode', '/rpc/portail_visite')
      or p_chemin like '/homy\_%'      or p_chemin like '/rpc/homy\_%'     -- Homy : travail de Léa
      or p_chemin like '/banque\_%'    or p_chemin like '/rpc/banque\_%'   -- Banque : déjà en aal2
$$;
