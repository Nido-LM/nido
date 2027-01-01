-- Homy : charges tous les 3 mois, répartition de qui paye quoi, et budgets propres à chaque année.

-- 1. Une charge fixe peut tomber tous les 3 mois (comptée 1/3 par mois).
alter table public.homy_categories drop constraint homy_categories_periodicite_check;
alter table public.homy_categories add constraint homy_categories_periodicite_check
  check (periodicite in ('mensuel', 'trimestriel', 'annuel'));

-- 2. Qui paye une catégorie commune : { "<user_id>": pourcentage }, total 100. null = à parts égales.
create or replace function public.homy_parts_valides(p jsonb) returns boolean
  language sql immutable set search_path = '' as $$
  select case
    when p is null then true
    when jsonb_typeof(p) <> 'object' then false
    when exists (select 1 from jsonb_each(p) e where e.key !~ '^[0-9a-f-]{36}$' or jsonb_typeof(e.value) <> 'number') then false
    else (select coalesce(sum(e.value::numeric), 0) = 100 and min(e.value::numeric) >= 0 from jsonb_each(p) e)
  end
$$;
revoke all on function public.homy_parts_valides(jsonb) from public, anon;
grant execute on function public.homy_parts_valides(jsonb) to authenticated;

alter table public.homy_categories add column parts jsonb
  check (public.homy_parts_valides(parts)) check (parts is null or portee = 'commun');
-- Date d'archivage : la catégorie reste dans l'historique jusqu'à cette année-là.
alter table public.homy_categories add column archivee_le date;
grant update (parts, archivee_le) on public.homy_categories to authenticated;

-- 3. Budget d'une catégorie à partir d'une année : montant, fréquence et répartition. Il vaut jusqu'à la ligne d'une
--    année suivante ; avant la première ligne, ce sont les valeurs de homy_categories. L'appli n'écrit jamais dans
--    une année passée : c'est l'historique.
create table public.homy_budgets (
  foyer_id uuid not null,
  categorie_id uuid not null,
  annee smallint not null check (annee between 2020 and 2100),
  montant numeric(10, 2) not null check (montant >= 0 and montant < 1000000),
  periodicite text not null check (periodicite in ('mensuel', 'trimestriel', 'annuel')),
  parts jsonb check (public.homy_parts_valides(parts)),
  user_id uuid default auth.uid() references auth.users (id) on delete set null,  -- qui l'a saisi
  cree_le timestamptz not null default now(),
  primary key (categorie_id, annee),
  foreign key (foyer_id, categorie_id) references public.homy_categories (foyer_id, id) on delete cascade
);
create index homy_budgets_foyer on public.homy_budgets (foyer_id, annee);

alter table public.homy_budgets enable row level security;
revoke all on public.homy_budgets from anon, authenticated;
grant select, insert, delete on public.homy_budgets to authenticated;
-- L'upsert de l'API réécrit toutes les colonnes envoyées, clés comprises : il lui faut ce droit sur chacune.
-- Les règles ci-dessous et la clé étrangère empêchent toujours de passer dans un autre foyer.
grant update (foyer_id, categorie_id, annee, montant, periodicite, parts) on public.homy_budgets to authenticated;

create policy "budgets lisibles" on public.homy_budgets for select to authenticated
  using (public.homy_peut(foyer_id));
create policy "budgets ajoutés" on public.homy_budgets for insert to authenticated
  with check (user_id = (select auth.uid()) and public.homy_peut(foyer_id, 'ecriture'));
create policy "budgets modifiés" on public.homy_budgets for update to authenticated
  using (public.homy_peut(foyer_id, 'ecriture')) with check (public.homy_peut(foyer_id, 'ecriture'));
create policy "budgets supprimés" on public.homy_budgets for delete to authenticated
  using (public.homy_peut(foyer_id, 'ecriture'));

-- 4. Correction : même droit manquant sur les vrais montants, dont l'enregistrement était refusé.
grant update (foyer_id, categorie_id, mois) on public.homy_reels to authenticated;
