-- Portail : alertes d'adresses inconnues (demande de Max, 30/12).
-- La console admin signale toute connexion et toute visite de l'accueil (connecté ou non) qui ne vient pas d'une
-- adresse IP connue. Les adresses sont lues côté serveur (portail_ip_appel), jamais fournies par le navigateur.

-- 1. Adresses connues (le wifi de la maison, etc.). Lues et écrites seulement par les fonctions admin.
create table if not exists public.portail_ip_connues (
  ip text primary key,
  nom text,
  ajoute_le timestamptz not null default now(),
  ajoute_par uuid references auth.users (id) on delete set null
);
alter table public.portail_ip_connues enable row level security;

-- Départ : les adresses déjà utilisées par l'admin au moins 3 jours différents ces 30 derniers jours (box de la maison).
insert into public.portail_ip_connues (ip, nom)
select s.ip, 'Déjà utilisée par l''admin'
from public.portail_sessions s join public.portail_admins a on a.user_id = s.user_id
where s.ip is not null and s.started_at > now() - interval '30 days'
group by s.ip having count(distinct s.started_at::date) >= 3
on conflict do nothing;

-- 2. Visites de l'accueil depuis une adresse inconnue (rien n'est gardé pour une adresse connue).
create table if not exists public.portail_visites (
  id bigint generated always as identity primary key,
  ip text not null,
  user_id uuid references auth.users (id) on delete set null,
  appareil text,
  cree_le timestamptz not null default now()
);
create index if not exists portail_visites_date on public.portail_visites (cree_le desc);
create index if not exists portail_visites_ip on public.portail_visites (ip, cree_le desc);
alter table public.portail_visites enable row level security;

-- Dernière lecture des alertes par l'admin (pour la pastille).
create table if not exists public.portail_alertes_ip_lu (
  user_id uuid primary key references auth.users (id) on delete cascade,
  vu_le timestamptz not null default now()
);
alter table public.portail_alertes_ip_lu enable row level security;

create or replace function public.portail_ip_connue(p_ip text) returns boolean
  language sql stable security definer set search_path = '' as $$
  select p_ip is not null and exists (select 1 from public.portail_ip_connues c where c.ip = p_ip)
$$;
revoke all on function public.portail_ip_connue(text) from public, anon, authenticated;

-- Appelée par l'accueil à chaque visite (même sans compte). Une ligne au plus par adresse et par 10 minutes,
-- et 2 000 au plus par jour, pour qu'on ne puisse pas remplir la base.
create or replace function public.portail_visite() returns void
  language plpgsql security definer set search_path = '' as $$
declare
  v_ip text := public.portail_ip_appel();
begin
  if v_ip is null or public.portail_ip_connue(v_ip) then return; end if;
  if exists (select 1 from public.portail_visites v where v.ip = v_ip and v.cree_le > now() - interval '10 minutes') then return; end if;
  if (select count(*) from public.portail_visites v where v.cree_le > now() - interval '1 day') >= 2000 then return; end if;
  insert into public.portail_visites (ip, user_id, appareil)
  values (v_ip, auth.uid(), left(current_setting('request.headers', true)::json ->> 'user-agent', 200));
end $$;
revoke all on function public.portail_visite() from public;
grant execute on function public.portail_visite() to anon, authenticated;

-- 3. Console admin.
create or replace function public.portail_admin_alertes_ip(p_jours int default 30) returns jsonb
  language plpgsql stable security definer set search_path = '' as $$
declare
  v_depuis timestamptz := now() - make_interval(days => least(greatest(p_jours, 1), 90));
  v_vu timestamptz;
