# Portail et Nido Core

> Tâches de Nido, reprises dans le [README](../../README.md#tâches-en-cours-et-à-venir). Mode d’emploi : [LISEZMOI.md](LISEZMOI.md).

## En cours

_(rien)_

## Mise en prod

- **Écran d'entrée : bouton « Retour au menu Nido »** dans ses réglages (retour de Max, 02/01 : il restait bloqué en mode tablette), et message clair
  au lieu d'une erreur 404 quand aucune version Android officielle n'est publiée. Prêt, à fusionner
- **Onglet Serveur** (demande de Max, 23/12) : état et commandes de la tour, vue complète pour l'admin, vue simple pour Léa,
  alerte si la tour s'allume sans demande (PR 68, migration `20261223214903_serveur` appliquée). Reste : lancer sur la tour la
  commande affichée par l'onglet, donner l'accès simple à Léa, essayer l'alerte. Mode d'emploi : `docs/serveur.md`.

- **Écran d'entrée pour tablette** (demande de Max, 01/01) : page `/entree/` en ligne, au design de Homy et sans exemples depuis le
  02/01. Reste : l'essayer sur la Galaxy Tab A11.

- **Écran d'entrée : vrai prochain train** (demande de Max, 02/01) : trajet choisi dans Nido Transports, retards, suppressions, voie et état
  de la ligne ; aussi sur le cadre photo, toujours ou aux heures choisies. Heures du mode nuit au choix, thème sombre du coucher au
  lever du soleil. À essayer par Max sur la tablette.
- **Écran d'entrée : widgets et couleur au choix** (demandes de Max, 02/01) : afficher, cacher et ranger chaque bloc, une photo en
  widget, cercle de couleurs pour la teinte dominante. À essayer par Max sur la tablette.
- **Écran d'entrée : photos partagées, agenda et sortie** (demandes de Max, 02/01) : tablette reliée par un code dans Réglages ›
  Écran d'entrée, photos du téléphone, quatre modes d'affichage, rappels du jour de Google Agenda, blocs vides cachés, bouton
  « Revenir au Nido normal ». Avant la fusion : migration `20270102190000_entree_ecrans` et Edge Function `entree`
  (verify_jwt = false). Reste ensuite : l'essayer avec le vrai agenda et la vraie tablette.

## À faire

- **Écran d'entrée, suite** : relier le chauffage, le portail, le courrier, le lave-linge et la sonnette, chacun affiché
  seulement quand il marche vraiment (anciens exemples : commit 9c1b60a), et y afficher le vrai prochain train (`/transports/?encart`).
- **Serveur : allumer à distance** : acheter la prise Shelly Plug M Gen3, la régler dans l'onglet, déployer l'Edge Function
  `serveur-prise` et l'essayer pour de vrai (testée seulement avec une fausse prise).
- **Serveur : nouvelle base sur la tour** (choix de Max, 23/12) : usage à décider avec lui avant de coder.
- **Serveur : tour bloquée** : forcer la coupure du courant quand elle ne répond plus mais consomme encore (admin, avec avertissement).

- **Wizz façon MSN** (demande de Max, 23/12, mis de côté par Max le même soir) : bouton dans la discussion, écran de l'ami
  qui tremble, bourdonnement synthétisé ou son choisi sur l'appareil, un wizz toutes les 15 s au plus. Le code est prêt
  et gardé hors du dépôt (`portail/wizz-mis-de-cote.bundle` dans les fichiers du projet, commit `fa0f506`).

- **Porte blindée, suite** : mettre les données de Homy derrière la porte (accord de Léa nécessaire) ; Banque sans 2e
  connexion (porte + coffre Face ID) ; la porte dans l'appli Mac (WKWebView sans Face ID : code en attendant) ; codes de
  secours imprimables pour un compte sans double auth.
- **Porte : demande sur le téléphone même Nido fermé** (Web Push, voir ligne suivante) et **clé dans l'APK Android**
  (activer WebAuthn dans la WebView de l'appli et publier le fichier de liaison `assetlinks.json` sur le site).
- **Notifications appli fermée (Web Push)** : recevoir aussi les messages et invitations quand Nido est fermé (PC, Android,
  iPhone avec Nido sur l'écran d'accueil). Le socle arrive avec l'alerte des machines de Nido Connect (`nido_push`,
  `nido_alertes`, Edge Function `nido-alertes`) : il reste à ajouter un sujet et à l'envoyer depuis la base.
- **Social, suite** : pièces jointes dans le chat, signaler un message de groupe, notifications hors de l'appli.
- **Le serveur a raison, partout** : relecture régulière + après chaque écriture là où il en manque encore (pages Documents, Admin, Messages à revérifier).
- **Nido Core, suite** :
  - lib local-first commune aux applis ;
  - tables `portail_*` vers un schéma `admin` (avec vues de compatibilité) ;
  - bannissement par IP vérifié côté serveur (aujourd'hui seul le blocage du compte est réel) ;
  - supprimer l'ancien secret Gemini commun du Vault (accord de Max nécessaire).

## Terminé

- **Porte : « Toujours sur cet appareil »** (demande de Max, 02/01, tablette Android sans clé) : l'appareil demande
  l'accès ; le téléphone relié du compte, ou l'admin si le compte n'a aucun appareil relié, accepte avec Face ID. La
  session reste ouverte sans Face ID jusqu'à la déconnexion ou au retrait (Réglages › Sécurité). Jamais d'accès admin.
  En ligne le 02/01 (migration `20270102131007_porte_tablette`).
- **Vercel ne met en ligne que les applis modifiées** (demande de Max, 01/01) : une branche `en-ligne/<appli>` par projet, avancée
  par un workflow. Une fusion coûtait 11 mises en ligne sur les 100 par jour (PR 123, installée le 02/01).
- **Porte : appareil de confiance** (demande de Max, 01/01) : après Face ID, Nido s'ouvre directement sur cet appareil
  pendant 7 jours (0 à 30, Réglages › Sécurité), sans la fenêtre « Utiliser la clé d'accès ». Admin, réglages de la porte
  et ajout d'un appareil redemandent Face ID ; bouton « Verrouiller maintenant ». En ligne le 01/01 (migration
  `20270101173938_porte_confiance`).
- **Porte blindée, en ligne le 31/12** (demande de Max, PR 76 puis réglage du 31/12) : mot de passe + clé de l'appareil
  (Face ID, Touch ID, Windows Hello) vérifiée par la base, ou code de double auth en secours ; verrou après 5 min sans
  activité et 30 s en arrière-plan ; Face ID lancé tout seul. Chacun crée seul la clé de son premier appareil (acceptée
  tout de suite) ; un nouvel appareil « demande à mon téléphone » : fenêtre sur le téléphone relié (numéro à comparer)
  avec Ajouter une clé, Cette fois seulement (12 h) ou Refuser. Nouveaux comptes : validation de l'admin (mode
  d'inscription « Sur validation »). Migrations `porte_blindee` et `porte_demandes` appliquées le 31/12. Homy et Banque
  hors périmètre.
- **Mode iPhone dans tout Nido, sauf Homy** (demande de Max, en ligne le 30/12) : le réglage Réglages › Apparence › Mode iPhone vaut
  pour le portail (couleurs système d’iOS, listes groupées, grands titres, boutons en pilule, onglets segmentés) et pour
  les sous-applis par le kit commun (`data-style="iphone"` sur `<html>`, jetons `--a-*`, cartes, boutons, onglets, barre).
  Désactivé : rien ne change. Plus fluide partout : fondu entre les applis (View Transitions), pas de flash au toucher.
  Homy : ni style ni transition (SANS_STYLE dans kit.js). Pas de migration.
- **Dossiers façon iPhone et alertes d’adresses inconnues** (demande de Max, en ligne le 30/12) : en affichage iPhone, un dossier
  s’ouvre par-dessus l’accueil (fond flouté, grandes icônes). Console admin › Alertes IP : connexions et visites de
  l’accueil depuis une adresse inconnue, adresses connues, bannissement 7 jours. Migration `20261230220257_portail_alertes_ip`.
- **Applis rangées à son goût et option « Affichage iPhone »** (demande de Max, PR 93, en ligne le 30/12) : l’accueil actuel reste par défaut,
  avec un bouton Ranger (flèches pour déplacer applis et regroupements) ; applis à mettre dans mon menu (appui long ou
  Réglages › Mes applis) ; option Réglages › Apparence › Affichage iPhone pour l’accueil à icônes, dossiers, dock et mode
  Modifier. Suit le compte sur tous les appareils. Homy : seule sa vignette change d’aspect en affichage iPhone. Pas de migration.
- **« Ne plus demander » sur les rappels** (demande de Max, PR 80, en ligne le 25/12) : la fenêtre « Donne une IA à tes applis » et, dans
  Parley, les cartes « Ajoute ta clé Gemini » et « Changer de niveau » ont un bouton « Ne plus demander ». Le choix suit
  le compte sur tous les appareils et se réaffiche dans Réglages › Notifications › Rappels masqués. Pas de migration.
- **Publication des logiciels PC et Mac réparée** (dIAy et Auto dIAg, PR 85) : la fonction `publier-logiciel` attendait
  l'ancien nom du dépôt ; elle accepte maintenant `Nido-LM/nido`. « Run workflow » sur `main` publie aussi, utile quand
  GitHub manque de machines Mac et annule la fabrication.
- **Ni zoom ni sélection dans tout Nido** (demande de Max, PR 64, en ligne le 23/12) : bloqués par le kit commun, sauf dans les champs, sur les
  textes à copier (messages, recettes, dialogues de Parley, codes) et dans Homy (appli de Léa, à voir avec elle). La carte
  de Loisirs et la 3D de dIAy gardent leur propre zoom.
- **En ligne le 23/12** : PR 47, avec la mise en prod groupée du 23/12 ; détail dans les lignes qui suivent.
- **Notifications désactivables** (demande de Max, 22/12) : Réglages › Notifications avec une coupure générale (plus aucune
  bulle, bandeau, pastille du menu ni notification de l'appareil) et un interrupteur par genre (messages, demandes d'ami,
  invitations dans un groupe, invitations à jouer, trophées). **Pastille rouge sur Admin** quand une inscription attend
  ta validation. Bulles dans le portail, notifications du téléphone ou du PC
  quand Nido est ouvert en arrière-plan (à autoriser par appareil). Pas de migration.
- **Lecture du texte des documents, sur l'appareil** (chantier de nuit, 23/12) : à l'ajout d'un PDF ou d'une image, Nido lit
  son texte (Tesseract.js et pdf.js, servis par Nido lui-même : rien ne part ailleurs) pour que la recherche le trouve.
  Bouton « Lire le texte » / « Relire » dans la fiche, texte lu visible. Pas de migration (colonne `texte` déjà prévue).
- **Discussion de groupe** (chantier de nuit, 23/12) : chaque groupe a sa discussion en direct, lisible par ses membres
  seulement (quitter le groupe coupe l'accès ; même l'admin ne la lit pas), non-lus sur la carte et dans le menu, bulles de
  notification (genre « messages »), le responsable du groupe peut effacer un message. Migration
  `20261223010000_social_discussions_groupe`.
- **Menu et accueil allégés** (chantier de nuit, 23/12, proposition validée par Max) : menu à cinq entrées (Accueil,
  Social, Outils = Documents + IA + Suggestion, Réglages, Admin = Console + Messages + Analytics, avec des onglets en haut
  de page) ; vignettes Atelier (dIAy + Auto dIAg), Détente (Jeux, Parley, Loisirs) et Cuisine (Recettes), un bouton par
  appli et un espace par regroupement (#atelier, #detente). Homy et Banque inchangées. Les applis et tous les anciens
  liens (#documents, #messages, /jeux/…) ne changent pas. Pas de migration.
- Refonte du portail, connexion unique, kit commun aux sous-applis (thème, profil, barre).
- Suggestions en messages internes + onglet Messages de l'admin.
- Panel admin avancé : utilisateurs, sanctions compte et IP, blocage d'appli, annonces en pop-up, journal (PR 3).
- Logo Nido, nouvelles miniatures d'applis (PR 1, 4).
- Sauvegarde nocturne chiffrée de la base, migrations réelles, tests d'isolation (PR 5, 10).
- Double authentification, administration réservée aux sessions avec code (PR 6).
- Groupes, invitations, partages, export et suppression de compte (PR 7).
- Service Documents (PR 8) ; Parley et dIAy raccordés aux groupes (PR 9).
- Catégories d'applis + onglet IA : IA locale, clés API, invitation (PR 15).
- Clés IA côté serveur (relais `ia-relais`) et conservation des journaux réglable (PR 14).
- Le serveur a raison : relecture régulière et après écriture (PR 20).
- Temps en ligne exact, console admin enrichie, page Analytics (PR 21).
- Social : amis par code, discussion en direct, blocage, signalement, trophées (PR 27).
- Bouton vert « Créer un groupe » + pastilles de notification, menu burger animé sur mobile, cartes d'applis plus voilées de blanc (PR 29, 30, 31, en ligne le 21/12 via la mise en prod groupée PR 35).
- README complet comme point d’entrée de la doc, et tâches de toutes les applis dans le dépôt, recopiées par un script (PR 36).
- Gestion des inscriptions : ouvert, sur validation de l'admin, fermé, + adresses autorisées ; contrôlée par la base (PR 45).
- Image de Homy dans « Mes applis », dans le style des autres (PR 46, en ligne le 22/12).
