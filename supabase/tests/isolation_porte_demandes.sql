-- Porte blindée, suite : un nouvel appareil demande l'entrée au téléphone déjà relié.
\set ON_ERROR_STOP on
insert into test.personnes values ('d_eva', '00000000-0000-0000-0000-00000000de01'), ('d_tom', '00000000-0000-0000-0000-00000000de02');
insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000de01', 'eva@exemple.test'), ('00000000-0000-0000-0000-00000000de02', 'tom@exemple.test');
insert into public.nido_appareils (id, user_id, nom, credential_id, cle_publique, etat) values
  ('00000000-0000-0000-0000-0000000010a1', test.id('d_eva'), 'iPhone d''Eva', 'cred-eva', 'cle', 'approuve'),
  ('00000000-0000-0000-0000-0000000010a2', test.id('d_eva'), 'PC d''Eva', 'cred-eva-pc', 'cle', 'en_attente');

-- Le PC d'Eva : même compte, autre session, porte fermée.
create function test.pc_eva() returns void language plpgsql as $$
begin
  perform test.en_tant_que('d_eva', 'ferme');
  reset role;
  insert into auth.sessions (id, user_id) values (md5('pc-eva')::uuid, test.id('d_eva')) on conflict do nothing;
  delete from public.nido_porte where session_id = md5('pc-eva')::uuid;
  perform set_config('request.jwt.claims', (current_setting('request.jwt.claims')::jsonb
    || jsonb_build_object('session_id', md5('pc-eva')::uuid))::text, false);
  perform set_config('role', 'authenticated', false);
end $$;
-- Le téléphone d'Eva : porte ouverte avec sa clé approuvée.
create function test.tel_eva() returns void language plpgsql as $$
begin
  perform test.en_tant_que('d_eva', 'ferme');
  reset role;
  insert into public.nido_porte (session_id, user_id, appareil_id, methode, ouverte_jusqua)
  values (test.session('d_eva'), test.id('d_eva'), '00000000-0000-0000-0000-0000000010a1', 'cle', now() + interval '5 minutes');
  perform set_config('role', 'authenticated', false);
end $$;

-- 1. Demande et garde de l'API.
select test.pc_eva();
select set_config('request.path', '/rpc/nido_porte_demander', false);
select public.nido_porte_garde();
select test.egal(true, true, 'porte fermée : la demande reste joignable');
select set_config('request.path', '', false);
select test.refuse($$select public.nido_porte_demander('PC', '00000000-0000-0000-0000-0000000010a1')$$, 'une clé déjà approuvée ne sert pas de demande');
select (public.nido_porte_demander('PC d''Eva', '00000000-0000-0000-0000-0000000010a2') ->> 'id')::uuid as demande \gset
select test.egal(public.nido_porte_demande_etat(:'demande'), 'attente', 'demande en attente');
select test.refuse($$select public.nido_porte_demandes_attente()$$, 'porte fermée : ne voit pas les demandes');
select test.refuse(format('select public.nido_porte_repondre(%L, %L)', :'demande', 'temporaire'), 'porte fermée : ne s''autorise pas elle-même');
select test.refuse($$select session_id from public.nido_porte_demandes$$, 'identifiant de session illisible');
reset role;

-- 2. Un autre compte ne voit ni ne répond.
select test.en_tant_que('d_tom');
select test.egal(jsonb_array_length(public.nido_porte_demandes_attente()), 0, 'Tom ne voit pas les demandes d''Eva');
select test.refuse(format('select public.nido_porte_repondre(%L, %L)', :'demande', 'temporaire'), 'Tom ne répond pas à la place d''Eva');
reset role;

-- 3. Une porte « cette fois seulement » ne peut pas en ouvrir d'autres.
insert into public.nido_porte (session_id, user_id, methode, ouverte_jusqua, limite)
values (md5('tablette-eva')::uuid, test.id('d_eva'), 'temporaire', now() + interval '5 minutes', now() + interval '1 hour');
select test.en_tant_que('d_eva', 'ferme');
select set_config('request.jwt.claims', (current_setting('request.jwt.claims')::jsonb
  || jsonb_build_object('session_id', md5('tablette-eva')::uuid))::text, false);
select test.egal(public.nido_porte_passee(), true, 'tablette autorisée temporairement : porte ouverte');
select test.refuse(format('select public.nido_porte_repondre(%L, %L)', :'demande', 'temporaire'), 'porte temporaire : ne répond pas');
reset role;

