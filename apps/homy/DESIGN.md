# La DA de Homy

L'esprit : la nature, calme et premium. Un fond lin, des cartes blanches posées à plat, des verts olive et sapin,
du lilas en petites touches. Jamais d'ombre, jamais de vert fluo.

Les valeurs vivent en haut de [`src/homy.css`](src/homy.css), en clair puis en sombre. Dans un écran, on utilise ces
variables et les classes qui existent déjà : pas de couleur ni de taille écrite à la main.

## Couleurs de base

| Rôle | Variable | Clair | Sombre (« Nuit ») |
|---|---|---|---|
| Fond | `--h-bg` | `#ecece3` | `#12160d` |
| Cartes | `--h-surface` | `#ffffff` | `#1e2417` |
| Texte | `--h-ink` | `#23291a` | `#eef0e6` |
| Texte secondaire | `--h-muted` | `#5d6353` | `#a7ad99` |
| Bouton principal, choix actif | `--h-noir` | `#1c3306` | `#c3d99a` |
| Texte du bouton | `--h-sur-noir` | `#ffffff` | `#1c3306` |
| Menu | `--menu-fond` | `#1c3306` | `#1b2a0c` |
| Alerte, budget dépassé | `--h-danger` | `#c0392b` | `#f08a7c` |

Le bouton principal est toujours sapin : pas de bouton violet ni de bouton anis.

## Textes

Une seule typo, **Instrument Sans**, avec des chiffres alignés.

| Taille | Graisse | Pour quoi |
|---|---|---|
| 54 | 400 | le montant de la carte vedette, un seul par écran |
| 26 | 500 | le titre des accueils, les montants moyens |
| 17 | 600 | les sections, le nom de l'écran dans l'en-tête |
| 15 | 400, 500 ou 600 | le texte courant, les lignes, les boutons |
| 13 | 400 ou 600 | les détails, en gris ; rien de plus petit |

Dans un montant en grand, les centimes et le symbole € font la moitié de la taille (`Montant`).
Seule exception : 16 dans les champs à remplir, sinon l'iPhone zoome quand on les touche.

## Formes et espaces

- **Arrondis** : 20 pour les cartes, 12 pour les cases d'icônes et les champs, 4 pour les barres, rond pour les boutons et les personnes.
- **Espaces** : 4 ou 8 entre des éléments liés, 12 entre deux cartes, 16 dans une carte, 24 avant une section.
- **Boutons à toucher** : au moins 44 de haut pour les boutons ronds et principaux.

## Les pièces

- **Carte vedette** (`.vedette.vert`) : du verre strié sur un feuillage flou, sur toute la carte. Les stries vont jusqu'en bas,
  adoucies derrière le petit texte. Texte et barre en blanc. Une seule par écran.
- **Cartes** (`.tuile`, `.fiche`) et **listes** (`.groupe` avec des `.item`) : blanches, le filet des lignes aligné sur le texte.
- **Barres** (`.barre`) : 14 de haut, dégradé de l'olive à la sauge (`#657b27` vers `#abc365`, et `#8ca34c` vers `#c3d99a` en
  sombre), la partie vide hachurée. `.depasse` la passe en rouge.
- **En-tête d'un écran** (`.entete`) : retour à gauche, nom au centre. La roue des réglages est en haut à droite quand l'écran en a.
- **Compte commun** (`.versement`) : un bloc par personne, à sa couleur et large comme sa part, puis une barre empilée qui montre où va l'argent.
- **Suivi des comptes** (`.suivi-compte`), sur le modèle de Bankin : un seul mois à la fois, entrées (une catégorie par type : salaires, virements reçus…), sorties ou récurrences, le camembert avec ses icônes,
  puis catégorie, sous-catégorie et dépenses. Une catégorie vide reste visible, en gris. La liste est dans `src/lib/rubriques.ts`.
- **Onglet Commun** (`Commun.tsx`) : la même présentation que le suivi des comptes (camembert à icônes, thème, catégorie, dépenses), avec le budget en plus :
  « il reste » sur la carte vedette, « sur … » sous chaque montant, en rouge s'il est dépassé, et la barre une fois la catégorie ouverte.
- **Recherche** (`.recherche`, `ChoixCategorie.tsx`) : le même champ arrondi avec une loupe partout où une catégorie se voit ou se choisit. Dans le budget, il trouve aussi
  les dépenses et les entrées (nom, note, montant), tous mois confondus. Quand on range une dépense, il propose de créer.
- **Ouvrir un détail** (`ecrans/place.ts`) : la page ne remonte jamais toute seule, et le retour remet au même endroit.
- **Apparence** (`Apparences.tsx`) : chacun peut changer la couleur, l'icône et le nom d'une catégorie, parmi les couleurs de la palette. Dans le code, `teinte` est une couleur
  et `theme` une catégorie du budget : `caseTeinte` et `couleurTeinte` pour l'une, `caseTheme` et `couleurTheme` pour l'autre.
