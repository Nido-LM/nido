-- Notifications Nido, appli fermée (Web Push), et première alerte : une machine hOn (Candy) a fini.
--
-- - nido_push : les téléphones et ordinateurs qui acceptent les notifications, et pour quels sujets. D'autres alertes
--   pourront s'ajouter plus tard : un sujet de plus dans nido_push_abonner, et qui l'envoie.
-- - nido_alertes : ce qui a été envoyé et pas encore vu, pour le rond rouge de l'icône et la pastille de la vignette.
-- - connect_veille : quand regarder les machines de chaque compte hOn. La base regarde chaque minute si une vérification est
--   due (sans rien demander à hOn), et n'appelle l'Edge Function « nido-alertes » que dans ce cas.
-- - Les clés (appel de la fonction, signature des notifications) naissent ici ou dans la fonction et restent dans Vault.

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_net;
  end if;
end $$;

-- 1. Appareils abonnés ---------------------------------------------------------------------------
create table if not exists public.nido_push (
  endpoint text primary key check (length(endpoint) <= 1000),
  user_id  uuid not null references auth.users (id) on delete cascade,
  p256dh   text not null check (p256dh ~ '^[A-Za-z0-9_-]{80,100}$'),
  auth     text not null check (auth ~ '^[A-Za-z0-9_-]{16,40}$'),
  sujets   text[] not null default '{}',
  cree_le  timestamptz not null default now()
);
create index if not exists nido_push_user on public.nido_push (user_id);
alter table public.nido_push enable row level security;
revoke all on public.nido_push from public, anon, authenticated;
grant select on public.nido_push to authenticated;
grant all on public.nido_push to service_role;
drop policy if exists "mes appareils abonnés" on public.nido_push;
create policy "mes appareils abonnés" on public.nido_push for select to authenticated using (user_id = (select auth.uid()));

-- Seulement les vrais services de notification (Apple, Google, Mozilla, Microsoft) : la fonction ne doit écrire nulle part ailleurs.
create or replace function public.nido_push_abonner(p_endpoint text, p_p256dh text, p_auth text, p_sujet text) returns void
  language plpgsql volatile security definer set search_path = '' as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'Connexion requise.'; end if;
  if p_sujet is null or p_sujet not in ('machines') then raise exception 'Alerte inconnue.'; end if;
  if p_endpoint is null or p_endpoint !~ '^https://([a-z0-9-]+\.push\.apple\.com|fcm\.googleapis\.com|[a-z0-9.-]+\.push\.services\.mozilla\.com|[a-z0-9.-]+\.notify\.windows\.com)/' then
    raise exception 'Ce navigateur ne sait pas recevoir les notifications de Nido.';
  end if;
  insert into public.nido_push as n (endpoint, user_id, p256dh, auth, sujets)
  values (p_endpoint, v_user, p_p256dh, p_auth, array[p_sujet])
  on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth, user_id = excluded.user_id,
    -- Même téléphone, autre compte : on repart de zéro, sans garder les choix de la personne d'avant.
    sujets = case when n.user_id <> excluded.user_id or p_sujet = any (n.sujets) and cardinality(n.sujets) = 1 then array[p_sujet]
                  else array_append(array_remove(n.sujets, p_sujet), p_sujet) end;
  -- Dix appareils par personne : les plus anciens partent.
  delete from public.nido_push where endpoint in
    (select endpoint from public.nido_push where user_id = v_user and endpoint <> p_endpoint order by cree_le desc offset 9);
end $$;

create or replace function public.nido_push_retirer(p_endpoint text, p_sujet text) returns void
  language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.nido_push set sujets = array_remove(sujets, p_sujet) where endpoint = p_endpoint and user_id = auth.uid();
  delete from public.nido_push where endpoint = p_endpoint and user_id = auth.uid() and sujets = '{}';
end $$;

-- Le service de notification dit que cet appareil n'existe plus.
create or replace function public.nido_push_oublier(p_endpoint text) returns void
  language sql volatile security definer set search_path = '' as $$ delete from public.nido_push where endpoint = p_endpoint $$;

