-- Tests des notifications et de la veille des machines : chacun ses appareils, et seuls le propriétaire et son groupe sont prévenus.
\set ON_ERROR_STOP on
insert into test.personnes values
  ('vera', '00000000-0000-0000-0000-0000000a7b01'), ('walt', '00000000-0000-0000-0000-0000000a7b02');
insert into auth.users (id, email) values (test.id('vera'), 'vera@exemple.test'), (test.id('walt'), 'walt@exemple.test');
select test.id('vera') as vera, test.id('walt') as walt, repeat('k', 87) as k, repeat('a', 22) as a \gset

select public.connect_ranger(:'vera', 'hon', 'ok', '{}');
select public.connect_noter(:'vera', 'hon', 'ok', '[{"id":"m","cycle":"pret","fin":null}]', true);
select test.egal((select count(*) from public.connect_veille_dus()), 0::bigint, 'personne à prévenir : hOn n''est pas interrogé');

select test.en_tant_que('vera');
select public.nido_push_abonner('https://web.push.apple.com/vera', :'k', :'a', 'machines');
select public.nido_push_abonner('https://web.push.apple.com/vera', :'k', :'a', 'machines');
select test.egal((select sujets from public.nido_push), array['machines'], 'vera est abonnée une seule fois');
select test.refuse(format($$select public.nido_push_abonner('https://exemple.test/x', %L, %L, 'machines')$$, :'k', :'a'), 'adresse inconnue');
select test.refuse(format($$select public.nido_push_abonner('https://web.push.apple.com.exemple.test/x', %L, %L, 'machines')$$, :'k', :'a'), 'adresse trompeuse');
select test.refuse(format($$select public.nido_push_abonner('https://web.push.apple.com/v', %L, %L, 'autre')$$, :'k', :'a'), 'sujet inconnu');
select test.refuse($$delete from public.nido_push$$, 'écrire dans la table directement');
select test.refuse($$select * from public.connect_veille$$, 'lire la veille');
select test.refuse($$select public.nido_push_cle()$$, 'lire la clé de signature');
select test.refuse($$select * from public.connect_veille_prendre('x')$$, 'prendre la veille');
select test.refuse(format($$select * from public.connect_veille_abonnes(%L)$$, :'vera'), 'lister les abonnés');
select test.refuse($$select public.connect_veille_tic()$$, 'lancer la veille');
reset role;

select test.en_tant_que('walt');
select public.nido_push_abonner('https://web.push.apple.com/walt', :'k', :'a', 'machines');
select test.egal((select count(*) from public.nido_push), 1::bigint, 'walt ne voit que son téléphone');
select public.nido_push_retirer('https://web.push.apple.com/vera', 'machines');
reset role;
select test.egal((select count(*) from public.connect_veille_abonnes(:'vera')), 1::bigint, 'sans partage : vera seule est prévenue, et walt n''a pas pu la retirer');

select test.en_tant_que('vera');
select public.core_creer_groupe('Linge', 'couple') as linge \gset
select public.core_partager('connect_maison', :'vera', :'linge', null, 'ecriture');
reset role;
insert into public.core_membres (groupe_id, user_id, role) values (:'linge', :'walt', 'membre');
select test.egal((select count(*) from public.connect_veille_abonnes(:'vera')), 2::bigint, 'partagé : walt est prévenu aussi');

-- Quand vérifier
select test.egal((select count(*) from public.connect_veille_dus()), 1::bigint, 'première vérification due');
select test.refuse($$select * from public.connect_veille_prendre('mauvaise')$$, 'mauvaise clé');
select decrypted_secret as cle from vault.decrypted_secrets where name = 'nido:veille' \gset
select test.egal((select count(*) from public.connect_veille_prendre(:'cle')), 1::bigint, 'le travail est pris');
select test.egal((select count(*) from public.connect_veille_prendre(:'cle')), 0::bigint, 'et jamais deux fois');
select public.connect_veille_noter(:'vera', now() + interval '20 minutes', '{"m":{"cycle":"pret"}}');
update public.connect_veille set faite_le = now() - interval '10 minutes';
select public.connect_noter(:'vera', 'hon', 'ok', jsonb_build_array(jsonb_build_object('id', 'm', 'cycle', 'en_cours', 'fin', now() + interval '5 minutes')), true);
select test.egal((select count(*) from public.connect_veille_dus()), 0::bigint, 'fin à venir : on attend');
select public.connect_noter(:'vera', 'hon', 'ok', jsonb_build_array(jsonb_build_object('id', 'm', 'cycle', 'en_cours', 'fin', now() - interval '1 second')), true);
select test.egal((select vues from public.connect_veille_prendre(:'cle')), '{"m":{"cycle":"pret"}}'::jsonb, 'fin apprise par l''appli : vérifiée tout de suite, avec le dernier état vu');
select test.egal((select count(*) from public.connect_veille_dus()), 0::bigint, 'une fin dépassée n''est pas revérifiée en boucle');
update public.connect_veille set prochaine = now();
update public.connect_liaisons set etat = 'a_refaire' where user_id = :'vera';
select test.egal((select count(*) from public.connect_veille_dus()), 0::bigint, 'accès refusé : hOn n''est plus interrogé');

-- Alertes non vues (rond rouge)
select test.egal((select sum(non_vues) from public.nido_alertes_noter(array[:'vera', :'walt']::uuid[], 'connect', 'Fini', 'Fin')), 2::numeric, 'une alerte chacun');
select test.en_tant_que('walt');
select test.egal((select count(*) from public.nido_alertes), 1::bigint, 'walt ne voit que la sienne');
select test.refuse($$select * from public.nido_alertes_noter('{}', 'connect', 'x', 'y')$$, 'fabriquer une alerte');
select test.refuse($$update public.nido_alertes set vue_le = now()$$, 'modifier les alertes directement');
select test.egal(public.nido_alertes_vues('connect'), 0, 'vue : plus de rond rouge');
reset role;
select test.egal((select count(*) from public.nido_alertes where user_id = :'vera' and vue_le is null), 1::bigint, 'celle de vera reste à voir');
insert into public.portail_profiles (user_id, preferences) values (:'vera', '{"notifications":{"actives":false}}')
on conflict (user_id) do update set preferences = excluded.preferences;
select test.egal((select count(*) from public.connect_veille_abonnes(:'vera') where user_id = :'vera'), 0::bigint, 'notifications coupées dans Nido : rien ne part');

-- Clé de signature, téléphone qui change de compte, appareil disparu
select test.egal(public.nido_push_cle('une'), 'une', 'première clé rangée');
select test.egal(public.nido_push_cle('deux'), 'une', 'la première clé reste');
select test.en_tant_que('walt');
select public.nido_push_abonner('https://web.push.apple.com/vera', :'k', :'a', 'machines');
reset role;
select test.egal((select count(*) from public.nido_push where user_id = :'vera'), 0::bigint, 'le téléphone suit le compte connecté');
select public.nido_push_oublier('https://web.push.apple.com/vera');
select test.en_tant_que('walt');
select public.nido_push_retirer('https://web.push.apple.com/walt', 'machines');
select test.egal((select count(*) from public.nido_push), 0::bigint, 'plus aucun appareil');
reset role;
select test.en_tant_que(null);
select test.refuse(format($$select public.nido_push_abonner('https://web.push.apple.com/z', %L, %L, 'machines')$$, :'k', :'a'), 'anonyme : pas d''abonnement');
reset role;
