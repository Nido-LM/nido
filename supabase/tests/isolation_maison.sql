-- Tests de Nido Maison : les accès aux marques ne sortent jamais vers un navigateur, et chacun ne voit que ses appareils.
\set ON_ERROR_STOP on

insert into test.personnes values
  ('mona', '00000000-0000-0000-0000-0000000a7a01'), ('nils', '00000000-0000-0000-0000-0000000a7a02');
insert into auth.users (id, email) values (test.id('mona'), 'mona@exemple.test'), (test.id('nils'), 'nils@exemple.test');
select test.id('mona') as mona, test.id('nils') as nils \gset

select public.maison_ranger(:'mona', 'lifx', 'ok', '{"jeton":"secret-lifx"}');
select public.maison_noter(:'mona', 'lifx', 'ok', '[{"id":"a"}]', true);
select public.maison_ranger(:'mona', 'lifx', 'ok', '{"jeton":"secret-2"}');
select test.egal((select secret from public.maison_acces(:'mona', 'lifx')), '{"jeton":"secret-2"}', 'le serveur lit le dernier accès');
select test.egal((select count(*) from vault.secrets where name like 'maison:%'), 1::bigint, 'un seul secret par marque');

select test.en_tant_que('mona');
select test.egal((select appareils from public.maison_liaisons), '[{"id":"a"}]'::jsonb, 'mona voit ses appareils');
select test.refuse($$select secret_id from public.maison_liaisons$$, 'lire la référence du secret');
select test.refuse(format($$select * from public.maison_acces(%L, 'lifx')$$, :'mona'), 'lire son accès depuis un navigateur');
select test.refuse(format($$select public.maison_ranger(%L, 'lifx', 'ok', 'x')$$, :'mona'), 'ranger un accès depuis un navigateur');
select test.refuse(format($$select public.maison_noter(%L, 'lifx', 'ok', '[]')$$, :'mona'), 'changer l''état depuis un navigateur');
select test.refuse($$update public.maison_liaisons set etat = 'ok'$$, 'modifier la table directement');
select test.refuse($$delete from public.maison_liaisons$$, 'supprimer dans la table directement');
reset role;

select test.en_tant_que('nils');
select test.egal((select count(*) from public.maison_liaisons), 0::bigint, 'nils ne voit pas les appareils de mona');
select public.maison_delier('lifx');
reset role;
select test.egal((select count(*) from public.maison_liaisons where user_id = :'mona'), 1::bigint, 'nils ne peut pas délier mona');
select test.en_tant_que(null);
select test.refuse($$select count(*) from public.maison_liaisons$$, 'anonyme : rien');
select test.refuse($$select public.maison_delier('lifx')$$, 'anonyme : ne délie rien');
reset role;

select test.en_tant_que('mona');
select public.maison_delier('lifx');
reset role;
select test.egal((select count(*) from vault.secrets where name like 'maison:%'), 0::bigint, 'délier efface l''accès');
select public.maison_ranger(:'mona', 'hon', 'ok', '{}');
delete from auth.users where id in (:'mona', :'nils');
select test.egal((select count(*) from vault.secrets where name like 'maison:%'), 0::bigint, 'compte supprimé : accès effacé');

\echo Tous les tests de Nido Maison sont passés.
