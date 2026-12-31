import type { TypeDecor } from '../monde'
import { des, ovale, ton, type Ctx } from '../rendu/trait'
import type { Boite } from './atlas'
import { DECORS_PLUS } from './decors2'
import { BRUN, lueur, dans, feuillage, piece, plein, trait } from './pinceau'

/** Les décors, dessinés autour du centre de leur case. Le contour extérieur est ajouté par l'atlas. */
export type Dessin2 = { boite: Boite; /** `v` : variante (toit, métier) ou couleur du feuillage. */ dessine: (x: Ctx, g: number, v?: string) => void; variantes: number; ombre: [rx: number, ry: number, dx?: number]; souple?: number }
const BOIS = '#a8683a', PIERRE = '#b9a99a', AMBRE = '#f7a928', CREME = '#f6e3bd', FEUILLE = '#6fa53c'
const TOITS: Record<string, [toit: string, mur: string, volet: string]> = { rouge: ['#cf5638', '#f4dfb6', '#3f8a86'], bleu: ['#4a78a8', '#f7e6c4', '#d9893a'], vert: ['#5f9352', '#f2d9ae', '#b5483a'], jaune: ['#e0a03a', '#f5e2c4', '#6d5a9a'] }
const fleurette = (x: Ctx, a: number, b: number, r: number, c: string) => { for (let i = 0; i < 5; i++) plein(x, ovale(a + Math.cos(i * 1.257 - 1.5) * r, b + Math.sin(i * 1.257 - 1.5) * r * 0.85, r * 0.72), c); plein(x, ovale(a, b, r * 0.5), '#ffd45a') }
const lune = (x: Ctx, a: number, b: number, r: number, c = AMBRE) => piece(x, `M${a + r * 0.5} ${b - r} C${a - r * 0.9} ${b - r * 1.2} ${a - r * 1.4} ${b + r * 0.7} ${a - r * 0.1} ${b + r} C${a + r * 0.4} ${b + r * 1.05} ${a + r * 0.8} ${b + r * 0.8} ${a + r} ${b + r * 0.4} C${a - r * 0.2} ${b + r * 0.6} ${a - r * 0.5} ${b - r * 0.4} ${a + r * 0.5} ${b - r} Z`, c, { o: r * 0.22, clair: 0.5 })
const entre = (a: number[], b: number[], k: number) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]

