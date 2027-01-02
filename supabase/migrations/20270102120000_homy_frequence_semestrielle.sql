-- Homy : une dépense peut aussi tomber tous les 6 mois (comptée 1/6 par mois).
alter table public.homy_categories drop constraint homy_categories_periodicite_check;
alter table public.homy_categories add constraint homy_categories_periodicite_check
  check (periodicite in ('mensuel', 'trimestriel', 'semestriel', 'annuel'));
alter table public.homy_budgets drop constraint homy_budgets_periodicite_check;
alter table public.homy_budgets add constraint homy_budgets_periodicite_check
  check (periodicite in ('mensuel', 'trimestriel', 'semestriel', 'annuel'));
