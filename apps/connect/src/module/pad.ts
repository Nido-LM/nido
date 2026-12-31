/** Le pad de la télécommande : où tombe un appui, et dans quel sens va un balayage. */
export type Cote = 'haut' | 'bas' | 'gauche' | 'droite'

/** Largeur des bords, en part du pad : les mêmes que sur le dessin. */
const BORD_X = 0.16, BORD_Y = 0.24

/** x et y vont de 0 à 1. Les angles sont coupés en diagonale : c'est le bord le plus proche qui gagne. */
export function coteAu(x: number, y: number): Cote | 'ok' {
  const loin: [Cote, number][] = [['haut', y / BORD_Y], ['bas', (1 - y) / BORD_Y], ['gauche', x / BORD_X], ['droite', (1 - x) / BORD_X]]
  const [cote, d] = loin.reduce((a, b) => (b[1] < a[1] ? b : a))
  return d < 1 ? cote : 'ok'
}

/** Rien tant que le doigt a trop peu bougé pour que ce soit un balayage. */
export function sensDe(dx: number, dy: number): Cote | null {
  if (Math.hypot(dx, dy) < 24) return null
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'droite' : 'gauche') : dy > 0 ? 'bas' : 'haut'
}
