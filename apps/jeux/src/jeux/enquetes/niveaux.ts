import type { Indice } from './indices'

/**
 * Les cinq difficultés. Ce sont surtout les indices qui changent : ce qu'ils disent, et le raisonnement qu'ils demandent.
 * `types` : indices permis. `vagues` : permis seulement à côté d'un indice plus précis. `direct` : à chaque moment, quelqu'un n'a plus
 * qu'une case, rien qu'avec ses indices et les lignes et colonnes prises. `surs` : personnes qu'on peut placer dès le départ.
 */
export type Niveau = {
  nom: string; emoji: string; note: string; n: number
  types?: Indice['t'][]; vagues?: Indice['t'][]; direct?: boolean; surs: number; /** Cases possibles au départ, au plus, pour un suspect. */ large?: number
  /** Part des suspects dont un indice parle de quelqu'un d'autre, au plus. */ liens: number
  effort: [number, number]; essais: number; forts: number
}
const CLAIRS: Indice['t'][] = ['zone', 'ligne', 'colonne', 'sur', 'cote', 'porte', 'coin']
const SIMPLES: Indice['t'][] = [...CLAIRS, 'seulSur', 'dir', 'memeZone']
const VAGUES: Indice['t'][] = ['mur', 'pasMur', 'pasCote', 'duo', 'duoGenre', 'trio', 'avecSur']
export const NIVEAUX: Niveau[] = [
  { nom: 'Débutant', emoji: '🔍', note: 'Grille de 5. Les indices disent où chercher : la zone, la ligne, l’objet à côté.', n: 5, types: CLAIRS, direct: true, surs: 2, large: 4, liens: 0, effort: [0, 99], essais: 0, forts: 0 },
  { nom: 'Facile', emoji: '🕯️', note: 'Grille de 6. Indices clairs, et quelques-uns parlent d’un autre suspect.', n: 6, types: SIMPLES, direct: true, surs: 1, large: 9, liens: 0.5, effort: [0, 99], essais: 0, forts: 0 },
  { nom: 'Moyen', emoji: '🗝️', note: 'Grille de 7. Il faut croiser les indices entre eux.', n: 7, types: [...SIMPLES, 'exact', 'diag', 'seul', 'duoAvec', 'seulCote', 'seulPorte'], surs: 1, liens: 0.75, effort: [2, 11], essais: 4, forts: 0 },
  { nom: 'Difficile', emoji: '🩸', note: 'Grille de 8. Indices plus discrets, il faut faire des hypothèses.', n: 8, vagues: VAGUES, surs: 0, liens: 1, effort: [8, 22], essais: 99, forts: 0 },
  { nom: 'Expert', emoji: '💀', note: 'Grille de 9. Presque rien n’est dit clairement, pour les longues soirées.', n: 9, surs: 0, liens: 1, effort: [15, 60], essais: 99, forts: 6 },
]
