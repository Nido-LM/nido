-- Homy : la catégorie choisie à la main pour une dépense lue sur le compte commun (Nido Banque).
-- On ne garde que le numéro de l'opération, tiré au hasard par Nido Banque : ni montant, ni date, ni commerçant.
-- categorie_id vide : ne pas compter cette dépense. seule : le choix ne vaut pas pour les autres du même commerçant.

create table public.homy_classements (
  foyer_id uuid not null references public.homy_foyers (id) on delete cascade,
  operation text not null check (length(operation) between 1 and 80),
  categorie_id uuid,
  seule boolean not null default false,
  primary key (foyer_id, operation),
  -- La catégorie appartient forcément au même foyer. Catégorie effacée : la dépense redevient « à classer ».
  foreign key (foyer_id, categorie_id) references public.homy_categories (foyer_id, id) on delete cascade
);
create index homy_classements_categorie on public.homy_classements (foyer_id, categorie_id);

alter table public.homy_classements enable row level security;
revoke all on public.homy_classements from public, anon, authenticated;
grant select, insert, update, delete on public.homy_classements to authenticated;

create policy "classements lisibles" on public.homy_classements for select to authenticated
  using (public.homy_peut(foyer_id));
create policy "classements ajoutés" on public.homy_classements for insert to authenticated
  with check (public.homy_peut(foyer_id, 'ecriture'));
create policy "classements modifiés" on public.homy_classements for update to authenticated
  using (public.homy_peut(foyer_id, 'ecriture')) with check (public.homy_peut(foyer_id, 'ecriture'));
create policy "classements supprimés" on public.homy_classements for delete to authenticated
  using (public.homy_peut(foyer_id, 'ecriture'));
