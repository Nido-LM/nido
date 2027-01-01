-- Nido Connect : une « liaison » par personne et par marque d'appareils (LIFX, Daikin, hOn).
--
-- Les accès (jeton LIFX, jetons Daikin, compte hOn) sont dans Vault. Un navigateur ne voit que « telle marque est
-- reliée » ; seule l'Edge Function connect-relais (service_role) lit les accès et parle aux marques.

create table if not exists public.connect_liaisons (
  user_id    uuid not null references auth.users (id) on delete cascade,
  marque     text not null check (marque in ('lifx', 'daikin', 'hon')),
  -- 'attente' = connexion Daikin commencée ; 'a_refaire' = la marque refuse l'accès rangé.
  etat       text not null default 'ok' check (etat in ('attente', 'ok', 'a_refaire')),
  secret_id  uuid not null,
  -- Dernière lecture des appareils : évite d'interroger les marques trop souvent (Daikin : 200 demandes par jour).
  appareils  jsonb not null default '[]' check (jsonb_typeof(appareils) = 'array' and pg_column_size(appareils) < 200000),
  lu_le      timestamptz,
  cree_le    timestamptz not null default now(),
  primary key (user_id, marque)
);

alter table public.connect_liaisons enable row level security;
drop policy if exists "liaisons lisibles" on public.connect_liaisons;
create policy "liaisons lisibles" on public.connect_liaisons for select to authenticated
  using (user_id = (select auth.uid()));

-- Lecture seule, sans la référence du secret. Toute écriture passe par les fonctions ci-dessous.
revoke all on public.connect_liaisons from anon, authenticated;
grant select (user_id, marque, etat, appareils, lu_le, cree_le) on public.connect_liaisons to authenticated;

-- Liaison supprimée (par la personne ou avec son compte) : l'accès rangé dans Vault part aussi.
create or replace function public.connect_effacer_secret() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  delete from vault.secrets where id = old.secret_id;
  return old;
end $$;
drop trigger if exists connect_effacer_secret on public.connect_liaisons;
create trigger connect_effacer_secret after delete on public.connect_liaisons
  for each row execute function public.connect_effacer_secret();

create or replace function public.connect_delier(p_marque text) returns void
  language sql security definer set search_path = '' as $$
  delete from public.connect_liaisons where user_id = (select auth.uid()) and marque = p_marque
$$;

-- Pour l'Edge Function seulement ------------------------------------------------------------------
create or replace function public.connect_ranger(p_user uuid, p_marque text, p_etat text, p_secret text) returns void
  language plpgsql security definer set search_path = '' as $$
declare
  sid uuid;
  nom text := 'connect:' || p_user || ':' || p_marque;
begin
  select secret_id into sid from public.connect_liaisons where user_id = p_user and marque = p_marque for update;
  if sid is null then
    sid := vault.create_secret(p_secret, nom, 'Accès Nido Connect');
    insert into public.connect_liaisons (user_id, marque, etat, secret_id) values (p_user, p_marque, p_etat, sid);
  else
    perform vault.update_secret(sid, p_secret, nom, 'Accès Nido Connect');
    update public.connect_liaisons set etat = p_etat where user_id = p_user and marque = p_marque;
  end if;
end $$;

create or replace function public.connect_acces(p_user uuid, p_marque text)
  returns table (etat text, secret text, appareils jsonb, lu_le timestamptz)
  language sql stable security definer set search_path = '' as $$
  select l.etat, d.decrypted_secret, l.appareils, l.lu_le
  from public.connect_liaisons l join vault.decrypted_secrets d on d.id = l.secret_id
  where l.user_id = p_user and l.marque = p_marque
$$;

-- p_lu : vrai = lecture chez la marque (la date avance) ; faux = seulement l'effet d'une commande.
create or replace function public.connect_noter(p_user uuid, p_marque text, p_etat text, p_appareils jsonb default null, p_lu boolean default false)
  returns void language sql security definer set search_path = '' as $$
  update public.connect_liaisons
     set etat = p_etat, appareils = coalesce(p_appareils, appareils), lu_le = case when p_lu then now() else lu_le end
   where user_id = p_user and marque = p_marque
$$;

revoke all on function public.connect_effacer_secret() from public, anon, authenticated;
revoke all on function public.connect_delier(text) from public, anon;
revoke all on function public.connect_ranger(uuid, text, text, text) from public, anon, authenticated;
revoke all on function public.connect_acces(uuid, text) from public, anon, authenticated;
revoke all on function public.connect_noter(uuid, text, text, jsonb, boolean) from public, anon, authenticated;
grant execute on function public.connect_delier(text) to authenticated;
grant execute on function public.connect_ranger(uuid, text, text, text) to service_role;
grant execute on function public.connect_acces(uuid, text) to service_role;
grant execute on function public.connect_noter(uuid, text, text, jsonb, boolean) to service_role;

-- L'appli dans le catalogue du portail. Cachée tant que son site n'est pas en ligne : l'activer ensuite dans Admin › Applis.
insert into public.portail_apps (id, nom, atelier, description, adresse, icone, couleur, couleur_claire, miniature, categorie, ordre, actif) values
 ('connect', 'Nido Connect', 'Maison', 'Lampes, clims et machines à laver, au même endroit.',
  '/connect/', '💡', '#b45309', '#fdf0dc', '/miniatures/connect.svg', 'maison', 62, false)
on conflict (id) do nothing;
