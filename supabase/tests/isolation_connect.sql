-- Tests de Nido Connect : les accès aux marques ne sortent jamais vers un navigateur, et chacun ne voit que ses appareils.
\set ON_ERROR_STOP on

insert into test.personnes values
  ('mona', '00000000-0000-0000-0000-0000000a7a01'), ('nils', '00000000-0000-0000-0000-0000000a7a02');
insert into auth.users (id, email) values (test.id('mona'), 'mona@exemple.test'), (test.id('nils'), 'nils@exemple.test');
select test.id('mona') as mona, test.id('nils') as nils \gset

select public.connect_ranger(:'mona', 'lifx', 'ok', '{"jeton":"secret-lifx"}');
select public.connect_noter(:'mona', 'lifx', 'ok', '[{"id":"a"}]', true);
select public.connect_ranger(:'mona', 'lifx', 'ok', '{"jeton":"secret-2"}');
select test.egal((select secret from public.connect_acces(:'mona', 'lifx')), '{"jeton":"secret-2"}', 'le serveur lit le dernier accès');
select test.egal((select count(*) from vault.secrets where name like 'connect:%'), 1::bigint, 'un seul secret par marque');

-- La box TV se range comme une marque ; une marque inconnue est refusée.
select public.connect_ranger(:'mona', 'box', 'ok', '{"secret":"s"}');
delete from public.connect_liaisons where marque = 'box';
select test.egal((select count(*) from vault.secrets where name like '%:box'), 0::bigint, 'box retirée : son secret part aussi');
select test.refuse(format($$select public.connect_ranger(%L, 'autre', 'ok', 'x')$$, :'mona'), 'marque inconnue');

select test.en_tant_que('mona');
select test.egal((select appareils from public.connect_liaisons), '[{"id":"a"}]'::jsonb, 'mona voit ses appareils');
select test.refuse($$select secret_id from public.connect_liaisons$$, 'lire la référence du secret');
select test.refuse(format($$select * from public.connect_acces(%L, 'lifx')$$, :'mona'), 'lire son accès depuis un navigateur');
select test.refuse(format($$select public.connect_ranger(%L, 'lifx', 'ok', 'x')$$, :'mona'), 'ranger un accès depuis un navigateur');
select test.refuse(format($$select public.connect_noter(%L, 'lifx', 'ok', '[]')$$, :'mona'), 'changer l''état depuis un navigateur');
select test.refuse($$update public.connect_liaisons set etat = 'ok'$$, 'modifier la table directement');
select test.refuse($$delete from public.connect_liaisons$$, 'supprimer dans la table directement');
reset role;

select test.en_tant_que('nils');
select test.egal((select count(*) from public.connect_liaisons), 0::bigint, 'nils ne voit pas les appareils de mona');
select public.connect_delier('lifx');
reset role;
select test.egal((select count(*) from public.connect_liaisons where user_id = :'mona'), 1::bigint, 'nils ne peut pas délier mona');

-- Partage avec un groupe
select test.en_tant_que('mona');
select public.core_creer_groupe('Foyer', 'couple') as foyer \gset
select test.egal(public.core_partager('connect_maison', :'mona', :'foyer', null, 'ecriture') is not null, true, 'mona partage ses appareils');
select test.refuse(format($$select public.core_partager('connect_maison', %L, %L, null, 'ecriture')$$, :'nils', :'foyer'), 'partager les appareils d''un autre');
reset role;
select test.egal(public.connect_droit(:'nils', :'mona'), null::text, 'hors du groupe : aucun droit');
insert into public.core_membres (groupe_id, user_id, role) values (:'foyer', :'nils', 'membre');
select test.en_tant_que('nils');
select test.egal((select appareils from public.connect_liaisons), '[{"id":"a"}]'::jsonb, 'nils voit les appareils partagés');
select test.refuse($$select secret_id from public.connect_liaisons$$, 'partagé : la référence du secret reste cachée');
select test.refuse(format($$select public.connect_droit(%L, %L)$$, :'nils', :'mona'), 'appeler connect_droit depuis un navigateur');
select public.connect_delier('lifx');
reset role;
select test.egal((select count(*) from public.connect_liaisons where user_id = :'mona'), 1::bigint, 'partagé : nils ne délie pas mona');
select test.egal(public.connect_droit(:'nils', :'mona'), 'ecriture', 'membre : commande');
select test.egal(public.connect_droit(:'mona', :'nils'), null::text, 'le partage ne va que dans un sens');
update public.core_membres set role = 'lecteur' where user_id = :'nils';
select test.egal(public.connect_droit(:'nils', :'mona'), 'lecture', 'lecteur du groupe : voit seulement');
delete from public.core_membres where user_id = :'nils';
select test.egal(public.connect_droit(:'nils', :'mona'), null::text, 'sorti du groupe : plus rien');
select test.en_tant_que('nils');
select test.egal((select count(*) from public.connect_liaisons), 0::bigint, 'sorti du groupe : ne voit plus');
reset role;

select test.en_tant_que(null);
select test.refuse($$select count(*) from public.connect_liaisons$$, 'anonyme : rien');
select test.refuse($$select public.connect_delier('lifx')$$, 'anonyme : ne délie rien');
reset role;

select test.en_tant_que('mona');
select public.connect_delier('lifx');
reset role;
select test.egal((select count(*) from vault.secrets where name like 'connect:%'), 0::bigint, 'délier efface l''accès');
select public.connect_ranger(:'mona', 'hon', 'ok', '{}');
delete from auth.users where id in (:'mona', :'nils');
select test.egal((select count(*) from vault.secrets where name like 'connect:%'), 0::bigint, 'compte supprimé : accès effacé');

\echo Tous les tests de Nido Connect sont passés.
