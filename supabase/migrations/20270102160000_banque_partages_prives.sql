-- Nido Banque : un compte personnel partagé avec Homy n'est lisible que par sa propriétaire ou son propriétaire (demande de Léa, 2 janvier 2027).
-- Les comptes du coffre commun (user_id vide) restent lisibles par tous ses membres. Le code de partage est le même pour tout le foyer :
-- c'est donc cette règle, sur le serveur, qui sépare les comptes personnels. Écrire et effacer ne changent pas.
drop policy if exists "partage lisible" on public.banque_partages;
create policy "partage lisible" on public.banque_partages for select to authenticated
  using (public.banque_partage_lisible(commun_id) and (user_id is null or user_id = (select auth.uid())));
