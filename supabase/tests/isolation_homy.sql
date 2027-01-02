-- Tests Homy : un foyer n'est visible que par sa propriétaire et les membres du groupe avec qui elle le partage.
-- Comptes propres à ce fichier (les tests précédents suppriment alice et bob).
\set ON_ERROR_STOP on

insert into test.personnes values
  ('lea',    '00000000-0000-0000-0000-0000000000c1'),
  ('partenaire',  '00000000-0000-0000-0000-0000000000c2'),
  ('intrus', '00000000-0000-0000-0000-0000000000c3');
insert into auth.users (id, email) select id, nom || '@exemple.test' from test.personnes where nom in ('lea', 'partenaire', 'intrus');

-- 1. Léa crée son foyer, une catégorie et une dépense.
select test.en_tant_que('lea');
insert into public.homy_foyers (nom) values ('Chez nous') returning id as f \gset
insert into public.homy_categories (foyer_id, nom, montant) values (:'f', 'Courses', 400) returning id as c \gset
insert into public.homy_depenses (foyer_id, categorie_id, montant, paye_par) values (:'f', :'c', 64.20, test.id('lea'));
select test.refuse(format($$insert into public.homy_foyers (user_id, nom) values (test.id('intrus'), 'faux')$$), 'créer un foyer au nom d''un autre');
select test.refuse(format($$insert into public.homy_depenses (foyer_id, categorie_id, montant, user_id) values (%L, %L, 1, test.id('partenaire'))$$, :'f', :'c'), 'saisir une dépense au nom d''un autre');
select test.refuse(format($$insert into public.homy_depenses (foyer_id, categorie_id, montant) values (%L, %L, -5)$$, :'f', :'c'), 'montant négatif refusé');
select test.refuse(format($$insert into public.homy_categories (foyer_id, nom, portee) values (%L, 'Perso sans titulaire', 'perso')$$, :'f'), 'catégorie perso sans titulaire refusée');
select public.core_creer_groupe('Nous deux', 'couple') as g \gset
select public.core_inviter(:'g', 'partenaire@exemple.test') as inv \gset
reset role;

-- 2. Avant tout partage, même dans le groupe, le partenaire ne voit rien.
select test.en_tant_que('partenaire');
select public.core_repondre_invitation(:'inv', true);
select test.egal((select count(*) from public.homy_foyers), 0::bigint, 'groupe sans partage : foyer invisible');
select test.egal((select count(*) from public.homy_depenses), 0::bigint, 'groupe sans partage : dépenses invisibles');
select test.refuse(format($$insert into public.homy_depenses (foyer_id, categorie_id, montant) values (%L, %L, 10)$$, :'f', :'c'), 'pas d''ajout sans partage');
select test.refuse(format($$select public.core_partager('homy_foyer', %L, %L::uuid, null, 'ecriture')$$, :'f', :'g'), 'on ne partage pas le foyer d''un autre');
reset role;

-- 3. Léa partage le foyer avec le groupe, en écriture.
select test.en_tant_que('lea');
select public.core_partager('homy_foyer', :'f', :'g'::uuid, null, 'ecriture') as p \gset
reset role;

select test.en_tant_que('partenaire');
select test.egal((select count(*) from public.homy_foyers where id = :'f'), 1::bigint, 'partage : foyer visible');
select test.egal((select count(*) from public.homy_depenses where foyer_id = :'f'), 1::bigint, 'partage : dépenses visibles');
insert into public.homy_depenses (foyer_id, categorie_id, montant, paye_par) values (:'f', :'c', 23.50, test.id('partenaire'));
insert into public.homy_categories (foyer_id, nom, portee, personne, genre, montant, jour)
  values (:'f', 'Téléphone', 'perso', test.id('partenaire'), 'fixe', 19.99, 5);
select test.egal(test.lignes(format($$update public.homy_categories set montant = 450 where id = %L$$, :'c')), 1, 'partage : budget modifiable');
insert into public.homy_reels (foyer_id, categorie_id, mois, montant) values (:'f', :'c', '2026-12-01', 92);
select test.refuse(format($$insert into public.homy_reels (foyer_id, categorie_id, mois, montant) values (%L, %L, '2026-12-15', 1)$$, :'f', :'c'), 'réel : le mois commence le 1er');
-- Même requête que l'upsert de l'API : toutes les colonnes envoyées sont réécrites.
insert into public.homy_reels (foyer_id, categorie_id, mois, montant) values (:'f', :'c', '2026-12-01', 95)
  on conflict (categorie_id, mois) do update set foyer_id = excluded.foyer_id, categorie_id = excluded.categorie_id, mois = excluded.mois, montant = excluded.montant;
