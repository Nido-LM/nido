-- Porte : « Toujours sur cet appareil » pour un appareil qui ne sait pas créer de clé (tablette Android, demande de Max, 02/01).
-- L'appareil demande l'entrée ; le téléphone relié du compte, ou l'administrateur, l'accepte avec Face ID.
-- La session de cet appareil reste alors ouverte sans Face ID jusqu'à la déconnexion ou au retrait
-- (Réglages › Sécurité). Jamais de porte « forte » : ni administration, ni réglages de la porte. Banque garde son coffre.

alter table public.nido_porte drop constraint if exists nido_porte_methode_check;
alter table public.nido_porte add constraint nido_porte_methode_check check (methode in ('cle', 'code', 'temporaire', 'toujours'));
alter table public.nido_porte add column if not exists nom text;
alter table public.nido_porte_demandes drop constraint if exists nido_porte_demandes_etat_check;
alter table public.nido_porte_demandes add constraint nido_porte_demandes_etat_check
  check (etat in ('attente', 'cle', 'temporaire', 'toujours', 'refusee', 'annulee'));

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
  if new.methode = 'toujours' then
    new.confiance_jusqua := 'infinity';
    return new;
  end if;
  select coalesce((select confiance_jours from public.nido_porte_reglages where user_id = new.user_id), 7) into v_jours;
  new.confiance_jusqua := case when v_jours > 0 then new.ouverte_le + make_interval(days => v_jours) end;
  return new;
end $$;

create or replace function public.nido_porte_passee() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.nido_porte p
    left join public.nido_appareils a on a.id = p.appareil_id
    where p.session_id = public.nido_session_id()
      and p.user_id = (select auth.uid())
      and (p.ouverte_jusqua > now() or (p.methode <> 'temporaire' and p.confiance_jusqua > now()))
      and (p.limite is null or p.limite > now())
      and (p.methode in ('code', 'temporaire', 'toujours') or a.etat = 'approuve'))
$$;

-- Demander : possible aussi sans appareil relié (la demande va alors à l'administrateur).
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
  if p_appareil is not null and not exists (
       select 1 from public.nido_appareils where id = p_appareil and user_id = v_user and etat = 'en_attente') then
    raise exception 'clé introuvable';
  end if;
  if (select count(*) from public.nido_porte_demandes where user_id = v_user and cree_le > now() - interval '1 hour') >= 10 then
    raise exception 'trop de demandes, réessaie dans une heure';
  end if;
  update public.nido_porte_demandes set etat = 'annulee', repondu_le = now() where session_id = v_session and etat = 'attente';
  select n into v_nombre from generate_series(10, 99) n
   where n not in (select nombre from public.nido_porte_demandes
                    where etat = 'attente' and cree_le > now() - interval '5 minutes')
   order by random() limit 1;
  insert into public.nido_porte_demandes (user_id, session_id, appareil_id, nom, navigateur, ip, nombre)
  values (v_user, v_session, p_appareil, left(coalesce(nullif(btrim(p_nom), ''), 'Nouvel appareil'), 60),
          left(nullif(current_setting('request.headers', true), '')::json ->> 'user-agent', 200),
          public.portail_ip_appel(), v_nombre)
  returning id into v_id;
  return jsonb_build_object('id', v_id, 'nombre', v_nombre);
end $$;

-- Demandes à afficher : celles des autres appareils du compte ; l'administrateur voit aussi celles des comptes
-- qui n'ont aucun appareil relié (une tablette sans clé, par exemple).
create or replace function public.nido_porte_demandes_attente() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_admin boolean := exists (select 1 from public.portail_admins where user_id = (select auth.uid()));
begin
  if not public.nido_porte_passee() then raise exception 'porte fermée'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', d.id, 'nom', d.nom, 'navigateur', d.navigateur, 'ip', d.ip,
                                        'nombre', d.nombre, 'cree_le', d.cree_le, 'avec_cle', d.appareil_id is not null,
                                        'compte', case when d.user_id <> (select auth.uid()) then
                                          coalesce(nullif(btrim(concat_ws(' ', pr.prenom, pr.nom)), ''), pr.surnom, u.email) end)
                     order by d.cree_le)
      from public.nido_porte_demandes d
      join auth.users u on u.id = d.user_id
      left join public.portail_profiles pr on pr.user_id = d.user_id
     where d.etat = 'attente' and d.cree_le > now() - interval '5 minutes'
       and d.session_id <> public.nido_session_id()
       and (d.user_id = (select auth.uid())
            or (v_admin and not exists (select 1 from public.nido_appareils a where a.user_id = d.user_id and a.etat = 'approuve')))),
    '[]'::jsonb);
