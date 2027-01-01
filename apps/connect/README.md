# Nido Connect

> 🏠 Vue d’ensemble de Nido, toutes les applis et toutes les tâches : [README principal](../../README.md). Ici : comment marche la page des appareils connectés.

Une carte par appareil : lampes **LIFX**, clims **Daikin** (Onecta), lave-linge et sèche-linge **Candy** (hOn).
Et la télécommande d’une **box TV Android** (Formuler). Chaque personne relie ses comptes une fois. Rien ne tourne à la maison,
sauf une mini-appli sur la box : le reste passe par le site des marques.

| Où | Quoi |
| --- | --- |
| `src/App.tsx`, `src/styles.css` | l’enveloppe Nido : connexion, thème, marges de page |
| `src/module/` | **tout le reste** : lecture, commandes, cartes, liaison des comptes, styles |
| `box/` | Nido Box, la mini-appli Android de la box TV (Java, sans bibliothèque) ; fabriquée dans `public/nido-box.apk` |
| `supabase/functions/connect-relais` | la seule partie qui parle aux marques |
| `supabase/migrations/20261229210000_connect.sql` | `connect_liaisons` : quelle marque est reliée, et la dernière lecture |
| `supabase/migrations/20261229213000_connect_partage.sql` | le partage avec un groupe Nido |

## Les accès

Jeton LIFX, jetons Daikin et compte hOn sont dans **Vault**. Le navigateur les envoie une fois et ne peut plus les relire ;
seul le relais y a accès. « Retirer » les efface, comme la suppression du compte Nido.

À chaque ouverture, l’appli vérifie les connexions. Si une marque refuse l’accès, le relais essaie de le rétablir avec ce qui est
rangé (au plus un essai toutes les deux minutes, dix pour hOn). Il ne demande quelque chose que si ça ne suffit pas : mot de passe hOn changé,
code LIFX supprimé, ou accord Daikin à redonner (un bouton, sans retaper les codes).

## Partager avec son foyer

⚙ puis « Partager avec … » : les membres d’un groupe Nido voient et commandent **tous** les appareils de la personne, y compris ceux
qu’elle reliera plus tard. C’est une ligne de `core_partages` (type `connect_maison`), vérifiée par la base et par le relais. Les
codes ne sont partagés avec personne, et seule la personne qui a relié un compte peut le retirer.

## Les limites des marques

| Marque | Accès | Lecture |
| --- | --- | --- |
| LIFX | officiel, 120 demandes par minute | toutes les 20 s au plus |
| Daikin | officiel, 200 demandes par jour, application à créer sur leur site développeur | toutes les 15 min, 2 min avec ↻ |
| hOn | **non officiel** : peut s’arrêter sans prévenir. Lecture seule | toutes les 5 min, 1 min avec ↻, même en cas de panne ou à plusieurs |

Les marques ne sont lues que quand la page est ouverte. Après une commande, on affiche l’effet attendu sans relire (quota).
Le compte à rebours des machines est calculé dans la page.

## La box TV

Un site web ne peut pas parler à un appareil du Wi-Fi. **Nido Box**, installée sur la box, garde donc une connexion sortante vers
Supabase Realtime, et le téléphone y envoie ses ordres. Aucun port n’est ouvert chez soi.

- **Installer** : `diay-ten.vercel.app/box` dans le navigateur de la box (sinon, le même fichier par clé USB), activer le débogage
  USB dans les options pour les développeurs, accepter la question d’Android, puis scanner le code affiché.
- **Appuyer sur les touches** : Android ne le permet qu’avec les droits du débogage. L’appli se connecte au débogage de sa propre box
  (`Adb.java`) et y lance un petit programme à part (`Injecteur.java`), qui survit à un plantage de l’appli. Après un redémarrage
  de la box, il est relancé de la même façon.
- **Qui peut commander** : le code scanné contient le secret de la box. Il part dans Vault et ne revient jamais au navigateur. Le relais
  en tire des séances de dix minutes, pour la personne et son groupe. Chaque ordre est chiffré et numéroté (`Chiffre.java`,
  `module/box.ts`) ; la box n’accepte qu’une liste fermée de touches. « Changer le code », sur la box, coupe tous les accès.
- **Toujours active** : service permanent, relancé au démarrage de la box, après un plantage (quelques secondes) et vérifié toutes
  les dix minutes. Environ 10 Mo de mémoire.
- **Se mettre à jour** : quand le site livre une version plus récente (`VERSION_BOX`, `Veilleur.VERSION`, `versionCode`), la télécommande montre
  un bouton. La box prend alors le fichier sur le site et l’installe ; Android refuse ce qui n’est pas signé avec la même clé.
- **Limites** : le débogage de la box doit rester activé, donc un autre appareil du Wi-Fi peut demander à s’y connecter ; il
  faut alors refuser à l’écran. Si la box coupe le réseau en veille, Nido ne peut pas la réveiller. Certains Android 11 oublient
  l’autorisation à chaque redémarrage : la box la redemande alors une fois.
- **Fabriquer l’appli** : `box/construire.sh`. La clé de signature n’est pas dans le dépôt ; sans elle, la box refuse la mise à jour.
  Augmenter `versionCode` et `Veilleur.VERSION` à chaque changement.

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

## La télé Samsung

L’onglet « Télé » de la télécommande passe par Nido Box, qui parle à la télé sur le Wi-Fi de la maison (`box/…/Tele.java`, modèles
Tizen de 2016 et après). Ni compte Samsung, ni passage par internet.

- **Relier** : la box essaie les adresses de son réseau (port 8001), puis la télé demande à l’écran d’autoriser « Nido » et donne un
  jeton. Il reste sur la box, et ne part qu’au certificat vu ce jour-là.
- **Allumer** : `KEY_POWER` allume et éteint, donc on regarde d’abord l’état. En veille légère, la touche suffit. En veille profonde, il
  faut le paquet de réveil (Wake-on-LAN), et que « Allumer avec un mobile » soit activé sur la télé.
- **Boutons de source** (« PS5 »…, `sources.ts`) : la personne montre une fois la source dans le menu de la télé. Nido retient les flèches depuis
  le coin en haut à gauche, et les refait. Si l’ordre du menu change (appareil débranché), il faut la montrer à nouveau. Gardés avec
  la box dans `connect_liaisons.appareils`, donc partagés.
- **Limites** : depuis 2021, les touches HDMI directes sont ignorées ; « Source » ouvre le menu et le pad y choisit. Écrire sur la télé n’est pas fait.
- **Essayer sans télé** : `Essais tele <adresse>`, avec une fausse télé qui écoute sur 8001 et 8002.
