-- Nido Immo : les maisons à rénover en vente autour d'une commune, une recherche par personne.
--
-- La clé Fluximmo est dans Vault : seule l'Edge Function immo-relais (service_role) la lit. Un navigateur ne voit que ses
-- propres annonces et ne peut y changer que son avis (favori ou masquée).

create table if not exists public.immo_recherches (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  ville      text not null default 'Presles' check (length(ville) between 1 and 80),
  lat        double precision not null default 49.1147 check (lat between -90 and 90),
  lon        double precision not null default 2.2815 check (lon between -180 and 180),
  rayon      int not null default 20 check (rayon between 1 and 50),
  prix_max   int not null default 300000 check (prix_max between 20000 and 2000000),
  secret_id  uuid,
  -- Change avec les critères : une recherche commencée avant n'écrit plus rien.
  version    int not null default 1,
  essai_le   timestamptz,
  lu_le      timestamptz,
  -- Annonces parues depuis cette date encore à lire ; vide = tout relire.
  depuis     timestamptz,
  total      int,
  erreur     text
);

create table if not exists public.immo_biens (
  user_id  uuid not null references auth.users (id) on delete cascade,
  id       text not null check (length(id) between 1 and 80),
  bien     jsonb not null check (jsonb_typeof(bien) = 'object' and pg_column_size(bien) < 20000),
  avis     text check (avis in ('favori', 'masque')),
  lu_le    timestamptz not null default now(),
  cree_le  timestamptz not null default now(),
  primary key (user_id, id)
);

-- Prix médian au m² des maisons vendues, par commune (ventes publiées par l'État). Commun à tous.
create table if not exists public.immo_prix (
  insee    text primary key check (insee ~ '^[0-9AB]{5}$'),
  mediane  int,
  ventes   int not null default 0,
  lu_le    timestamptz not null default now()
);

alter table public.immo_recherches enable row level security;
alter table public.immo_biens enable row level security;
alter table public.immo_prix enable row level security;
drop policy if exists "ma recherche" on public.immo_recherches;
create policy "ma recherche" on public.immo_recherches for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "mes biens" on public.immo_biens;
create policy "mes biens" on public.immo_biens for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "mon avis" on public.immo_biens;
create policy "mon avis" on public.immo_biens for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "prix lisibles" on public.immo_prix;
create policy "prix lisibles" on public.immo_prix for select to authenticated using (true);

revoke all on public.immo_recherches, public.immo_biens, public.immo_prix from anon, authenticated;
grant select (user_id, ville, lat, lon, rayon, prix_max, essai_le, lu_le, total, erreur) on public.immo_recherches to authenticated;
grant select on public.immo_biens, public.immo_prix to authenticated;
grant update (avis) on public.immo_biens to authenticated;

create or replace function public.immo_effacer_secret() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  delete from vault.secrets where id = old.secret_id;
  return old;
end $$;
drop trigger if exists immo_effacer_secret on public.immo_recherches;
create trigger immo_effacer_secret after delete on public.immo_recherches
  for each row execute function public.immo_effacer_secret();

-- Changer de commune ou élargir demande de tout relire (les favoris restent). Resserrer ne coûte rien : l'appli filtre.
create or replace function public.immo_regler(p_ville text, p_lat double precision, p_lon double precision, p_rayon int, p_prix_max int)
  returns boolean language plpgsql security definer set search_path = '' as $$
declare
  moi uuid := (select auth.uid());
  r public.immo_recherches;
  relire boolean;
begin
  if moi is null then raise exception 'Session nécessaire' using errcode = '42501'; end if;
  select * into r from public.immo_recherches where user_id = moi for update;
  if not found then raise exception 'Clé pas encore reliée' using errcode = 'P0002'; end if;
  relire := r.lat <> p_lat or r.lon <> p_lon or p_rayon > r.rayon or p_prix_max > r.prix_max;
  update public.immo_recherches set ville = p_ville, lat = p_lat, lon = p_lon, rayon = p_rayon, prix_max = p_prix_max where user_id = moi;
  if relire then
    update public.immo_recherches
       set version = version + 1, essai_le = null, lu_le = null, depuis = null, total = null, erreur = null where user_id = moi;
    delete from public.immo_biens where user_id = moi and avis is null;
  end if;
  return relire;
end $$;

-- Retirer la clé garde les annonces déjà trouvées et la date de lecture.
create or replace function public.immo_delier() returns void
  language plpgsql security definer set search_path = '' as $$
begin
  delete from vault.secrets s using public.immo_recherches r where r.user_id = (select auth.uid()) and s.id = r.secret_id;
  update public.immo_recherches set secret_id = null where user_id = (select auth.uid());
end $$;

create or replace function public.immo_reliee() returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.immo_recherches where user_id = (select auth.uid()) and secret_id is not null)
$$;

-- Pour l'Edge Function seulement ------------------------------------------------------------------
create or replace function public.immo_ranger_cle(p_user uuid, p_cle text) returns void
  language plpgsql security definer set search_path = '' as $$
declare
  sid uuid;
  nom text := 'immo:' || p_user;
