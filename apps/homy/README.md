# Homy

La maison de Léa et Max. Première rubrique : **le budget du mois**.

- Deux onglets : **Commun**, et le sien. L'onglet perso de l'autre personne ne s'affiche pas.
- Trois types de catégories :
  - **budget du mois**, que l'on dépense en saisissant ses achats ;
  - **charge fixe**, comptée toute seule chaque mois, le jour du prélèvement (tous les 3 mois : 1/3 par mois ; annuelle : 1/12) ;
  - **cagnotte**, un objectif d'épargne que les versements remplissent.
- **Qui paye quoi** : chaque catégorie commune se partage à parts égales, est payée par une seule personne, ou suit des pourcentages.
- **Budgets de l'année** : en décembre et janvier, Homy propose de préparer l'année (budget et dépense réelle de l'année d'avant,
  nouvelle estimation). On peut y changer la fréquence d'une charge, ajouter un frais ou en supprimer un à partir de cette année-là, sans toucher à l'année d'avant.
  Le formulaire reste accessible dans les réglages.
- **Répartition** en camembert, par mois (dépensé) et par année (prévu) ; chaque thème se déplie sur ses dépenses.
- **Compte commun de la banque** : ouvert avec le code une fois, puis avec Face ID à chaque ouverture de Homy, le compte du coffre commun de Nido Banque remplit l'onglet Commun.
  Homy range chaque dépense dans une catégorie (`src/lib/commun.ts`), demande quand il hésite, et retient la réponse.
  Dans les trois onglets, les dépenses identiques ou similaires (même enseigne) vont ensuite au même endroit, les mois suivants aussi (`src/lib/apprendre.ts`).
  Une dépense aussi saisie à la main compte une fois ; une charge fixe prend le vrai montant prélevé. Homy ne lit que Nido Banque, jamais la banque.
- **Entrées, sorties et récurrences** dans les deux onglets ; les entrées se séparent toutes seules en salaires, virements reçus, remboursements…
- **Notes** sur les dépenses et les entrées de la banque.
- **Apparence des catégories** dans les réglages : couleur, icône et nom, pour le foyer ou pour son seul onglet.
- **Livret Bourso+** : son vrai solde, face aux objectifs des vacances et du fonds d'urgence.
- **Rechercher une catégorie ou une dépense** (nom, note, montant), et créer une catégorie ou une sous-catégorie en rangeant une dépense.
- **Fréquences** : par mois, tous les 3 mois, tous les 6 mois ou par an, pour les charges comme pour les budgets de dépenses.
- **Simulateur selon les salaires**, sous « Qui paye quoi » : un essai, aucun salaire n'est enregistré.
- **À verser au compte commun** : un virement fixe par mois, fonds d'urgence compris (ce qui dépasse la plus petite facture de l'année d'avant), plus un douzième des cagnottes.
- **Années côte à côte** en haut de « L'année » : totaux, écart avec l'année d'avant, qui paye quoi, versements dans les cagnottes.
  Chaque année garde ses montants, fréquences et répartitions ; une année passée ne change que si on le demande, avec « Mettre à jour le budget », qui reprend les vraies dépenses après relecture (`Ajuster.tsx`).
- **Deux présentations** (`src/cadre.tsx`, seuil 720 px) : tableau de bord avec menu à gauche sur tablette et ordinateur,
  appli centrée sur le quotidien avec une barre Accueil / Ajouter sur téléphone.
- Écrans : accueil de Homy, budget (« Ce mois » et « L'année »), détail d'une catégorie, saisie d'une dépense, vrais montants, réglages.

## Design

Couleurs, textes, formes et icônes : [DESIGN.md](DESIGN.md), à lire avant de toucher à un écran.

## Données

Tables `homy_foyers`, `homy_categories`, `homy_depenses`, `homy_reels`, `homy_budgets` (budget d'une catégorie à partir d'une année)
`homy_classements` (catégorie choisie pour une dépense de la banque : ni montant, ni commerçant), `homy_notes` et `homy_apparences`
(migrations `supabase/migrations/20261221100000_homy_budget.sql`, `20261228100000_homy_budgets_annuels.sql` `20270102120000_homy_frequence_semestrielle.sql`, `20270102150000_homy_classements.sql` et `20270102170000_homy_notes_apparences.sql`,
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
