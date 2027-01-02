# Nido Banque (version de test)

> Tâches de Nido, reprises dans le [README](../../README.md#tâches-en-cours-et-à-venir). Mode d’emploi : [LISEZMOI.md](LISEZMOI.md).

## En cours

- **Comptes personnels privés dans Homy** (demande de Léa, 02/01) : la copie d’un compte personnel n’est lisible que par sa personne. Migration
  `20270102160000_banque_partages_prives` et texte des réglages, à valider par Max.

## Mise en prod

- **Branchement dans Homy** (demande de Max, 02/01) : l’écran « Analyse » des onglets perso se remplit avec les comptes partagés,
  après le code puis Face ID. Rien n’est écrit dans Homy, et rien ne change pour qui n’a rien partagé.
- **Mise à jour une fois par jour** (demande de Max, 02/01) : à la première ouverture du coffre de la journée, le bouton reste. Et
  **renommer un compte**, chez soi ou dans le commun.
- **Donner accès à un compte, et le reprendre** (demande de Max, 02/01) : le compte joint relié à la banque passe dans le coffre
  commun, les comptes personnels restent privés. « Actualiser » continue de le mettre à jour.
- **Soldes en haut de l’écran Opérations** (demande de Max, 02/01), avec le total, et relus dès qu’une autorisation est renouvelée.
- **Comptes, soldes et dépenses classées, prêts pour Homy** (demande de Max, 01/01) : catégories corrigeables, soldes, partage chiffré
  choisi compte par compte, retrait complet, fonction de lecture avec Face ID et guide pour Léa. Migration appliquée le 01/01 :
  `20270101221514_banque_partages`. Fonction `banque-relais` déployée. Reste : renouveler l’autorisation des banques pour les soldes.

## À faire

- **Suivi des vraies banques** : durée réelle de l’autorisation, profondeur de l’historique, livrets.
- **Essai avec de vrais fichiers** Caisse d’Épargne et LCL : les formats ont été reconstitués d’après des descriptions publiques.
- **Essai sur iPhone** : Face ID, l’appli posée sur l’écran d’accueil, puis le retour depuis l’appli de la banque.
- **Connexion directe du compte joint** : vérifier d’abord que sa banque est proposée par Enable Banking et que les conditions l’autorisent.
- **Compte commun dans Homy** : son onglet Commun montre le budget saisi à la main ; à décider avec Léa et Max, sans compter deux fois.
- **Essai de Face ID dans Homy** sur un vrai iPad en version 17 et sur un PC Windows.

## Terminé

- **En ligne le 23/12** : PR 51, avec la mise en prod groupée du 23/12 ; détail dans les lignes qui suivent.
- **Coffre commun** pour un compte joint, ouvert par chacun avec sa propre clé d’accès, avec import OFX ou QIF (demande de Max,
  22/12). Migration `20261223013700_banque_commun`.
- **Image de la vignette** dans le portail (demande de Max, 23/12).
- **Tutoriel PDF** pas à pas, sans aucune donnée réelle : [connecter sa banque](../banque/connecter-sa-banque.pdf) (demande de
  Max, 23/12), après un premier essai réussi avec une vraie banque.
- **Connexion aux banques par Enable Banking** (PR 49, demande de Max, 22/12) : bouton « Actualiser », rien ne part vers la
  banque sans qu’on appuie. L’autorisation est chiffrée dans le coffre, avec déconnexion et rappel avant la fin.
- **Coffre chiffré et import de fichiers** (PR 48, demande de Max, 22/12) : module séparé, un coffre par personne, en ligne sur
  nido-banque.vercel.app, avec sa vignette dans le portail.
