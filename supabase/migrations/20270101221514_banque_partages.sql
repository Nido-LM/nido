-- Nido Banque : la copie que Homy peut lire. Seulement les comptes choisis, chiffrés par une clé à part que le serveur n'a pas
-- (voir docs/banque/homy.md). Le « foyer » est le coffre commun : ses membres lisent, et chacun n'écrit que ses comptes.
--
-- Lire ne demande pas la double authentification : Homy ne l'a pas, et ces lignes sont illisibles sans la clé.
-- Écrire et effacer la demandent, comme tout le reste de Nido Banque.

create table if not exists public.banque_partages (
  commun_id uuid not null references public.banque_communs (id) on delete cascade,
  id        uuid not null,
  user_id   uuid references auth.users (id) on delete cascade,  -- null : compte du coffre commun
  donnees   text not null check (char_length(donnees) <= 4000000 and donnees ~ '^[A-Za-z0-9+/]+={0,2}$'),
  maj       timestamptz not null default now(),
  primary key (commun_id, id)
);
create index if not exists banque_partages_user on public.banque_partages (user_id);

alter table public.banque_partages enable row level security;
revoke all on public.banque_partages from public, anon, authenticated;
grant select, insert, update, delete on public.banque_partages to authenticated;

-- Membre du coffre commun, quel que soit le niveau de connexion.
create or replace function public.banque_partage_lisible(p_commun uuid) returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.banque_communs_membres m where m.commun_id = p_commun and m.user_id = auth.uid());
$$;
revoke all on function public.banque_partage_lisible(uuid) from public, anon;
grant execute on function public.banque_partage_lisible(uuid) to authenticated;

drop policy if exists "partage lisible" on public.banque_partages;
create policy "partage lisible" on public.banque_partages for select to authenticated
  using (public.banque_partage_lisible(commun_id));
drop policy if exists "partage ajouté" on public.banque_partages;
create policy "partage ajouté" on public.banque_partages for insert to authenticated
  with check (public.banque_commun_membre(commun_id) and (user_id is null or user_id = (select auth.uid())));
drop policy if exists "partage modifié" on public.banque_partages;
create policy "partage modifié" on public.banque_partages for update to authenticated
  using (public.banque_commun_membre(commun_id) and (user_id is null or user_id = (select auth.uid())))
  with check (public.banque_commun_membre(commun_id) and (user_id is null or user_id = (select auth.uid())));
drop policy if exists "partage retiré" on public.banque_partages;
create policy "partage retiré" on public.banque_partages for delete to authenticated
  using (public.banque_commun_membre(commun_id) and (user_id is null or user_id = (select auth.uid())));

-- L'heure est celle du serveur ; 2000 morceaux au plus (un par compte et par mois).
create or replace function public.banque_partages_avant() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  new.maj := clock_timestamp();
  if tg_op = 'INSERT' and (select count(*) from public.banque_partages where commun_id = new.commun_id) >= 2000 then
    raise exception 'partage plein (2000 morceaux)';
  end if;
  return new;
end $$;
revoke all on function public.banque_partages_avant() from public, anon, authenticated;
drop trigger if exists banque_partages_avant on public.banque_partages;
create trigger banque_partages_avant before insert or update on public.banque_partages
  for each row execute function public.banque_partages_avant();

-- Quitter le coffre commun retire aussi ses comptes du partage, même si l'appli n'a pas pu le faire.
create or replace function public.banque_partages_depart() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  delete from public.banque_partages where commun_id = old.commun_id and user_id = old.user_id;
  return null;
end $$;
revoke all on function public.banque_partages_depart() from public, anon, authenticated;
drop trigger if exists banque_partages_depart on public.banque_communs_membres;
create trigger banque_partages_depart after delete on public.banque_communs_membres
  for each row execute function public.banque_partages_depart();
