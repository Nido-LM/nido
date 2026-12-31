# Ambrelune : guide de style

Ambrelune est un monde original : la lune s'est cassée et ses éclats d'ambre sont tombés dans un village de bric et de broc.
Rien n'est repris d'un autre jeu : ni personnage, ni créature, ni décor, ni icône, ni interface, ni nom.
Trois signatures reviennent partout : **l'ambre** (losanges, gouttes, lampes), **le croissant de lune** (portes, enseignes, phare) et **le bricolé** (toits de travers, rapiéçages, plantes qui grimpent).

État : style validé par Max le 31/12. Les 16 lieux et toutes les créatures sont en 2D ; l'ambiance de chaque lieu est dans `rendu2d/themes.ts`.

## Vue, échelles et lumière
- Isométrique 2:1, angle fixe. Une case fait 80 × 40 px de carte. Le point d'appui d'un dessin est le centre de sa case, en `0, 0`.
- Lumière toujours en haut à gauche : reflet sur le bord haut gauche, ombre propre en bas à droite.
- Ombre au sol : ovale doux prune, ajouté par le moteur (`Peintre`), jamais dessiné dans l'image.
- Personnage adulte : environ 105 px, un peu plus de 3 têtes, grosse tête et grandes mains. Enfant : 0,74 fois, tête agrandie. Créature : 60 à 100 px.
- Maison : 3 × 3 cases, 215 px de haut. Arbre : 145 px. Phare : 250 px. Petits décors : 30 à 110 px.

