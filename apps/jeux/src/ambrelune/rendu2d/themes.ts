import type { Theme, TypeDecor } from '../monde'

/** L'ambiance de chaque lieu : ses couleurs au sol, et ce qui pousse autour de la grille. Aucune règle ici. */
export type Ambiance2 = {
  sol: string; terre: string; dalle?: boolean
  /** Couleurs semées au sol : fleurs, feuilles, éclats. */
  semis: string[]; brin?: number
  /** Autour de la carte : les grands, puis les petits. */
  grands: TypeDecor[]; petits: TypeDecor[]
  /** Voile posé sur toute la scène : [couleur, force]. */
  air?: [string, number]; feuille: string[]
}
/** L'heure du monde : depuis la chute de la lune, il ne fait plus vraiment jour. [couleur du soir, force]. */
export const SOIR: Partial<Record<Theme, [string, number]>> = { mousse: ['#0f1c3a', 0.5], pins: ['#14213c', 0.44], terrier: ['#120a26', 0.5], eboulis: ['#1c1434', 0.44], carriere: ['#2a1838', 0.36] }
export const SOIR_DEFAUT: [string, number] = ['#1a1a3e', 0.38]
const VERT = ['#6fa53c', '#86ad38', '#5b9a4a', '#a3ad3a']
export const AMBIANCES: Record<Theme, Ambiance2> = {
  village: { sol: '#8fb552', terre: '#dcb878', dalle: true, semis: ['#fff3d0', '#ffd9a0', '#e8c8f4'], grands: ['arbre'], petits: ['buisson', 'herbes', 'fleurs'], feuille: VERT },
  pre: { sol: '#9cc255', terre: '#dcb878', semis: ['#fff3d0', '#ffb8d0', '#ffd45a', '#c9a2f0'], grands: ['arbre', 'buisson'], petits: ['fleurs', 'herbes', 'fleurs'], feuille: VERT },
  champs: { sol: '#d9b850', terre: '#b98552', semis: ['#fff0b8', '#e07a34'], brin: 0.9, grands: ['meule', 'buisson', 'arbre'], petits: ['herbes', 'herbes', 'fleurs'], feuille: ['#b5a33a', '#c79a35', '#9aa33c', '#d08a38'] },
  mare: { sol: '#79ab5c', terre: '#cfb27c', semis: ['#e6f6ff', '#c9a2f0', '#fff3d0'], grands: ['arbre', 'buisson'], petits: ['roseaux', 'herbes', 'fleurs'], feuille: ['#5b9a4a', '#4f9468', '#7aa83c', '#5fa37c'] },
  verger: { sol: '#a5bd52', terre: '#d6a86c', semis: ['#ffd0dc', '#fff0e6', '#ffcf5e'], grands: ['fruitier', 'fruitier', 'arbre'], petits: ['fleurs', 'herbes', 'buisson'], feuille: VERT },
  pins: { sol: '#6f9a55', terre: '#b88d62', semis: ['#c98a4a', '#e0b070'], grands: ['pin', 'pin', 'rocher'], petits: ['herbes', 'champi', 'herbes'], feuille: ['#4f8f56', '#5b9a4a', '#6f9a3c', '#437f58'], air: ['#2f5a78', 0.06] },
  mousse: { sol: '#568c5c', terre: '#94785a', semis: ['#a8e0c0', '#c9a2f0', '#ffd873'], grands: ['arbre', 'arbre', 'champi'], petits: ['herbes', 'champi', 'buisson'], feuille: ['#3a6a52', '#46705a', '#55744a', '#305a58'], air: ['#1f3f78', 0.13] },
  carriere: { sol: '#cfa370', terre: '#e6c792', semis: ['#ffbf45', '#fff0c8'], brin: 0.15, grands: ['rocher', 'rocher', 'cristal'], petits: ['cailloux', 'cailloux', 'herbes'], feuille: ['#a89a4c', '#98933f', '#b5a04a', '#8f8f48'] },
  eboulis: { sol: '#a38d8c', terre: '#c4ab9a', semis: ['#ffbf45', '#d8c8d8'], brin: 0.15, grands: ['rocher', 'cristal', 'rocher'], petits: ['cailloux', 'cailloux', 'os'], feuille: ['#7f8a4c', '#8f8a50', '#75804c', '#99935a'], air: ['#4a2f78', 0.07] },
  falaise: { sol: '#9fb85a', terre: '#d6bf8c', semis: ['#ffffff', '#ffd9a0', '#bfe0ff'], grands: ['rocher', 'pin', 'buisson'], petits: ['herbes', 'fleurs', 'cailloux'], feuille: ['#6fa53c', '#7f9f4a', '#8aa648', '#5f9a5a'] },
  ponton: { sol: '#e0c48a', terre: '#b98a58', semis: ['#fff6e0', '#ffb8a0', '#f4dcae'], brin: 0.2, grands: ['rocher', 'buisson', 'roseaux'], petits: ['herbes', 'cailloux', 'roseaux'], feuille: ['#a8a44c', '#8faa4c', '#b5a850', '#7f9f5a'] },
  terrier: { sol: '#6b5672', terre: '#8d7280', semis: ['#ffbf45', '#a98cc4'], brin: 0, grands: ['rocher', 'pilier', 'cristal'], petits: ['cailloux', 'cailloux', 'champi'], feuille: ['#5f7f5c', '#6a7f68', '#4f7f70', '#7f8a5c'], air: ['#1a0f38', 0.24] },
}