begin
  if not public.portail_is_admin() then raise exception 'réservé à l''administrateur'; end if;
  select l.vu_le into v_vu from public.portail_alertes_ip_lu l where l.user_id = auth.uid();
  return (
    with alertes as (
      select 'connexion' as type, s.ip, s.started_at as quand, s.user_id,
             coalesce(nullif(trim(p.prenom || ' ' || coalesce(p.nom, '')), ''), u.email) as qui, s.appareil as appareil
      from public.portail_sessions s
      left join auth.users u on u.id = s.user_id
      left join public.portail_profiles p on p.user_id = s.user_id
      where s.ip is not null and s.started_at > v_depuis and s.started_at > '2026-12-30 00:00+00'
        and not exists (select 1 from public.portail_ip_connues c where c.ip = s.ip)
      union all
      select 'visite', v.ip, v.cree_le, v.user_id,
             coalesce(nullif(trim(p.prenom || ' ' || coalesce(p.nom, '')), ''), u.email), v.appareil
      from public.portail_visites v
      left join auth.users u on u.id = v.user_id
      left join public.portail_profiles p on p.user_id = v.user_id
      where v.cree_le > v_depuis
        and not exists (select 1 from public.portail_ip_connues c where c.ip = v.ip)
    )
    select jsonb_build_object(
      'ip_actuelle', public.portail_ip_appel(),
      'actuelle_connue', public.portail_ip_connue(public.portail_ip_appel()),
      'connues', (select coalesce(jsonb_agg(jsonb_build_object('ip', c.ip, 'nom', c.nom, 'ajoute_le', c.ajoute_le) order by c.ajoute_le desc), '[]') from public.portail_ip_connues c),
      'non_vues', (select count(*) from alertes a where v_vu is null or a.quand > v_vu),
      'alertes', (select coalesce(jsonb_agg(jsonb_build_object('type', a.type, 'ip', a.ip, 'quand', a.quand, 'qui', a.qui, 'appareil', a.appareil,
                                                               'nouvelle', v_vu is null or a.quand > v_vu) order by a.quand desc), '[]')
                  from (select * from alertes order by quand desc limit 300) a)
    )
  );
end $$;

create or replace function public.portail_admin_alertes_ip_vues() returns void
  language plpgsql security definer set search_path = '' as $$
begin
  if not public.portail_is_admin() then raise exception 'réservé à l''administrateur'; end if;
  insert into public.portail_alertes_ip_lu (user_id, vu_le) values (auth.uid(), now())
  on conflict (user_id) do update set vu_le = excluded.vu_le;
end $$;

create or replace function public.portail_admin_ip_ajouter(p_ip text default null, p_nom text default null) returns void
  language plpgsql security definer set search_path = '' as $$
declare
  v_ip text := coalesce(nullif(trim(p_ip), ''), public.portail_ip_appel());
begin
  if not public.portail_is_admin() then raise exception 'réservé à l''administrateur'; end if;
  if v_ip is null or length(v_ip) > 64 then raise exception 'adresse invalide'; end if;
  insert into public.portail_ip_connues (ip, nom, ajoute_par) values (v_ip, left(nullif(trim(p_nom), ''), 60), auth.uid())
  on conflict (ip) do update set nom = coalesce(excluded.nom, public.portail_ip_connues.nom);
  insert into public.portail_admin_journal (admin_id, action, details)
  values (auth.uid(), 'ip_connue_ajouter', jsonb_build_object('ip', v_ip, 'nom', p_nom));
end $$;

create or replace function public.portail_admin_ip_retirer(p_ip text) returns void
  language plpgsql security definer set search_path = '' as $$
begin
  if not public.portail_is_admin() then raise exception 'réservé à l''administrateur'; end if;
  delete from public.portail_ip_connues where ip = p_ip;
  insert into public.portail_admin_journal (admin_id, action, details)
  values (auth.uid(), 'ip_connue_retirer', jsonb_build_object('ip', p_ip));
end $$;

revoke all on function public.portail_admin_alertes_ip(int), public.portail_admin_alertes_ip_vues(),
  public.portail_admin_ip_ajouter(text, text), public.portail_admin_ip_retirer(text) from public, anon;
grant execute on function public.portail_admin_alertes_ip(int), public.portail_admin_alertes_ip_vues(),
  public.portail_admin_ip_ajouter(text, text), public.portail_admin_ip_retirer(text) to authenticated;

-- 4. Ménage : les visites de plus de 90 jours s'effacent chaque nuit.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('nido-visites-menage', '40 3 * * *', $c$delete from public.portail_visites where cree_le < now() - interval '90 days'$c$);
  end if;
end $$;