end $$;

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
  if p_choix not in ('cle', 'temporaire', 'toujours', 'refuser') then raise exception 'choix inconnu'; end if;
  if p_choix <> 'refuser' and not public.nido_porte_forte() then
    raise exception 'confirme d''abord avec Face ID ou ton code';
  end if;
  select * into d from public.nido_porte_demandes
   where id = p_id and etat = 'attente' and cree_le > now() - interval '5 minutes'
   for update;
  if d.id is null then raise exception 'demande introuvable ou expirée'; end if;
  if d.user_id <> v_user then
    if not exists (select 1 from public.portail_admins where user_id = v_user)
       or exists (select 1 from public.nido_appareils a where a.user_id = d.user_id and a.etat = 'approuve') then
      raise exception 'demande introuvable ou expirée';
    end if;
    if p_choix = 'cle' then raise exception 'la clé d''un autre compte s''ajoute depuis Admin'; end if;
    insert into public.portail_admin_journal (admin_id, action, cible_user, details)
    values (v_user, 'porte_demande', d.user_id, jsonb_build_object('choix', p_choix, 'nom', d.nom));
  end if;
  if d.session_id = public.nido_session_id() then raise exception 'demande de cet appareil'; end if;

  if p_choix = 'refuser' then
    update public.nido_porte_demandes set etat = 'refusee', repondu_le = now() where id = d.id;
    return;
  end if;
  if p_choix = 'cle' then
    if d.appareil_id is null then raise exception 'cet appareil n''a pas de clé : choisis « Toujours sur cet appareil »'; end if;
    update public.nido_appareils set etat = 'approuve', approuve_le = now(), approuve_par = v_user
     where id = d.appareil_id and user_id = d.user_id;
    insert into public.nido_porte (session_id, user_id, appareil_id, methode, ouverte_jusqua, limite, nom)
    values (d.session_id, d.user_id, d.appareil_id, 'cle', now() + make_interval(mins => public.nido_porte_delai()), null, d.nom)
    on conflict (session_id) do update set appareil_id = excluded.appareil_id, methode = 'cle', ouverte_le = now(),
      ouverte_jusqua = excluded.ouverte_jusqua, limite = null, nom = excluded.nom
    where public.nido_porte.user_id = excluded.user_id;
  else
    insert into public.nido_porte (session_id, user_id, appareil_id, methode, ouverte_jusqua, limite, nom)
    values (d.session_id, d.user_id, null, p_choix, now() + make_interval(mins => public.nido_porte_delai()),
            case when p_choix = 'temporaire' then now() + interval '12 hours' end, d.nom)
    on conflict (session_id) do update set appareil_id = null, methode = excluded.methode, ouverte_le = now(),
      ouverte_jusqua = excluded.ouverte_jusqua, limite = excluded.limite, nom = excluded.nom
    where public.nido_porte.user_id = excluded.user_id;
  end if;
  update public.nido_porte_demandes set etat = p_choix, repondu_le = now() where id = d.id;
end $$;

-- Appareils sans clé acceptés pour toujours : les siens (et tous pour l'administrateur).
create or replace function public.nido_porte_toujours() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_admin boolean := exists (select 1 from public.portail_admins where user_id = (select auth.uid()));
begin
  if not public.nido_porte_passee() then raise exception 'porte fermée'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('session', p.session_id, 'nom', coalesce(p.nom, 'Appareil sans clé'),
                                        'depuis', p.ouverte_le, 'ici', p.session_id = public.nido_session_id(),
                                        'compte', case when p.user_id <> (select auth.uid()) then
                                          coalesce(nullif(btrim(concat_ws(' ', pr.prenom, pr.nom)), ''), pr.surnom, u.email) end)
                     order by p.ouverte_le)
      from public.nido_porte p
      join auth.users u on u.id = p.user_id
      left join public.portail_profiles pr on pr.user_id = p.user_id
     where p.methode = 'toujours' and (p.user_id = (select auth.uid()) or v_admin)), '[]'::jsonb);
end $$;

create or replace function public.nido_porte_toujours_retirer(p_session uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_cible uuid;
begin
  select user_id into v_cible from public.nido_porte where session_id = p_session and methode = 'toujours';
  if v_cible is null then raise exception 'appareil introuvable'; end if;
  if p_session <> public.nido_session_id() and not public.nido_porte_forte() then
    raise exception 'confirme d''abord avec Face ID ou ton code';
  end if;
  if v_cible <> (select auth.uid()) then
    if not public.portail_is_admin() then raise exception 'réservé à l''administrateur'; end if;
    insert into public.portail_admin_journal (admin_id, action, cible_user, details)
    values ((select auth.uid()), 'porte_retirer_toujours', v_cible, '{}'::jsonb);
  end if;
  delete from public.nido_porte where session_id = p_session;
end $$;

revoke all on function public.nido_porte_toujours(), public.nido_porte_toujours_retirer(uuid) from public, anon;
grant execute on function public.nido_porte_toujours(), public.nido_porte_toujours_retirer(uuid) to authenticated;