-- 4. Le téléphone voit la demande et choisit « Cette fois seulement ».
select test.tel_eva();
select test.egal(jsonb_array_length(public.nido_porte_demandes_attente()), 1, 'téléphone : voit la demande');
select test.egal((public.nido_porte_demandes_attente() -> 0 ->> 'avec_cle')::boolean, true, 'téléphone : sait que le PC a une clé');
select public.nido_porte_repondre(:'demande', 'temporaire');
reset role;
select test.pc_eva();
reset role;
-- pc_eva() efface sa porte : on rejoue la demande et la réponse.
select test.pc_eva();
select (public.nido_porte_demander('PC d''Eva') ->> 'id')::uuid as demande2 \gset
reset role;
select test.tel_eva();
select test.egal((public.nido_porte_demandes_attente() -> 0 ->> 'avec_cle')::boolean, false, 'demande sans clé');
select test.refuse(format('select public.nido_porte_repondre(%L, %L)', :'demande2', 'cle'), 'sans clé : « Ajouter une clé » refusé');
select public.nido_porte_repondre(:'demande2', 'temporaire');
reset role;
select test.egal((select methode from public.nido_porte where session_id = md5('pc-eva')::uuid), 'temporaire', 'PC : porte temporaire');
select test.egal((select confiance_jusqua from public.nido_porte where session_id = md5('pc-eva')::uuid), null::timestamptz, 'porte temporaire : jamais de confiance');
-- Un téléphone ouvert seulement par la confiance doit refaire Face ID pour laisser entrer un appareil.
update public.nido_porte set ouverte_jusqua = now() - interval '1 second' where session_id = test.session('d_eva');
insert into public.nido_porte_demandes (user_id, session_id, nom, nombre) values (test.id('d_eva'), md5('pc2-eva')::uuid, 'PC 2', 42)
returning id as demande_conf \gset
select test.en_tant_que('d_eva', 'garder');
select test.egal(public.nido_porte_passee(), true, 'téléphone en confiance : Nido ouvert');
select test.refuse(format('select public.nido_porte_repondre(%L, %L)', :'demande_conf', 'temporaire'), 'confiance seule : pas d''autorisation sans Face ID');
select public.nido_porte_repondre(:'demande_conf', 'refuser');
reset role;
select test.egal((select etat from public.nido_porte_demandes where id = :'demande_conf'), 'refusee', 'confiance seule : refuser reste possible');
delete from public.nido_porte_demandes where id = :'demande_conf';
select test.egal((select limite between now() + interval '11 hours' and now() + interval '13 hours' from public.nido_porte where session_id = md5('pc-eva')::uuid), true, 'PC : 12 heures au plus');
select test.en_tant_que('d_eva', 'ferme');
select set_config('request.jwt.claims', (current_setting('request.jwt.claims')::jsonb || jsonb_build_object('session_id', md5('pc-eva')::uuid))::text, false);
select test.egal(public.nido_porte_demande_etat(:'demande2'), 'temporaire', 'PC : voit la réponse');
select test.egal(public.nido_porte_passee(), true, 'PC : entré');
reset role;
update public.nido_porte set limite = now() - interval '1 second' where session_id = md5('pc-eva')::uuid;
select test.en_tant_que('d_eva', 'ferme');
select set_config('request.jwt.claims', (current_setting('request.jwt.claims')::jsonb || jsonb_build_object('session_id', md5('pc-eva')::uuid))::text, false);
select test.egal(public.nido_porte_passee(), false, 'limite dépassée : porte refermée');
select test.egal(public.nido_porte_prolonger(), null::timestamptz, 'limite dépassée : l''activité ne la rouvre pas');
reset role;

-- 5. « Ajouter une clé » : la clé du PC est approuvée et il entre.
select test.pc_eva();
select (public.nido_porte_demander('PC d''Eva', '00000000-0000-0000-0000-0000000010a2') ->> 'id')::uuid as demande3 \gset
reset role;
select test.tel_eva();
select public.nido_porte_repondre(:'demande3', 'cle');
select test.refuse(format('select public.nido_porte_repondre(%L, %L)', :'demande3', 'refuser'), 'une demande ne se répond qu''une fois');
reset role;
select test.egal((select etat from public.nido_appareils where id = '00000000-0000-0000-0000-0000000010a2'), 'approuve', 'clé du PC approuvée');
select test.egal((select methode || ':' || coalesce(limite::text, 'sans limite') from public.nido_porte where session_id = md5('pc-eva')::uuid), 'cle:sans limite', 'PC entré avec sa clé');