begin
  insert into public.immo_recherches (user_id) values (p_user) on conflict do nothing;
  select secret_id into sid from public.immo_recherches where user_id = p_user for update;
  if sid is null then
    sid := vault.create_secret(p_cle, nom, 'Clé Fluximmo de Nido Immo');
  else
    perform vault.update_secret(sid, p_cle, nom, 'Clé Fluximmo de Nido Immo');
  end if;
  update public.immo_recherches set secret_id = sid, essai_le = null, erreur = null where user_id = p_user;
end $$;

-- Réserve la recherche (une seule à la fois, car chaque annonce lue compte dans le quota). Rien = pas le moment.
create or replace function public.immo_commencer(p_user uuid, p_force boolean)
  returns table (cle text, version int, lat double precision, lon double precision, rayon int, prix_max int, depuis timestamptz)
  language sql security definer set search_path = '' as $$
  with r as (
    update public.immo_recherches x set essai_le = now()
     where x.user_id = p_user and x.secret_id is not null
       and (x.essai_le is null or x.essai_le < now() - interval '10 minutes')
       and (p_force or x.lu_le is null or x.lu_le < now() - interval '20 hours')
    returning x.*
  )
  select d.decrypted_secret, r.version, r.lat, r.lon, r.rayon, r.prix_max, r.depuis
  from r join vault.decrypted_secrets d on d.id = r.secret_id
$$;

create or replace function public.immo_ajouter(p_user uuid, p_version int, p_biens jsonb) returns void
  language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.immo_recherches where user_id = p_user and version = p_version for share;
  if not found then return; end if;
  insert into public.immo_biens as b (user_id, id, bien)
  select p_user, e ->> 'id', e from jsonb_array_elements(p_biens) e
  on conflict (user_id, id) do update set bien = excluded.bien, lu_le = now();
end $$;

-- p_ok : la lecture compte (la prochaine ne prendra que le nouveau). Sinon on garde le point de départ.
create or replace function public.immo_finir(p_user uuid, p_version int, p_ok boolean, p_debut timestamptz, p_total int, p_erreur text)
  returns void language sql security definer set search_path = '' as $$
  update public.immo_recherches
     set lu_le = case when p_ok then now() else lu_le end,
         depuis = case when p_ok then p_debut else depuis end,
         total = coalesce(p_total, total), erreur = p_erreur
   where user_id = p_user and version = p_version
$$;

create or replace function public.immo_prix_manquants(p_user uuid) returns table (insee text)
  language sql stable security definer set search_path = '' as $$
  select distinct b.bien ->> 'insee' from public.immo_biens b
   where b.user_id = p_user and b.bien ->> 'insee' ~ '^[0-9AB]{5}$'
     and not exists (select 1 from public.immo_prix p where p.insee = b.bien ->> 'insee' and p.lu_le > now() - interval '90 days')
$$;

create or replace function public.immo_noter_prix(p_insee text, p_mediane int, p_ventes int) returns void
  language sql security definer set search_path = '' as $$
  insert into public.immo_prix (insee, mediane, ventes) values (p_insee, p_mediane, p_ventes)
  on conflict (insee) do update set mediane = excluded.mediane, ventes = excluded.ventes, lu_le = now()
$$;

revoke all on function public.immo_effacer_secret() from public, anon, authenticated;
revoke all on function public.immo_regler(text, double precision, double precision, int, int) from public, anon;
revoke all on function public.immo_delier() from public, anon;
revoke all on function public.immo_reliee() from public, anon;
revoke all on function public.immo_ranger_cle(uuid, text) from public, anon, authenticated;
revoke all on function public.immo_commencer(uuid, boolean) from public, anon, authenticated;
revoke all on function public.immo_ajouter(uuid, int, jsonb) from public, anon, authenticated;
revoke all on function public.immo_finir(uuid, int, boolean, timestamptz, int, text) from public, anon, authenticated;
revoke all on function public.immo_prix_manquants(uuid) from public, anon, authenticated;
revoke all on function public.immo_noter_prix(text, int, int) from public, anon, authenticated;
grant execute on function public.immo_regler(text, double precision, double precision, int, int) to authenticated;
grant execute on function public.immo_delier() to authenticated;
grant execute on function public.immo_reliee() to authenticated;
grant execute on function public.immo_ranger_cle(uuid, text) to service_role;
grant execute on function public.immo_commencer(uuid, boolean) to service_role;
grant execute on function public.immo_ajouter(uuid, int, jsonb) to service_role;
grant execute on function public.immo_finir(uuid, int, boolean, timestamptz, int, text) to service_role;
grant execute on function public.immo_prix_manquants(uuid) to service_role;
grant execute on function public.immo_noter_prix(text, int, int) to service_role;

-- L'appli dans le catalogue du portail. Cachée tant que son site n'est pas en ligne : l'activer ensuite dans Admin › Applis.
insert into public.portail_apps (id, nom, atelier, description, adresse, icone, couleur, couleur_claire, miniature, categorie, ordre, actif) values
 ('immo', 'Nido Immo', 'Maison', 'Les maisons à rénover les moins chères autour de chez toi.',
  '/immo/', '🏚️', '#a8452c', '#fbe9e3', '/miniatures/immo.svg', 'maison', 64, false)
on conflict (id) do nothing;
