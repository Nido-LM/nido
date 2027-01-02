-- Homy : la catégorie choisie à la main pour une dépense lue sur le compte commun (Nido Banque).
-- On ne garde que le numéro de l'opération, tiré au hasard par Nido Banque : ni montant, ni date, ni commerçant.
-- categorie_id vide : ne pas compter cette dépense. sous : pour les comptes d'une personne, la sous-catégorie du suivi
-- (apps/homy/src/lib/rubriques.ts, ou homy_rubriques). Tout le foyer peut lire ces choix, comme le reste du budget. seule : le choix ne vaut pas pour les dépenses identiques et similaires.

create table public.homy_classements (
  foyer_id uuid not null references public.homy_foyers (id) on delete cascade,
  operation text not null check (length(operation) between 1 and 80),
  categorie_id uuid,
  seule boolean not null default false,
  sous text check (length(sous) between 1 and 80),
  check (sous is null or categorie_id is null),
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

-- Les catégories du camembert créées par le foyer en rangeant une dépense, en plus de celles de l'appli (apps/homy/src/themes.ts).
-- homy_categories.theme contient leur id : des lettres et _, comme les thèmes de l'appli ; p_ évite de confondre les deux.
create table public.homy_themes (
  foyer_id uuid not null references public.homy_foyers (id) on delete cascade,
  id text not null check (id ~ '^p_[a-z]{8,18}$'),
  nom text not null check (length(trim(nom)) between 1 and 40),
  icone text not null default 'tag' check (icone ~ '^[a-z0-9-]{1,30}$'),
  teinte text not null default 'autres' check (teinte ~ '^[a-z]{2,20}$'),
  cree_le timestamptz not null default now(),
  primary key (foyer_id, id)
);

alter table public.homy_themes enable row level security;
revoke all on public.homy_themes from public, anon, authenticated;
grant select, insert, delete on public.homy_themes to authenticated;
grant update (nom, icone, teinte) on public.homy_themes to authenticated;

create policy "thèmes lisibles" on public.homy_themes for select to authenticated
  using (public.homy_peut(foyer_id));
create policy "thèmes ajoutés" on public.homy_themes for insert to authenticated
  with check (public.homy_peut(foyer_id, 'ecriture'));
create policy "thèmes modifiés" on public.homy_themes for update to authenticated
  using (public.homy_peut(foyer_id, 'ecriture')) with check (public.homy_peut(foyer_id, 'ecriture'));
create policy "thèmes supprimés" on public.homy_themes for delete to authenticated
  using (public.homy_peut(foyer_id, 'ecriture'));

-- Les catégories et sous-catégories du suivi des comptes créées par le foyer, en plus de celles de l'appli.
-- parent : la catégorie d'une sous-catégorie (id de l'appli ou de cette table) ; vide : c'est une catégorie.
create table public.homy_rubriques (
  foyer_id uuid not null references public.homy_foyers (id) on delete cascade,
  id uuid not null,
  parent text check (length(parent) between 1 and 40),
  nom text not null check (length(trim(nom)) between 1 and 40),
  icone text not null default 'tag' check (icone ~ '^[a-z0-9-]{1,30}$'),
  teinte text not null default 'autres' check (teinte ~ '^[a-z]{2,20}$'),
  entree boolean not null default false,
  cree_le timestamptz not null default now(),
  primary key (foyer_id, id)
);

alter table public.homy_rubriques enable row level security;
revoke all on public.homy_rubriques from public, anon, authenticated;
grant select, insert, delete on public.homy_rubriques to authenticated;
grant update (nom, icone, teinte) on public.homy_rubriques to authenticated;

create policy "rubriques lisibles" on public.homy_rubriques for select to authenticated
  using (public.homy_peut(foyer_id));
create policy "rubriques ajoutées" on public.homy_rubriques for insert to authenticated
  with check (public.homy_peut(foyer_id, 'ecriture'));
create policy "rubriques modifiées" on public.homy_rubriques for update to authenticated
  using (public.homy_peut(foyer_id, 'ecriture')) with check (public.homy_peut(foyer_id, 'ecriture'));
create policy "rubriques supprimées" on public.homy_rubriques for delete to authenticated
  using (public.homy_peut(foyer_id, 'ecriture'));