-- 6. Refus et expiration.
select test.pc_eva();
select (public.nido_porte_demander('Inconnu') ->> 'id')::uuid as demande4 \gset
reset role;
select test.tel_eva();
select public.nido_porte_repondre(:'demande4', 'refuser');
reset role;
select test.pc_eva();
select test.egal(public.nido_porte_demande_etat(:'demande4'), 'refusee', 'refus vu par le demandeur');
select test.egal(public.nido_porte_passee(), false, 'refusé : porte fermée');
select (public.nido_porte_demander('Lent') ->> 'id')::uuid as demande5 \gset
reset role;
update public.nido_porte_demandes set cree_le = now() - interval '6 minutes' where id = :'demande5';
select test.pc_eva();
select test.egal(public.nido_porte_demande_etat(:'demande5'), 'expiree', 'après 5 minutes : expirée');
reset role;
select test.tel_eva();
select test.refuse(format('select public.nido_porte_repondre(%L, %L)', :'demande5', 'temporaire'), 'demande expirée : plus de réponse');
reset role;

-- 7. Limite : 10 demandes par heure.
select test.pc_eva();
do $$ begin for i in 1..10 loop begin perform public.nido_porte_demander('Spam'); exception when others then null; end; end loop; end $$;
select test.refuse($$select public.nido_porte_demander('Spam')$$, '10 demandes par heure au plus');
reset role;

-- 8. Sans appareil relié (tablette sans clé) : la demande va à l'administrateur, « Toujours sur cet appareil ».
select test.en_tant_que('d_tom', 'ferme');
select (public.nido_porte_demander('Tablette de Tom') ->> 'id')::uuid as demande_tab \gset
reset role;
select test.tel_eva();
select test.egal((select count(*) from jsonb_array_elements(public.nido_porte_demandes_attente()) e where e ->> 'nom' = 'Tablette de Tom'), 0::bigint, 'un autre compte ne voit pas la demande de Tom');
select test.refuse(format('select public.nido_porte_repondre(%L, %L)', :'demande_tab', 'toujours'), 'Eva ne peut pas accepter la tablette de Tom');
reset role;
select test.en_tant_que('max');
select test.egal((select e ->> 'compte' is not null from jsonb_array_elements(public.nido_porte_demandes_attente()) e where e ->> 'nom' = 'Tablette de Tom'), true, 'admin : voit la demande de la tablette, avec le compte');
select test.refuse(format('select public.nido_porte_repondre(%L, %L)', :'demande_tab', 'cle'), 'admin : pas de clé pour un autre compte');
select public.nido_porte_repondre(:'demande_tab', 'toujours');
reset role;
select test.egal((select methode || ' ' || (confiance_jusqua = 'infinity') from public.nido_porte where user_id = test.id('d_tom')), 'toujours true', 'tablette : ouverte pour toujours');
select test.egal((select count(*) from public.portail_admin_journal where action = 'porte_demande'), 1::bigint, 'acceptation par l''admin journalisée');
select test.en_tant_que('d_tom', 'garder');
select test.egal(public.nido_porte_passee(), true, 'tablette : Nido ouvert');
select test.egal(public.nido_porte_forte(), false, 'tablette : jamais de porte forte');
select public.nido_porte_fermer();
select test.egal(public.nido_porte_passee(), true, 'tablette : le verrou d''inactivité ne la referme pas');
select test.egal(jsonb_array_length(public.nido_porte_toujours()), 1, 'tablette : se voit dans la liste');
reset role;
update public.nido_porte set ouverte_jusqua = now() - interval '2 days' where user_id = test.id('d_tom');
select public.nido_porte_menage();
select test.egal((select count(*) from public.nido_porte where user_id = test.id('d_tom')), 1::bigint, 'ménage : la tablette reste');
select test.en_tant_que('max');
select test.egal(jsonb_array_length(public.nido_porte_toujours()), 1, 'admin : voit la tablette de Tom');
select public.nido_porte_toujours_retirer((public.nido_porte_toujours() -> 0 ->> 'session')::uuid);
reset role;
select test.egal((select count(*) from public.nido_porte where user_id = test.id('d_tom')), 0::bigint, 'admin : tablette retirée');
drop function test.pc_eva(); drop function test.tel_eva();
select test.egal(true, true, 'demandes à la porte : tests passés');
