-- Tests de Nido Transports : chacun ses lignes, et les réponses gardées ne sont ni lues ni écrites par un navigateur.
\set ON_ERROR_STOP on

insert into test.personnes values ('tess', '00000000-0000-0000-0000-0000000a8b01'), ('theo', '00000000-0000-0000-0000-0000000a8b02');
insert into auth.users (id, email) values (test.id('tess'), 'tess@exemple.test'), (test.id('theo'), 'theo@exemple.test');
select test.id('tess') as tess \gset

select test.en_tant_que('tess');
insert into public.transports_reglages (lignes) values ('[{"id":"C01737"}]');
select test.egal((select count(*) from public.transports_reglages), 1::bigint, 'tess retrouve ses lignes');
select test.refuse($$update public.transports_reglages set lignes = '[]'$$, 'aucune ligne');
select test.refuse($$select * from public.transports_cache$$, 'lire les réponses gardées');
select test.refuse($$insert into public.transports_cache (cle, valeur) values ('etat:C01737', '{}')$$, 'fabriquer un faux état de ligne');
reset role;

select test.en_tant_que('theo');
select test.egal((select count(*) from public.transports_reglages), 0::bigint, 'theo ne voit pas le trajet de tess');
select test.refuse(format($$insert into public.transports_reglages (user_id, lignes) values (%L, '[{"id":"C01737"}]')$$, :'tess'), 'écrire à la place de tess');
reset role;