-- Clé de signature des notifications (VAPID) : créée par la fonction au premier usage. La première rangée gagne.
create or replace function public.nido_push_cle(p_neuve text default null) returns text
  language plpgsql volatile security definer set search_path = '' as $$
declare v text;
begin
  select decrypted_secret into v from vault.decrypted_secrets where name = 'nido:push';
  if v is null and p_neuve is not null then
    perform pg_advisory_xact_lock(hashtext('nido:push'));
    select decrypted_secret into v from vault.decrypted_secrets where name = 'nido:push';
    if v is null then
      perform vault.create_secret(p_neuve, 'nido:push', 'Signature des notifications Nido');
      v := p_neuve;
    end if;
  end if;
  return v;
end $$;

-- Alertes envoyées. Comptées une journée : un rond rouge oublié ne reste pas pour toujours.
create table if not exists public.nido_alertes (
  id      bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  appli   text not null,
  titre   text not null,
  corps   text not null,
  cree_le timestamptz not null default now(),
  vue_le  timestamptz
);
create index if not exists nido_alertes_non_vues on public.nido_alertes (user_id, cree_le) where vue_le is null;
alter table public.nido_alertes enable row level security;
revoke all on public.nido_alertes from public, anon, authenticated;
grant select on public.nido_alertes to authenticated;
grant all on public.nido_alertes to service_role;
drop policy if exists "mes alertes" on public.nido_alertes;
create policy "mes alertes" on public.nido_alertes for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.nido_alertes_noter(p_users uuid[], p_appli text, p_titre text, p_corps text)
  returns table (user_id uuid, non_vues bigint)
  language plpgsql volatile security definer set search_path = '' as $$
begin
  insert into public.nido_alertes as a (user_id, appli, titre, corps) select distinct u, p_appli, p_titre, p_corps from unnest(p_users) u;
  delete from public.nido_alertes a where a.cree_le < now() - interval '30 days';
  return query select a.user_id, count(*) from public.nido_alertes a
    where a.user_id = any (p_users) and a.vue_le is null and a.cree_le > now() - interval '1 day' group by a.user_id;
end $$;

-- J'ai ouvert l'appli : ses alertes sont vues. Rend ce qui reste à voir ailleurs, pour le rond rouge de l'icône.
create or replace function public.nido_alertes_vues(p_appli text) returns integer
  language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.nido_alertes set vue_le = now() where user_id = auth.uid() and appli = p_appli and vue_le is null;
  return (select count(*) from public.nido_alertes
    where user_id = auth.uid() and vue_le is null and cree_le > now() - interval '1 day');
end $$;

-- 2. Veille des machines -------------------------------------------------------------------------
create table if not exists public.connect_veille (
  user_id   uuid primary key references auth.users (id) on delete cascade,
  prochaine timestamptz not null default now(),
  faite_le  timestamptz,
  -- Dernier état vu par la veille, par machine : { "<id>": { "cycle": …, "fin": … } }
  vues      jsonb not null default '{}'
);
alter table public.connect_veille enable row level security;
revoke all on public.connect_veille from public, anon, authenticated;
grant all on public.connect_veille to service_role;

