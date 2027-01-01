# Nido Connect

> 🏠 Vue d’ensemble de Nido, toutes les applis et toutes les tâches : [README principal](../../README.md). Ici : comment marche la page des appareils connectés.

Une carte par appareil : lampes **LIFX**, clims **Daikin** (Onecta), lave-linge et sèche-linge **Candy** (hOn).
Chaque personne relie ses comptes une fois. Rien ne tourne à la maison : tout passe par le site des marques.
La télécommande de la box TV et de la télé est une appli à part : [Nido Remote](../remote/README.md).

| Où | Quoi |
| --- | --- |
| `src/App.tsx`, `src/styles.css` | l’enveloppe Nido : connexion, thème, marges de page |
| `src/module/` | **tout le reste** : lecture, commandes, cartes, liaison des comptes, styles |
| `supabase/functions/connect-relais` | la seule partie qui parle aux marques |
| `supabase/migrations/20261229210000_connect.sql` | `connect_liaisons` : quelle marque est reliée, et la dernière lecture |
| `supabase/migrations/20261229213000_connect_partage.sql` | le partage avec un groupe Nido |
| `supabase/functions/nido-alertes`, `supabase/migrations/20270101180000_alertes_machines.sql` | « Me prévenir » : la veille des machines et les notifications |

## Les accès

Jeton LIFX, jetons Daikin et compte hOn sont dans **Vault**. Le navigateur les envoie une fois et ne peut plus les relire ;
seul le relais y a accès. « Retirer » les efface, comme la suppression du compte Nido.

À chaque ouverture, l’appli vérifie les connexions. Si une marque refuse l’accès, le relais essaie de le rétablir avec ce qui est
rangé (au plus un essai toutes les deux minutes, dix pour hOn). Il ne demande quelque chose que si ça ne suffit pas : mot de passe hOn changé,
code LIFX supprimé, ou accord Daikin à redonner (un bouton, sans retaper les codes).

## Partager avec son foyer

⚙ puis « Partager avec … » : les membres d’un groupe Nido voient et commandent **tous** les appareils de la personne, y compris ceux
qu’elle reliera plus tard, et sa box TV dans Nido Remote. C’est une ligne de `core_partages` (type `connect_maison`), vérifiée par la base et par le relais. Les
codes ne sont partagés avec personne, et seule la personne qui a relié un compte peut le retirer.

## Les limites des marques

| Marque | Accès | Lecture |
| --- | --- | --- |
| LIFX | officiel, 120 demandes par minute | toutes les 20 s au plus |
| Daikin | officiel, 200 demandes par jour, application à créer sur leur site développeur | toutes les 15 min, 2 min avec ↻ |
| hOn | **non officiel** : peut s’arrêter sans prévenir. Lecture seule | toutes les 5 min, 1 min avec ↻, même en cas de panne ou à plusieurs |

Les marques ne sont lues que quand la page est ouverte, sauf les machines si quelqu’un a activé « Me prévenir ». Après une commande, on affiche l’effet attendu sans relire (quota).
Le compte à rebours des machines est calculé dans la page.

## Me prévenir quand une machine a fini

Interrupteur propre à chaque téléphone ou ordinateur. Sur iPhone, Nido doit être ouvert depuis son icône de l’écran d’accueil.
La notification part au propriétaire du compte hOn et aux personnes avec qui il partage, si elles l’ont activée. Elle ajoute un rond
rouge sur l’icône de Nido (l’iPhone n’y accepte qu’un nombre) et un petit dessin sur la vignette ; ouvrir Connect les efface.

- **Quand regarder** : `connect_veille_tic` passe chaque minute dans la base et n’appelle la fonction que si c’est l’heure.
  Au repos, toutes les 20 min (60 min de 23 h à 7 h). En route, toutes les 30 min au plus, puis à l’heure de fin annoncée, et toutes
  les 2 min si la machine a pris du retard. Personne d’abonné : hOn n’est pas interrogé.
- **Limites** : l’alerte arrive en général dans les deux minutes après la fin. Un cycle plus court que le temps de repos, lancé
  sans ouvrir Nido, peut être annoncé en retard, ou manqué si la machine est éteinte aussitôt.
- **Clés** : celle qui signe les notifications et celle qui appelle la fonction naissent sur le serveur et restent dans Vault.
- **Déployer** : migration, puis `nido-alertes` avec `verify_jwt = false` (elle vérifie elle-même la clé de la base ou la session).

## Mise en ligne

Le projet Vercel `nido-connect` fabrique aussi [Nido Remote](../remote/README.md) et le sert sous `/remote/` (`buildCommand` de `vercel.json`).
Il garde aussi les deux anciennes adresses écrites dans l’appli de la box : `/connect/nido-box.apk` et `/connect/#box=…`.

## Rejoindre Homy un jour

Nido Connect est fait pour pouvoir devenir un écran de Homy. Le dossier `src/module` ne dépend que de React et du client
Supabase qu’on lui donne, et ses styles restent chez lui (`.nc`) : un test le vérifie. Homy est l’appli de Léa : **rien n’y est
changé sans son accord sur une modification précise**. Le jour venu :

1. Copier `src/module` dans `apps/homy/src/connect`.
2. Ajouter un écran qui affiche `<NidoConnect client={supabase} uid={moi.user_id} retour="https://diay-ten.vercel.app/homy/" titre="Appareils" />`. Pour « Me prévenir », ajouter `sw` : l’adresse du service worker de Homy, qui doit savoir afficher une notification.
3. Au démarrage de Homy, appeler `capterRetour()` : s’il répond vrai, ouvrir cet écran (on revient de Daikin).
4. Ajouter `https://diay-ten.vercel.app/homy/` à `RETOURS` dans `connect-relais/logique.ts`, et à l’application Daikin de
   chaque personne si elle doit relier Daikin à nouveau.

La table, le relais et Vault ne bougent pas : les comptes déjà reliés restent reliés, personne n’a rien à refaire.

## En local

`npm install` puis `npm run dev`. Tests : `npm test` ici, `deno test --no-check supabase/functions/connect-relais/` à la racine.
Le relais n’accepte que `https://diay-ten.vercel.app` : en local, la page s’affiche mais ne commande rien.
