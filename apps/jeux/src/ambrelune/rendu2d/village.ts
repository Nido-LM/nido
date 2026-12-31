import { des, ovale, ton, type Ctx } from '../rendu/trait'
import { brosse, dans, feuillage, lueur, piece, plein, sourd, trait } from './pinceau'

/** Le bâti d'Ambrelune : des murs droits sur l'axe de la grille, des pierres et des bardeaux posés un par un. */
type Pt = [number, number]
type Plan = (u: number, v: number) => Pt
const BOIS = '#54402f', PIERRE = '#948c82', CREPI = '#cdbd9c', FER = '#3d3c42'
const plan = (o: Pt, a: Pt, b: Pt): Plan => (u, v) => [o[0] + a[0] * u + b[0] * v, o[1] + a[1] * u + b[1] * v]
const poly = (l: Pt[]) => 'M' + l.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L') + ' Z'
const rect = (f: Plan, u: number, v: number, l: number, h: number) => poly([f(u, v), f(u + l, v), f(u + l, v + h), f(u, v + h)])
/** Un mur de moellons, rangée après rangée, jamais deux pierres pareilles. */
function moellons(x: Ctx, f: Plan, s: () => number, n: number, r: number, c: string, clarte = 0) {
  plein(x, rect(f, 0, 0, 1, 1), ton(c, -0.62))
  for (let j = 0; j < r; j++) { let u = -s() / n; while (u < 1) { const l = (0.6 + s() * 0.8) / n, a = Math.max(0.003, u + 0.05 / n), b = Math.min(0.997, u + l), h = 1 / r; if (b > a) { const d = poly([f(a, j * h + 0.1 * h), f(b, j * h + (0.06 + s() * 0.08) * h), f(b, (j + 0.92 - s() * 0.06) * h), f(a, (j + 0.94) * h)]), t = ton(c, clarte + (s() - 0.55) * 0.34); plein(x, d, t); const p = f(a, (j + 0.9) * h), q = f(b, (j + 0.9) * h); trait(x, `M${p[0]} ${p[1]} L${q[0]} ${q[1]}`, ton(t, 0.24), 0.7) } u += l } }
}
/** Un pan de toit en bardeaux : du bas vers le faîte, chaque rang couvre le précédent. */
function bardeaux(x: Ctx, f: Plan, s: () => number, n: number, r: number, c: string) {
  plein(x, rect(f, 0, 0, 1, 1), ton(c, -0.7))
  for (let j = 0; j < r; j++) for (let i = -1; i < n; i++) {
    const h = 1 / r, a = Math.max(0, (i + (j % 2) * 0.5) / n), b = Math.min(1, (i + 1 + (j % 2) * 0.5) / n - 0.004); if (b <= a || s() < 0.012) continue
    const bas = j * h - s() * 0.02, t = ton(c, (s() - 0.5) * 0.42 + (j / r) * 0.12), d = poly([f(a, bas), f(b, bas + (s() - 0.5) * 0.012), f(b, (j + 1.15) * h), f(a, (j + 1.15) * h)]); plein(x, d, t)
    const p = f(a, bas), q = f(b, bas); trait(x, `M${p[0]} ${p[1]} L${q[0]} ${q[1]}`, '#17111a', 1.3); trait(x, `M${p[0]} ${p[1] - 1.3} L${q[0]} ${q[1] - 1.3}`, ton(t, 0.2), 0.6)
  }
}
const poutre = (x: Ctx, f: Plan, u: number, v: number, l: number, h: number, c = BOIS) => piece(x, rect(f, u, v, l, h), c, { o: 1.4, t: 1.4 })
function fenetre(x: Ctx, f: Plan, u: number, v: number, l: number, h: number, volet: string, allumee: boolean) {
  poutre(x, f, u - 0.02, v - 0.03, l + 0.04, h + 0.06); const v0 = rect(f, u, v, l, h)
  plein(x, v0, allumee ? '#d98a34' : '#1d2029'); if (allumee) dans(x, v0, () => { const c = f(u + l / 2, v + h * 0.35); lueur(x, c[0], c[1], 15, '#ffd98a', 0.9) })
  for (const q of [0.5]) { const a = f(u + l * q, v), b = f(u + l * q, v + h); trait(x, `M${a[0]} ${a[1]} L${b[0]} ${b[1]}`, '#2a1f1b', 1.5) } for (const q of [0.36, 0.7]) { const a = f(u, v + h * q), b = f(u + l, v + h * q); trait(x, `M${a[0]} ${a[1]} L${b[0]} ${b[1]}`, '#2a1f1b', 1.2) }
  poutre(x, f, u - l * 0.62, v - 0.02, l * 0.54, h + 0.04, volet); poutre(x, f, u + l * 1.08, v - 0.02, l * 0.54, h + 0.04, volet)
}
const TOITS: Record<string, [toit: string, volet: string]> = { rouge: ['#97503c', '#3f6663'], bleu: ['#52687f', '#7d5438'], vert: ['#66754a', '#79433a'], jaune: ['#96744a', '#514f70'] }
export function maison(x: Ctx, g: number, v = 'rouge') {
  const [toit, volet] = TOITS[v] ?? TOITS.rouge, s = des(g * 71 + v.length * 13), H = 74, S = 18, C: Pt = [-2, 46], G: Pt = [-88, -46], D: Pt = [90, -46]
  const mg = plan([C[0], C[1] - S], G, [0, -(H - S)]), md = plan([C[0], C[1] - S], D, [0, -(H - S)]), F: Pt = [C[0] + G[0] / 2, C[1] + G[1] / 2 - H - 62]
  // Le long mur est à l'ombre ; le pignon reçoit la dernière lumière.
  piece(x, rect(md, 0, 0, 1, 1), ton(CREPI, -0.42), { o: 5 }); const pignon = poly([mg(0, 0), mg(1, 0), mg(1, 1), F, mg(0, 1)]); piece(x, pignon, CREPI, { o: 5 })
  dans(x, pignon, () => { for (let i = 0; i < 26; i++) plein(x, ovale(-90 + s() * 90, -100 + s() * 140, 3 + s() * 11, 2 + s() * 7, s()), ton(CREPI, i % 3 ? -0.14 : 0.12) + '88'); for (let i = 0; i < 12; i++) { const a = -86 + s() * 80; trait(x, `M${a} ${-50 + s() * 20} v${14 + s() * 34}`, '#3a30282e', 2 + s() * 3) } })
  moellons(x, plan(C, G, [0, -S]), s, 9, 3, PIERRE, 0.08); moellons(x, plan(C, D, [0, -S]), s, 9, 3, PIERRE, -0.3)
  for (const u of [0, 0.31, 0.64, 0.955]) poutre(x, md, u, 0, 0.045, 1, ton(BOIS, -0.3)); poutre(x, md, 0, 0.9, 1, 0.1, ton(BOIS, -0.3)); poutre(x, md, 0, 0, 1, 0.08, ton(BOIS, -0.3))
  for (const u of [0, 0.95]) poutre(x, mg, u, 0, 0.05, 1); poutre(x, mg, 0, 0.92, 1, 0.09); const [a, b, c] = [mg(0.5, 1), mg(0.18, 1), mg(0.82, 1)]
  for (const d of [`M${a[0]} ${a[1]} L${F[0]} ${F[1] + 6}`, `M${b[0]} ${b[1]} L${(F[0] + a[0]) / 2} ${(F[1] + a[1]) / 2 + 6}`, `M${c[0]} ${c[1]} L${(F[0] + a[0]) / 2} ${(F[1] + a[1]) / 2 + 6}`]) { trait(x, d, '#1f1614', 6); trait(x, d, BOIS, 4.4); trait(x, d, ton(BOIS, 0.16), 1) }
  // Une porte à hauteur d'homme, ses ferrures, une marche creusée par les pas.
  const po = plan(C, G, [0, -1]), pt = rect(po, 0.45, 1, 0.3, 62); piece(x, rect(po, 0.42, 0, 0.36, 66), ton(BOIS, -0.2), { o: 2 }); piece(x, pt, volet, { o: 3 }); dans(x, pt, () => { for (let i = 1; i < 5; i++) { const p = po(0.45 + i * 0.06, 0), q = po(0.45 + i * 0.06, 66); trait(x, `M${p[0]} ${p[1]} L${q[0]} ${q[1]}`, ton(volet, -0.6), 1.2) } })
  for (const y of [14, 48]) { const p = po(0.46, y), q = po(0.68, y); trait(x, `M${p[0]} ${p[1]} L${q[0]} ${q[1]}`, '#17151a', 3); trait(x, `M${p[0]} ${p[1] - 0.8} L${q[0]} ${q[1] - 0.8}`, '#6a6870', 0.8) } { const p = po(0.71, 28); piece(x, ovale(p[0], p[1], 2), '#a07a48', { o: 0.8 }) }
  { const A = po(0.4, 1), B = po(0.8, 1); piece(x, `M${A[0]} ${A[1]} L${B[0]} ${B[1]} l-12 6 L${A[0] - 12} ${A[1] + 6} Z`, ton(PIERRE, 0.16), { o: 1.4 }); piece(x, `M${A[0] - 12} ${A[1] + 6} L${B[0] - 12} ${B[1] + 6} v6 L${A[0] - 12} ${A[1] + 12} Z`, ton(PIERRE, -0.2), { o: 1.4 }) }
  fenetre(x, mg, 0.16, 0.2, 0.13, 0.42, volet, true); fenetre(x, md, 0.13, 0.24, 0.1, 0.42, volet, true); fenetre(x, md, 0.45, 0.24, 0.1, 0.42, volet, g % 2 === 0); fenetre(x, md, 0.76, 0.24, 0.1, 0.42, volet, g % 3 === 0)
  // La cheminée, puis le toit : un grand pan raide, usé, mangé de mousse.
  const E: Pt = [C[0] + 9, C[1] - H + 12], K: Pt = [D[0] + 14, D[1] - 7]; moellons(x, plan([44, -112], [20, -10], [0, -58]), s, 3, 9, PIERRE, -0.05); moellons(x, plan([34, -117], [10, 5], [0, -58]), s, 2, 9, PIERRE, 0.12); piece(x, 'M31 -176 L43 -183 L67 -181 L45 -167 Z', ton(PIERRE, -0.35), { o: 1.4 })
  const O: Pt = [F[0] - 9 - E[0], F[1] + 1 - E[1]], pan = plan(E, K, O), dp = rect(pan, 0, 0, 1, 1)
  { const p = pan(0, 0), q = pan(1, 0); trait(x, `M${p[0]} ${p[1] + 5} L${q[0]} ${q[1] + 5}`, '#0d0a1466', 7) }
  bardeaux(x, pan, s, 17, 13, toit)
  dans(x, dp, () => { for (let i = 0; i < 7; i++) { const p = pan(s(), s() * 0.5); for (let k = 0; k < 16; k++) plein(x, ovale(p[0] + (s() - 0.5) * 26, p[1] + (s() - 0.5) * 12, 1 + s() * 2.4, 0.8 + s() * 1.4), ton('#5b6440', (s() - 0.5) * 0.5) + 'cc') } brosse(x, 0.6); const p = pan(0.1, 1), q = pan(0.75, 0), z = (x as CanvasRenderingContext2D).createLinearGradient(p[0], p[1], q[0], q[1]); z.addColorStop(0, '#ffe2a82e'); z.addColorStop(0.5, '#00000000'); z.addColorStop(1, '#0b081466'); x.fillStyle = z; x.fillRect(-150, -240, 320, 320) })
  // Rives et faîtage.
  const M: Pt = [C[0] + G[0] - 11, C[1] + G[1] - H + 4]; for (const [p, q] of [[pan(0, 0), pan(0, 1)], [M, pan(0, 1)]] as [Pt, Pt][]) { trait(x, `M${p[0]} ${p[1]} L${q[0]} ${q[1]}`, '#1a1213', 9); trait(x, `M${p[0]} ${p[1]} L${q[0]} ${q[1]}`, BOIS, 6.4); trait(x, `M${p[0] - 1} ${p[1] - 1.8} L${q[0] - 1} ${q[1] - 1.8}`, ton(BOIS, 0.24), 1.1) }
  for (let i = 0; i < 12; i++) { const p = pan(i / 12, 1), q = pan((i + 1.1) / 12, 1); piece(x, `M${p[0]} ${p[1] + 3} L${p[0]} ${p[1] - 3} L${q[0]} ${q[1] - 3} L${q[0]} ${q[1] + 3} Z`, ton(toit, -0.12 + (s() - 0.5) * 0.24), { o: 1, t: 1 }) }
  if (g % 3 < 2) feuillage(x, [[82, -8, 8], [84, -22, 8], [76, -14, 7], [87, -36, 6], [68, 3, 7]], '#5b6b3c')
}
export function phare(x: Ctx) {
  const s = des(303); x.scale(0.86, 0.8)
  // Une tour de guet battue par le vent. L'éclat de lune a emporté la moitié de la lanterne.
  piece(x, 'M-46 2 L-36 -16 L38 -17 L48 1 Q30 24 0 25 Q-32 24 -46 2 Z', '#5d5854', { o: 6 }); const T = 'M-34 6 L-23 -206 L23 -206 L35 5 Q0 22 -34 6 Z'
  plein(x, T, '#3b3735'); dans(x, T, () => {
    for (let j = 0; j < 30; j++) { const y = 14 - j * 7.6, l = 35 - j * 0.42; let w = -1.5 + (j % 2) * 0.12; while (w < 1.5) { const e = 0.17 + s() * 0.16, a = Math.sin(w) * l, b = Math.sin(Math.min(1.57, w + e - 0.02)) * l, f = (q: number) => y + Math.cos(q) * 6, lum = 0.18 - (w + 0.7) * 0.26 + (s() - 0.5) * 0.24, bande = (j > 8 && j < 13) || (j > 19 && j < 24), c = bande && s() < 0.8 ? '#6a5064' : '#b5aa98'; plein(x, `M${a} ${f(w)} L${b} ${f(w + e)} L${b} ${f(w + e) - 6.8} L${a} ${f(w) - 6.8} Z`, ton(c, Math.max(-0.6, lum))); w += e } }
    brosse(x, 0.7); const z = (x as CanvasRenderingContext2D).createLinearGradient(-34, 0, 36, 0); z.addColorStop(0, '#ffe6b224'); z.addColorStop(0.4, '#00000000'); z.addColorStop(1, '#0a0716a0'); x.fillStyle = z; x.fillRect(-60, -230, 120, 270)
    trait(x, 'M9 -206 L4 -182 L13 -166 L6 -146 L11 -128', '#0f0b12', 3.4); trait(x, 'M9 -206 L4 -182 L13 -166', '#c98434', 1.1)
  })
  piece(x, 'M-15 17 L-14 -36 Q-1 -50 13 -37 L15 17 Q0 21 -15 17 Z', '#66605a', { o: 2 }); piece(x, 'M-10.500 17 L-10 -33 Q-1 -42 9 -33 L10.500 18 Q0 20 -10.500 17 Z', '#463327', { o: 3 }); trait(x, 'M-4 -37 V18 M3 -37 V18', '#1d1412', 1.3); trait(x, 'M-10 -22 H9 M-10 4 H10', '#17151a', 2.4)
  for (const y of [-92, -152]) { piece(x, `M-7 ${y + 11} V${y - 7} Q0 ${y - 15} 7 ${y - 7} V${y + 11} Z`, '#57514c', { o: 1.6 }); plein(x, `M-4 ${y + 9} V${y - 5} Q0 ${y - 11} 4 ${y - 5} V${y + 9} Z`, '#14141c') }
  for (const a of [-26, -10, 8, 24]) piece(x, `M${a - 3} -194 L${a + 3} -194 L${a * 1.35 + 3} -208 L${a * 1.35 - 3} -208 Z`, '#4f4a47', { o: 1.2 })
  piece(x, 'M-39 -211 Q0 -196 39 -212 L38 -205 Q0 -189 -38 -204 Z', FER, { o: 1.8 }); piece(x, 'M-17 -210 L-16 -245 L16 -245 L17 -210 Q0 -204 -17 -210 Z', '#23252f', { o: 3 }); plein(x, 'M-12 -242 L-3 -242 L-7 -226 L-13 -216 Z', '#7f8a9640'); plein(x, 'M4 -243 L12 -243 L9 -230 L14 -214 L6 -210 L2 -226 Z', '#0b0a10')
  for (const a of [-16, -5, 6, 16]) trait(x, `M${a} -208 V-245`, '#1b191f', 2.4); for (const a of [-38, -27, -13, 2, 16, 29, 38]) trait(x, `M${a} ${-210 + Math.cos(a / 26) * 8} V${-226 + Math.cos(a / 26) * 8}`, '#1b191f', 1.8); trait(x, 'M-38 -224 Q0 -208 38 -224', '#1b191f', 2.4); trait(x, 'M-38 -225 Q0 -209 38 -225', '#66646e', 0.8)
  piece(x, 'M-23 -243 Q-12 -266 0 -270 L7 -262 L4 -254 L15 -256 L23 -244 Q0 -236 -23 -243 Z', '#4b5450', { o: 4 }); trait(x, 'M0 -269 V-292 M0 -292 Q-10 -290 -9 -280', '#1b191f', 2.4)
}
export function arbre(x: Ctx, g: number, v?: string) {
  const s = des(g * 97 + 11), d = g % 2 ? 1 : -1, c = v ?? ['#5b7038', '#68713a', '#4c6a48', '#75703a'][g % 4], E = '#4c3c31', X = d * 6
  const tronc = `M-12 7 L-19 11 L-7 9 L-2 13 L3 9 L16 11 L9 4 C6 -14 ${8 + d * 3} -34 ${6 + d * 6} -58 L${16 + d * 8} -82 L${3 + d * 7} -66 L${d * 8} -92 L${-4 + d * 6} -64 L${-19 + d * 5} -84 L${-6 + d * 4} -54 C${-8 + d * 2} -32 -7 -12 -12 7 Z`
  piece(x, tronc, E, { o: 5 }); dans(x, tronc, () => { for (let i = 0; i < 30; i++) { const a = -12 + s() * 26, b = -60 + s() * 66; trait(x, `M${a} ${b} q${(s() - 0.5) * 5} ${5 + s() * 5} ${(s() - 0.5) * 3} ${10 + s() * 9}`, ton(E, i % 3 ? -0.5 : 0.22), 0.8 + s()) } })
  const l: [number, number, number][] = []; for (let i = 0; i < 11; i++) { const w = i * 2.4 + s(), r = 6 + Math.sqrt(i) * 11; l.push([X + Math.cos(w) * r * 1.05, -92 + Math.sin(w) * r * 0.82, 14 + s() * 8 - i * 0.3]) }
  feuillage(x, l, c)
  if (g % 3 === 0) for (const [a, b] of [[-20, -74], [16, -88], [4, -108]]) { lueur(x, X + a, b, 9, '#ff9a2c', 0.45); plein(x, ovale(X + a, b, 1.7, 2.6), '#ffbe58') }
}
export function buisson(x: Ctx, g: number, v?: string) {
  feuillage(x, [[-17, -7, 10], [17, -6, 9], [0, -8, 12], [-8, -18, 9], [9, -16, 10]], v ?? ['#56683a', '#5f6a38', '#48644a'][g % 3]); const s = des(g + 40); for (let i = 0; i < 9; i++) plein(x, ovale(-22 + s() * 44, -20 + s() * 16, 1.3, 1.1), ['#9c4a42', '#b9b09c', '#a8854a'][g % 3])
}
export function lampion(x: Ctx, g: number) {
  const d = g % 2 ? 1 : -1
  piece(x, 'M-9 4 L-6 -8 L6 -8 L9 4 Q0 9 -9 4 Z', '#5d5854', { o: 2 }); trait(x, 'M0 -6 V-92', '#151318', 5.4); trait(x, 'M-0.700 -6 V-92', FER, 3.4); trait(x, 'M-1.700 -8 V-90', '#77757f', 0.8)
  trait(x, `M0 -86 H${d * 17} M0 -72 Q${d * 3} -84 ${d * 13} -86`, '#151318', 2.8); trait(x, `M${d * 15} -86 V-79`, '#151318', 1.4); lueur(x, d * 15, -66, 34, '#ffa63c', 0.6)
  const a = d * 15; piece(x, `M${a - 7} -76 L${a + 7} -76 L${a + 5.500} -56 L${a - 5.500} -56 Z`, '#e08f35', { o: 2 }); lueur(x, a, -64, 9, '#fff0c0', 1); trait(x, `M${a - 7} -76 L${a - 5.500} -56 M${a + 7} -76 L${a + 5.500} -56 M${a} -76 V-56`, '#151318', 1.5); piece(x, `M${a - 10} -75 L${a} -83 L${a + 10} -75 Z`, FER, { o: 1.4 }); piece(x, `M${a - 7} -57 h14 v3 h-14 Z`, FER, { o: 1 })
}
export function puits(x: Ctx) {
  const s = des(88), pot = (a: number) => { trait(x, `M${a} -8 V-68`, '#1a1213', 7); trait(x, `M${a} -8 V-68`, BOIS, 5); trait(x, `M${a - 1.500} -10 V-66`, ton(BOIS, 0.24), 0.9) }
  pot(-25); const m = 'M-33 -20 L-31 6 Q0 26 31 6 L33 -20 Z'; plein(x, m, '#35312f'); dans(x, m, () => { for (let j = 0; j < 4; j++) { let w = -1.55 + (j % 2) * 0.12; while (w < 1.5) { const e = 0.26 + s() * 0.2, y = 4 - j * 8, a = Math.sin(w) * 33, b = Math.sin(Math.min(1.57, w + e - 0.03)) * 33; plein(x, `M${a} ${y + Math.cos(w) * 13} L${b} ${y + Math.cos(w + e) * 13} v-7 L${a} ${y - 7 + Math.cos(w) * 13} Z`, ton(PIERRE, 0.12 - w * 0.22 + (s() - 0.5) * 0.24)); w += e } } brosse(x, 0.6) })
  piece(x, ovale(0, -20, 34, 14), ton(PIERRE, 0.08), { o: 2 }); piece(x, ovale(0, -19, 25, 9.500), '#12141c', { clair: 0 }); pot(25)
  trait(x, 'M-27 -52 H28', '#1a1213', 6); trait(x, 'M-27 -52 H28', ton(BOIS, 0.12), 4); trait(x, 'M4 -50 V-30', '#8b7c62', 1.4); piece(x, 'M-2 -31 L10 -31 L8 -19 L0 -19 Z', BOIS, { o: 1.6 })
  bardeaux(x, plan([-42, -58], [58, 14], [18, -36]), s, 9, 6, '#565046'); bardeaux(x, plan([16, -44], [28, -16], [-22, -34]), s, 5, 6, '#3f3a36')
}
export function etal(x: Ctx) {
  const pot = (a: number, b: number) => { trait(x, `M${a} ${b} V${b - 78}`, '#1a1213', 5.500); trait(x, `M${a} ${b} V${b - 78}`, BOIS, 4) }
  pot(-30, -4); pot(32, -4); piece(x, 'M-38 -26 L38 -26 L36 12 L-36 12 Z', BOIS, { o: 4 }); for (let i = 1; i < 7; i++) trait(x, `M${-38 + i * 11} -24 V12`, '#241914', 1.5); piece(x, 'M-42 -36 L42 -36 L39 -25 L-39 -25 Z', ton(BOIS, 0.2), { o: 2 })
  // Pas des fruits : des lampes, des outils, des éclats d'ambre sous un linge.
  piece(x, 'M-34 -34 L-14 -35 L-12 -29 L-32 -28 Z', '#6e6553', { o: 1.4 }); for (const [a, b] of [[-28, -35], [-22, -37], [-18, -34]]) { lueur(x, a, b, 7, '#ff9a2c', 0.6); piece(x, `M${a - 3} ${b + 3} l2 -7 l4 2 l1 5 Z`, '#e39a2c', { o: 1, clair: 0.5 }) } piece(x, 'M-2 -31 V-43 L4 -47 L10 -43 V-31 Z', FER, { o: 1.6 }); trait(x, 'M17 -30 L31 -39 M20 -39 L30 -30', '#8a8890', 2.4)
  pot(-36, 12); pot(38, 12); const t = 'M-46 -56 L-30 -84 L36 -84 L48 -56 L42 -50 L32 -55 L20 -49 L8 -55 L-6 -49 L-18 -55 L-32 -49 Z'; piece(x, t, '#6e332e', { o: 5 }); dans(x, t, () => { for (let i = 0; i < 4; i++) plein(x, `M${-30 + i * 19} -84 h8 L${-38 + i * 25} -46 h-11 Z`, '#9a8f78cc'); brosse(x, 0.6) })
}
export const fleurette = (x: Ctx, a: number, b: number, r: number, c: string) => { for (let i = 0; i < 5; i++) plein(x, ovale(a + Math.cos(i * 1.257) * r * 0.55, b + Math.sin(i * 1.257) * r * 0.4, r * 0.42, r * 0.3), i % 2 ? c : ton(c, -0.18)) }
export function fleurs(x: Ctx, g: number) { const s = des(g * 31 + 7), c = sourd(['#c96a5c', '#d8ccb4', '#8f7aa8', '#c49a4c'][g % 4], 0.2); for (let i = 0; i < 13; i++) { const a = -22 + s() * 44, b = -4 + s() * 10, h = 5 + s() * 9; trait(x, `M${a} ${b} q${(s() - 0.5) * 4} ${-h / 2} 0 ${-h}`, '#465332', 0.9); if (i % 3) fleurette(x, a, b - h, 2.4, c) } }
export function herbes(x: Ctx, g: number, v?: string) { const s = des(g * 53 + 3), c = v ?? '#5f6b3a'; for (let i = 0; i < 34; i++) { const a = -20 + s() * 40, b = s() * 7 - 2, h = 6 + s() * 12, d = (s() - 0.4) * 9; trait(x, `M${a} ${b} Q${a + d * 0.2} ${b - h * 0.7} ${a + d} ${b - h}`, ton(c, (s() - 0.55) * 0.6), 0.8 + s() * 0.7) } }