select test.egal((select montant from public.homy_reels where categorie_id = :'c'), 95::numeric, 'réel : corrigé par upsert');
insert into public.homy_budgets (foyer_id, categorie_id, annee, montant, periodicite) values (:'f', :'c', 2027, 420, 'mensuel');
insert into public.homy_budgets (foyer_id, categorie_id, annee, montant, periodicite, parts) values (:'f', :'c', 2027, 430, 'trimestriel', null)
  on conflict (categorie_id, annee) do update set foyer_id = excluded.foyer_id, categorie_id = excluded.categorie_id, annee = excluded.annee, montant = excluded.montant, periodicite = excluded.periodicite, parts = excluded.parts;
select test.egal((select montant from public.homy_budgets where categorie_id = :'c' and annee = 2027), 430::numeric, 'budget annuel : corrigé par upsert');
select test.refuse(format($$update public.homy_budgets set parts = '{}' where categorie_id = %L$$, :'c'), 'budget annuel : répartition vide refusée');
select test.egal(test.lignes(format($$update public.homy_categories set archivee = true, archivee_le = '2026-12-28' where id = %L$$, :'c')), 1, 'archivage daté');
select test.egal(test.lignes(format($$update public.homy_categories set archivee = false, archivee_le = null where id = %L$$, :'c')), 1, 'réactivation');
select test.egal(test.lignes(format($$update public.homy_categories set periodicite = 'trimestriel' where id = %L$$, :'c')), 1, 'fréquence trimestrielle acceptée');
select test.egal(test.lignes(format($$update public.homy_categories set periodicite = 'semestriel' where id = %L$$, :'c')), 1, 'fréquence tous les 6 mois acceptée');
select test.egal(test.lignes(format($$update public.homy_budgets set periodicite = 'semestriel' where categorie_id = %L$$, :'c')), 1, 'budget annuel : tous les 6 mois accepté');
select test.refuse(format($$update public.homy_budgets set periodicite = 'hebdo' where categorie_id = %L$$, :'c'), 'fréquence inconnue refusée');
select test.egal(test.lignes(format($$update public.homy_categories set parts = jsonb_build_object(test.id('lea')::text, 60, test.id('partenaire')::text, 40) where id = %L$$, :'c')), 1, 'répartition 60/40 acceptée');
select test.refuse(format($$update public.homy_categories set parts = jsonb_build_object(test.id('lea')::text, 60) where id = %L$$, :'c'), 'répartition dont le total n''est pas 100 refusée');
select test.refuse(format($$update public.homy_categories set parts = jsonb_build_object(test.id('lea')::text, 150, test.id('partenaire')::text, -50) where id = %L$$, :'c'), 'part négative refusée');
select test.refuse(format($$update public.homy_categories set parts = '{}' where id = %L$$, :'c'), 'répartition vide refusée');
insert into public.homy_classements (foyer_id, operation, categorie_id) values (:'f', 'op-1', :'c'), (:'f', 'op-2', null);
insert into public.homy_classements (foyer_id, operation, categorie_id, seule) values (:'f', 'op-1', null, true)
  on conflict (foyer_id, operation) do update set foyer_id = excluded.foyer_id, operation = excluded.operation, categorie_id = excluded.categorie_id, seule = excluded.seule;
select test.egal((select count(*) from public.homy_classements where categorie_id is null), 2::bigint, 'classement : corrigé par upsert');
insert into public.homy_themes (foyer_id, id, nom, icone, teinte) values (:'f', 'p_cadeauxabcdefgh', 'Cadeaux', 'gift', 'achats');
insert into public.homy_categories (foyer_id, nom, theme) values (:'f', 'Cadeaux', 'p_cadeauxabcdefgh');
select test.refuse(format($$insert into public.homy_themes (foyer_id, id, nom) values (%L, 'logement', 'Faux')$$, :'f'), 'thème : un id de l''appli est refusé');
select test.egal(test.lignes(format($$update public.homy_themes set nom = 'Fêtes' where foyer_id = %L$$, :'f')), 1, 'thème : renommable');
insert into public.homy_rubriques (foyer_id, id, parent, nom) values (:'f', gen_random_uuid(), 'loisirs', 'Concerts');
insert into public.homy_classements (foyer_id, operation, sous) values (:'f', 'op-4', 'loisirs-sport');
select test.refuse(format($$update public.homy_classements set categorie_id = %L where operation = 'op-4'$$, :'c'), 'classement : commun ou perso, pas les deux');
insert into public.homy_classements (foyer_id, operation, sous) values (:'f', 'op-6', 'commun:revenus-salaires');
insert into public.homy_notes (foyer_id, qui, operation, texte) values (:'f', 'commun', 'op-1', 'Anniversaire'), (:'f', test.id('partenaire')::text, 'op-4', 'Secret');
insert into public.homy_notes (foyer_id, qui, operation, texte) values (:'f', 'commun', 'op-1', 'Fête')
  on conflict (foyer_id, qui, operation) do update set foyer_id = excluded.foyer_id, qui = excluded.qui, operation = excluded.operation, texte = excluded.texte;
