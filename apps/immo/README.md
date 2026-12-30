# Nido Immo

> 🏠 Vue d’ensemble de Nido, toutes les applis et toutes les tâches : [README principal](../../README.md). Ici : comment marche la recherche de maisons à rénover.

| Où | Quoi |
| --- | --- |
| `src/immo.ts` | lecture, distance, filtres, tri |
| `src/Immo.tsx`, `Carte.tsx`, `Reglages.tsx`, `Relier.tsx` | les écrans |
| `supabase/functions/immo-relais` | la seule partie qui parle à Fluximmo et lit les prix des ventes |
| `supabase/migrations/20261230120000_immo.sql` | critères, annonces et avis de chacun, prix médians par commune |

## D’où viennent les annonces

Leboncoin, SeLoger et les autres n’ont pas d’accès libre pour une appli. Nido passe donc par **[Fluximmo](https://www.fluximmo.com)**,
une API qui réunit les annonces des portails, des agences et des mandataires. Compte gratuit, sans carte : 1 200 crédits le premier mois,
puis 200 par mois. Une annonce lue coûte 2 crédits (tarifs lus le 30/12/2026).

Leurs conditions interdisent de partager sa clé, et de republier les annonces en accès public. Chacun relie donc son propre compte et ne voit que ses annonces.

## Rester gratuit

- **Première recherche** : 200 annonces au plus (400 crédits), en partant de la moins chère.
- **Ensuite** : à l’ouverture, une fois par 20 heures, seulement les annonces parues depuis (50 au plus). « Chercher les nouvelles » : toutes les 10 minutes au plus.
- **Changer de commune ou élargir** relit tout. Resserrer filtre ce qui est déjà lu.
- Une seule recherche à la fois, réservée par la base. Crédits épuisés : ce qui est déjà lu reste.

## « À rénover »

Fluximmo classe l’état de chaque maison ; on demande « à rénover », « délabrée » et « gros travaux ». Nido écarte ensuite celles dont le texte
dit clairement qu’elles sont déjà refaites. Une maison à rénover que Fluximmo n’a pas classée ainsi ne sort pas.

## La comparaison avec les ventes

Médiane au m² des maisons vendues seules dans la commune, sur les fichiers de l’année et des deux précédentes ([DVF géolocalisées](https://www.data.gouv.fr/datasets/demandes-de-valeurs-foncieres-geolocalisees)).
Rien n’est affiché sous 5 ventes. Ces ventes mélangent maisons en bon état et à rénover : un prix plus bas est normal, c’est l’ampleur de l’écart qui compte.

## Mettre en ligne

1. Appliquer la migration `20261230120000_immo.sql`, puis déployer l’Edge Function `immo-relais`.
2. Créer le projet Vercel `nido-immo` (Root Directory `apps/immo`, Vercel Authentication désactivée), adresse `nido-immo.vercel.app`.
3. Fusionner, puis activer la vignette dans Admin › Applis.
4. Ouvrir l’appli et coller sa clé Fluximmo. Créer le compte à ce moment-là : les crédits offerts ne durent que 30 jours.

## Travailler dessus

`npm install`, `npm run dev`, `npm test`. Le relais : `deno test -A supabase/functions/immo-relais/`.
