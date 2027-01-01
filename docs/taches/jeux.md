# Nido Jeux (jeux à deux)

> Tâches de Nido, reprises dans le [README](../../README.md#tâches-en-cours-et-à-venir). Mode d’emploi : [LISEZMOI.md](LISEZMOI.md).

## En cours

_(rien)_

## Mise en prod

- **Huis clos, niveaux progressifs** (retour de Max le 01/01) : la difficulté vient des indices. En débutant, chacun donne sa zone, sa
  ligne ou sa colonne ; les liens entre suspects arrivent peu à peu, et les indices vagues seulement à partir de « Difficile ». Fiches grisées
  une fois la personne placée, défilement jusqu'au coup de pouce. 25 dossiers refaits, les 5 « Expert » gardés. Aucune migration.

- **Ambrelune, jeu de rôle tactique original** (PR 103, demande de Max le 31/12) : zone de départ de 16 cartes en 3D au style
  dessin animé, quatre classes, quêtes avec boussole, butin, métiers, donjon de quatre salles, seul ou à deux, épouvantail
  d'entraînement, mode tactique en combat, mode admin vérifié par le serveur. Les personnages passent du téléphone au compte
  dès que la migration `20261231160000_jeux_ambrelune` est appliquée.

## À faire

- **Huis clos à deux** : la même enquête sur deux écrans, avec des indices partagés entre les joueurs. Et essai réel de Gemini.
- **Ambrelune, essai réel** sur iPhone (fluidité, son) et à deux par internet.
- **Ambrelune, la suite** : retouches des graphismes, groupes de 3 et 4, compagnons à recruter, nouvelles classes, zone suivante.
- **Tarot en ligne avec ses amis** : mis de côté par Max le 25/12 ; début du travail gardé hors du dépôt.
- **Notre nid, la suite** : voisins et visites, sorties en ville, fêtes et anniversaires à organiser, vacances, étage,
  plus de meubles et de tenues, enfants devenus grands qui reviennent, photos dans l'album.
- **Notre nid, essai réel** à deux par internet et sur un vrai iPhone.
- **Discuter à la voix** dans la partie (aujourd'hui : petits messages et réactions, ou un appel à côté).
- **Résultats vérifiés par le serveur** : aujourd'hui, le navigateur de l'hôte annonce la victoire.

## Terminé

- **Huis clos, vraies règles et plus joli** (en ligne le 31/12, PR 106) : indices alignés sur son cahier (« avec », diagonale à toute
  distance, directions doubles comme « au sud-est », « devant une porte », « la seule personne à côté d'une table »), portes entre les
  zones, lits de deux cases, dix objets dont trois occupables. Dessins refaits, fiches façon photo, règles avec exemple pas à pas et
  glossaire illustré. Trente nouveaux dossiers ; les enquêtes commencées avec les anciennes règles ne sont pas reprises. Aucune migration.
- **Huis clos, des enquêtes sur un plan** (en ligne le 31/12, PR 105) : une personne par ligne et par colonne, un indice par suspect,
  30 dossiers, une enquête du jour, des enquêtes neuves à volonté sur cinq niveaux, histoire écrite par l'IA si une clé existe.
- **Tarot, trois règles de Max** (en ligne le 29/12, PR 87) : avec le 21 et la main, on chasse le Petit ; en défense, on n'ouvre pas une couleur par
  son roi (sauf seul ou à deux cartes) et on n'entame pas atout à l'aveugle.
- **Tarot, un ordinateur qui joue comme une personne** (en ligne le 29/12, PR 84) : jeu de la carte réentraîné, quatre niveaux bien plus forts et
  mieux étagés, annonces recalées. Rythme ralenti, avec un temps de réflexion qui varie selon la situation.
- **Jeux favoris** (en ligne le 25/12, PR 81) : en haut de l'accueil, un « + » vert pour choisir ses jeux ; la liste suit le compte d'un appareil à l'autre.
- **Tarot, plus lisible et plus vivant** (en ligne le 25/12, PR 81) : réglages refaits, 30 secondes pour jouer (l'ordinateur joue à ta place, ou une
  carte au hasard, ou sans limite), points de chaque camp pendant la donne, adversaires tirés au sort avec un prénom
  actuel et un portrait inventé.
- **Tarot, ordinateur plus logique** (en ligne le 25/12, PR 81) : ne gâche plus le 21, met le Petit à l'abri, prend avec de meilleures mains.
- **Tarot, premiers retours de Max** (en ligne le 25/12, PR 79) : vraies cartes du jeu Grimaud de 1898 (BnF, domaine public),
  une carte se joue d'un seul toucher, chien montré plus longtemps et à revoir, camps en or et en bleu (à cinq, seulement
  quand le roi appelé tombe), roi appelé affiché sur le preneur, niveaux moyen et difficile mieux séparés.
- **Tarot contre l'ordinateur** (en ligne le 25/12, PR 78) : à 3, 4 ou 5 joueurs, règles adaptées au nombre de joueurs,
  quatre forces, table en paysage, conseil, reprise de la partie.
- **Notre nid, un jeu de vie à deux** (en ligne le 24/12, PR 72) : personnages, besoins, métiers, maison à construire et à
  meubler, vie de couple, enfants, âges et album de souvenirs. Un seul foyer par duo, sauvegardé, jouable seul ou à deux.
- **En ligne le 23/12** : PR 54, avec la mise en prod groupée du 23/12 ; détail dans les lignes qui suivent.
- **Sons et musique** : effets et musique douce fabriqués dans le navigateur (aucun fichier), un bouton pour tout couper
  et un autre pour la musique seule.
- **26 nouveaux niveaux** : Désamorceur, Deux Moitiés, Cuisine, Guide aveugle et Construis-le (2 chacun), Fil Rouge,
  Portails, Interrupteurs et Miroir (4 chacun). Les tests prouvent qu'ils se terminent.
- **Quiz : « Nos questions »**, écrites par le duo depuis la page du quiz. Migration `20261223030000_jeux_questions.sql`.
- **Téléphone** : plateaux et flèches tiennent dans l'écran, Cuisine en panique ne dépasse plus sur la droite.
- **Essai à deux en ligne** : dix parties finies et enregistrées le 22/12 au soir.
- **Dix jeux coopératifs à deux** (PR 41 et 43, en ligne le 22/12) : Désamorceur, Deux Moitiés, Fil Rouge, Portails,
  Interrupteurs, Cuisine en panique, Miroir, Guide aveugle, Construis-le, Quiz de couple. Vignette dans le portail.
- **Échecs**, seul contre l'ordinateur ou à deux, et images des applis Jeux, Recettes et Loisirs (PR 44, en ligne le 22/12).
- **Quiz de couple : 370 questions** en 12 thèmes et un « Grand mélange », sans répétition, et **confort de jeu** : réactions
  dans un bouton déplaçable, plus de sélection de texte, un seul bouton retour (PR 46, en ligne le 22/12).
