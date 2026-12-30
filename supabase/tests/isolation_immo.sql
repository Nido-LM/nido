-- Tests de Nido Immo : la clé ne sort jamais vers un navigateur, chacun ne voit que ses annonces, le quota est protégé.
\set ON_ERROR_STOP on

insert into test.personnes values
  ('ondine', '00000000-0000-0000-0000-0000000a8b01'), ('perle', '00000000-0000-0000-0000-0000000a8b02');
insert into auth.users (id, email) values (test.id('ondine'), 'ondine@exemple.test'), (test.id('perle'), 'perle@exemple.test');
select test.id('ondine') as ondine, test.id('perle') as perle \gset

select public.immo_ranger_cle(:'ondine', 'cle-1');
select public.immo_ranger_cle(:'ondine', 'cle-2');
select test.egal((select count(*) from vault.secrets where name like 'immo:%'), 1::bigint, 'une seule clé par personne');
select test.egal((select cle || ':' || rayon from public.immo_commencer(:'ondine', false)), 'cle-2:20', 'première recherche autour de Presles');
select test.egal((select count(*) from public.immo_commencer(:'ondine', true)), 0::bigint, 'pas deux recherches en même temps');
select public.immo_ajouter(:'ondine', 1, '[{"id":"a","prix":1,"insee":"95504"},{"id":"b","prix":2,"insee":"x"}]');
select public.immo_finir(:'ondine', 1, true, now(), 2, null);
update public.immo_recherches set essai_le = now() - interval '1 hour';
select test.egal((select count(*) from public.immo_commencer(:'ondine', false)), 0::bigint, 'une recherche automatique par jour');
select test.egal((select depuis is not null from public.immo_commencer(:'ondine', true)), true, 'ensuite, seulement les nouvelles');
select test.egal((select string_agg(insee, ',') from public.immo_prix_manquants(:'ondine')), '95504', 'communes sans prix');
select public.immo_noter_prix('95504', 2800, 40);
select test.egal((select count(*) from public.immo_prix_manquants(:'ondine')), 0::bigint, 'prix connu : plus à lire');

select test.en_tant_que('ondine');
select test.egal((select count(*) from public.immo_biens), 2::bigint, 'ondine voit ses annonces');
select test.egal((select mediane from public.immo_prix), 2800, 'prix des ventes lisibles');
select test.egal(public.immo_reliee(), true, 'ondine sait que sa clé est reliée');
select test.refuse($$select secret_id from public.immo_recherches$$, 'lire la référence du secret');
select test.refuse(format($$select * from public.immo_commencer(%L, true)$$, :'ondine'), 'lire sa clé depuis un navigateur');
select test.refuse(format($$select public.immo_ajouter(%L, 1, '[]')$$, :'ondine'), 'ajouter une annonce depuis un navigateur');
select test.refuse($$update public.immo_biens set bien = '{}'$$, 'modifier une annonce');
select test.refuse($$update public.immo_recherches set lu_le = null$$, 'contourner la limite d''une recherche par jour');
select test.refuse($$insert into public.immo_prix values ('95001', 1, 1)$$, 'inventer un prix');
update public.immo_biens set avis = 'favori' where id = 'a';
select test.egal(public.immo_regler('Presles', 49.1147, 2.2815, 10, 200000), false, 'resserrer ne relit rien');
select test.egal((select count(*) from public.immo_biens), 2::bigint, 'resserrer garde tout');
select test.egal(public.immo_regler('Presles', 49.1147, 2.2815, 30, 200000), true, 'élargir relit tout');
select test.egal((select string_agg(id, ',') from public.immo_biens), 'a', 'élargir garde les favoris');
reset role;
select public.immo_ajouter(:'ondine', 1, '[{"id":"c"}]');
select test.egal((select count(*) from public.immo_biens where user_id = :'ondine'), 1::bigint, 'une recherche dépassée n''écrit plus');
select public.immo_ajouter(:'ondine', 2, '[{"id":"a","prix":3}]');
select test.egal((select avis || (bien ->> 'prix') from public.immo_biens where user_id = :'ondine'), 'favori3', 'relire garde l''avis');

select test.en_tant_que('perle');
select test.egal((select count(*) from public.immo_biens) + (select count(*) from public.immo_recherches), 0::bigint, 'perle ne voit rien d''ondine');
update public.immo_biens set avis = 'masque';
select public.immo_delier();
reset role;
select test.egal((select avis from public.immo_biens where user_id = :'ondine'), 'favori', 'perle ne change pas l''avis d''ondine');
select test.egal((select count(*) from vault.secrets where name like 'immo:%'), 1::bigint, 'perle ne retire pas la clé d''ondine');

select test.en_tant_que(null);
select test.refuse($$select count(*) from public.immo_biens$$, 'anonyme : rien');
select test.refuse($$select public.immo_reliee()$$, 'anonyme : aucune fonction');
reset role;

select test.en_tant_que('ondine');
select public.immo_delier();
select test.egal(public.immo_reliee(), false, 'clé retirée');
select test.egal((select count(*) from public.immo_biens), 1::bigint, 'clé retirée : les annonces restent');
reset role;
select test.egal((select count(*) from vault.secrets where name like 'immo:%'), 0::bigint, 'clé retirée : effacée de Vault');
select public.immo_ranger_cle(:'ondine', 'cle-3');
delete from auth.users where id in (:'ondine', :'perle');
select test.egal((select count(*) from vault.secrets where name like 'immo:%'), 0::bigint, 'compte supprimé : clé effacée');

\echo Tous les tests de Nido Immo sont passés.