## Trait et ombrage (`rendu2d/pinceau.ts`)
- Contour brun `#4a2a26`, jamais noir. Trait intérieur 1,7 px, plus une silhouette de 1,5 px tirée tout autour par l'atlas.
- Détails (plis, joints, écailles) : le ton de la matière assombri d'un tiers, 1,4 à 1,9 px.
- Trois aplats par matière : base, ombre (-24 %, vers le prune), reflet (+22 %, vers l'ambre). Ni texture bruitée, ni dégradé, sauf les lueurs d'ambre.
- Le sol reste moins contrasté que tout ce qui se tient debout.

## Palette
| Rôle | Couleur | Rôle | Couleur |
| --- | --- | --- | --- |
| Encre | `#4a2a26` | Ambre | `#f7a928` |
| Herbe | `#8fb552` | Terre et dalles | `#dcb878` |
| Feuillage | `#6fa53c` | Bois | `#a8683a` |
| Pierre | `#b9a99a` | Crème | `#f6e3bd` |
| Prune (magie, lune) | `#6d4f8a` | Brique | `#cf5638` |

Place du Berceau, dominantes : herbe, terre, crème, brique, bleu ardoise `#4a78a8`, prune, ambre.
Interface : fond `#2b1c36` à 88 %, bord `#ffd59a` à 30 %, texte `#fdf1dc`, titres `#ffd88f`, accents orange `#ffb23e` et vert `#7fb950`.
Combat : déplacement vert `#6fe07a`, portée bleue `#4aa8ff`, zone d'effet rouge `#ee5a3a`.

## Animation (`rendu2d/pantin2d.ts`)
- Membres séparés, tournés autour de leur articulation. Deux vues dessinées, trois quarts face et trois quarts dos ; les deux autres par miroir.
- Repos, marche, attaque (frappe, tir, magie), coup reçu, chute. Toute attaque arme en arrière avant de frapper.
- « Effets réduits » coupe feuillage, poussières, secousses et animations d'interface.

## Interface
| | Mobile | PC (au moins 1000 × 600) |
| --- | --- | --- |
| Menu | colonne à droite, 62 × 58 px | barre en bas, avec la touche de raccourci |
| Fenêtres | plein écran, une à la fois | flottantes, deux côte à côte |
| Quête suivie | repliée sur son titre | dépliée |
| Mini-carte | dans « Carte » | toujours visible |
| Taille | 1 | grandit avec l'écran, jusqu'à 1,7 |

- Zones tactiles de 44 px au moins, à 24 px au moins des bords gauche et droit, et 8 px au-dessus de la barre d'accueil de l'iPhone.
- Un écran plus large montre plus de décor, jamais plus de cases.
- Au doigt : sort, cible (aperçu), cible (lancer). À la souris : aperçu au survol, clic pour lancer, clic droit ou Échap pour annuler.
- Téléphone debout : « Tourne ton téléphone », avec une issue si la rotation est bloquée.

## Ajouter un dessin
1. Décor : une fonction dans `rendu2d/decors.ts` et sa boîte dans `DECORS2`. Créature : ses membres dans `rendu2d/betes.ts`.
2. Quand tous les décors d'une carte existent, ajouter son id à `CARTES_2D` (`rendu2d/peintre.ts`).
3. Vérifier dans le jeu, sur mobile et sur PC : perspective, lumière, trait, échelle, détourage.

## Prompt de référence
Aucun générateur n'est utilisé : tout est dessiné par le code. Si on en prend un un jour, seul [SUJET] change :
> [SUJET], original design, 2D isometric game asset, 2:1 dimetric view, hand-drawn French-Belgian cartoon style, clean dark brown outlines with thicker silhouette, flat cel shading with 2-3 tones, warm saturated colors, chunky exaggerated proportions, readable at small size, light from top left, single centered object, plain flat background, no cast shadow, no text, no photorealism, no 3D render, no noisy texture

## Provisoire
- Les icônes d'objets et de sorts sont les anciennes, à redessiner en production.
- L'ancien rendu 3D (`rendu3d/`, `Timbre`) ne sert plus à l'écran ; il reste à le retirer.
- Les planches sont peintes au chargement. Les exporter en WebP et charger par zone se fera à l'intégration.

## Direction « peinte » (31/12, à valider par Max)

Cette partie remplace le reste du guide là où les deux se contredisent. Tout reste propre à Ambrelune.

- **Trait** : presque plus de contour, un bord fin tiré du ton de la matière (`piece`). Jamais de gros cerne brun.
- **Matières** : dégradé d'ombre, lumière rasante en haut à gauche, coups de brosse (`brosse`). Pierres, bardeaux et feuilles se posent un par un.
- **Proportions** : adultes à presque sept têtes, enfants à cinq, portes à hauteur d'homme, murs droits sur l'axe de la grille.
- **Couleurs** : terre, laine, fer, cuir (`sourd`). L'ambre est la seule couleur vive.
- **Lumière** : plein jour partout. La nuit (`SOIR`) est réservée au Bois Moussu et au Terrier, percée par des sources chaudes (`FEUX`). Le phare reste éteint jusqu'à la quête `m10`.
- **Personnages** : de vrais volumes sur un squelette (`rendu2d/volume.ts`), tirés à chaque image dans une vignette. Marche et course viennent de la vitesse réelle ; le pied qui porte touche toujours le sol.
- **Matière des personnages** : la même que le décor. Deux tons francs séparés par un bord à la brosse, jamais de dégradé mou ; chaque pièce (sangle, manche, botte) est cernée d'encre brune, comme les pierres et les planches. Étoffe, cuir, métal, poil et peau ont chacun leur dessin (`CHAIR` et `plume` dans `rendu2d/volume.ts`).
- **Trajets** : route lissée, élan au départ, ralenti à l'arrivée, demi-tour progressif (`arrondir` et `avancer` dans `rendu/scene.ts`).
- **Créatures** : une anatomie crédible, une menace lisible en silhouette. Modèles : le Souchard, la Lumiole.
- **Textes** : phrases courtes, enjeux réels, humour sec. Ni gore ni vulgarité.
- **Reste à faire** : douze créatures, le moulin, les meules, les cristaux, les récoltes, les icônes.