function maison(x: Ctx, g: number, v = 'rouge') {
  const [toit, mur, volet] = TOITS[v] ?? TOITS.rouge, colombe = '#8a5434', pencheR = g % 2 ? 7 : -5
  // Le mur du pignon prend la lumière, le long mur est dans l'ombre.
  piece(x, 'M-3 45 L88 0 Q95 -30 96 -64 L0 -20 Z', ton(mur, -0.13), { o: 5 })
  piece(x, `M-90 0 Q-97 -34 -99 -58 Q-74 -84 ${-48 + pencheR} -118 Q-22 -72 2 -20 Q-2 14 -2 46 Z`, mur, { o: 4 })
  for (const d of ['M-90 0 L-2 46 L-1 34 L-91 -11 Z', 'M-2 46 L88 0 L89 -11 L-1 34 Z']) piece(x, d, PIERRE, { o: 2.4 })
  trait(x, 'M-72 9 v-11 M-50 20 v-11 M-26 33 v-11 M22 34 v-11 M46 22 v-11 M68 11 v-11', ton(PIERRE, -0.4), 1.6)
  const poutre = (d: string, e = 5.4) => { trait(x, d, BRUN, e + 2.8); trait(x, d, colombe, e) }
  poutre('M-96 -50 L1 -10'); poutre('M-2 34 L0 -20'); poutre('M88 -12 L93 -56'); poutre(`M${-48 + pencheR} -112 L${-48 + pencheR * 0.7} -34`, 4.4); poutre('M45 11 L48 -40', 4.4)
  // La porte ronde, son heurtoir en lune, une marche.
  piece(x, 'M-76 6 L-36 27 L-45 33 L-85 13 Z', ton(PIERRE, 0.2), { o: 1.6 }); piece(x, 'M-85 13 L-45 33 L-45 40 L-85 20 Z M-45 33 L-36 27 L-36 34 L-45 40 Z', PIERRE, { o: 1.6 }); piece(x, 'M-72 10 C-76 -24 -66 -38 -54 -33 C-40 -28 -37 -10 -38 27 Z', colombe, { o: 2 }); piece(x, 'M-68 9 C-71 -20 -64 -31 -55 -28 C-45 -24 -42 -8 -42.500 23 Z', volet, { o: 3 }); trait(x, 'M-60 -28 L-60 13 M-51 -25 L-51 18', ton(volet, -0.36), 1.6); lune(x, -46.500, -4, 3.4)
  piece(x, ovale(-20, 1, 8.4, 11, -0.1), colombe, { o: 1.6 }); piece(x, ovale(-20, 1, 5.4, 8, -0.1), '#ffd06a', { t: 1.4, o: 2.6, clair: 0.6 }); trait(x, 'M-20 -7 V9 M-25 -1 L-15 3', colombe, 1.8)
  piece(x, ovale(-49 + pencheR * 0.9, -76, 11.5), colombe, { o: 2 }); piece(x, ovale(-49 + pencheR * 0.9, -76, 8), '#5b4a86', { t: 1.4, o: 2 }); lune(x, -49 + pencheR * 0.9, -76, 4.6)
  for (const [a, b] of [[20, 0], [66, -23]]) {
    piece(x, `M${a - 9} ${b + 4} L${a - 8} ${b - 20} Q${a + 2} ${b - 32} ${a + 11} ${b - 29} L${a + 11} ${b - 6} Z`, '#ffcb62', { o: 3, clair: 0.55, t: 2.6 }); trait(x, `M${a + 1} ${b - 1} V${b - 27} M${a - 9} ${b - 9} L${a + 11} ${b - 18}`, colombe, 2)
    piece(x, `M${a - 18} ${b + 8} L${a - 17} ${b - 15} L${a - 9} ${b - 20} L${a - 9} ${b + 3} Z`, volet, { o: 1.8 }); piece(x, `M${a + 12} ${b - 7} L${a + 12} ${b - 30} L${a + 20} ${b - 33} L${a + 20} ${b - 11} Z`, volet, { o: 1.8 })
    piece(x, `M${a - 12} ${b + 6} L${a + 14} ${b - 7} L${a + 13} ${b} L${a - 11} ${b + 13} Z`, colombe, { o: 1.8 }); for (let i = 0; i < 4; i++) { plein(x, ovale(a - 9 + i * 6.6, b + 4 - i * 3.3, 4), FEUILLE); fleurette(x, a - 9 + i * 6.6, b + 1 - i * 3.3, 2.5, ['#ff8a7a', '#fff0d8', '#ffb8d0', '#ff8a7a'][i]) }
  }
  // Le toit fait le dos rond, une rangée d'écailles après l'autre.
  const F = [-58 + pencheR, -124], K = [58 + pencheR, -176], E = [112, -66], S = [6, -10], long = `M${F} Q${pencheR} -134 ${K} Q92 -120 ${E} Q62 -30 ${S} Q-22 -72 ${F} Z`
  piece(x, long, toit, { o: 6 })
  dans(x, long, () => {
    for (let r = 1; r < 8; r++) { const a = entre(F, S, r / 7.4), b = entre(K, E, r / 7.4); let d = ''; for (let i = 0; i < 11; i++) { const p = entre(a, b, i / 11), q = entre(a, b, (i + 1) / 11), f = Math.sin(((i + 0.5) / 11) * Math.PI) * 9; d += `M${p[0]} ${p[1] + f} Q${(p[0] + q[0]) / 2 + 2} ${(p[1] + q[1]) / 2 + 8 + f} ${q[0]} ${q[1] + f} ` } trait(x, d, ton(toit, -0.36), 1.9) }
    const s = des(g + 5); for (let i = 0; i < 9; i++) { const p = entre(entre(F, S, 0.1 + s() * 0.75), entre(K, E, 0.1 + s() * 0.75), s()); plein(x, ovale(p[0], p[1] + 6, 6, 4, -0.4), ton(toit, i % 2 ? 0.2 : -0.16)) }
  })
  piece(x, `M${F[0] - 5} ${F[1] - 5} Q-30 -74 ${S} L${S[0] - 8} ${S[1] + 5} Q-34 -56 ${F[0]} ${F[1] + 12} Q-84 -74 -106 -46 L-114 -54 Q-84 -88 ${F[0] - 5} ${F[1] - 5} Z`, ton(toit, 0.12), { o: 2.6 })
  piece(x, `M${F[0] - 6} ${F[1] - 7} Q${pencheR} -142 ${K[0] + 5} ${K[1] - 4} L${K[0] + 5} ${K[1] + 5} Q${pencheR} -130 ${F[0] - 2} ${F[1] + 5} Z`, ton(toit, 0.2), { o: 2 })
  piece(x, 'M28 -132 L30 -172 Q26 -192 40 -196 L56 -204 Q58 -190 51 -180 L52 -142 Z', PIERRE, { o: 3.4 }); trait(x, 'M31 -150 h12 M42 -160 h9 M30 -168 h9', ton(PIERRE, -0.36), 1.5); piece(x, 'M27 -184 Q36 -202 58 -207 L61 -200 Q42 -194 32 -180 Z', ton(toit, -0.05), { o: 1.8 })
  // Une plante grimpe au coin : le village n'est jamais tout à fait d'équerre.
  if (g % 3 < 2) feuillage(x, [[84, 0, 9], [90, -13, 8], [83, -25, 7], [91, -36, 6], [75, 8, 7]], FEUILLE, 1.6)
}
function phare(x: Ctx) {
  x.scale(0.8, 0.74)
  lueur(x, 0, -262, 74, '#ffc04a', 0.6)
  piece(x, 'M-42 0 Q-40 22 0 25 Q41 22 42 0 Q38 -20 0 -20 Q-38 -20 -42 0 Z', PIERRE, { o: 5 }); trait(x, 'M-24 9 v12 M2 12 v12 M24 9 v12 M-40 4 Q0 24 41 3', ton(PIERRE, -0.36), 1.7)
  const tour = 'M-33 5 C-25 -56 -29 -128 -20 -206 L22 -206 C29 -128 25 -56 34 5 Q0 22 -33 5 Z'
  piece(x, tour, CREME, { o: 8 })
  dans(x, tour, () => { for (const y of [-46, -112, -178]) { piece(x, `M-40 ${y} Q0 ${y + 18} 42 ${y - 3} L42 ${y + 24} Q0 ${y + 45} -40 ${y + 27} Z`, '#7a5aa8', { o: 7 }) } trait(x, 'M-14 -14 h11 M8 -76 h11 M-15 -84 h9 M7 -146 h9 M-11 -154 h8', ton(CREME, -0.34), 1.8) })
  piece(x, 'M-15 13 C-18 -26 -9 -34 0 -34 C10 -34 17 -24 15 13 Q0 17 -15 13 Z', BOIS, { o: 2.4 }); trait(x, 'M-5 -32 V14 M5 -32 V14', ton(BOIS, -0.36), 1.6); lune(x, 9, -8, 3.4)
  for (const y of [-88, -150]) { piece(x, ovale(2, y, 8, 11), BOIS, { o: 1.8 }); piece(x, ovale(2, y, 5, 7.6), '#ffd06a', { t: 1.4, o: 2, clair: 0.6 }); trait(x, `M2 ${y - 7} v14`, BOIS, 1.6) }
  // La galerie de bois, un peu de travers, et la lampe cassée où brûle un quartier de lune.
  piece(x, 'M-37 -211 Q0 -190 39 -214 L35 -201 Q0 -180 -33 -199 Z', BOIS, { o: 2.6 }); piece(x, 'M-19 -214 L-17 -246 L19 -247 L21 -215 Q0 -205 -19 -214 Z', '#ffd873', { o: 4, clair: 0.6 }); trait(x, 'M-6 -209 V-246 M8 -209 V-246', BRUN, 2)
  trait(x, 'M-36 -211 V-227 M-18 -204 V-220 M2 -201 V-217 M20 -204 V-220 M37 -213 V-229', BRUN, 4.6); trait(x, 'M-36 -211 V-227 M-18 -204 V-220 M2 -201 V-217 M20 -204 V-220 M37 -213 V-229', BOIS, 2.2); trait(x, 'M-37 -227 Q0 -206 38 -229', BRUN, 5.6); trait(x, 'M-37 -227 Q0 -206 38 -229', ton(BOIS, 0.16), 3)
  piece(x, 'M-27 -243 C-16 -254 -10 -262 -6 -274 L10 -274 C13 -262 20 -254 30 -245 Q0 -231 -27 -243 Z', '#cf5638', { o: 4 }); lune(x, 2, -290, 19)
}
function arbre(x: Ctx, g: number, v?: string) {
  const s = des(g * 97 + 11), d = g % 2 ? 1 : -1, c = v ?? ['#6fa53c', '#86ad38', '#5b9a4a', '#a3ad3a'][g % 4]
  piece(x, `M-13 8 C-9 -4 ${-10 + d * 4} -22 ${-7 + d * 10} -44 L${-15 + d * 6} -66 L${-5 + d * 7} -56 L${d * 9} -74 L${7 + d * 8} -56 L${17 + d * 6} -68 L${9 + d * 9} -42 C${7 + d * 4} -22 10 -6 16 7 Q8 5 4 11 Q-2 5 -13 8 Z`, '#8d5a3a', { o: 4 })
  trait(x, `M${-2 + d * 2} -8 q${d * 4} -14 ${d * 5} -26 M4 -4 q2 -8 ${2 + d * 3} -15`, ton('#8d5a3a', -0.4), 1.7); piece(x, ovale(1 + d * 4, -25, 3.4, 4.6), '#4a2c30', { t: 1.3, ombre: 0, clair: 0 })
  const X = d * 7, l: [number, number, number][] = [[X - 30, -74, 19], [X + 31, -76, 18], [X, -70, 21], [X - 22, -96, 21], [X + 20, -98, 22], [X - 1, -115, 22], [X - 40 + s() * 6, -86, 11], [X + 41 - s() * 6, -90, 11]]
  feuillage(x, l, c)
  // Des gouttes d'ambre poussent parfois entre les feuilles.
  if (g % 3 === 0) for (const [a, b] of [[-26, -70], [14, -84], [30, -66], [-8, -103]]) { lueur(x, X + a, b, 11, '#ffc04a', 0.5); piece(x, `M${X + a} ${b - 7} C${X + a + 6} ${b} ${X + a + 4} ${b + 6} ${X + a} ${b + 6} C${X + a - 4} ${b + 6} ${X + a - 6} ${b} ${X + a} ${b - 7} Z`, AMBRE, { t: 1.4, o: 1.8, clair: 0.6 }) }
}
function buisson(x: Ctx, g: number, v?: string) {
  feuillage(x, [[-17, -8, 13], [17, -8, 12], [0, -7, 14], [-8, -21, 13], [9, -20, 12]], v ?? ['#5f9a44', '#7aa83c', '#4f8f56'][g % 3], 2.2)
  const c = ['#ffb8d0', '#fff0d8', '#ffcf5e'][g % 3]; for (const [a, b] of [[-18, -10], [-6, -25], [8, -12], [18, -15], [-3, -4]]) fleurette(x, a, b, 2.7, c)
}
function lampion(x: Ctx, g: number) {
  const d = g % 2 ? 1 : -1
  lueur(x, d * 14, -62, 46, '#ffc04a', 0.6); piece(x, 'M-11 3 Q0 -8 11 3 Q0 11 -11 3 Z', PIERRE, { o: 2 })
  const m = `M0 1 C${-d * 7} -34 ${-d * 8} -88 ${d * 6} -91 C${d * 15} -92 ${d * 17} -84 ${d * 14} -78`; trait(x, m, BRUN, 8.6); trait(x, m, '#6d4f8a', 5.4); trait(x, `M${-d * 2 - 1.4} -14 C${-d * 7 - 1} -44 ${-d * 6 - 1} -76 ${d * 1} -86`, ton('#6d4f8a', 0.3), 1.6)
  piece(x, ovale(d * 14, -62, 13, 14.5), '#ffc74e', { o: 3.6, clair: 0.6 }); trait(x, `M${d * 14} -76 V-48 M${d * 14 - 7} -74 Q${d * 14 - 12} -62 ${d * 14 - 7} -50 M${d * 14 + 7} -74 Q${d * 14 + 12} -62 ${d * 14 + 7} -50`, '#c9702c', 1.5); for (const y of [-76, -48]) piece(x, ovale(d * 14, y, 6.6, 2.8), '#6d4f8a', { o: 1, t: 1.4 })
}
function puits(x: Ctx) {
  trait(x, 'M-25 -8 L-23 -66', BRUN, 9); trait(x, 'M-25 -8 L-23 -66', BOIS, 5.8)
  piece(x, 'M-33 -20 Q-35 4 -28 12 Q0 28 29 12 Q35 4 33 -20 Z', PIERRE, { o: 5 }); trait(x, 'M-32 -8 Q0 11 33 -8 M-30 3 Q0 21 31 3 M-16 -1 v11 M4 3 v11 M20 -2 v10 M-7 -11 v12 M14 -11 v11', ton(PIERRE, -0.38), 1.7)
  piece(x, ovale(0, -20, 34, 15), ton(PIERRE, 0.2), { o: 2.6 }); piece(x, ovale(0, -20, 25, 10), '#3a5f86', { o: 4, ombre: 0.2, clair: 0 }); lune(x, 6, -18, 4.6, '#ffd873')
  trait(x, 'M25 -6 L24 -66', BRUN, 9); trait(x, 'M25 -6 L24 -66', BOIS, 5.8); trait(x, 'M-24 -50 L25 -50', BRUN, 8); trait(x, 'M-24 -50 L25 -50', '#c48a4c', 4.8); trait(x, 'M4 -48 V-32', '#f0dcb0', 2.4); piece(x, 'M-4 -33 L12 -33 L10 -20 Q4 -17 -2 -20 Z', BOIS, { o: 2 })
  piece(x, 'M-40 -58 Q-20 -92 -4 -100 Q20 -96 42 -60 Q0 -44 -40 -58 Z', '#4f8f8a', { o: 4 }); trait(x, 'M-31 -66 Q0 -54 33 -68 M-20 -80 Q2 -70 22 -82 M-16 -62 L-8 -92 M2 -58 L0 -96 M20 -62 L8 -92', ton('#4f8f8a', -0.38), 1.7); piece(x, ovale(-3, -101, 5), AMBRE)
}
function etal(x: Ctx) {
  for (const a of [-31, 31]) { trait(x, `M${a} 8 L${a * 0.98} -62`, BRUN, 8); trait(x, `M${a} 8 L${a * 0.98} -62`, BOIS, 5) }
  piece(x, 'M-37 -24 L37 -27 L36 11 Q0 20 -36 12 Z', BOIS, { o: 4 }); trait(x, 'M-20 -22 V14 M-3 -22 V17 M16 -22 V15', ton(BOIS, -0.4), 1.7); piece(x, 'M-41 -31 Q0 -38 41 -33 L39 -22 Q0 -17 -39 -21 Z', ton(BOIS, 0.24), { o: 2.4 })
  piece(x, 'M-32 -30 L-10 -30 L-13 -18 L-30 -18 Z', '#c98a4a', { o: 2 }); for (const [a, b, c] of [[-27, -32, '#d8432f'], [-20, -35, '#e8a23a'], [-14, -32, '#d8432f'], [-3, -32, '#8fae3e'], [5, -33, '#8fae3e']] as const) piece(x, ovale(a, b, 5), c, { o: 1.8, t: 1.4 }); piece(x, 'M15 -29 C12 -40 16 -42 18 -48 L25 -48 C27 -42 32 -40 29 -28 Z', '#7a5aa8', { o: 2 }); lune(x, 22, -36, 3)
  for (let i = 0; i < 5; i++) { const a = -46 + i * 18.4, b = a + 18.4; piece(x, `M${a * 0.72} -86 L${b * 0.72} -86 L${b} -56 Q${(a + b) / 2} -44 ${a} -56 Z`, i % 2 ? CREME : '#d9574a', { o: 2.6 }) }
}
function tonneau(x: Ctx) { piece(x, 'M-15 -34 Q0 -40 15 -34 Q22 -14 15 5 Q0 13 -15 5 Q-22 -14 -15 -34 Z', BOIS, { o: 3.6 }); trait(x, 'M-6 -34 Q-9 -14 -6 8 M6 -34 Q9 -14 6 8', ton(BOIS, -0.4), 1.5); for (const y of [-25, -5]) { trait(x, `M-18 ${y} Q0 ${y + 9} 18 ${y}`, BRUN, 6); trait(x, `M-18 ${y} Q0 ${y + 9} 18 ${y}`, '#8f8aa0', 3.2) } piece(x, ovale(0, -35, 15, 6), ton(BOIS, 0.26), { o: 2 }); piece(x, 'M-7 -37 q4 -9 9 0 Z', '#d8432f', { o: 1.4 }) }
function charrette(x: Ctx) {
  const roue = (a: number, b: number) => { piece(x, ovale(a, b, 13.5), BOIS, { o: 2 }); piece(x, ovale(a, b, 8.6), '#5c4038', { t: 1.4, ombre: 0, clair: 0 }); for (let i = 0; i < 6; i++) trait(x, `M${a} ${b} l${Math.cos(i * 1.05) * 10} ${Math.sin(i * 1.05) * 10}`, ton(BOIS, 0.16), 2.4); piece(x, ovale(a, b, 3.2), AMBRE, { o: 1, t: 1.3 }) }
  roue(20, -8); trait(x, 'M-28 -14 L-52 4', BRUN, 7); trait(x, 'M-28 -14 L-52 4', BOIS, 4)
  feuillage(x, [[-18, -36, 11], [0, -42, 13], [18, -38, 11], [8, -34, 11], [-8, -34, 11]], '#e6b93e', 2); for (const [a, b] of [[-14, -40], [6, -49], [20, -42]]) { piece(x, ovale(a, b, 7), '#e07a34', { o: 2.4 }); trait(x, `M${a} ${b - 6} q3 -5 6 -3`, '#5f8a3a', 2.4) }
  piece(x, 'M-34 -32 Q0 -24 36 -34 L30 -10 Q0 -2 -28 -9 Z', '#c48a4c', { o: 4 }); trait(x, 'M-31 -20 Q0 -13 33 -22', ton('#c48a4c', -0.4), 1.7); roue(-12, -4)
}
function fleurs(x: Ctx, g: number) { const s = des(g * 31 + 7), c = ['#ff9a86', '#fff0d8', '#c9a2f0', '#ffcf5e'][g % 4]; for (let i = 0; i < 6; i++) { const a = -20 + i * 8 + s() * 5, b = -2 + s() * 9 - 4, h = 7 + s() * 8; trait(x, `M${a} ${b} q1 ${-h / 2} 0 ${-h}`, '#4f8238', 1.9); plein(x, `M${a} ${b - 1} q5 -5 7 -3 q-2 4 -7 3 Z`, '#6fa53c'); fleurette(x, a, b - h, 3.2, BRUN); fleurette(x, a, b - h, 2.6, c) } }
function herbes(x: Ctx, g: number, v?: string) { const s = des(g * 53 + 3); for (let k = 0; k < 2; k++) { const X = -9 + k * 19, Y = s() * 6 - 3; for (let i = 0; i < 6; i++) { const a = X - 7 + i * 2.8, d = (i - 2.5) * 2.4, h = 10 + s() * 9; piece(x, `M${a - 1.7} ${Y} Q${a + d * 0.3} ${Y - h * 0.7} ${a + d} ${Y - h} Q${a + d * 0.6 + 2} ${Y - h * 0.5} ${a + 1.9} ${Y} Z`, ton(v ?? '#88b54b', i % 2 ? 0.12 : -0.05), { t: 1, o: 1, encre: ton(v ?? '#88b54b', -0.26) }) } } }
export const DECORS2: Partial<Record<TypeDecor, Dessin2>> = {
  maison: { boite: [-122, -218, 244, 272], dessine: maison, variantes: 6, ombre: [104, 52, 12] },
  phare: { boite: [-66, -256, 132, 280], dessine: phare, variantes: 1, ombre: [42, 20, 7] },
  arbre: { boite: [-68, -146, 136, 164], dessine: arbre, variantes: 12, ombre: [42, 19, 6], souple: 0.012 },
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