-- Les appareils à prévenir : ceux du propriétaire et des personnes avec qui il partage, aujourd'hui, sauf « Toutes les
-- notifications » coupé dans les Réglages de Nido.
create or replace function public.connect_veille_abonnes(p_proprietaire uuid) returns table (user_id uuid, endpoint text, p256dh text, auth text)
  language sql stable security definer set search_path = '' as $$
  select n.user_id, n.endpoint, n.p256dh, n.auth from public.nido_push n
  where 'machines' = any (n.sujets) and public.connect_droit(n.user_id, p_proprietaire) is not null
    and not exists (select 1 from public.portail_profiles p where p.user_id = n.user_id and p.preferences #>> '{notifications,actives}' = 'false')
$$;

-- Comptes à vérifier maintenant : hOn relié, quelqu'un à prévenir, et l'heure venue. L'appli ouverte a pu apprendre une heure
-- de fin plus proche que la prochaine vérification : on en tient compte.
create or replace function public.connect_veille_dus() returns setof uuid
  language sql stable security definer set search_path = '' as $$
  select l.user_id from public.connect_liaisons l
  left join public.connect_veille v on v.user_id = l.user_id
  where l.marque = 'hon' and l.etat = 'ok'
    and (v.user_id is null or v.prochaine <= now() or exists (
      select 1 from jsonb_array_elements(l.appareils) a
      where a ->> 'cycle' = 'en_cours' and (a ->> 'fin')::timestamptz <= now()
        and (v.faite_le is null or (a ->> 'fin')::timestamptz > v.faite_le)))
    and exists (select 1 from public.connect_veille_abonnes(l.user_id))
$$;

-- Appelée par la fonction avec la clé reçue : rend le travail dû et repousse l'heure, pour ne jamais le faire deux fois.
create or replace function public.connect_veille_prendre(p_cle text) returns table (user_id uuid, vues jsonb)
  language plpgsql volatile security definer set search_path = '' as $$
begin
  if p_cle is null or p_cle is distinct from (select decrypted_secret from vault.decrypted_secrets where name = 'nido:veille') then
    raise exception 'Clé refusée.' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtext('nido:veille'));
  return query
    insert into public.connect_veille as v (user_id, prochaine, faite_le)
    select d, now() + interval '10 minutes', now() from public.connect_veille_dus() d
    on conflict on constraint connect_veille_pkey do update set prochaine = excluded.prochaine, faite_le = excluded.faite_le
    returning v.user_id, v.vues;
end $$;

create or replace function public.connect_veille_noter(p_user uuid, p_prochaine timestamptz, p_vues jsonb) returns void
  language sql volatile security definer set search_path = '' as $$
  update public.connect_veille set prochaine = p_prochaine, vues = coalesce(p_vues, vues) where user_id = p_user
$$;

-- Chaque minute : presque toujours une simple lecture qui ne trouve rien à faire.
create or replace function public.connect_veille_tic() returns void
  language plpgsql volatile security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.connect_veille_dus()) then return; end if;
  perform net.http_post(
    url := 'https://xekskwmyyafnjuumunqc.supabase.co/functions/v1/nido-alertes',
    body := '{}'::jsonb,
    headers := jsonb_build_object('content-type', 'application/json',
      'x-nido-veille', (select decrypted_secret from vault.decrypted_secrets where name = 'nido:veille')),
    timeout_milliseconds := 30000);
end $$;

do $$
begin
  if not exists (select 1 from vault.secrets where name = 'nido:veille') then
    perform vault.create_secret(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'nido:veille', 'Appel de la fonction nido-alertes');
  end if;
end $$;

-- 3. Droits et horaire ---------------------------------------------------------------------------
revoke all on function public.nido_push_abonner(text, text, text, text), public.nido_push_retirer(text, text),
  public.nido_alertes_noter(uuid[], text, text, text), public.nido_alertes_vues(text),
  public.nido_push_oublier(text), public.nido_push_cle(text), public.connect_veille_abonnes(uuid), public.connect_veille_dus(),
  public.connect_veille_prendre(text), public.connect_veille_noter(uuid, timestamptz, jsonb), public.connect_veille_tic()
  from public, anon, authenticated, service_role;
grant execute on function public.nido_push_abonner(text, text, text, text), public.nido_push_retirer(text, text),
  public.nido_alertes_vues(text) to authenticated;
grant execute on function public.nido_alertes_noter(uuid[], text, text, text), public.nido_push_oublier(text), public.nido_push_cle(text), public.connect_veille_abonnes(uuid),
  public.connect_veille_prendre(text), public.connect_veille_noter(uuid, timestamptz, jsonb) to service_role;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'connect_veille';
    perform cron.schedule('connect_veille', '* * * * *', 'select public.connect_veille_tic()');
  end if;
end $$;
