# Appli mère (Windows, Mac, Linux, Android)

> Tâches de Nido, reprises dans le [README](../../README.md#tâches-en-cours-et-à-venir). Mode d’emploi : [LISEZMOI.md](LISEZMOI.md).

## En cours

_(rien)_

## Mise en prod

- **Android 0.5 pour la tablette d'entrée** (PR à venir, voir plus bas) : mode tablette d'entrée (plein écran, écran allumé,
  ouverture sur l'écran d'entrée, relance au démarrage) et mises à jour depuis Réglages › Appli Android (bouton
  « Mise à jour disponible », APK vérifié puis supprimé). Avant de publier : clé Android durable de Max (2 secrets), fusion,
  puis Run workflow › Android. APK d'essai (clé jetable) donné le 01/01.

## À faire

- **Signature « éditeur » Windows et Mac** (risque S7 de Nido Core) : enlève les alertes « éditeur inconnu ». Rien de gratuit
  et simple : Windows = Azure Artifact Signing (abonnement mensuel payant) ou SignPath Foundation (gratuit pour les projets
  open source sous licence reconnue, sur dossier) ; Mac = compte Apple Developer (99 $ par an). En attendant : alertes à
  contourner une fois (« Exécuter quand même », clic droit > Ouvrir). Les mises à jour, elles, sont déjà vérifiées par signature.
- **Bouton « Rechercher une mise à jour » sur ordinateur** (fait sur Android) : aujourd'hui, au lancement et toutes les 6 h.
- **Installeurs 0.4 pour ordinateur** : la release `nido-v0.4.0` existe mais sans fichiers (23/12 : mot de passe du secret
  `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` incorrect). Corriger le secret puis « Re-run failed jobs ».
- **Dongle OBD sur Android** : module natif à écrire.

## Terminé

- Version 0.4 (PR 39) : mises à jour automatiques signées, écran d'ouverture aux couleurs Nido, guide d'installation joint à chaque release ; release `nido-v0.4.0` créée le 23/12 (installeurs en attente, voir À faire).
- Slogan d'accueil « Nido, tout ton monde bien au chaud » : en ligne le 21/12 (mise en prod groupée, PR 35).
- Appli mère 0.3 cloisonnée : chaque page n'a que ses droits (accueil, Auto dIAg, reste du site), fichiers limités à « Enregistrer sous », CSP (Nido Core S1, PR 5).
- Pont IA locale : Ollama, LM Studio… relayés sans blocage, ports d'IA seulement.
- Gestionnaire de logiciels complets : Installer / Ouvrir / Mise à jour depuis le portail.
- Dongle OBD sur ordinateur pour Auto dIAg : Bluetooth classique, Bluetooth BLE, USB, Wi‑Fi et câble KKL.
- Catégories d'applis : faites dans le portail (PR 15), donc visibles aussi dans l'appli mère qui l'affiche.
- Logo Nido : icône de l'appli, favicon, bouton d'accueil (PR 1).
- Barre de titre qui suit le thème clair / sombre ; fenêtre qui retient sa taille ; une seule instance.
- README rafraîchi : les suggestions sont des messages internes, plus un `mailto:`.
