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
