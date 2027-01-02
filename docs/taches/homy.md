# Homy

> Tâches de Nido, reprises dans le [README](../../README.md#tâches-en-cours-et-à-venir). Mode d’emploi : [LISEZMOI.md](LISEZMOI.md).

## En cours

- **À lire en premier : le branchement avec Nido Banque** ([état et suite](/docs/banque/homy.md#où-on-en-est-et-la-suite-2-janvier-2027), passé
  par Max à Léa le 02/01) : compte commun dans l’onglet Commun, solde, rangements à enregistrer, rafraîchissement automatique.
- **Compte commun dans l’onglet Commun** (demande de Léa, 02/01) : les dépenses du compte commun de Nido Banque entrent dans les catégories,
  classées toutes seules et corrigeables, avec la même présentation que les onglets perso. Recherche d’une catégorie partout, création au moment
  du tri, et rangement automatique des dépenses identiques et similaires dans les trois onglets. Essayé avec de fausses données, pas encore avec un vrai compte.
  Migration `20270102150000_homy_classements` à faire valider et appliquer par Max **avant** la mise en ligne.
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

- Nouvelle DA, tableau de bord et écrans refaits (PR 120). Mode d’emploi : `apps/homy/DESIGN.md`.
- Budgets par année, charges tous les 3 mois, qui paye quoi (PR 83). Migration `20261228100000_homy_budgets_annuels`.
- Gérer son groupe dans les réglages et le rejoindre au premier passage (PR 19).
- Première version, le budget du mois (PR 16).
