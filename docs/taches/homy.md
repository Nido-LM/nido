# Homy

> Tâches de Nido, reprises dans le [README](../../README.md#tâches-en-cours-et-à-venir). Mode d’emploi : [LISEZMOI.md](LISEZMOI.md).

## En cours

- **Retours de Léa du 2 janvier** : onglet Commun avec entrées, sorties et récurrences, entrées séparées (salaires, virements…), recherche de dépenses,
  notes, apparence des catégories, un seul onglet perso, livret Bourso+ pour les vacances et le fonds d’urgence, budget d’une année d’après les vraies
  dépenses, page qui ne bouge plus. Migration `20270102170000_homy_notes_apparences` à appliquer avant la mise en ligne.
- **Même contenu sur tous les appareils** (demande de Léa, 02/01) : ce qui est enregistré sur l’un apparaît sur l’autre, le code du partage ne se redonne plus sur un deuxième
  appareil qui a la même clé d’accès, et les entrées sont en nuances de vert. Migration `20270102180000_homy_reliures` à appliquer avant la mise en ligne.
- **Montants des budgets** (bug vu par Léa, 02/01) : « 40 € » et « 0,00 » sont acceptés, et un montant illisible se voit sur sa ligne.
- **Clair, sombre ou auto** dans les réglages de Homy (demande de Léa, 02/01) : pour Homy seulement, retenu sur l’appareil.
- **Face ID à l’ouverture, puis tout reste affiché** (demande de Léa, 02/01) : à essayer sur un vrai iPhone et un vrai Mac.
- **Comptes perso privés** (demande de Léa, 02/01) : le compte commun visible par les deux, chaque compte perso par sa seule personne.
  En ligne (PR 131). À essayer avec le compte perso de Léa.
- **À lire en premier : le branchement avec Nido Banque** ([état et suite](/docs/banque/homy.md#où-on-en-est-et-la-suite-2-janvier-2027), passé
  par Max à Léa le 02/01) : compte commun dans l’onglet Commun, solde, rangements à enregistrer, rafraîchissement automatique.
- **Essayer le compte commun avec de vraies données** (PR 130) : code puis Face ID, dépenses « à classer », rangement automatique des dépenses
  identiques et similaires dans les trois onglets, et création d’une catégorie. Essayé seulement avec de fausses données, pas sur un vrai iPhone ou iPad.
- **Retours de Léa** : tous les 6 mois, fréquence des budgets de dépenses, versement au compte commun, simulateur selon les salaires,
  supprimer ou créer une catégorie, icônes ton sur ton et camembert aux coins arrondis. À fusionner après la PR 120. Migration `20270102120000_homy_frequence_semestrielle` à appliquer par Max.

- **Suivi des comptes de Léa et de Max** (`apps/homy/src/ecrans/Suivi.tsx`) : dépenses mois par mois, à ranger par catégorie. L’écran
  est branché sur le partage de Nido Banque (PR 129, `ComptesBanque.tsx` et `lib/banque.ts`) ; sans compte partagé, rien ne change.
  Les rangements et les catégories créées sont gardés en base (même migration que le compte commun), sans montant ni commerçant.

## Mise en prod

_(rien)_

## À faire

- **Essayer la nouvelle DA avec de vraies données** : ajouter une dépense, modifier une catégorie, l’archiver puis la réactiver,
  renommer le foyer.
- **Regarder deux écrans dans la nouvelle DA** : Bienvenue, et Mon groupe avec des membres. La démo ne les montre pas.
- **Les autres rubriques**, une à la fois : courses, repas, recettes, lessives, ménage, travaux, rangement.
  Leurs couleurs sont prévues dans `apps/homy/DESIGN.md`.

## Terminé

- Compte commun dans l’onglet Commun, recherche et création de catégories, rangement automatique (PR 130). Migration `20270102150000_homy_classements` appliquée le 02/01.
- Nouvelle DA, tableau de bord et écrans refaits (PR 120). Mode d’emploi : `apps/homy/DESIGN.md`.
- Budgets par année, charges tous les 3 mois, qui paye quoi (PR 83). Migration `20261228100000_homy_budgets_annuels`.
- Gérer son groupe dans les réglages et le rejoindre au premier passage (PR 19).
- Première version, le budget du mois (PR 16).
