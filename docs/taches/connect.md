# Nido Connect

> Tâches de Nido, reprises dans le [README](../../README.md#tâches-en-cours-et-à-venir). Mode d’emploi : [LISEZMOI.md](LISEZMOI.md).

## En cours

_(rien)_

## Mise en prod

- **Notification « machine terminée », Nido fermé** (demande de Max, 01/01/2027) : lave-linge et sèche-linge, pour lui et pour
  les personnes avec qui il partage, avec rond rouge sur l’icône de Nido et petit dessin sur la vignette. Ordre : appliquer la migration
  `20270101180000_alertes_machines`, déployer l’Edge Function `nido-alertes` **sans** vérification de jeton, fusionner. Puis
  « Me prévenir » dans Connect, sur chaque téléphone. Jamais essayé sur un vrai iPhone.

## À faire

- **Sèche-serviettes Smart Life** (Tuya) : demande un projet développeur Tuya, à prolonger tous les six mois environ.
- **Rejoindre Homy** : le module est prêt à y être copié (étapes dans `apps/connect/README.md`), avec l’accord de Léa.
- **Vitesse de ventilation et volets** des clims.

## Terminé

- **Première version** : lampes LIFX, clims Daikin, machines Candy.
- **Partager ses appareils avec son groupe Nido** : l’autre voit et commande depuis son compte, sans les codes.
- **Connexions vérifiées à l’ouverture** : un accès refusé est rétabli avec ce qui est rangé dans Vault, sans rien redemander.
- **Cercle de couleurs des lampes** : un bouton « Couleur » ouvre la roue, et la lampe suit le doigt en direct.
- **Style iPhone** : Connect prend l’air de l’accueil quand le mode iPhone est coché dans les Réglages de Nido.
- **Télécommande sortie** : elle est devenue une appli à part, Nido Remote.
