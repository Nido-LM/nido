-- Homy : ne redonner le code du partage qu'une fois, même avec plusieurs appareils (demande de Léa, 2 janvier 2027).
-- reliure : le code du partage, chiffré sur l'appareil par un secret que seule la clé d'accès (Face ID, Touch ID) de la personne peut rendre.
-- Le serveur ne peut pas l'ouvrir, et personne d'autre ne peut lire la ligne.
create table public.homy_reliures (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  reliure text not null check (length(reliure) between 2 and 4000)
);
alter table public.homy_reliures enable row level security;
revoke all on public.homy_reliures from public, anon, authenticated;
grant select, insert, update, delete on public.homy_reliures to authenticated;
create policy "reliure à soi" on public.homy_reliures for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
