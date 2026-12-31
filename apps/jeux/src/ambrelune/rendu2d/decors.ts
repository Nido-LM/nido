import type { TypeDecor } from '../monde'
import { ovale, ton, type Ctx } from '../rendu/trait'
import type { Boite } from './atlas'
import { DECORS_PLUS } from './decors2'
import { BRUN, feuillage, piece, trait } from './pinceau'
import { arbre, buisson, etal, fleurs, herbes, lampion, maison, phare, puits } from './village'

/** Les décors, dessinés autour du centre de leur case. Le contour extérieur est ajouté par l'atlas. */
export type Dessin2 = { boite: Boite; /** `v` : variante (toit, métier) ou couleur du feuillage. */ dessine: (x: Ctx, g: number, v?: string) => void; variantes: number; ombre: [rx: number, ry: number, dx?: number]; souple?: number }
const BOIS = '#6b4a34', AMBRE = '#b98a4a'
function tonneau(x: Ctx) { piece(x, 'M-15 -34 Q0 -40 15 -34 Q22 -14 15 5 Q0 13 -15 5 Q-22 -14 -15 -34 Z', BOIS, { o: 3.6 }); trait(x, 'M-6 -34 Q-9 -14 -6 8 M6 -34 Q9 -14 6 8', ton(BOIS, -0.4), 1.5); for (const y of [-25, -5]) { trait(x, `M-18 ${y} Q0 ${y + 9} 18 ${y}`, BRUN, 6); trait(x, `M-18 ${y} Q0 ${y + 9} 18 ${y}`, '#8f8aa0', 3.2) } piece(x, ovale(0, -35, 15, 6), ton(BOIS, 0.26), { o: 2 }); piece(x, 'M-7 -37 q4 -9 9 0 Z', '#8a3a30', { o: 1.4 }) }
function charrette(x: Ctx) {
  const roue = (a: number, b: number) => { piece(x, ovale(a, b, 13.5), BOIS, { o: 2 }); piece(x, ovale(a, b, 8.6), '#5c4038', { t: 1.4, ombre: 0, clair: 0 }); for (let i = 0; i < 6; i++) trait(x, `M${a} ${b} l${Math.cos(i * 1.05) * 10} ${Math.sin(i * 1.05) * 10}`, ton(BOIS, 0.16), 2.4); piece(x, ovale(a, b, 3.2), AMBRE, { o: 1, t: 1.3 }) }
  roue(20, -8); trait(x, 'M-28 -14 L-52 4', BRUN, 7); trait(x, 'M-28 -14 L-52 4', BOIS, 4)
  feuillage(x, [[-18, -36, 11], [0, -42, 13], [18, -38, 11], [8, -34, 11], [-8, -34, 11]], '#a08a4a', 2); for (const [a, b] of [[-14, -40], [6, -49], [20, -42]]) { piece(x, ovale(a, b, 7), '#a8602e', { o: 2.4 }); trait(x, `M${a} ${b - 6} q3 -5 6 -3`, '#5f8a3a', 2.4) }
  piece(x, 'M-34 -32 Q0 -24 36 -34 L30 -10 Q0 -2 -28 -9 Z', '#7a5a3e', { o: 4 }); trait(x, 'M-31 -20 Q0 -13 33 -22', ton('#7a5a3e', -0.4), 1.7); roue(-12, -4)
}
export const DECORS2: Partial<Record<TypeDecor, Dessin2>> = {
  maison: { boite: [-122, -200, 244, 262], dessine: maison, variantes: 6, ombre: [104, 52, 12] },
  phare: { boite: [-66, -240, 132, 266], dessine: phare, variantes: 1, ombre: [42, 20, 7] },
  arbre: { boite: [-72, -152, 144, 172], dessine: arbre, variantes: 12, ombre: [42, 19, 6], souple: 0.012 },
  buisson: { boite: [-36, -40, 72, 50], dessine: buisson, variantes: 3, ombre: [30, 12, 4], souple: 0.02 },
  lampion: { boite: [-64, -112, 128, 124], dessine: lampion, variantes: 2, ombre: [13, 6, 3] },
  puits: { boite: [-48, -112, 96, 140], dessine: puits, variantes: 1, ombre: [38, 18, 6] },
  etal: { boite: [-54, -96, 108, 120], dessine: etal, variantes: 1, ombre: [44, 18, 6] },
  tonneau: { boite: [-26, -50, 52, 66], dessine: tonneau, variantes: 1, ombre: [20, 9, 4] },
  charrette: { boite: [-60, -66, 104, 84], dessine: charrette, variantes: 1, ombre: [40, 15, 2] },
  fleurs: { boite: [-32, -28, 64, 42], dessine: fleurs, variantes: 8, ombre: [0, 0], souple: 0.05 },
  herbes: { boite: [-32, -30, 64, 42], dessine: herbes, variantes: 6, ombre: [0, 0], souple: 0.07 },
  ...DECORS_PLUS,
}
