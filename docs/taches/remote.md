# Nido Remote

> Tâches de Nido, reprises dans le [README](../../README.md#tâches-en-cours-et-à-venir). Mode d’emploi : [LISEZMOI.md](LISEZMOI.md).

## En cours

_(rien)_

## Mise en prod

- **Télécommande transparente sur la vidéo** : flèches, OK, pause, retour, accueil, qui s’effacent seules. Aussi en plein écran sur iPhone.
- **Nido Box 5** : version installée, dernière version et bouton de mise à jour sur son écran. Nouvelle façon d’installer, et Android
  demande l’accord sur la télé si elle échoue. Le fichier est supprimé ensuite.

## À faire

- **Essais du direct sur la vraie box** : télé éteinte, iPhone verrouillé. Image et son confirmés par Max. L’appli de Léa n’obéit pas à la pause d’Android.
- **Direct hors de la maison** (demande de Max) : trouver l’adresse publique de la box (STUN), et un relais quand la 4G bloque (Cloudflare
  TURN, compte à créer). Aucun port à ouvrir.
- **Essais sur la vraie télé** : liaison, allumage depuis la veille, boutons de source.
- **Meuble TV motorisé** (vérin qui sort et rentre la télé) : un onglet de plus ici, une fois la carte montée. Piste retenue : une
  carte Wi-Fi ESP32 en passage entre le boîtier et la commande filaire, qui s’arrête à la hauteur choisie. Garder les boutons
  et la télécommande d’origine.
- **Bouton commun « Télé »** : allume ou éteint la télé (Samsung) et la Formuler, et sort ou range le meuble. Après les deux autres ;
  voir d’abord si la Formuler commande la télé par le câble HDMI (CEC).

## Terminé

- **Télécommande de la box TV Formuler** : touches, souris et texte, avec l’appli Nido Box.
- **Télécommande plus simple** : l’essentiel à l’ouverture, le reste derrière « Plus d’options » ; ce qu’on tape s’écrit en direct sur la télé.
- **Pad de la télécommande** : les bords font les flèches, le milieu valide, un balayage déplace. La page derrière reste figée.
- **Télé Samsung** : un onglet « Télé » dans la télécommande, par l’appli de la box. Et un bouton pour mettre la box à jour à distance.
- **Boutons de source** : un bouton à son nom (« PS5 ») qui met la télé sur la bonne source. On la montre une fois (PR 110).
- **Une appli à part entière** : sortie de Nido Connect, avec sa vignette (PR 111).
- **Mise à jour de la box qui coince** : après deux minutes, le bouton dit qu’elle n’a pas abouti et quoi faire (PR 113).
- **La box en direct** : image et son sur téléphone et ordinateur, dans le Wi-Fi de la maison, avec pause, sauts et barre de progression. Demande Nido Box 4.
- **Nido Box se met à jour seule**, quand personne ne se sert de la box.
