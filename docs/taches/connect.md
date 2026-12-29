# Nido Connect

> Tâches de Nido, reprises dans le [README](../../README.md#tâches-en-cours-et-à-venir). Mode d’emploi : [LISEZMOI.md](LISEZMOI.md).

## En cours

_(rien)_

## Mise en prod

- **Première version** : lampes LIFX, clims Daikin, machines Candy. Il reste, dans l’ordre : appliquer la migration
  `20261229210000_connect`, déployer l’Edge Function `connect-relais`, fusionner, créer le projet Vercel (`apps/connect`), ajouter
  `/connect/` dans `apps/portail/vercel.json`, puis activer l’appli dans Admin › Applis.

## À faire

- **Essayer avec les vrais comptes** : LIFX, Daikin et hOn n’ont été essayés qu’avec de fausses réponses.
- **Sèche-serviettes Smart Life** (Tuya) : demande un projet développeur Tuya, à prolonger tous les six mois environ.
- **Alerte « lessive terminée »** quand Nido est fermé : dépend des notifications Web Push du portail.
- **Partager les appareils avec le foyer** : pour l’instant, chacun relie ses propres comptes.
- **Rejoindre Homy** : le module est prêt à y être copié (étapes dans `apps/connect/README.md`), avec l’accord de Léa.
- **Vitesse de ventilation et volets** des clims.

## Terminé

_(rien)_
