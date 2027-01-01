-- Nido Transports : les lignes que chacun prend, et les réponses d'Île-de-France Mobilités gardées quelques minutes.

-- Choisies une fois. lignes : [{ id, code, mode, couleur, encre }]. trajet : { ligne, de: { id, nom, ville }, vers: { id, nom, ville } }.
create table if not exists public.transports_reglages (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  lignes  jsonb not null check (jsonb_typeof(lignes) = 'array' and jsonb_array_length(lignes) between 1 and 8 and pg_column_size(lignes) < 4000),
  trajet  jsonb check (jsonb_typeof(trajet) = 'object' and pg_column_size(trajet) < 2000),
  maj_le  timestamptz not null default now()
);
alter table public.transports_reglages enable row level security;
drop policy if exists "ses lignes" on public.transports_reglages;
create policy "ses lignes" on public.transports_reglages for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.transports_reglages from anon, authenticated;
grant select, insert, update, delete on public.transports_reglages to authenticated;

-- Commun à tous, pour rester dans les quotas gratuits. Aucune donnée personnelle ; lu et écrit par transports-relais seulement.
create table if not exists public.transports_cache (
  cle    text primary key check (length(cle) < 100),
  valeur jsonb not null,
  lu_le  timestamptz not null default now()
);
alter table public.transports_cache enable row level security;
revoke all on public.transports_cache from anon, authenticated;
grant select, insert, update, delete on public.transports_cache to service_role;

-- L'appli dans le catalogue du portail. Cachée tant qu'elle n'est pas en ligne : l'activer ensuite dans Admin › Applis.
insert into public.portail_apps (id, nom, atelier, description, adresse, icone, couleur, couleur_claire, miniature, categorie, ordre, actif) values
 ('transports', 'Nido Transports', 'Maison', 'Tes lignes marchent ? Et le prochain train pour Paris.',
  '/transports/', '🚆', '#0f766e', '#dcf3f0', '/miniatures/transports.svg', 'maison', 65, false)
on conflict (id) do nothing;
