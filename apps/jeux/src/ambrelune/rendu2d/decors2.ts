import type { TypeDecor } from '../monde'
import { des, ovale, ton, type Ctx } from '../rendu/trait'
import type { Dessin2 } from './decors'
import { BRUN, dans, feuillage, lueur, piece, plein, trait } from './pinceau'

/** Les décors des autres lieux : bois, champs, eau, pierre et galeries. Même trait et même lumière que la Place du Berceau. */
const BOIS = '#6b4a34', PIERRE = '#77716c', AMBRE = '#d9962f', CREME = '#b5a78c', OS = '#b8ab92'
const bois = (x: Ctx, d: string, e: number, c = BOIS) => { trait(x, d, BRUN, e + 3); trait(x, d, c, e) }
const eclat = (x: Ctx, a: number, b: number, l: number, h: number, r: number, c: string) => {
  x.save(); x.translate(a, b); x.rotate(r)
  piece(x, `M${-l} 0 L${-l * 0.9} ${-h * 0.68} L${-l * 0.1} ${-h} L${l * 0.85} ${-h * 0.72} L${l} 0 Q0 ${l * 0.5} ${-l} 0 Z`, c, { o: l * 0.4, clair: 0.4 })
  plein(x, `M${-l * 0.75} ${-h * 0.06} L${-l * 0.65} ${-h * 0.62} L${-l * 0.1} ${-h * 0.86} L${-l * 0.18} ${-h * 0.02} Z`, ton(c, 0.35)); trait(x, `M${-l * 0.12} ${-h * 0.95} L${-l * 0.12} ${l * 0.1}`, ton(c, -0.3), 1.4); x.restore()
}

