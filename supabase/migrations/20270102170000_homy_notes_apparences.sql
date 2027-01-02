-- Homy : une note sur une opération lue dans Nido Banque, et l'apparence des catégories choisie dans les réglages (demande de Léa, 2 janvier 2027).
-- qui : « commun » pour ce que voit tout le foyer ; sinon l'identifiant de la personne, seule à lire et à modifier la ligne.

-- La note est écrite par la personne. On garde avec elle le numéro de l'opération, jamais son montant, sa date ni son commerçant.
create table public.homy_notes (
  foyer_id uuid not null references public.homy_foyers (id) on delete cascade,
  qui text not null default 'commun' check (qui = 'commun' or qui ~ '^[0-9a-f-]{36}$'),
  operation text not null check (length(operation) between 1 and 80),
  texte text not null check (length(trim(texte)) between 1 and 300),
  primary key (foyer_id, qui, operation)
);

-- cible : l'id d'une catégorie ou d'une sous-catégorie (apps/homy/src/themes.ts, src/lib/rubriques.ts, homy_themes ou homy_rubriques).
-- Sans ligne, la catégorie garde l'apparence de départ. teinte vide : une sous-catégorie, qui suit sa catégorie.
create table public.homy_apparences (
  foyer_id uuid not null references public.homy_foyers (id) on delete cascade,
  qui text not null default 'commun' check (qui = 'commun' or qui ~ '^[0-9a-f-]{36}$'),
  cible text not null check (length(cible) between 1 and 80),
  nom text not null check (length(trim(nom)) between 1 and 40),
  icone text not null check (icone ~ '^[a-z0-9-]{1,30}$'),
  teinte text check (teinte ~ '^[a-z]{2,20}$'),
  primary key (foyer_id, qui, cible)
);

alter table public.homy_notes enable row level security;
alter table public.homy_apparences enable row level security;
revoke all on public.homy_notes, public.homy_apparences from public, anon, authenticated;
grant select, insert, update, delete on public.homy_notes, public.homy_apparences to authenticated;

create policy "notes lisibles" on public.homy_notes for select to authenticated
  using (public.homy_peut(foyer_id) and qui in ('commun', (select auth.uid())::text));
create policy "notes ajoutées" on public.homy_notes for insert to authenticated
  with check (public.homy_peut(foyer_id, 'ecriture') and qui in ('commun', (select auth.uid())::text));
create policy "notes modifiées" on public.homy_notes for update to authenticated
  using (public.homy_peut(foyer_id, 'ecriture') and qui in ('commun', (select auth.uid())::text))
  with check (public.homy_peut(foyer_id, 'ecriture') and qui in ('commun', (select auth.uid())::text));
create policy "notes supprimées" on public.homy_notes for delete to authenticated
  using (public.homy_peut(foyer_id, 'ecriture') and qui in ('commun', (select auth.uid())::text));

create policy "apparences lisibles" on public.homy_apparences for select to authenticated
  using (public.homy_peut(foyer_id) and qui in ('commun', (select auth.uid())::text));
create policy "apparences ajoutées" on public.homy_apparences for insert to authenticated
  with check (public.homy_peut(foyer_id, 'ecriture') and qui in ('commun', (select auth.uid())::text));
create policy "apparences modifiées" on public.homy_apparences for update to authenticated
  using (public.homy_peut(foyer_id, 'ecriture') and qui in ('commun', (select auth.uid())::text))
  with check (public.homy_peut(foyer_id, 'ecriture') and qui in ('commun', (select auth.uid())::text));
create policy "apparences supprimées" on public.homy_apparences for delete to authenticated
  using (public.homy_peut(foyer_id, 'ecriture') and qui in ('commun', (select auth.uid())::text));

-- Les entrées du compte commun se rangent aussi (salaire, virement…). Leur rangement commence par « commun: » : il est à tout le foyer.
create or replace function public.homy_classements_avant() returns trigger
  language plpgsql set search_path = '' as $$
begin
  new.personne := case when new.sous is null or new.sous like 'commun:%' then null else auth.uid() end;
  return new;
end $$;
