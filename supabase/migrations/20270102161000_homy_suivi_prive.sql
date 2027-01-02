-- Homy : dans un onglet perso, les rangements et les catégories créées ne sont lisibles que par la personne qui les a faits.
-- Le serveur note lui-même qui écrit. Les lignes d'avant cette migration n'ont pas de personne : elles restent lisibles par le foyer
-- jusqu'à ce que quelqu'un les modifie.
alter table public.homy_classements add column personne uuid references auth.users (id) on delete cascade;
alter table public.homy_rubriques add column personne uuid references auth.users (id) on delete cascade;
create index homy_classements_personne on public.homy_classements (personne);
create index homy_rubriques_personne on public.homy_rubriques (personne);

-- Compte commun (sous vide) : le rangement est à tout le foyer.
create function public.homy_classements_avant() returns trigger
  language plpgsql set search_path = '' as $$
begin
  new.personne := case when new.sous is null then null else auth.uid() end;
  return new;
end $$;
create trigger homy_classements_avant before insert or update on public.homy_classements
  for each row execute function public.homy_classements_avant();
create function public.homy_rubriques_avant() returns trigger
  language plpgsql set search_path = '' as $$
begin
  new.personne := auth.uid();
  return new;
end $$;
create trigger homy_rubriques_avant before insert or update on public.homy_rubriques
  for each row execute function public.homy_rubriques_avant();
revoke all on function public.homy_classements_avant(), public.homy_rubriques_avant() from public, anon, authenticated;

-- Restrictives : elles s'ajoutent aux règles du foyer, pour lire, modifier et supprimer.
create policy "classements perso privés" on public.homy_classements as restrictive for all to authenticated
  using (personne is null or personne = (select auth.uid()));
create policy "rubriques privées" on public.homy_rubriques as restrictive for all to authenticated
  using (personne is null or personne = (select auth.uid()));
