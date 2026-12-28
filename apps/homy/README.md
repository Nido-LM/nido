# Homy

La maison de Léa et Max. Première rubrique : **le budget du mois**.

- **Commun** et **frais perso** de chacun, tout visible par le foyer.
- Trois types de catégories :
  - **budget du mois**, que l'on dépense en saisissant ses achats ;
  - **charge fixe**, comptée toute seule chaque mois, le jour du prélèvement (tous les 3 mois : 1/3 par mois ; annuelle : 1/12) ;
  - **cagnotte**, un objectif d'épargne que les versements remplissent.
- **Qui paye quoi** : chaque catégorie commune se partage à parts égales, est payée par une seule personne, ou suit des pourcentages.
- **Budgets de l'année** : en décembre et janvier, Homy propose de préparer l'année (budget et dépense réelle de l'année d'avant,
  nouveau montant). Le formulaire reste accessible dans les réglages.
- **Historique** : chaque année garde ses montants, fréquences et répartitions, comparés à ce qui a été dépensé. On ne modifie
  jamais une année passée.
- Écrans : accueil de Homy, budget (année, mois, cagnottes), détail d'une catégorie, saisie d'une dépense, vrais montants, réglages.

## Données

Tables `homy_foyers`, `homy_categories`, `homy_depenses`, `homy_reels` et `homy_budgets` (budget d'une catégorie à partir d'une année)
(migrations `supabase/migrations/20261221100000_homy_budget.sql` et `20261228100000_homy_budgets_annuels.sql`,
tests dans `supabase/tests/isolation_homy.sql`). Un foyer appartient à la personne qui l'a créé. Il s'ouvre à un groupe Nido
par un partage en écriture (`core_partager('homy_foyer', …)`), proposé dans les réglages de Homy.

## Lancer

```bash
npm install
npm run dev     # http://localhost:5173/homy/
npm test        # calculs du budget
```

## Plus tard

Une rubrique à la fois : lessives et ménage, courses et recettes, travaux, rangement.

Déployée sur Vercel : projet `homy` (Root Directory `apps/homy`), servie par le portail sous `/homy/`.
