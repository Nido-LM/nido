-- Porte : une demande acceptée ne compte plus dans la limite de 10 par heure (tablette bloquée le 02/01).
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
  -- Limite contre les essais en masse : seules les demandes sans suite (refusées, annulées, sans réponse) comptent.
  if (select count(*) from public.nido_porte_demandes where user_id = v_user and cree_le > now() - interval '1 hour'
        and etat not in ('cle', 'temporaire', 'toujours')) >= 10 then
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