select test.refuse(format($$insert into public.homy_notes (foyer_id, qui, operation, texte) values (%L, test.id('lea')::text, 'op-4', 'X')$$, :'f'), 'note : pas au nom de l''autre');
insert into public.homy_reliures (reliure) values ('{}');
insert into public.homy_apparences (foyer_id, cible, nom, icone, teinte) values (:'f', 'logement', 'Maison', 'home', 'sante');
insert into public.homy_apparences (foyer_id, qui, cible, nom, icone) values (:'f', test.id('partenaire')::text, 'loisirs-sport', 'Foot', 'basketball');
select test.egal(test.lignes(format($$update public.homy_foyers set nom = 'À moi' where id = %L$$, :'f')), 0, 'seule la propriétaire renomme le foyer');
select test.egal(test.lignes(format($$delete from public.homy_foyers where id = %L$$, :'f')), 0, 'seule la propriétaire supprime le foyer');
select test.refuse(format($$update public.homy_depenses set user_id = test.id('lea') where foyer_id = %L$$, :'f'), 'l''auteur d''une dépense ne se change pas');
reset role;

-- 3 bis. Onglets perso : les rangements et les catégories de l'un sont invisibles pour l'autre, pas ceux du compte commun.
select test.en_tant_que('lea');
select test.egal((select string_agg(sous, ',') from public.homy_classements where sous is not null), 'commun:revenus-salaires', 'rangement perso de l''autre invisible, entrée commune partagée');
select test.egal((select string_agg(texte, ',') from public.homy_notes), 'Fête', 'note : la commune partagée, la perso de l''autre invisible');
select test.egal((select string_agg(nom, ',') from public.homy_apparences), 'Maison', 'apparence : la commune partagée, la perso de l''autre invisible');
select test.egal((select count(*) from public.homy_reliures), 0::bigint, 'reliure de l''autre invisible');
select test.refuse(format($$insert into public.homy_reliures (user_id, reliure) values (%L, '{}')$$, test.id('partenaire')), 'reliure : pas au nom de l''autre');
select test.egal(test.lignes($$delete from public.homy_notes where operation = 'op-4'$$), 0, 'note perso de l''autre : pas de suppression');
select test.egal((select count(*) from public.homy_rubriques), 0::bigint, 'catégorie perso de l''autre invisible');
select test.egal((select count(*) from public.homy_classements where operation in ('op-1', 'op-2')), 2::bigint, 'rangements du compte commun partagés');
select test.egal(test.lignes($$delete from public.homy_rubriques$$), 0, 'catégorie perso de l''autre : pas de suppression');
select test.refuse(format($$insert into public.homy_classements (foyer_id, operation, sous) values (%L, 'op-4', 'loisirs-sport') on conflict (foyer_id, operation) do update set sous = excluded.sous$$, :'f'), 'rangement perso de l''autre : pas de remplacement');
insert into public.homy_classements (foyer_id, operation, sous, personne) values (:'f', 'op-5', 'loisirs-sport', test.id('partenaire'));
select test.egal((select personne from public.homy_classements where operation = 'op-5'), test.id('lea'), 'le serveur note qui range');
reset role;

