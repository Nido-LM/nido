# Homy

> Tâches de Nido, reprises dans le [README](../../README.md#tâches-en-cours-et-à-venir). Mode d’emploi : [LISEZMOI.md](LISEZMOI.md).

## En cours

_(rien)_

## Mise en prod

- **Budgets par année, charges tous les 3 mois, qui paye quoi** (PR 83) : appliquer la migration
  `20261228100000_homy_budgets_annuels`, puis fusionner. Sans elle, Homy n’affiche plus le budget.
- **Nouvelle DA et tableau de bord** : à fusionner après la PR 83, sur demande de Léa. Avant, essayer avec de vraies données :
  ajouter une dépense, modifier une catégorie, l’archiver puis la réactiver, renommer le foyer.

## À faire

- **Regarder deux écrans dans la nouvelle DA** : Bienvenue, et Mon groupe avec des membres. La démo ne les montre pas.
- **Les autres rubriques**, une à la fois : courses, repas, recettes, lessives, ménage, travaux, rangement.
  Leurs couleurs sont prévues dans `apps/homy/DESIGN.md`.

## Terminé

- Gérer son groupe dans les réglages et le rejoindre au premier passage (PR 19).
- Première version, le budget du mois (PR 16).
