# Nido Remote

> 🏠 Vue d’ensemble de Nido, toutes les applis et toutes les tâches : [README principal](../../README.md). Ici : comment marche la télécommande.

La télécommande de la **box TV Android** (Formuler) et de la **télé Samsung** : touches, souris, texte écrit en direct, boutons de source.
L’appli s’ouvre droit dessus, dans le dernier onglet utilisé. Elle faisait partie de [Nido Connect](../connect/README.md) jusqu’au 01/01/2027.

| Où | Quoi |
| --- | --- |
| `src/App.tsx` | connexion, choix de la box, liaison par le code scanné |
| `src/Telecommande.tsx`, `src/Sources.tsx` | les trois onglets et les boutons de source |
| `src/Reglages.tsx` | relier, retirer, partager |
| `src/box.ts` | messages chiffrés avec la box |
| `box/` | Nido Box, la mini-appli Android de la box TV (Java, sans bibliothèque) ; fabriquée dans `public/nido-box.apk` |

## Ce qui reste commun avec Nido Connect

- **Le serveur** : la box est une ligne « box » de `connect_liaisons`, son secret est dans Vault, et l’Edge Function `connect-relais` ouvre
  les séances. Les box reliées avant la séparation le sont donc restées, avec leurs boutons.
- **Le partage** : un seul interrupteur (`connect_maison`) pour les appareils de Connect et la box.
- **La mise en ligne** : le projet Vercel `nido-connect` fabrique les deux applis. Pour donner son propre projet à Remote : en créer un sur
  `apps/remote` avec un `vercel.json` comme celui des autres applis, puis changer les deux lignes `/remote/` de `apps/portail/vercel.json`.
- **Les adresses écrites dans la box** : Nido Box 2 prend ses mises à jour sur `/connect/nido-box.apk` et son code ouvre `/connect/#box=…`.
  Connect sert toujours la première et renvoie la seconde ici. Ne pas les retirer tant qu’une box a cette version.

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
  `src/box.ts`) ; la box n’accepte qu’une liste fermée de touches. « Changer le code », sur la box, coupe tous les accès.
- **Toujours active** : service permanent, relancé au démarrage de la box, après un plantage (quelques secondes) et vérifié toutes
  les dix minutes. Environ 10 Mo de mémoire.
- **Voir l'écran en direct** (`Direct.java`, `Film.java`, `src/direct.ts`) : par WebRTC, dans le Wi-Fi de la maison, trois appareils au plus. La box
  filme une fois et envoie à tous. La demande passe par le canal chiffré de la télécommande, avec l'empreinte du certificat jetable de
  chacun : personne d'autre sur le Wi-Fi ne peut regarder. Ce qu'une appli protège reste noir ou muet. Le droit de filmer, de copier le
  son et de savoir où en est le programme est donné par le débogage (`Adb.commandes`), sans question sur la télé. Un message bref y
  prévient que l'écran est regardé ailleurs. La barre de progression n'existe que si l'appli ouverte dit sa position à Android (`Lecture.java`).
- **Essayer le direct sans box** : `essais/Essais.java direct film.h264 son.opus` joue le rôle de la box pour un vrai navigateur.
- **Se mettre à jour seule** (depuis la version 4) : la box lit `nido-box.json` toutes les six heures et installe la nouvelle version quand
  personne ne s'en sert (ni son, ni direct, ni ordre depuis vingt minutes). Un échec s'affiche dans la télécommande ; nouvel essai le
  lendemain. **Fusionner une nouvelle version de Nido Box, c'est donc l'installer chez tout le monde.**
- **Depuis l'écran de Nido Box** : la version installée, la dernière, et un bouton s'il y a plus récent. Si l'installation par le débogage
  échoue (bouton de la box ou de la télécommande), Android demande l'accord sur la télé. Aucun fichier d'installation ne reste.
- **Se mettre à jour à la demande** : quand le site livre une version plus récente (`VERSION_BOX`, `Veilleur.VERSION`, `versionCode`), la télécommande montre
  un bouton. La box prend alors le fichier sur le site et l’installe ; Android refuse ce qui n’est pas signé avec la même clé.
- **Limites** : le débogage de la box doit rester activé, donc un autre appareil du Wi-Fi peut demander à s’y connecter ; il
  faut alors refuser à l’écran. Si la box coupe le réseau en veille, Nido ne peut pas la réveiller. Certains Android 11 oublient
  l’autorisation à chaque redémarrage : la box la redemande alors une fois.
- **Fabriquer l’appli** : `box/construire.sh`. Une seule bibliothèque, Bouncy Castle (licence MIT), pour la poignée de main DTLS. La clé de signature n’est pas dans le dépôt ; sans elle, la box refuse la mise à jour.
  Augmenter `versionCode` et `Veilleur.VERSION` à chaque changement.

## Voir l’écran de la box (essai)

« Plus d’options », « Prendre une image » : l’injecteur prend une image réduite (`screencap`), chiffrée comme les ordres et gardée nulle part.
Ce qu’une appli protège reste noir. L’essai dit aussi si la puce compresse la vidéo, et si l’appli ouverte laisse copier son son
(`allowAudioPlaybackCapture`). Sur certaines box, la vidéo passe à côté de l’écran d’Android et sort noire même sans protection :
c’est ce qu’il faut savoir avant de faire une copie en direct.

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

## En local

`npm install` puis `npm run dev`. Tests : `npm test`. Le relais n’accepte que `https://diay-ten.vercel.app` : en local, la page s’affiche
mais ne commande rien.
