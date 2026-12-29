# Nido Maison

> 🏠 Vue d’ensemble de Nido, toutes les applis et toutes les tâches : [README principal](../../README.md). Ici : comment marche la page des appareils connectés.

Une carte par appareil : lampes **LIFX**, clims **Daikin** (Onecta), lave-linge et sèche-linge **Candy** (hOn).
Chaque personne relie ses comptes une fois. Rien ne tourne à la maison : tout passe par le site des marques.

| Où | Quoi |
| --- | --- |
| `src/App.tsx` | lecture, commandes avec effet immédiat à l’écran, retour de Daikin |
| `src/composants/` | les cartes, et la liaison des comptes |
| `supabase/functions/maison-relais` | la seule partie qui parle aux marques |
| `supabase/migrations/20261229210000_maison.sql` | `maison_liaisons` : quelle marque est reliée, et la dernière lecture |

## Les accès

Jeton LIFX, jetons Daikin et compte hOn sont dans **Vault**. Le navigateur les envoie une fois et ne peut plus les relire ;
seul le relais y a accès. « Retirer » les efface, comme la suppression du compte Nido.

## Les limites des marques

| Marque | Accès | Lecture |
| --- | --- | --- |
| LIFX | officiel, 120 demandes par minute | toutes les 20 s au plus |
| Daikin | officiel, 200 demandes par jour, application à créer sur leur site développeur | toutes les 15 min, 2 min avec ↻ |
| hOn | **non officiel** : peut s’arrêter sans prévenir. Lecture seule | toutes les 5 min, 1 min avec ↻ |

Les marques ne sont lues que quand la page est ouverte. Après une commande, on affiche l’effet attendu sans relire (quota).
Le compte à rebours des machines est calculé dans la page.

## En local

`npm install` puis `npm run dev`. Tests : `npm test` ici, `deno test --no-check supabase/functions/maison-relais/` à la racine.
Le relais n’accepte que `https://diay-ten.vercel.app` : en local, la page s’affiche mais ne commande rien.