-- 4. Une personne extérieure ne voit et ne touche rien.
select test.en_tant_que('intrus');
select test.egal((select count(*) from public.homy_foyers), 0::bigint, 'intrus : aucun foyer');
select test.egal((select count(*) from public.homy_categories), 0::bigint, 'intrus : aucune catégorie');
select test.egal((select count(*) from public.homy_depenses), 0::bigint, 'intrus : aucune dépense');
select test.egal((select count(*) from public.homy_reels), 0::bigint, 'intrus : aucun vrai montant');
select test.refuse(format($$insert into public.homy_reels (foyer_id, categorie_id, mois, montant) values (%L, %L, '2026-11-01', 1)$$, :'f', :'c'), 'intrus : pas de vrai montant');
select test.egal((select count(*) from public.homy_budgets), 0::bigint, 'intrus : aucun budget annuel');
select test.refuse(format($$insert into public.homy_budgets (foyer_id, categorie_id, annee, montant, periodicite) values (%L, %L, 2028, 1, 'mensuel')$$, :'f', :'c'), 'intrus : pas de budget annuel');
select test.egal(test.lignes($$update public.homy_budgets set montant = 1$$), 0, 'intrus : aucun budget annuel à modifier');
select test.egal(test.lignes($$update public.homy_depenses set montant = 1$$), 0, 'intrus : rien à modifier');
select test.egal(test.lignes($$delete from public.homy_categories$$), 0, 'intrus : rien à supprimer');
select test.refuse(format($$insert into public.homy_depenses (foyer_id, categorie_id, montant) values (%L, %L, 10)$$, :'f', :'c'), 'intrus : pas d''ajout');
select test.egal((select count(*) from public.homy_classements), 0::bigint, 'intrus : aucun classement');
select test.egal((select count(*) from public.homy_themes), 0::bigint, 'intrus : aucun thème');
select test.refuse(format($$insert into public.homy_themes (foyer_id, id, nom) values (%L, 'p_intrusabcd', 'X')$$, :'f'), 'intrus : pas de thème');
select test.egal((select count(*) from public.homy_rubriques), 0::bigint, 'intrus : aucune rubrique');
select test.refuse(format($$insert into public.homy_rubriques (foyer_id, id, nom) values (%L, gen_random_uuid(), 'X')$$, :'f'), 'intrus : pas de rubrique');
select test.refuse(format($$insert into public.homy_classements (foyer_id, operation) values (%L, 'op-3')$$, :'f'), 'intrus : pas de classement');
select test.egal((select count(*) from public.homy_notes), 0::bigint, 'intrus : aucune note');
select test.egal((select count(*) from public.homy_apparences), 0::bigint, 'intrus : aucune apparence');
select test.refuse(format($$insert into public.homy_notes (foyer_id, operation, texte) values (%L, 'op-3', 'X')$$, :'f'), 'intrus : pas de note');
select test.refuse(format($$insert into public.homy_apparences (foyer_id, cible, nom, icone) values (%L, 'banque', 'X', 'key')$$, :'f'), 'intrus : pas d''apparence');
insert into public.homy_foyers (nom) values ('Le mien') returning id as fi \gset
select test.refuse(format($$insert into public.homy_classements (foyer_id, operation, categorie_id) values (%L, 'op-1', %L)$$, :'fi', :'c'), 'classement : catégorie d''un autre foyer refusée');
select test.refuse(format($$insert into public.homy_depenses (foyer_id, categorie_id, montant) values (%L, %L, 10)$$, :'fi', :'c'), 'catégorie d''un autre foyer refusée');
reset role;
select test.en_tant_que(null);
select test.refuse($$select count(*) from public.homy_depenses$$, 'anonyme : aucun accès');
reset role;

-- 5. Révocation : le partenaire perd l'accès tout de suite.
select test.en_tant_que('lea');
select test.egal((select count(*) from public.homy_depenses where foyer_id = :'f'), 2::bigint, 'léa voit les deux dépenses');
select public.core_revoquer_partage(:'p');
reset role;
select test.en_tant_que('partenaire');
select test.egal((select count(*) from public.homy_depenses), 0::bigint, 'révocation : plus rien de visible');
select test.egal((select count(*) from public.homy_reels), 0::bigint, 'révocation : vrais montants invisibles');
select test.egal((select count(*) from public.homy_budgets), 0::bigint, 'révocation : budgets annuels invisibles');
select test.egal((select count(*) from public.homy_classements), 0::bigint, 'révocation : classements invisibles');
select test.egal((select count(*) from public.homy_themes), 0::bigint, 'révocation : thèmes invisibles');
select test.egal((select count(*) from public.homy_notes) + (select count(*) from public.homy_apparences), 0::bigint, 'révocation : notes et apparences invisibles');
select test.egal((select count(*) from public.homy_rubriques), 0::bigint, 'révocation : rubriques invisibles');
reset role;

\echo 'Tous les tests de Homy sont passés.'