- **Personnes** (`.av.personne`) : l'initiale dans un rond de couleur, lilas pour la personne qui a créé le foyer (Léa), verte pour la deuxième (Max).

## Icônes

[Phosphor](https://phosphoricons.com) (licence MIT), en version **pleine** (`weight="fill"`). En trait épais (`weight="bold"`)
seulement pour les signes simples (flèches, plus, croix, coche) et pour Internet, dont les ondes ne se reconnaissent pas une fois pleines.

La case d'une dépense, d'une charge ou d'une cagnotte est une version pâle de la couleur de son thème (`caseTheme`), avec l'icône dans la même
couleur en plus soutenu : ni blanc, ni noir. Sur le camembert, l'icône est posée directement sur la part (`iconePart`), sans rond derrière. Une catégorie supprimée garde une case neutre.

## Camembert

Une catégorie de dépenses garde **toujours** sa couleur et sa place : les verts, puis les violets, puis les neutres.
On ne trie jamais par montant ; dans le suivi des comptes, seule la liste à côté va de la plus grosse dépense à la plus petite. Le nom et le montant sont écrits à côté : la couleur ne suffit jamais seule.
Les coins des parts sont à peine arrondis.
L'ordre est dans [`src/themes.ts`](src/themes.ts).

| Thème | Variable | Clair | Sombre |
|---|---|---|---|
| Logement | `--t-logement` | `#1c3306` | `#e3eecb` |
| Alimentation | `--t-alimentation` | `#657b27` | `#b9cd84` |
| Animaux | `--t-animaux` | `#9cb45a` | `#8ca34c` |
| Énergie | `--t-energie` | `#c3d99a` | `#657b27` |
| Banque et crédits | `--t-banque` | `#56264f` | `#efcbdc` |
| Abonnements | `--t-abonnements` | `#94699f` | `#d3a0e0` |
| Loisirs | `--t-loisirs` | `#c995d6` | `#a474b2` |
| Transport | `--t-transport` | `#efcbdc` | `#94547f` |
| Achats (suivi, abricot) | `--t-achats` | `#c07a35` | `#c07a35` |
| Santé (suivi, ciel) | `--t-sante` | `#4f86ad` | `#4f86ad` |
| Impôts (suivi, argile) | `--t-impots` | `#85705e` | `#85705e` |
| Scolarité (suivi, eucalyptus) | `--t-scolarite` | `#3f8f86` | `#3f8f86` |
| Épargne | `--t-epargne` | `#c9ab7c` | `#c9ab7c` |
| Autres | `--t-autres` | `#cfd0c8` | `#80857a` |
| Entrées, forêt | `--t-foret` | `#3b4f1e` | `#c3d99a` |
| Entrées, sauge | `--t-sauge` | `#8ca34c` | `#3b4f1e` |
| Entrées, tilleul | `--t-tilleul` | `#dbe6bd` | `#9cb45a` |

Les **entrées d'argent** sont toutes en vert (choix de Léa) : les quatre premiers verts du tableau, puis forêt, sauge et tilleul (`VERTS`).

## Une rubrique, une couleur

Chaque rubrique de la maison a la sienne, pour sa carte en verre, ses barres et ses cases d'icônes. Le fond, les cartes, le menu et
les boutons ne changent pas. Seul Budget existe aujourd'hui : les autres couleurs entreront dans `homy.css` avec leur rubrique.

| Rubrique | Teinte | Base | Claire | Foncée | Case en sombre |
|---|---|---|---|---|---|
| Budget | olive | `#657b27` | `#dbe6bd` | `#1c3306` | `#3b4f1e` |
| Courses | abricot | `#c07a35` | `#f3d9b8` | `#4a2808` | `#5e3610` |
| Repas | miel | `#b3932e` | `#eee0a6` | `#3f3005` | `#54420c` |
| Recettes | framboise | `#b0607c` | `#efcbd6` | `#4a1228` | `#632038` |
| Lessives | ciel | `#4f86ad` | `#c8dfee` | `#0f2f45` | `#1b435f` |
| Ménage | eucalyptus | `#3f8f86` | `#c0e2dc` | `#08332f` | `#154a44` |
| Travaux | argile | `#85705e` | `#ddd0c4` | `#33261a` | `#4b3a2c` |
| Rangement | iris | `#6a6cad` | `#d4d4ef` | `#211f50` | `#34336e` |

## Avant de montrer un écran

1. Le regarder sur téléphone et sur ordinateur, en clair et en sombre.
2. Vérifier qu'aucun texte ne fait moins de 13 et que rien ne déborde.
3. Utiliser de faux montants : ce dépôt est public.
