# Nido Connect

> 🏠 Vue d’ensemble de Nido, toutes les applis et toutes les tâches : [README principal](../../README.md). Ici : comment marche la page des appareils connectés.

Une carte par appareil : lampes **LIFX**, clims **Daikin** (Onecta), lave-linge et sèche-linge **Candy** (hOn).
Chaque personne relie ses comptes une fois. Rien ne tourne à la maison : tout passe par le site des marques.

| Où | Quoi |
| --- | --- |
| `src/App.tsx`, `src/styles.css` | l’enveloppe Nido : connexion, thème, marges de page |
| `src/module/` | **tout le reste** : lecture, commandes, cartes, liaison des comptes, styles |
| `supabase/functions/connect-relais` | la seule partie qui parle aux marques |
| `supabase/migrations/20261229210000_connect.sql` | `connect_liaisons` : quelle marque est reliée, et la dernière lecture |
| `supabase/migrations/20261229213000_connect_partage.sql` | le partage avec un groupe Nido |

## Les accès

Jeton LIFX, jetons Daikin et compte hOn sont dans **Vault**. Le navigateur les envoie une fois et ne peut plus les relire ;
seul le relais y a accès. « Retirer » les efface, comme la suppression du compte Nido.

## Partager avec son foyer

⚙ puis « Partager avec … » : les membres d’un groupe Nido voient et commandent **tous** les appareils de la personne, y compris ceux
qu’elle reliera plus tard. C’est une ligne de `core_partages` (type `connect_maison`), vérifiée par la base et par le relais. Les
codes ne sont partagés avec personne, et seule la personne qui a relié un compte peut le retirer.

## Les limites des marques

| Marque | Accès | Lecture |
| --- | --- | --- |
| LIFX | officiel, 120 demandes par minute | toutes les 20 s au plus |
| Daikin | officiel, 200 demandes par jour, application à créer sur leur site développeur | toutes les 15 min, 2 min avec ↻ |
| hOn | **non officiel** : peut s’arrêter sans prévenir. Lecture seule | toutes les 5 min, 1 min avec ↻ |

Les marques ne sont lues que quand la page est ouverte. Après une commande, on affiche l’effet attendu sans relire (quota).
Le compte à rebours des machines est calculé dans la page.

## Rejoindre Homy un jour

Nido Connect est fait pour pouvoir devenir un écran de Homy. Le dossier `src/module` ne dépend que de React et du client
Supabase qu’on lui donne, et ses styles restent chez lui (`.nc`) : un test le vérifie. Homy est l’appli de Léa : **rien n’y est
changé sans son accord sur une modification précise**. Le jour venu :

1. Copier `src/module` dans `apps/homy/src/connect`.
2. Ajouter un écran qui affiche `<NidoConnect client={supabase} uid={moi.user_id} retour="https://diay-ten.vercel.app/homy/" titre="Appareils" />`.
3. Au démarrage de Homy, appeler `capterRetour()` : s’il répond vrai, ouvrir cet écran (on revient de Daikin).
4. Ajouter `https://diay-ten.vercel.app/homy/` à `RETOURS` dans `connect-relais/logique.ts`, et à l’application Daikin de
   chaque personne si elle doit relier Daikin à nouveau.

La table, le relais et Vault ne bougent pas : les comptes déjà reliés restent reliés, personne n’a rien à refaire.

## En local

`npm install` puis `npm run dev`. Tests : `npm test` ici, `deno test --no-check supabase/functions/connect-relais/` à la racine.
Le relais n’accepte que `https://diay-ten.vercel.app` : en local, la page s’affiche mais ne commande rien.
