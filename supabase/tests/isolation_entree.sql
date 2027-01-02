-- Tests de l'écran d'entrée : un code relie la tablette, seuls ses propriétaires et leur groupe voient les photos, l'agenda ne ressort jamais.
\set ON_ERROR_STOP on

insert into test.personnes values ('ysolde', '00000000-0000-0000-0000-0000000a9c01'), ('yohan', '00000000-0000-0000-0000-0000000a9c02'), ('ysaac', '00000000-0000-0000-0000-0000000a9c03');
insert into auth.users (id, email) select id, nom || '@exemple.test' from test.personnes where nom in ('ysolde', 'yohan', 'ysaac');
select repeat('a', 64) as h1, repeat('b', 64) as h2 \gset

select public.entree_code(:'h1', 'ABC234');
select public.entree_code(:'h1', 'ABC235');
select test.egal((select count(*) from public.entree_codes), 1::bigint, 'un seul code par tablette');
select public.entree_code(:'h2', 'VXZ999');
update public.entree_codes set cree_le = now() - interval '11 minutes' where code = 'VXZ999';

select test.en_tant_que('ysolde');
select public.core_creer_groupe('Nous', 'couple') as nous \gset
reset role;
insert into public.core_membres (groupe_id, user_id, role) values (:'nous', test.id('yohan'), 'membre');

select test.en_tant_que('ysolde');
select test.refuse($$select public.entree_relier('VXZ999')$$, 'code trop vieux');
select test.refuse($$select public.entree_relier('ABC234')$$, 'ancien code remplacé');
select test.refuse($$select * from public.entree_codes$$, 'lire les codes');
select public.entree_relier('abc 235') as ecran \gset
select test.refuse($$select public.entree_relier('ABC235')$$, 'code déjà servi');
select test.egal((select groupe_id from public.entree_ecrans), :'nous'::uuid, 'partagé d''office avec le groupe couple');
select test.refuse($$select jeton_hash from public.entree_ecrans$$, 'lire l''empreinte du jeton');
select test.refuse($$select agenda_secret from public.entree_ecrans$$, 'lire la référence de l''agenda');
select test.refuse($$update public.entree_ecrans set groupe_id = null$$, 'changer le partage sans la fonction');
select test.refuse(format($$select public.entree_agenda(%L, 'https://exemple.test/a.ics')$$, :'ecran'), 'adresse qui n''est pas Google');
select public.entree_agenda(:'ecran', ' https://calendar.google.com/calendar/ical/abc%40group.calendar.google.com/private-0123456789abcdef/basic.ics ');
select test.refuse(format($$select * from public.entree_etat(%L)$$, :'h1'), 'lire l''agenda depuis un navigateur');
select test.refuse($$select public.entree_code(repeat('c', 64), 'AAAAAA')$$, 'fabriquer un code depuis un navigateur');
insert into storage.objects (bucket_id, name) values ('entree', :'ecran' || '/00000000-0000-0000-0000-000000000001.jpg');
select test.refuse(format($$insert into storage.objects (bucket_id, name) values ('entree', %L || '/photo.html')$$, :'ecran'), 'autre chose qu''une photo');
update public.entree_ecrans set mode = 'fixe', fixe = '00000000-0000-0000-0000-000000000001.jpg';
reset role;

select test.en_tant_que('yohan');
select test.egal((select mode from public.entree_ecrans), 'fixe', 'yohan, du groupe, voit l''écran');
insert into storage.objects (bucket_id, name) values ('entree', :'ecran' || '/00000000-0000-0000-0000-000000000002.jpg');
select test.egal((select count(*) from storage.objects where bucket_id = 'entree'), 2::bigint, 'yohan ajoute sa photo et voit les deux');
select test.refuse(format($$select public.entree_partager(%L, null)$$, :'ecran'), 'yohan ne change pas le partage');
delete from public.entree_ecrans;
reset role;
select test.egal((select count(*) from public.entree_ecrans), 1::bigint, 'yohan ne peut pas retirer l''écran');

select test.en_tant_que('ysaac');
select test.egal((select count(*) from public.entree_ecrans), 0::bigint, 'ysaac ne voit pas l''écran');
select test.egal((select count(*) from storage.objects where bucket_id = 'entree'), 0::bigint, 'ysaac ne voit pas les photos');
select test.refuse(format($$insert into storage.objects (bucket_id, name) values ('entree', %L || '/00000000-0000-0000-0000-000000000003.jpg')$$, :'ecran'), 'ysaac ne dépose rien');
select test.refuse(format($$select public.entree_agenda(%L, '')$$, :'ecran'), 'ysaac ne touche pas à l''agenda');
reset role;
select test.en_tant_que('ysolde', 'ferme');
select test.egal((select count(*) from storage.objects where bucket_id = 'entree'), 0::bigint, 'porte fermée : pas de photo');
reset role;

select test.egal((select url is not null and mode = 'fixe' from public.entree_etat(:'h1')), true, 'le serveur lit l''écran et son agenda');
select test.egal((select count(*) from public.entree_etat(:'h2')), 0::bigint, 'tablette inconnue : rien');
select test.refuse(format($$delete from public.entree_ecrans where id = %L$$, :'ecran'), 'retirer un écran qui a encore des photos');
delete from storage.objects where bucket_id = 'entree';
select test.en_tant_que('ysolde');
delete from public.entree_ecrans;
reset role;
select test.egal((select count(*) from vault.secrets where name like 'entree:%'), 0::bigint, 'écran retiré : l''adresse de l''agenda part aussi');