function pin(x: Ctx, g: number, v?: string) {
  const c = v ?? ['#4f8a55', '#43805c', '#5f9150', '#3f7660'][g % 4], d = (g % 3) - 1
  piece(x, 'M-8 6 C-6 -6 -6 -20 -5 -30 L6 -30 C6 -18 8 -6 11 5 Q2 11 -8 6 Z', '#54402f', { o: 3 })
  // Trois jupes de branches, chacune un peu de travers, comme un chapeau trop grand.
  for (const [b, l, h, k] of [[-20, 37, 46, 0.3], [-52, 30, 44, 0.6], [-84, 21, 44, 1]] as const) {
    const X = d * 6 * k, p = `M${X - l} ${b} Q${X - l * 0.4} ${b - h * 0.42} ${X * 1.4 + d * 3} ${b - h} Q${X + l * 0.4} ${b - h * 0.42} ${X + l} ${b - 1} Q${X + l * 0.75} ${b + 9} ${X + l * 0.52} ${b + 3} Q${X + l * 0.3} ${b + 13} ${X + l * 0.04} ${b + 6} Q${X - l * 0.24} ${b + 14} ${X - l * 0.48} ${b + 4} Q${X - l * 0.78} ${b + 10} ${X - l} ${b} Z`
    piece(x, p, c, { o: 6, clair: 0.16 }); dans(x, p, () => { for (let i = 0; i < 5; i++) trait(x, `M${X - l * 0.7 + i * l * 0.34} ${b - 4 - (i % 2) * 7} q4 5 9 1`, ton(c, i % 2 ? -0.4 : 0.2), 1.7) })
  }
  if (g % 4 === 1) for (const [a, b] of [[-17, -23], [12, -54]]) { trait(x, `M${a} ${b} v6`, BRUN, 2); piece(x, ovale(a, b + 11, 4, 6), '#b5743c', { o: 1.4, t: 1.4 }) }
}
function fruitier(x: Ctx, g: number) {
  const s = des(g * 71 + 5), d = g % 2 ? 1 : -1, c = ['#86ad38', '#6fa53c'][g % 2], f = ['#d8432f', '#f09a2e', '#c85a8a'][g % 3]
  piece(x, `M-11 7 C-7 -4 ${-9 + d * 3} -18 ${-6 + d * 6} -32 L${-20 + d * 3} -52 L${-9 + d * 3} -48 L${d * 5} -60 L${6 + d * 5} -46 L${21 + d * 3} -54 L${8 + d * 6} -31 C7 -16 9 -4 14 6 Q2 12 -11 7 Z`, '#96623e', { o: 3.6 })
  const X = d * 5; feuillage(x, [[X - 27, -60, 18], [X + 27, -60, 18], [X, -56, 19], [X - 17, -80, 19], [X + 17, -81, 19], [X, -91, 15]], c)
  for (const [a, b] of [[-30, -56], [-13, -66], [9, -53], [28, -64], [-20, -86], [12, -84], [0, -98]]) { const A = X + a + s() * 5, B = b + s() * 5; piece(x, ovale(A, B, 6.4), f, { o: 2.2, t: 1.6, clair: 0.4 }); trait(x, `M${A} ${B - 6} q2 -4 5 -4`, '#5f7a2f', 2) }
}
/** Des champignons de sous-bois : maigres, déchirés, en grappe sur le bois mort. */
function champi(x: Ctx, g: number) {
  const c = ['#6d4238', '#544c62', '#4a5c58', '#75603c'][g % 4], s = des(g * 23 + 5)
  for (let i = 0; i < 8; i++) {
    const a = -20 + i * 5.6 + s() * 4, b = 2 + s() * 7 - 3, h = 12 + s() * 20 - Math.abs(a) * 0.3, l = 5 + s() * 5, d = (s() - 0.5) * 7
    trait(x, `M${a} ${b} Q${a - d * 0.4} ${b - h * 0.5} ${a + d} ${b - h}`, '#1d1614', 3.6); trait(x, `M${a} ${b} Q${a - d * 0.4} ${b - h * 0.5} ${a + d} ${b - h}`, CREME, 2.2)
    const u = a + d, v = b - h; plein(x, ovale(u, v + 1, l * 0.9, l * 0.3), '#2a211f'); piece(x, `M${u - l} ${v + 1.500} Q${u - l * 0.7} ${v - l * 0.7} ${u - 1} ${v - l * 0.95} Q${u + l * 0.8} ${v - l * 0.6} ${u + l} ${v + 1} L${u + l * 0.5} ${v - 0.4} L${u + l * 0.2} ${v + 1.8} L${u - l * 0.4} ${v} Z`, ton(c, (s() - 0.5) * 0.2), { o: 1.8 })
  }
  if (g % 2) lueur(x, 0, -14, 22, '#7fb8a0', 0.2)
}
function rocher(x: Ctx, g: number, v?: string) {
  const c = v ?? ['#77716c', '#6f6a70', '#807462'][g % 3], l = [
    'M-33 6 C-38 -8 -30 -20 -22 -32 L-6 -43 L11 -38 L25 -24 C35 -14 36 -2 31 7 Q0 19 -33 6 Z',
    'M-31 6 L-34 -13 L-19 -21 L-13 -46 L2 -56 L14 -44 L17 -22 L32 -13 C36 -4 34 4 29 8 Q0 18 -31 6 Z',
    'M-35 5 C-38 -8 -29 -17 -17 -20 L-6 -34 L13 -37 L27 -21 L36 -6 Q36 5 30 8 Q-3 18 -35 5 Z'][g % 3]
  piece(x, l, c, { o: 7, clair: 0.26 })
  dans(x, l, () => { plein(x, ['M-22 -32 L-6 -43 L11 -38 L-2 -24 Z', 'M-13 -46 L2 -56 L14 -44 L1 -36 Z', 'M-6 -34 L13 -37 L27 -21 L3 -19 Z'][g % 3], ton(c, 0.24)); trait(x, 'M-4 -22 L2 -8 L-5 3 M14 -20 L19 -8 M-24 -10 L-16 -4', ton(c, -0.38), 1.7) })
  if (g % 4 < 2) for (const [a, b, r] of [[-24, 4, 8], [-15, 7, 6], [22, 6, 7]]) { plein(x, ovale(a, b, r, r * 0.55), '#5f8a48'); plein(x, ovale(a - 1, b - 1.4, r * 0.7, r * 0.34), '#86b05a') }
}
function cristal(x: Ctx, g: number) {
  const c = g % 4 === 3 ? '#a47fe0' : AMBRE
  lueur(x, 0, -26, 58, ton(c, 0.2), 0.5); eclat(x, 14, 0, 8, 36, 0.3, c); eclat(x, -15, 1, 7, 30, -0.36, c); eclat(x, -1, 3, 11, 58 + (g % 3) * 6, -0.04, c); eclat(x, 9, 6, 5, 18, 0.5, c); eclat(x, -10, 6, 5, 16, -0.2, c)
  piece(x, 'M-23 6 Q-20 -3 -11 1 Q-2 -4 6 2 Q17 -4 23 5 Q2 16 -23 6 Z', '#8d7a82', { o: 2.6 })
}
function souche(x: Ctx, g: number) {
  piece(x, 'M-24 8 C-16 2 -18 -8 -17 -17 L17 -18 C17 -8 17 0 27 6 Q15 9 11 14 Q3 9 -4 14 Q-11 9 -24 8 Z', '#54402f', { o: 4 }); trait(x, 'M-9 -10 V5 M2 -8 V8 M11 -11 V3', ton('#54402f', -0.4), 1.6)
  piece(x, ovale(0, -18, 17.5, 8.5), '#8d7050', { o: 2 }); trait(x, ovale(0, -18, 11, 5), '#5c4230', 1.5); trait(x, ovale(1, -18, 5, 2.2), '#5c4230', 1.5)
  if (g % 2) { piece(x, 'M10 -6 Q22 -14 27 -5 Q20 0 11 0 Z', '#96703a', { o: 1.8, t: 1.4 }); piece(x, 'M12 3 Q21 -3 25 4 Q19 8 12 7 Z', '#96703a', { o: 1.4, t: 1.4 }) } else for (const [a, b, r] of [[-17, 6, 7], [-10, 9, 5]]) plein(x, ovale(a, b, r, r * 0.6), '#5b6b3c')
}
function barriere(x: Ctx, g: number) { const s = g % 2 ? 1 : -1; for (const y of [-22, -10]) bois(x, `M-34 ${y + s * 14} L34 ${y - s * 14}`, 5); for (const a of [-28, 0, 28]) { const b = -s * a * 0.42; piece(x, `M${a - 5} ${b + 4} L${a - 5} ${b - 29} L${a + 1} ${b - 36} L${a + 6} ${b - 28} L${a + 5} ${b + 5} Z`, ton(BOIS, 0.14), { o: 2.4 }) } }
function cailloux(x: Ctx, g: number) { const s = des(g * 19 + 2); for (let i = 0; i < 5; i++) { const a = -18 + i * 9 + s() * 5, b = s() * 12 - 6, r = 3 + s() * 4; piece(x, `M${a - r} ${b} Q${a - r * 0.7} ${b - r} ${a} ${b - r * 0.9} Q${a + r} ${b - r * 0.7} ${a + r} ${b} Q${a} ${b + r * 0.6} ${a - r} ${b} Z`, ['#847a70', '#716a70', '#8f836e'][i % 3], { o: 1.6, t: 1.2 }) } }
function roseaux(x: Ctx, g: number) { const s = des(g * 41 + 9); for (let i = 0; i < 8; i++) { const a = -18 + i * 5, d = (i - 3.5) * 1.6 + s() * 4, h = 26 + s() * 18; piece(x, `M${a - 2} 3 Q${a + d * 0.2} ${-h * 0.6} ${a + d} ${-h} Q${a + d * 0.6 + 2.4} ${-h * 0.5} ${a + 2} 3 Z`, i % 2 ? '#7fae52' : '#5f9558', { t: 1.1, o: 1.2 }); if (i % 3 === 1) { trait(x, `M${a} 0 Q${a + d * 0.3} ${-h * 0.7} ${a + d * 0.9} ${-h - 10}`, '#5f8248', 2.2); piece(x, ovale(a + d * 0.86, -h - 6, 3.4, 8, 0.06), '#54402f', { o: 1.4, t: 1.4 }) } } }
function nenuphar(x: Ctx, g: number) {
  const f = (a: number, b: number, r: number) => { piece(x, `M${a} ${b} L${a + r} ${b - r * 0.28} C${a + r * 0.9} ${b + r * 0.6} ${a - r * 0.9} ${b + r * 0.66} ${a - r} ${b} C${a - r} ${b - r * 0.6} ${a + r * 0.4} ${b - r * 0.62} ${a + r * 0.72} ${b - r * 0.4} Z`, '#6fae58', { o: 2 }); trait(x, `M${a - 1} ${b} L${a - r * 0.7} ${b - 1} M${a - 1} ${b} L${a - r * 0.3} ${b + r * 0.36}`, ton('#6fae58', -0.3), 1.2) }
  f(-7, 0, 17); f(16, 6, 10)
  if (g % 3 !== 2) { const c = g % 2 ? '#ffb8d0' : '#fff0f4'; for (const r of [-1.1, -0.55, 0, 0.55, 1.1]) { x.save(); x.translate(-7, -3); x.rotate(r); piece(x, 'M-3.600 0 Q-5 -9 0 -14 Q5 -9 3.600 0 Z', c, { o: 1.4, t: 1.2 }); x.restore() } plein(x, ovale(-7, -4, 3, 2.2), '#ffcf5e') }
}
function moulin(x: Ctx) {
  piece(x, 'M-50 2 Q-48 32 0 38 Q50 32 50 0 Q46 -18 0 -20 Q-46 -18 -50 2 Z', PIERRE, { o: 6 }); trait(x, 'M-30 16 v13 M-8 21 v13 M16 21 v12 M36 13 v12 M-48 8 Q0 36 48 6', ton(PIERRE, -0.36), 1.8)
  const t = 'M-41 6 C-34 -40 -32 -80 -28 -122 L28 -124 C32 -80 35 -40 42 4 Q0 26 -41 6 Z'; piece(x, t, CREME, { o: 10 })
  dans(x, t, () => { for (const y of [-26, -78]) bois(x, `M-44 ${y} Q0 ${y + 15} 44 ${y - 2}`, 5, '#8a5434'); trait(x, 'M-18 -52 h13 M10 -58 h12 M-14 -100 h10', ton(CREME, -0.3), 1.8) })
  piece(x, 'M-17 16 C-20 -20 -11 -32 0 -32 C11 -32 19 -20 17 16 Q0 21 -17 16 Z', BOIS, { o: 3 }); trait(x, 'M-6 -30 V17 M6 -30 V17', ton(BOIS, -0.36), 1.7); piece(x, ovale(10, -4, 2.8), AMBRE, { t: 1.4, o: 1 })
  piece(x, ovale(17, -62, 9, 12), BOIS, { o: 2 }); piece(x, ovale(17, -62, 5.8, 8.6), '#ffd06a', { t: 1.4, o: 2, clair: 0.6 })
  piece(x, 'M-37 -118 C-30 -142 -14 -164 8 -174 C22 -158 34 -140 38 -120 Q0 -103 -37 -118 Z', '#cf5638', { o: 6 }); trait(x, 'M-28 -126 Q0 -112 32 -128 M-19 -141 Q2 -130 25 -143 M-8 -156 Q4 -149 17 -158', ton('#cf5638', -0.36), 1.9)
  piece(x, 'M2 -170 Q18 -186 34 -180 Q24 -176 26 -168 Q12 -172 4 -164 Z', '#e9b64c', { o: 2 })
  // Les ailes tournent à part : voir `ailes`.
}
/** Les ailes du moulin, autour de leur moyeu. */
export function ailes(x: Ctx) {
  for (let i = 0; i < 4; i++) { x.save(); x.rotate(i * Math.PI / 2 + 0.2); bois(x, 'M0 0 L0 -76', 4.4, '#8a5434'); piece(x, 'M3 -18 Q24 -22 21 -40 L18 -76 L2 -76 Z', i % 2 ? '#f4dfb6' : '#e8b8a0', { o: 3.4 }); trait(x, 'M3 -34 H20 M3 -48 H19 M3 -62 H18', '#8a5434', 1.8); x.restore() }
  piece(x, ovale(0, 0, 8), AMBRE, { o: 2.6 })
}
function epouvantail(x: Ctx) {
  bois(x, 'M0 6 L-1 -68', 6); bois(x, 'M-36 -48 L36 -54', 5); for (const s of [-1, 1]) for (const r of [-6, 0, 6]) trait(x, `M${s * 34} ${s > 0 ? -54 : -48} l${s * 12} ${r - 2}`, '#e6c04a', 3)
  piece(x, 'M-31 -57 Q0 -64 31 -62 L30 -44 L17 -45 L19 -14 L10 -18 L4 -10 L-5 -17 L-13 -10 L-17 -43 L-31 -39 Z', '#5f8f92', { o: 5 }); piece(x, 'M3 -36 L15 -38 L15 -26 L4 -24 Z', '#d9574a', { o: 1.6, t: 1.4 })
  piece(x, ovale(0, -76, 15, 14), '#e8cf9a', { o: 4 }); plein(x, ovale(-5, -77, 2.4, 3), BRUN); plein(x, ovale(6, -78, 2.4, 3), BRUN); trait(x, 'M-7 -70 Q1 -64 9 -71', BRUN, 1.9); piece(x, 'M-25 -83 Q0 -74 25 -86 Q12 -92 9 -94 L4 -112 L-13 -107 L-12 -91 Q-20 -90 -25 -83 Z', '#c08a3c', { o: 4 })
  piece(x, 'M25 -62 Q23 -72 32 -74 Q40 -73 38 -63 L45 -57 L33 -57 Z', '#4a4460', { o: 2 }); plein(x, ovale(33, -69, 1.6), '#ffd45a'); plein(x, 'M37 -70 l8 2 l-8 3 Z', '#f09a2e')
}
function ruche(x: Ctx, g: number) {
  bois(x, 'M-15 7 L-14 -5 M15 7 L14 -5', 5); piece(x, 'M-22 -4 L22 -6 L22 1 L-22 3 Z', BOIS, { o: 2 })
  for (const [y, l] of [[-10, 21], [-21, 20], [-31, 16], [-40, 10]]) piece(x, `M${-l} ${y + 5} Q${-l - 4} ${y - 4} ${-l + 4} ${y - 7} Q0 ${y - 11} ${l - 4} ${y - 7} Q${l + 4} ${y - 4} ${l} ${y + 5} Q0 ${y + 10} ${-l} ${y + 5} Z`, '#eab64a', { o: 3 }); plein(x, ovale(1, -12, 6, 7), '#5a3320')
  for (const [a, b] of [[-25, -34], [26, -28], [16, -52 + (g % 2) * 6]]) { plein(x, ovale(a - 2, b - 4, 3, 4, -0.4), '#ffffffcc'); piece(x, ovale(a, b, 4, 3), '#ffcf4a', { o: 1, t: 1.2 }); trait(x, `M${a} ${b - 3} v6`, BRUN, 1.4) }
}
function gueule(x: Ctx) {
  // Un museau de pierre : le Terrier bâille, deux yeux d'ambre au-dessus de la grille.
  const c = '#9c8a92', t = 'M-118 26 C-132 -20 -112 -62 -92 -92 L-70 -128 L-50 -112 C-24 -146 32 -148 54 -112 L78 -132 L96 -88 C118 -56 130 -16 116 26 Q60 56 0 58 Q-64 54 -118 26 Z'
  piece(x, t, c, { o: 14, clair: 0.24 }); dans(x, t, () => { plein(x, 'M-92 -92 L-70 -128 L-50 -112 L-68 -84 Z M54 -112 L78 -132 L96 -88 L74 -82 Z', ton(c, 0.2)); trait(x, 'M-96 -40 L-82 -26 L-92 -6 M92 -46 L82 -24 L94 -4 M-20 -122 L-14 -106 M22 -124 L16 -106', ton(c, -0.4), 2.4) })
  const b = 'M-64 46 C-74 -10 -52 -60 0 -62 C52 -60 74 -12 64 46 Q0 66 -64 46 Z'; piece(x, b, '#2e1c3c', { o: 0, ombre: 0, clair: 0 }); lueur(x, 0, 24, 56, '#ff9a3c', 0.42)
  for (const [a, h] of [[-42, 24], [-20, 31], [4, 29], [27, 27], [46, 20]]) piece(x, `M${a - 9} ${-55 + Math.abs(a) * 0.36} L${a} ${-55 + Math.abs(a) * 0.36 + h} L${a + 10} ${-53 + Math.abs(a) * 0.36} Z`, OS, { o: 3 })
  for (const a of [-40, -20, 0, 20, 40]) bois(x, `M${a} ${-34 + Math.abs(a) * 0.3} V52`, 4, '#7c7488'); bois(x, 'M-58 6 Q0 14 58 5', 4, '#7c7488'); piece(x, ovale(0, 12, 11, 12), AMBRE, { o: 3 }); plein(x, 'M-2.500 8 a3.400 3.400 0 1 1 5 0 l1 9 h-7 Z', BRUN)
  for (const s of [-1, 1]) { lueur(x, s * 40, -88, 28, '#ffb53c', 0.7); piece(x, ovale(s * 40, -88, 13, 9, s * 0.3), '#ffc64e', { o: 3, clair: 0.5 }); plein(x, ovale(s * 38, -87, 3.4, 7), BRUN); bois(x, `M${s * 26} ${-98} L${s * 55} ${-107}`, 5, ton(c, -0.2)) }
}
function bateau(x: Ctx) {
  bois(x, 'M6 -14 L4 -168', 7); bois(x, 'M-42 -132 L52 -142', 4.4)
  piece(x, 'M-38 -130 Q4 -120 50 -140 Q66 -96 46 -52 Q4 -36 -34 -46 Q-18 -88 -38 -130 Z', CREME, { o: 8 }); trait(x, 'M-29 -104 Q8 -94 58 -112 M-26 -74 Q10 -64 56 -82', ton(CREME, -0.26), 1.8)
  piece(x, 'M16 -108 C-6 -110 -10 -76 14 -70 C24 -70 30 -76 32 -82 C16 -80 10 -96 16 -108 Z', AMBRE, { o: 3 }); piece(x, 'M4 -168 L36 -160 L6 -149 Z', '#d9574a', { o: 2 })
  piece(x, 'M-84 -30 Q-88 -44 -74 -48 Q-66 -34 -54 -31 Q6 -18 62 -36 Q78 -44 92 -62 Q104 -56 98 -44 C90 -10 64 22 30 24 L-38 24 C-64 18 -80 -4 -84 -30 Z', BOIS, { o: 9 }); trait(x, 'M-79 -16 Q6 2 90 -26 M-66 2 Q6 16 76 -4', ton(BOIS, -0.38), 2); piece(x, 'M-84 -31 Q-60 -22 -50 -21 Q8 -8 64 -26 Q82 -34 96 -52 L98 -44 Q84 -24 66 -17 Q8 2 -52 -12 Q-74 -16 -82 -22 Z', '#4f7fa8', { o: 3 })
  for (const a of [-28, 6, 40]) { piece(x, ovale(a, 3 - Math.abs(a - 6) * 0.05, 7), CREME, { o: 2 }); plein(x, ovale(a, 3 - Math.abs(a - 6) * 0.05, 4), '#5b4a86') }
}
function pilier(x: Ctx, g: number) {
  const c = '#8f7c98', h = 86 + (g % 3) * 14
  piece(x, 'M-22 6 L-20 -7 L20 -8 L23 5 Q0 17 -22 6 Z', c, { o: 4 }); piece(x, `M-14 -4 L-12 ${-h} L13 ${-h - 3} L15 -5 Q0 4 -14 -4 Z`, c, { o: 6 }); trait(x, `M-13 -30 Q0 -24 14 -31 M-13 -58 Q0 -52 13 -59 M4 -30 v-24`, ton(c, -0.38), 1.8)
  if (g % 2) { piece(x, `M-20 ${-h + 2} L-18 ${-h - 12} L19 ${-h - 15} L21 ${-h - 1} Q0 ${-h + 9} -20 ${-h + 2} Z`, c, { o: 4 }) } else piece(x, `M-12 ${-h + 2} L-7 ${-h - 12} L1 ${-h - 4} L8 ${-h - 13} L13 ${-h} Q0 ${-h + 6} -12 ${-h + 2} Z`, ton(c, 0.1), { o: 3 })
  lueur(x, 1, -44, 20, '#ffb53c', 0.4); eclat(x, 1, -36, 4.5, 16, 0.06, AMBRE)
}
function meule(x: Ctx) { piece(x, 'M-36 6 C-42 -20 -28 -44 -9 -56 L2 -68 L10 -56 C30 -44 42 -18 36 6 Q0 20 -36 6 Z', '#e6bd4e', { o: 8 }); trait(x, 'M-24 0 q2 -14 9 -24 M-6 6 q0 -20 5 -36 M14 5 q0 -16 -4 -28 M27 -2 q-1 -12 -8 -22 M-14 -36 q4 -8 11 -12', ton('#e6bd4e', -0.32), 1.9); trait(x, 'M-33 -20 Q0 -8 33 -22', BRUN, 6.4); trait(x, 'M-33 -20 Q0 -8 33 -22', '#b5653c', 3.6); trait(x, 'M-36 6 l-8 3 M36 6 l8 2 M-28 11 l-6 5 M22 12 l5 5', '#e6bd4e', 3) }
function os(x: Ctx, g: number) {
  if (g % 2) { trait(x, 'M-14 4 L13 -7', BRUN, 9); for (const [a, b] of [[-16, 0], [-13, 8], [12, -11], [17, -5]]) piece(x, ovale(a, b, 4.6), OS, { o: 1.4 }); trait(x, 'M-14 4 L13 -7', OS, 6) } else { piece(x, 'M-13 3 C-19 -6 -14 -21 0 -21 C14 -21 19 -7 13 2 L9 8 L-8 9 Z', OS, { o: 3.4 }); for (const s of [-1, 1]) plein(x, ovale(s * 5.5, -6, 3.8, 4.6), '#5a3a4a'); plein(x, 'M-1.500 1 l1.500 -3 l2 3 Z', '#5a3a4a'); trait(x, 'M-4 8 v-3 M0 8 v-3 M4 8 v-3', '#5a3a4a', 1.4) }
}
/** Chaque atelier a son métier bien en vue. */
function atelier(x: Ctx, _g: number, v = 'mineur') {
  const table = () => { for (const [a, b] of [[-31, 8], [30, 4], [-8, 17]]) bois(x, `M${a} ${b} v-22`, 5); piece(x, 'M-40 -16 L-2 -34 L40 -18 L2 2 Z', '#c48a4c', { o: 4 }); piece(x, 'M-40 -16 L2 2 L2 9 L-40 -9 Z M2 2 L40 -18 L40 -11 L2 9 Z', BOIS, { o: 2 }) }
  if (v === 'mineur') {
    piece(x, 'M-40 8 L-38 -34 Q-20 -46 -4 -36 L-2 12 Q-22 20 -40 8 Z', '#8f8088', { o: 5 }); piece(x, 'M-32 6 C-34 -16 -26 -24 -19 -24 C-11 -24 -7 -14 -9 8 Q-20 13 -32 6 Z', '#4a2c30', { ombre: 0, clair: 0 }); lueur(x, -20, -4, 26, '#ff9a3c', 0.7); piece(x, 'M-28 6 Q-28 -8 -21 -15 Q-19 -8 -15 -9 Q-11 0 -14 7 Z', '#ff9a34', { o: 2, t: 1.2, clair: 0.7 }); piece(x, 'M-32 -38 L-30 -66 L-14 -68 L-11 -40 Z', '#8f8088', { o: 3 })
    piece(x, 'M10 12 L13 -4 L31 -5 L35 11 Q22 17 10 12 Z', BOIS, { o: 3 }); piece(x, 'M4 -16 L40 -20 L38 -11 Q30 -9 30 -3 L14 -2 Q14 -10 4 -16 Z', '#7c7488', { o: 3 }); bois(x, 'M20 -20 L34 -38', 3.4); piece(x, 'M27 -40 L36 -47 L43 -38 L34 -32 Z', '#b9b2c4', { o: 2 })
  } else if (v === 'tailleur') {
    table(); piece(x, 'M-30 -18 L-8 -28 L12 -20 L-12 -8 Q-18 2 -26 -2 Z', '#c06a9a', { o: 3 }); piece(x, 'M12 -20 L13 -30 L23 -30 L24 -19 Q18 -16 12 -20 Z', '#4f8fae', { o: 2 }); piece(x, 'M10 -31 h16 v4 h-16 Z M11 -20 h15 v4 h-15 Z', '#c48a4c', { o: 1, t: 1.3 })
    bois(x, 'M-22 -24 V-34', 3); piece(x, 'M-34 -34 Q-36 -50 -30 -62 Q-22 -67 -14 -62 Q-8 -50 -12 -34 Q-22 -30 -34 -34 Z', '#f0d8b8', { o: 4 }); piece(x, ovale(-22, -67, 5), '#c48a4c', { o: 1.6 }); trait(x, 'M-22 -60 V-33', '#c06a9a', 1.8)
  } else if (v === 'bucheron') {
    for (const [a, b] of [[-24, 4], [-4, 10], [-14, -9]]) { piece(x, `M${a} ${b - 9} L${a + 34} ${b - 24} Q${a + 42} ${b - 14} ${a + 36} ${b - 6} L${a + 2} ${b + 9} Z`, '#54402f', { o: 4 }); piece(x, ovale(a, b, 9, 10), '#8d7050', { o: 2 }); trait(x, ovale(a, b, 4.6, 5.4), '#5c4230', 1.5) }
    bois(x, 'M12 -20 L30 -58', 4); piece(x, 'M18 -60 Q32 -70 46 -58 L38 -44 Q32 -52 24 -50 Z', '#b9b2c4', { o: 3 })
  } else if (v === 'paysan') {
    piece(x, 'M-40 8 C-44 -24 -26 -46 0 -46 C26 -46 44 -24 40 6 Q0 24 -40 8 Z', '#c4765a', { o: 7 }); trait(x, 'M-34 -14 h14 M18 -16 h14 M-20 -34 h12 M6 -36 h12', ton('#c4765a', -0.34), 1.8); piece(x, 'M-20 11 C-22 -14 -12 -22 0 -22 C12 -22 21 -14 19 11 Q0 17 -20 11 Z', '#4a2c30', { ombre: 0, clair: 0 }); lueur(x, 0, 2, 26, '#ff9a3c', 0.7); piece(x, 'M-13 9 Q-12 -2 0 -3 Q12 -2 13 8 Q0 13 -13 9 Z', '#e0a050', { o: 2.4, t: 1.4 }); trait(x, 'M-6 1 l3 5 M1 0 l3 5', '#5c4230', 1.7); piece(x, 'M8 -42 L9 -66 L24 -66 L26 -36 Z', '#8f8088', { o: 3 })
  } else if (v === 'herboriste') {
    table(); piece(x, 'M-6 -26 C-24 -28 -26 -48 -10 -54 L-11 -66 L3 -66 L2 -54 C16 -48 14 -28 -6 -26 Z', '#e6f3f0', { o: 3 }); piece(x, 'M-18 -40 Q-6 -34 7 -40 C8 -30 0 -27 -6 -27 C-14 -27 -19 -32 -18 -40 Z', '#8dc858', { o: 2, t: 1.2, clair: 0.4 }); trait(x, 'M2 -64 Q26 -66 27 -34', BRUN, 5); trait(x, 'M2 -64 Q26 -66 27 -34', '#d98a4a', 2.6); piece(x, 'M20 -34 L34 -34 L33 -20 Q27 -16 21 -20 Z', '#8d6fc4', { o: 2 }); feuillage(x, [[-30, -18, 5], [-25, -22, 5], [-23, -15, 5]], '#6fa53c', 1.4)
  } else {
    for (const a of [-30, 30]) bois(x, `M${a} 10 L${a * 0.86} -56`, 5); bois(x, 'M-34 -54 L34 -56', 4); lueur(x, 0, 4, 28, '#ff9a3c', 0.5); piece(x, 'M-22 6 Q0 -6 22 6 Q0 17 -22 6 Z', '#6b5a62', { o: 2.4 }); piece(x, 'M-10 6 Q-10 -6 -2 -12 Q2 -6 6 -8 Q12 0 8 7 Z', '#ff9a34', { o: 2, t: 1.2, clair: 0.6 })
    for (const [a, c] of [[-18, '#9cc7d9'], [0, '#e8924a'], [18, '#9cc7d9']] as const) { trait(x, `M${a} -53 v8`, BRUN, 1.8); piece(x, `M${a} -45 C${a + 9} -38 ${a + 7} -26 ${a} -20 L${a + 6} -12 L${a - 6} -12 L${a} -20 C${a - 7} -26 ${a - 9} -38 ${a} -45 Z`, c, { o: 2.4 }); plein(x, ovale(a - 1.6, -37, 1.6), BRUN) }
  }
}
/** Ce qui se récolte. `mur` : prêt à cueillir ; sinon, il n'en reste que la trace. */
export function recolte2(o: string, mur: boolean): { boite: [number, number, number, number]; dessine: (x: Ctx) => void } {
  const B: [number, number, number, number] = [-42, -108, 84, 126]
  const l: Record<string, (x: Ctx) => void> = {
    bois: (x) => (mur ? pin(x, 1, '#7a9c4c') : souche(x, 0)),
    bois_ancien: (x) => { if (!mur) { souche(x, 1); return } piece(x, 'M-17 8 C-10 -8 -18 -34 -12 -62 L-32 -82 L-12 -76 L-2 -98 L6 -74 L30 -86 L13 -60 C20 -34 12 -8 22 6 Q2 15 -17 8 Z', '#6f5048', { o: 6 }); trait(x, 'M-4 -10 C-8 -26 -2 -40 -4 -56 M7 -8 C10 -22 5 -36 6 -50', ton('#6f5048', -0.4), 2); feuillage(x, [[-29, -84, 10], [-2, -96, 12], [27, -88, 10]], '#8a7ab8', 2) },
    ble: (x) => { for (let i = 0; i < 9; i++) { const a = -20 + i * 5, d = (i - 4) * 1.4, h = mur ? 32 + (i % 3) * 5 : 7; trait(x, `M${a} 4 Q${a} ${-h * 0.6} ${a + d} ${-h}`, BRUN, 4); trait(x, `M${a} 4 Q${a} ${-h * 0.6} ${a + d} ${-h}`, '#d0a23c', 2.2); if (mur) piece(x, ovale(a + d, -h - 5, 3.8, 8, d * 0.04), '#f2c84e', { o: 1.6, t: 1.4 }) } },
    avoine: (x) => { for (let i = 0; i < 8; i++) { const a = -19 + i * 5.4, d = (i - 3.5) * 2, h = mur ? 32 + (i % 3) * 5 : 7; trait(x, `M${a} 4 Q${a} ${-h * 0.6} ${a + d} ${-h}`, BRUN, 4); trait(x, `M${a} 4 Q${a} ${-h * 0.6} ${a + d} ${-h}`, '#6a92a8', 2.2); if (mur) for (const [u, w] of [[-4, 6], [4, 3], [0, -3]]) piece(x, ovale(a + d + u, -h + w, 3, 4.6, u * 0.1), '#9cc4e6', { o: 1.2, t: 1.2 }) } },
    menthe: (x) => { if (!mur) { trait(x, 'M-6 4 v-8 M2 5 v-10 M9 4 v-7', '#5f9a5a', 3); return } for (const [a, h] of [[-13, 18], [0, 27], [13, 19]]) { trait(x, `M${a} 5 V${-h}`, '#4f8a4a', 2.6); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) piece(x, `M${a} ${2 - i * h * 0.27} q${s * 8} -8 ${s * 12} -2 q${s * -5} 6 ${s * -12} 2 Z`, '#79cf8e', { o: 1.6, t: 1.2 }) ; piece(x, ovale(a, -h - 3, 3.6, 4.4), '#f7e08a', { o: 1.2, t: 1.2 }) } },
    orchis: (x) => { piece(x, 'M-2 5 Q-22 -2 -24 -14 Q-10 -12 -2 5 Z M2 5 Q20 -2 23 -12 Q10 -11 2 5 Z', '#45604a', { o: 2 }); if (!mur) return; lueur(x, 2, -34, 28, '#c9a2ff', 0.6); trait(x, 'M0 4 Q-3 -18 3 -40', '#45604a', 3); for (const [a, b, r] of [[-3, -18, 0.85], [6, -29, 0.9], [2, -42, 1]]) { x.save(); x.translate(a, b); x.scale(r, r); for (let i = 0; i < 5; i++) { x.save(); x.rotate(i * 1.257); piece(x, 'M-3 0 Q-6 -8 0 -12 Q6 -8 3 0 Z', '#75679a', { o: 1.4, t: 1.2 }); x.restore() } plein(x, ovale(0, 0, 3), '#fff0b8'); x.restore() } },
    cuivre: (x) => { rocher(x, 0, '#a29a9e'); if (mur) for (const [a, b, r] of [[-17, -14, 6.4], [4, -26, 7], [15, -7, 6], [-3, -4, 4.6]]) piece(x, `M${a - r} ${b} L${a - r * 0.3} ${b - r} L${a + r} ${b - r * 0.4} L${a + r * 0.6} ${b + r * 0.7} L${a - r * 0.5} ${b + r * 0.8} Z`, '#e58a48', { o: 2, t: 1.6, clair: 0.5 }) },
    ambre_brut: (x) => { rocher(x, 2, '#8f7f8c'); if (mur) { lueur(x, 0, -22, 42, '#ffb53c', 0.6); eclat(x, -14, -8, 6.4, 24, -0.4, AMBRE); eclat(x, 14, -10, 6, 22, 0.4, AMBRE); eclat(x, 0, -14, 7.4, 32, 0.03, AMBRE) } },
  }
  const poisson = (c: string) => (x: Ctx) => { trait(x, ovale(0, 0, 25, 9), '#e8f8ff', 2); trait(x, ovale(0, 0, 14, 5), '#e8f8ff', 1.7); if (mur) { piece(x, 'M-15 -1 C-14 -18 2 -26 14 -14 L22 -22 L21 -5 L13 -9 C10 -5 4 -2 2 1 Q-7 4 -15 -1 Z', c, { o: 3, clair: 0.34 }); plein(x, ovale(-7, -10, 2, 2.4), BRUN); trait(x, 'M-22 -14 l-4 -5 M-15 -20 l-2 -6', '#e8f8ff', 2.4) } }
  return { boite: B, dessine: l[o] ?? poisson(o === 'carpe' ? '#f29a48' : '#a8cfe0') }
}
export const DECORS_PLUS: Partial<Record<TypeDecor, Dessin2>> = {
  pin: { boite: [-48, -138, 96, 154], dessine: (x, g) => pin(x, g), variantes: 12, ombre: [34, 16, 6], souple: 0.009 },
  fruitier: { boite: [-58, -118, 116, 136], dessine: fruitier, variantes: 6, ombre: [38, 17, 6], souple: 0.01 },
  champi: { boite: [-38, -52, 76, 68], dessine: champi, variantes: 4, ombre: [24, 11, 3] },
  rocher: { boite: [-44, -64, 88, 84], dessine: (x, g) => rocher(x, g), variantes: 12, ombre: [38, 17, 6] },
  cristal: { boite: [-62, -88, 124, 108], dessine: cristal, variantes: 12, ombre: [27, 12, 3] },
  souche: { boite: [-32, -34, 66, 54], dessine: souche, variantes: 2, ombre: [26, 12, 4] },
  barriere: { boite: [-42, -56, 84, 80], dessine: barriere, variantes: 2, ombre: [30, 10, 2] },
  cailloux: { boite: [-30, -20, 60, 34], dessine: cailloux, variantes: 6, ombre: [0, 0] },
  roseaux: { boite: [-34, -68, 70, 78], dessine: roseaux, variantes: 6, ombre: [0, 0], souple: 0.04 },
  nenuphar: { boite: [-30, -24, 62, 42], dessine: nenuphar, variantes: 6, ombre: [0, 0] },
  moulin: { boite: [-60, -194, 120, 240], dessine: moulin, variantes: 1, ombre: [64, 34, 10] },
  epouvantail: { boite: [-54, -120, 108, 134], dessine: epouvantail, variantes: 1, ombre: [18, 8, 3] },
  ruche: { boite: [-38, -64, 74, 80], dessine: ruche, variantes: 2, ombre: [24, 11, 3] },
  gueule: { boite: [-134, -152, 266, 218], dessine: gueule, variantes: 1, ombre: [120, 50, 8] },
  bateau: { boite: [-96, -178, 206, 212], dessine: bateau, variantes: 1, ombre: [0, 0], souple: 0.018 },
  pilier: { boite: [-30, -138, 62, 158], dessine: pilier, variantes: 6, ombre: [26, 12, 4] },
  meule: { boite: [-52, -76, 104, 98], dessine: meule, variantes: 1, ombre: [40, 18, 5] },
  os: { boite: [-26, -28, 52, 44], dessine: os, variantes: 2, ombre: [0, 0] },
  atelier: { boite: [-54, -84, 108, 112], dessine: atelier, variantes: 1, ombre: [44, 20, 5] },
}
