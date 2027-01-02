-- Tests du partage de Nido Banque avec Homy : le compte commun est lu par les membres du coffre commun, un compte personnel par sa seule personne.
-- Comptes propres à ce fichier : simon, lucie et ugo (étranger).
\set ON_ERROR_STOP on
insert into test.personnes values ('simon', '00000000-0000-0000-0000-000000bd0001'),
  ('lucie', '00000000-0000-0000-0000-000000bd0002'), ('ugo', '00000000-0000-0000-0000-000000bd0003');
insert into auth.users (id, email) select id, nom || '@exemple.test' from test.personnes where nom in ('simon', 'lucie', 'ugo');
select '00000000-0000-0000-0000-00000000d0c1' as commun, '00000000-0000-0000-0000-00000000d0b1' as a, '00000000-0000-0000-0000-00000000d0b2' as b, '00000000-0000-0000-0000-00000000d0b3' as c \gset

select test.en_tant_que('simon', 'aal2');
select public.banque_commun_creer(:'commun');
select public.banque_commun_inviter(:'commun', encode(sha256('partage-1'), 'hex'), '{}') is not null as i \gset
insert into public.banque_partages (commun_id, id, user_id, donnees) values (:'commun', :'a', test.id('simon'), 'QUJD'), (:'commun', :'c', null, 'QUJD');
-- Même requête que l'upsert de l'API.
insert into public.banque_partages (commun_id, id, user_id, donnees) values (:'commun', :'a', test.id('simon'), 'REVG')
  on conflict (commun_id, id) do update set commun_id = excluded.commun_id, id = excluded.id, user_id = excluded.user_id, donnees = excluded.donnees;
select test.egal((select donnees from public.banque_partages where id = :'a'), 'REVG', 'partage mis à jour');
select test.refuse(format($$insert into public.banque_partages (commun_id, id, user_id, donnees) values (%L, gen_random_uuid(), %L, 'QUJD')$$, :'commun', test.id('lucie')), 'partager au nom d''un autre');
select test.refuse(format($$insert into public.banque_partages (commun_id, id, donnees) values (%L, gen_random_uuid(), '{"solde":1}')$$, :'commun'), 'du texte en clair est refusé');
reset role;

select test.en_tant_que('lucie', 'aal2');
select public.banque_commun_rejoindre('partage-1') is not null as r \gset
insert into public.banque_partages (commun_id, id, user_id, donnees) values (:'commun', :'b', test.id('lucie'), 'QUJD');
select test.egal(test.lignes(format($$update public.banque_partages set donnees = 'QUJD' where id = %L$$, :'a')), 0, 'modifier le compte de l''autre');
select test.egal(test.lignes(format($$delete from public.banque_partages where id = %L$$, :'a')), 0, 'retirer le compte de l''autre');
select test.egal(test.lignes(format($$update public.banque_partages set donnees = 'REVG' where id = %L$$, :'c')), 1, 'le compte commun se modifie à deux');
select test.refuse(format($$update public.banque_partages set user_id = %L where id = %L$$, test.id('simon'), :'b'), 'donner son compte à l''autre');
reset role;

-- Homy : session simple, lecture seule.
select test.en_tant_que('lucie');
select test.egal((select string_agg(id::text, ',' order by id) from public.banque_partages), :'b' || ',' || :'c', 'aal1 : lucie lit son compte et le commun, pas celui de simon');
select test.egal((select count(*) from public.banque_partages where user_id = test.id('simon')), 0::bigint, 'aal1 : rien ne dit que simon partage un compte');
select test.egal(test.lignes('delete from public.banque_partages'), 0, 'aal1 : rien à effacer');
select test.refuse(format($$insert into public.banque_partages (commun_id, id, donnees) values (%L, gen_random_uuid(), 'QUJD')$$, :'commun'), 'aal1 : écrire');
reset role;
select test.en_tant_que('simon');
select test.egal((select string_agg(id::text, ',' order by id) from public.banque_partages), :'a' || ',' || :'c', 'aal1 : simon lit son compte et le commun, pas celui de lucie');
reset role;
select test.en_tant_que('ugo', 'aal2');
select test.egal((select count(*) from public.banque_partages), 0::bigint, 'hors du foyer : rien');
select test.refuse(format($$insert into public.banque_partages (commun_id, id, user_id, donnees) values (%L, gen_random_uuid(), %L, 'QUJD')$$, :'commun', test.id('ugo')), 'hors du foyer : écrire');
reset role;
select test.en_tant_que('max', 'aal2');
select test.egal((select count(*) from public.banque_partages), 0::bigint, 'administrateur : rien');
reset role;
select test.en_tant_que(null);
select test.refuse('select count(*) from public.banque_partages', 'anonyme : aucun accès');
reset role;

-- Départ : ses comptes partent avec la personne, les autres restent.
select test.en_tant_que('lucie', 'aal2');
select public.banque_commun_quitter(:'commun');
select test.egal((select count(*) from public.banque_partages), 0::bigint, 'partie : ne lit plus rien');
reset role;
select test.egal((select count(*) from public.banque_partages), 2::bigint, 'partie : ses comptes sont retirés, pas les autres');
delete from auth.users where id = test.id('simon');
select test.egal((select count(*) from public.banque_partages), 0::bigint, 'dernier membre supprimé : partage effacé');
delete from auth.users where id in (test.id('lucie'), test.id('ugo'));

\echo Tous les tests du partage bancaire sont passés.
