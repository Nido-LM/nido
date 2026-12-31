import * as T from 'three'
import type { Allure } from '../allure'
import { OBJET } from '../objets'
import type { Etre } from '../rendu/scene'
import { ton } from '../rendu/trait'
import type { Atlas, Image2 } from './atlas'
import type { Pose } from './pantin2d'
import { sourd } from './pinceau'

/**
 * Les personnages en volume. Un corps d'un seul tenant, tendu sur un squelette : les genoux et les coudes plient, l'étoffe suit les jambes.
 * À chaque image, chacun est tiré dans sa vignette, puis posé dans le décor comme n'importe quel dessin.
 * Le personnage regarde vers +z, sa gauche est vers +x. Une unité vaut un pixel de la carte.
 */
type Poids = [os: number, poids: number][]
type Anneau = { y: number; rx: number; rz?: number; x?: number; z?: number; c: string; w: Poids | ((x: number, z: number) => Poids); m?: number; pli?: number }
const NOMS = ['bassin', 'reins', 'torse', 'tete', 'epauleG', 'coudeG', 'mainG', 'epauleD', 'coudeD', 'mainD', 'hancheG', 'genouG', 'piedG', 'hancheD', 'genouD', 'piedD', 'cape1', 'cape2', 'cape3', 'arme'] as const
type Nom = (typeof NOMS)[number]
const N = Object.fromEntries(NOMS.map((n, i) => [n, i])) as Record<Nom, number>
const PERE: Partial<Record<Nom, Nom>> = { reins: 'bassin', torse: 'reins', tete: 'torse', epauleG: 'torse', coudeG: 'epauleG', mainG: 'coudeG', epauleD: 'torse', coudeD: 'epauleD', mainD: 'coudeD', hancheG: 'bassin', genouG: 'hancheG', piedG: 'genouG', hancheD: 'bassin', genouD: 'hancheD', piedD: 'genouD', cape1: 'torse', cape2: 'cape1', cape3: 'cape2', arme: 'mainD' }
const CUISSE = 21, TIBIA = 21, CHEVILLE = 4
const rgb = (c: string) => { const n = parseInt(c.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255] }
const FER = '#80838c', LAITON = '#a07a48', LIN = '#a3957e', BOIS = '#6b4a34'

/** On monte la forme anneau par anneau ; chaque point sait quels os le portent. */
class Moule {
  private p: number[] = []; private c: number[] = []; private m: number[] = []; private si: number[] = []; private sw: number[] = []; private i: number[] = []
  private point(x: number, y: number, z: number, c: number[], m: number, w: Poids) {
    this.p.push(x, y, z); this.c.push(...c); this.m.push(m); const s = w.reduce((q, [, v]) => q + v, 0) || 1
    for (let k = 0; k < 4; k++) { this.si.push(w[k]?.[0] ?? 0); this.sw.push((w[k]?.[1] ?? 0) / s) }
    return this.p.length / 3 - 1
  }
  tube(l: Anneau[], n = 14) {
    const rangs = l.map((a) => { const c = rgb(a.c); return Array.from({ length: n }, (_, k) => { const w = (k / n) * Math.PI * 2, f = 1 + (a.pli ?? 0) * Math.cos(w * 7 + 0.6), x = Math.cos(w), z = Math.sin(w); return this.point((a.x ?? 0) + x * a.rx * f, a.y, (a.z ?? 0) + z * (a.rz ?? a.rx) * f, c, a.m ?? 0, typeof a.w === 'function' ? a.w(x, z) : a.w) }) })
    const sens = l[0].y > l.at(-1)!.y
    for (let r = 0; r + 1 < rangs.length; r++) for (let k = 0; k < n; k++) { const a = rangs[r][k], b = rangs[r][(k + 1) % n], d = rangs[r + 1][k], e = rangs[r + 1][(k + 1) % n]; if (sens) this.i.push(a, b, d, b, e, d); else this.i.push(a, d, b, b, d, e) }
    for (const [r, haut] of [[0, sens], [l.length - 1, !sens]] as const) { const a = l[r], w = typeof a.w === 'function' ? a.w(0, 0) : a.w, o = this.point(a.x ?? 0, a.y, a.z ?? 0, rgb(a.c), a.m ?? 0, w); for (let k = 0; k < n; k++) { const q = rangs[r][k], s = rangs[r][(k + 1) % n]; if (haut) this.i.push(o, s, q); else this.i.push(o, q, s) } }
    return this
  }
  boule(x: number, y: number, z: number, rx: number, ry: number, rz: number, c: string, os: Nom, m = 0, n = 10) { const l: Anneau[] = []; for (let k = 0; k <= 6; k++) { const w = (k / 6) * Math.PI, s = Math.max(0.02, Math.sin(w)); l.push({ x, z, y: y + Math.cos(w) * ry, rx: rx * s, rz: rz * s, c, m, w: [[N[os], 1]] }) } return this.tube(l, n) }
  bloc(x: number, y: number, z: number, l: number, h: number, e: number, c: string, os: Nom, m = 0, biseau = 0) {
    const q = [-1, 1], f: [number, number, number][][] = []
    const P = (a: number, b: number, d: number): [number, number, number] => [x + a * l * (1 - (b ? biseau * Math.abs(b) : 0)), y + b * h, z + d * e]
    for (const s of q) { f.push([P(s, -1, -s), P(s, 1, -s), P(s, 1, s), P(s, -1, s)], [P(-s, -1, s), P(s, -1, s), P(s, 1, s), P(-s, 1, s)].map((v) => v) as [number, number, number][], [P(-1, s, s), P(1, s, s), P(1, s, -s), P(-1, s, -s)]) }
    for (const g of f) { const o = g.map((v) => this.point(...v, rgb(c), m, [[N[os], 1]])); this.i.push(o[0], o[1], o[2], o[0], o[2], o[3]) }
    return this
  }
  fondre() {
    const g = new T.BufferGeometry(), F = (n: string, a: number[], k: number) => g.setAttribute(n, new T.BufferAttribute(new Float32Array(a), k))
    F('position', this.p, 3); F('teinte', this.c, 3); F('metal', this.m, 1); F('skinWeight', this.sw, 4); g.setAttribute('skinIndex', new T.BufferAttribute(new Uint16Array(this.si), 4)); g.setIndex(this.i); g.computeVertexNormals(); return g
  }
}

type Gabarit = { ep: number; geo: T.BufferGeometry; arme: string; cape: boolean; enfant: boolean }
function sculpter(a: Allure): Gabarit {
  const M = new Moule(), cab = a.classe === 'cabosseur', fem = a.corps === 1, vieux = a.age === 'ancien', enfant = a.age === 'enfant', [c1, c2, cuir] = a.c.map((c) => sourd(c, 0.36)), peau = sourd(a.peau, 0.1), poil = sourd(a.cheveux, 0.26)
  const ep = cab ? 12.6 : fem ? 8.8 : 10.4, G = cab ? 1.28 : fem ? 0.84 : 1, toile = cab ? '#4b434a' : ton(cuir, -0.24), botte = cab ? '#4d3523' : ton(cuir, -0.16), manche = cab ? LIN : c1, K = '#5d402f'
  const os = (n: Nom, w = 1): [number, number] => [N[n], w]
  for (const [s, h, g, p, e, k, m] of [[1, 'hancheG', 'genouG', 'piedG', 'epauleG', 'coudeG', 'mainG'], [-1, 'hancheD', 'genouD', 'piedD', 'epauleD', 'coudeD', 'mainD']] as const) {
    // Jambe : la peau du genou se partage entre la cuisse et le tibia, c'est ce qui la fait plier sans cassure.
    const x = s * 4.7, J = cab ? 1.12 : fem ? 0.9 : 1
    M.tube([
      { x, y: 49, rx: 5.4 * J, rz: 6.4 * J, c: toile, w: [os('bassin', 0.6), os(h, 0.4)] }, { x, y: 43, rx: 5.9 * J, rz: 6.8 * J, c: toile, w: [os(h)] }, { x, y: 35, rx: 5.2 * J, rz: 5.9 * J, c: toile, w: [os(h)] }, { x, y: 29, rx: 4.3 * J, rz: 4.7 * J, z: 0.3, c: toile, w: [os(h, 0.75), os(g, 0.25)] },
      { x, y: 25, rx: 4 * J, rz: 4.4 * J, z: 0.4, c: toile, w: [os(h, 0.5), os(g, 0.5)] }, { x, y: 21, rx: 3.9 * J, rz: 4.5 * J, c: toile, w: [os(h, 0.2), os(g, 0.8)] }, { x, y: 17, rx: 4 * J, rz: 4.8 * J, z: -0.5, c: ton(toile, -0.15), w: [os(g)] },
      { x, y: 17.6, rx: 4.9 * J, rz: 5.6 * J, z: -0.4, c: ton(botte, 0.16), w: [os(g)] }, { x, y: 15.4, rx: 4.9 * J, rz: 5.500 * J, z: -0.4, c: ton(botte, 0.1), w: [os(g)] }, { x, y: 15, rx: 4.3 * J, rz: 4.9 * J, z: -0.4, c: botte, w: [os(g)] }, { x, y: 9, rx: 3.2 * J, rz: 3.7 * J, c: botte, w: [os(g)] }, { x, y: 5, rx: 3.2 * J, rz: 3.8 * J, c: botte, w: [os(g, 0.5), os(p, 0.5)] }, { x, y: 1, rx: 3.3 * J, rz: 4.4 * J, c: ton(botte, -0.2), w: [os(p)] },
    ], 12)
    M.tube([{ x, z: -4, y: 0, rx: 2.8 }, { x, z: -4, y: 0, rx: 2.8 }].map((q) => ({ ...q, c: botte, w: [os(p)] })), 4)
    M.boule(x, 2.1, 3.1, 3.3 * J, 2.7, 7, botte, p); M.boule(x, 0.8, 2.8, 3.6 * J, 1, 7.6, ton(botte, -0.45), p)
    if (cab) M.boule(x, 25.500, 3.2, 3.9, 4.4, 2.6, FER, g, 1)
    // Bras.
    const X = s * ep, r = G
    M.tube([
      { x: X * 0.86, y: 79, rx: 2.6 * r, c: manche, w: [os('torse', 0.6), os(e, 0.4)] }, { x: X * 0.98, y: 76.500, rx: 4.6 * r, c: manche, w: [os('torse', 0.25), os(e, 0.75)] }, { x: X, y: 71, rx: 4.5 * r, c: manche, w: [os(e)] }, { x: X, y: 65, rx: 3.8 * r, c: manche, w: [os(e)] }, { x: X, y: 61.500, rx: 3.4 * r, c: manche, w: [os(e, 0.7), os(k, 0.3)] }, { x: X, y: 58.500, rx: 3.3 * r, c: cab ? peau : manche, w: [os(e, 0.3), os(k, 0.7)] },
      { x: X, y: 55, rx: 3.5 * r, c: cab ? peau : manche, w: [os(k)] }, { x: X, y: 54.500, rx: 3.9 * r, c: cab ? K : c2, w: [os(k)] }, { x: X, y: 47.500, rx: 2.9 * r, c: cab ? K : c2, w: [os(k)] }, { x: X, y: 47, rx: 2.2 * r, c: peau, w: [os(k, 0.5), os(m, 0.5)] }, { x: X, y: 45, rx: 1.9 * r, c: peau, w: [os(m)] },
    ], 10)
    M.boule(X, 43, 0.5, 2.1 * r, 3.1, 2.7 * r, cab ? ton(K, -0.1) : peau, m)
    if (cab) { M.boule(X * 1.03, 77.500, 0, 6.4, s < 0 ? 5.6 : 4.4, 6.8, s < 0 ? FER : K, e, s < 0 ? 1 : 0, 12); if (s < 0) M.tube([{ x: X * 1.04, y: 75, rx: 6.9, rz: 7.3, c: LAITON, m: 1, w: [os(e)] }, { x: X * 1.04, y: 73.500, rx: 6.700, rz: 7.1, c: LAITON, m: 1, w: [os(e)] }], 12) }
  }
  // Tronc : la taille, la cage, les épaules, le cou.
  const L = cab ? 1.2 : fem ? 0.86 : 1, tr = cab ? K : c1
  M.tube([
    { y: 44, rx: 9 * L, rz: 6.6, c: tr, w: [os('bassin')] }, { y: 50, rx: 9.2 * L, rz: 6.9, c: tr, w: [os('bassin')] }, { y: 55.500, rx: (fem ? 7.4 : 8.6) * L, rz: 6.2, c: tr, w: [os('bassin', 0.4), os('reins', 0.6)] }, { y: 61, rx: (fem ? 8 : 9.4) * L, rz: 6.6, c: tr, w: [os('reins', 0.6), os('torse', 0.4)] },
    { y: 68, rx: 10.6 * L, rz: fem ? 7.8 : 7.4, z: fem ? 0.8 : 0, c: tr, w: [os('torse')] }, { y: 74, rx: 10.8 * L, rz: 6.9, c: tr, w: [os('torse')] }, { y: 78, rx: 8.6 * L, rz: 5.6, c: cab ? LIN : tr, w: [os('torse')] }, { y: 80.500, rx: 4.6, rz: 4.2, c: cab ? LIN : tr, w: [os('torse')] }, { y: 81, rx: fem ? 2.8 : 3.5, c: ton(peau, -0.2), w: [os('torse', 0.6), os('tete', 0.4)] }, { y: 86, rx: fem ? 2.6 : 3.4, z: 0.4, c: ton(peau, -0.2), w: [os('tete')] },
  ], 18)
  // Ceinture et boucle.
  M.tube([{ y: 54.500, rx: 9 * L, rz: 7.1, c: cuir, w: [os('bassin', 0.5), os('reins', 0.5)] }, { y: 51, rx: 9.7 * L, rz: 7.5, c: ton(cuir, -0.2), w: [os('bassin')] }], 18); M.bloc(0, 52.700, 7.4, 2, 1.7, 0.8, LAITON, 'bassin', 1)
  /** Le bas d'une étoffe : chaque côté suit sa jambe, le milieu hésite entre les deux. */
  const jupe = (bas: number, r: number, c: string, bord: string, haut = 52) => { const l: Anneau[] = [], n = 7; for (let i = 0; i <= n; i++) { const k = i / n, y = haut + (bas - haut) * k; l.push({ y, rx: 9.2 * L + r * k, rz: 7 + r * 0.8 * k, c: i === n ? bord : ton(c, -0.05 - k * 0.12), pli: 0.02 + k * 0.05, w: (x) => { const g = Math.min(1, k * 1.5) * 0.74, q = Math.max(0, Math.min(1, 0.5 + x * 0.85)), t = Math.max(0, (40 - y) / 40) * 0.35; return [os('bassin', 1 - g), os('hancheG', g * q * (1 - t)), os('hancheD', g * (1 - q) * (1 - t)), os(q > 0.5 ? 'genouG' : 'genouD', g * t * Math.abs(q - 0.5) * 2)] } }) } M.tube(l, 28) }
  if (cab) {
    jupe(35, 3.4, K, ton(K, -0.3)); M.tube([{ y: 72, rx: 13.6, rz: 8.4, c: K, w: [os('torse')] }, { y: 62, rx: 11.700, rz: 7.8, c: K, w: [os('reins', 0.5), os('torse', 0.5)] }, { y: 56, rx: 10.7, rz: 7.4, c: ton(K, -0.2), w: [os('reins')] }], 18)
    for (const x of [-6, 0, 6]) for (const y of [59, 66]) M.boule(x, y, 7.6, 0.8, 0.8, 0.8, LAITON, 'torse', 1, 6)
    // Le col de fourrure.
    const f = '#665850'; M.tube([{ y: 82.500, rx: 6.4, rz: 6, c: f, pli: 0.1, w: [os('torse')] }, { y: 81, rx: 11, rz: 8.6, c: ton(f, 0.12), pli: 0.09, w: [os('torse')] }, { y: 77.500, rx: 13, rz: 9.2, c: ton(f, -0.2), pli: 0.11, w: [os('torse')] }, { y: 76, rx: 10, rz: 7, c: ton(f, -0.4), w: [os('torse')] }], 28)
    M.bloc(-7.500, 49, 6.700, 2.8, 3.2, 1.6, cuir, 'bassin')
  } else {
    jupe(fem ? 9 : vieux ? 16 : 34, fem ? 6.4 : vieux ? 4.6 : 3, c1, c2)
    M.tube([{ y: 80.500, rx: 5.6, rz: 5.4, c: c2, w: [os('torse')] }, { y: 77, rx: (vieux || fem ? 12.6 : 8) * L, rz: 8, c: c2, w: [os('torse')] }, { y: vieux || fem ? 68 : 74.500, rx: (vieux || fem ? 13.6 : 9) * L, rz: 8.8, c: ton(c2, -0.2), pli: 0.03, w: [os('torse')] }], 20); M.boule(0, 76.500, 8.2, 1.5, 1.5, 1, '#e39a2c', 'torse', 2, 8)
  }
  // Tête : menton, mâchoire, pommettes, front.
  const t: Poids = [os('tete')], mm = fem || enfant ? 0.9 : 1
  M.tube([[84, 2.4 * mm, 2.4, 2.7], [85.4, 4 * mm, 4.4, 1.6], [88, 5 * mm, 5.700, 0.8], [91.500, 5.500, 6.3, 0.4], [95, 5.700, 6.5, 0], [98, 5, 5.700, -0.3], [100, 3, 3.500, -0.5]].map(([y, rx, rz, z]) => ({ y, rx, rz, z, c: peau, w: t })), 16)
  M.boule(0, 90.600, 7, 1.1, 2.4, 1.7, ton(peau, 0.06), 'tete', 0, 8); for (const s of [-1, 1]) { M.boule(s * 2.3, 92.200, 6.1, 1.05, 0.62, 0.6, '#20161a', 'tete', 0, 8); M.boule(s * 2.4, 93.800, 6.2, 1.8, 0.55, 0.8, ton(poil, -0.3), 'tete', 0, 8); M.boule(s * 5.7, 91, 0, 0.9, 1.9, 1.3, peau, 'tete', 0, 8) }
  if (!cab || fem) M.boule(0, 87.300, 6.3, 1.7, 0.4, 0.5, ton(peau, -0.4), 'tete', 0, 8)
  if (cab && !fem) M.tube([{ y: 90.300, rx: 5.500, rz: 5.4, z: 1.2, c: poil, w: t }, { y: 88.300, rx: 5.700, rz: 6.2, z: 1.500, c: poil, pli: 0.03, w: t }, { y: 84.500, rx: 4.6, rz: 5, z: 2.7, c: ton(poil, 0.06), pli: 0.06, w: t }, { y: 79.500, rx: 2.6, rz: 2.700, z: 4.4, c: ton(poil, 0.1), pli: 0.08, w: t }, { y: 77, rx: 0.5, z: 5, c: poil, w: t }], 14)
  // Cheveux : une calotte tirée vers la nuque, puis ce que la coiffure ajoute.
  const nuque = a.coiffe === 2 || a.coiffe === 4 ? 82 : 86
  M.tube([{ y: 101.500, rx: 2.500, rz: 2.700, z: -0.8, c: poil, w: t }, { y: 100, rx: 5, rz: 5.4, z: -0.9, c: poil, pli: 0.04, w: t }, { y: 97, rx: 6.4, rz: 6.7, z: -0.9, c: poil, pli: 0.03, w: t }, { y: 93.500, rx: 6.5, rz: 5.600, z: -2.4, c: ton(poil, -0.08), pli: 0.03, w: t }, { y: 89, rx: 6, rz: 4.4, z: -3.3, c: ton(poil, -0.14), pli: 0.04, w: t }, { y: nuque, rx: 4, rz: 3, z: -3.6, c: ton(poil, -0.25), w: t }], 18)
  if (a.coiffe === 3) M.boule(0, 98, -7.6, 3.6, 3.6, 3.4, poil, 'tete'); if (a.coiffe === 2) M.tube([{ y: 96, rx: 2, z: -7, c: poil, w: t }, { y: 91, rx: 2.8, z: -8.500, c: poil, w: t }, { y: 82, rx: 2.4, z: -8.500, c: poil, w: [os('tete', 0.6), os('torse', 0.4)] }, { y: 73, rx: 0.6, z: -8, c: poil, w: [os('torse')] }], 8)
  if (a.coiffe === 4) for (let i = 0; i < 9; i++) M.boule(Math.cos(i * 0.7 + 3.0) * 5.8, 92 + ((i * 5) % 9), Math.sin(i * 0.7 + 3) * 5 - 1.500, 3, 3, 3, ton(poil, (i % 3) * 0.05), 'tete', 0, 7); if (a.coiffe === 1) for (let i = 0; i < 8; i++) M.boule(Math.cos(i * 0.8) * 4.4, 99 + (i % 2) * 1.500, Math.sin(i * 0.8) * 4 - 0.8, 2.3, 3, 2.3, poil, 'tete', 0, 6)
  if (a.coiffe === 5) for (const s of [-1, 1]) M.tube([{ y: 90, rx: 1.9, c: poil }, { y: 84, rx: 2.2, c: poil }, { y: 76, rx: 1.8, c: poil }, { y: 70, rx: 0.5, c: poil }].map((q, i) => ({ ...q, x: s * (5.700 + i * 0.5), z: i * 1.500 - 1, w: [os('tete', 1 - i * 0.3), os('torse', i * 0.3)] })), 8)
  if (a.chapeau) {
    const [f, p, q] = OBJET[a.chapeau]?.ico ?? ['bonnet', '#d9574a', '#f7c544'], A = sourd(p, 0.34), B = sourd(q, 0.3)
    if (f === 'paille') M.tube([{ y: 105, rx: 3.6, c: A, w: t }, { y: 103.500, rx: 6, rz: 6.4, c: A, w: t }, { y: 97.500, rx: 7, rz: 7.4, c: B, w: t }, { y: 97, rx: 12.500, rz: 13, c: A, w: t }, { y: 96, rx: 12.6, rz: 13, c: ton(A, -0.3), w: t }], 20)
    else if (f === 'couronne') M.tube([{ y: 101.500, rx: 7.2, rz: 7.4, c: A, m: 1, pli: 0.05, w: t }, { y: 97, rx: 6.8, rz: 7.1, c: A, m: 1, w: t }], 16)
    else M.tube([{ y: 104, rx: 2.500, z: -2, c: A, w: t }, { y: 102, rx: 5.4, z: -1, c: A, w: t }, { y: 97.500, rx: 7.1, rz: 7.500, c: A, w: t }, { y: 97.400, rx: 7.500, rz: 7.9, c: B, w: t }, { y: 94.800, rx: 7.200, rz: 7.500, c: B, w: t }], 18)
  } else if (cab) M.tube([{ y: 97.500, rx: 6.700, rz: 7.1, z: -0.4, c: '#4d3529', w: t }, { y: 95.600, rx: 6.700, rz: 7.1, z: -0.4, c: '#3e2a20', w: t }], 16)
  // Cape : trois os qui traînent derrière le mouvement.
  const drap = a.cape ? OBJET[a.cape]?.ico[1] : cab ? '#7a3a30' : undefined
  if (drap) { const c = sourd(drap, 0.34), l: Anneau[] = []; for (let i = 0; i <= 8; i++) { const k = i / 8, y = 78 - k * 52, b = k * 3, u = Math.min(2, Math.floor(b)), v = Math.min(1, b - u); l.push({ y, z: -8 - k * 1.500, rx: (cab ? 11 : 9.500) + k * 5, rz: 1.3 + k * 1.2, pli: 0.02 + k * 0.05, c: ton(c, -k * 0.16), w: u < 2 ? [os(NOMS[16 + u], 1 - v), os(NOMS[17 + u], v)] : [os('cape3')] }) } M.tube(l, 22) }
  // Armes : le manche file vers le haut depuis la main droite.
  const ico = (a.arme && OBJET[a.arme]?.ico) || (a.classe ? ({ cabosseur: ['marteau', '#a86a3c', '#8b8f98'], plumette: ['arc', '#a87646', '#efe6cf'], sevine: ['baton', '#8d6a44', '#a7d46f'], tintemps: ['cloche', '#c98544', '#6d4a2c'] } as const)[a.classe] : null), X = -ep, Y = 43, W: Poids = [os('arme')]
  if (ico) {
    const [f, p, q] = ico, A = sourd(p, 0.36), man = (b: number, h: number, c: string) => M.tube([{ x: X, z: 1, y: Y + h, rx: 1.3, c, w: W }, { x: X, z: 1, y: Y + b, rx: 1.500, c: ton(c, -0.2), w: W }], 8)
    if (f === 'arc') { const l: Anneau[] = []; for (let i = 0; i <= 12; i++) { const k = i / 6 - 1; l.push({ x: X, y: Y + k * 32, z: 5 - k * k * 9, rx: 1.6 - Math.abs(k), rz: 1.6 - Math.abs(k), c: i > 4 && i < 8 ? '#3f2c22' : A, w: W }) } M.tube(l.reverse(), 7); M.tube([{ x: X, y: Y + 32, z: -4, rx: 0.3, c: '#cfc4ac', w: W }, { x: X, y: Y - 32, z: -4, rx: 0.3, c: '#cfc4ac', w: W }], 4) }
    else if (f === 'marteau') { man(-14, 42, BOIS); M.bloc(X, Y + 42, 1, 5.6, 6.2, 11, ton(FER, -0.16), 'arme', 1, 0.1); for (const s of [-1, 1]) M.bloc(X, Y + 42, 1 + s * 11, 6.500, 7.2, 2, ton(FER, -0.04), 'arme', 1, 0.06); for (let i = 0; i < 5; i++) M.bloc(X, Y + 46.500 - i * 2.1, -4 + i * 2.4 + (i % 2) * 1.300, 5.9, 1.2, 1.2, '#ff9f32', 'arme', 2) }
    else if (f === 'pelle') { man(-16, 40, A); M.boule(X, Y + 48, 1, 7, 11, 1.4, FER, 'arme', 1) }
    else if (f === 'cloche') { man(-14, 36, A); M.tube([{ x: X, z: 1, y: Y + 53, rx: 1.500, c: LAITON, m: 1, w: W }, { x: X, z: 1, y: Y + 50, rx: 5, c: LAITON, m: 1, w: W }, { x: X, z: 1, y: Y + 41, rx: 6.4, c: LAITON, m: 1, w: W }, { x: X, z: 1, y: Y + 37, rx: 9, c: LAITON, m: 1, w: W }], 14) }
    else { man(-22, 48, A); M.boule(X, Y + 53, 1, 3.500, 5, 3.500, sourd(q, 0.1), 'arme', 2) }
  }
  return { ep, geo: M.fondre(), arme: ico?.[0] ?? '', cape: !!drap, enfant }
}

const SOMMET = (bord: boolean) => `attribute vec3 teinte; attribute float metal; varying vec3 vT; varying vec3 vN; varying float vM; varying vec3 vP; uniform float bord;
#include <common>
#include <skinning_pars_vertex>
void main(){
#include <beginnormal_vertex>
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <begin_vertex>
${bord ? 'transformed += normal * bord;' : ''}
#include <skinning_vertex>
vT=teinte; vM=metal; vP=position; vN=normalize(mat3(modelViewMatrix)*objectNormal); gl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.); }`
const CHAIR = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { bord: { value: 0 } }, vertexShader: SOMMET(false), fragmentShader: `varying vec3 vT; varying vec3 vN; varying float vM; varying vec3 vP;
float h(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
void main(){ vec3 q=normalize(vN); if(!gl_FrontFacing) q=-q; float g=n(vP*vec3(.9,.45,.9))*.6+n(vP*vec3(2.2,.9,2.2))*.4-.5;
  // Trois plans de lumière aux bords fondus, comme au pinceau, puis un liseré froid du côté de l'ombre.
  float l=dot(q,normalize(vec3(-.52,.66,.55)))+g*.22; float k=.5*smoothstep(-.35,.12,l)+.5*smoothstep(.2,.78,l);
  vec3 c=vT*(1.+g*.22); vec3 o=mix(c*vec3(.36,.34,.5),c*vec3(1.2,1.12,1.),k);
  float r=pow(1.-max(0.,q.z),2.6); o+=vec3(.2,.26,.4)*r*smoothstep(-.1,.7,q.x)*.6+vec3(.34,.24,.12)*r*smoothstep(.1,.8,-q.x+q.y*.4)*.6;
  if(vM>.5&&vM<1.5){ float s=pow(max(0.,dot(q,normalize(vec3(-.34,.5,.8)))),22.); o+=vec3(.26,.25,.23)*s; } if(vM>1.5) o=vT*1.25;
  gl_FragColor=vec4(o,1.); }` })
const BORD = new T.ShaderMaterial({ side: T.BackSide, uniforms: { bord: { value: 0.55 } }, vertexShader: SOMMET(true), fragmentShader: 'void main(){ gl_FragColor=vec4(.07,.05,.08,1.); }' })

const lisse = (k: number) => k * k * (3 - 2 * k), mel = (a: number, b: number, k: number) => a + (b - a) * k
const suivre = (k: number, l: number[][]) => { for (let i = 1; i < l.length; i++) if (k <= l[i][0]) { const q = lisse((k - l[i - 1][0]) / (l[i][0] - l[i - 1][0])); return l[i].slice(1).map((v, n) => mel(l[i - 1][n + 1], v, q)) } return l.at(-1)!.slice(1) }

/** Quelqu'un : son squelette, et ce qu'il garde d'une image à l'autre pour que rien ne saute. */
class Corps {
  readonly racine = new T.Group()
  private os: T.Bone[]; private mailles: T.SkinnedMesh[]; private avant = 0
  private cap: number | null = null; private va = 0; private court = 0; private phase = 0; private traine = 0.06; private penche = 0
  constructor(private g: Gabarit) {
    const e = g.ep, P: Record<Nom, [number, number, number]> = { bassin: [0, 46, 0], reins: [0, 7, 0], torse: [0, 10, 0], tete: [0, 19, 0], epauleG: [e, 12.500, 0], coudeG: [0, -15.500, 0], mainG: [0, -14, 0], epauleD: [-e, 12.500, 0], coudeD: [0, -15.500, 0], mainD: [0, -14, 0], hancheG: [4.700, 0, 0], genouG: [0, -CUISSE, 0], piedG: [0, -TIBIA, 0], hancheD: [-4.700, 0, 0], genouD: [0, -CUISSE, 0], piedD: [0, -TIBIA, 0], cape1: [0, 15, -7.500], cape2: [0, -17, 0], cape3: [0, -17, 0], arme: [0, -2.500, 1] }
    this.os = NOMS.map((n) => { const b = new T.Bone(); b.position.set(...P[n]); return b })
    NOMS.forEach((n, i) => { const p = PERE[n]; if (p) this.os[N[p]].add(this.os[i]) })
    this.racine.add(this.os[0]); this.racine.updateMatrixWorld(true)
    const s = new T.Skeleton(this.os)
    this.mailles = [CHAIR, BORD].map((m) => { const k = new T.SkinnedMesh(g.geo, m); k.frustumCulled = false; this.racine.add(k); k.bind(s, new T.Matrix4()); return k })
  }
  animer(e: Etre, p: Pose, t: number) {
    const dt = Math.min(60, t - (this.avant || t)); this.avant = t
    const vers = (a: number, b: number, ms: number) => a + (b - a) * (1 - Math.exp(-dt / ms)), v = e.elan ?? 0, s = t / 1000 + e.decale / 1000
    // On tourne par le plus court, en se penchant un peu dans le virage.
    if (this.cap === null) this.cap = e.cap
    const d = Math.atan2(Math.sin(e.cap - this.cap), Math.cos(e.cap - this.cap)), pas = d * (1 - Math.exp(-dt / 75)); this.cap += pas
    this.va = vers(this.va, p.pas !== null ? Math.min(1, v / 0.07) : 0, p.pas !== null ? 70 : 95); this.court = vers(this.court, Math.max(0, Math.min(1, (v - 0.12) / 0.1)), 130); this.penche = vers(this.penche, dt ? Math.max(-0.22, Math.min(0.22, (pas / dt) * 34)) * this.va : 0, 90)
    if (p.pas !== null) this.phase = p.pas
    const f = this.phase, m = this.va, c = this.court, O = this.os, R = (n: Nom, x: number, y = 0, z = 0) => O[N[n]].rotation.set(x, y, z)
    const souffle = Math.sin(s * 1.9), arme = this.g.arme, lourd = arme === 'marteau' || arme === 'pelle'
    // Une jambe : [cuisse vers l'avant, genou plié]. Le pied reste à plat tant qu'il porte.
    const jambe = (q: number): [number, number, number] => { const A = mel(0.46, 0.82, c), h = Math.sin(q) * A + mel(0.06, 0.24, c), av = Math.max(0, Math.cos(q - 0.15)), k = mel(0.1, 0.3, c) + mel(0.95, 1.750, c) * av ** 1.4, port = lisse(Math.max(0, Math.min(1, 0.5 - Math.cos(q) * 1.2))); return [h, k, mel(0.42, (k - h) * 0.85, port)] }
    const G = jambe(f), D = jambe(f + Math.PI), repos: [number, number, number][] = [[0.13, 0.12, 0], [-0.1, 0.1, 0.1]]
    let g = G.map((x, i) => mel(repos[0][i], x, m)), r = D.map((x, i) => mel(repos[1][i], x, m)), bx = mel(0.02 + souffle * 0.012, mel(0.07, 0.24, c), m), by = -Math.sin(f) * mel(0.12, 0.24, c) * m, saut = 0, tx = -bx * 0.6, ty = Math.sin(s * 0.5) * 0.14 * (1 - m)
    // Les bras balancent à l'opposé des jambes ; W est l'inclinaison de l'arme dans le monde.
    const bal = Math.sin(f), amp = mel(0.42, 0.75, c), plie = mel(0.35, 1.45, c)
    let eg = mel(0.04 + souffle * 0.02, -bal * amp + 0.1, m), cg = mel(0.28, plie, m), ed = mel(0.04 - souffle * 0.02, bal * amp + 0.1, m), cd = mel(0.28, plie, m), zg = 0.12, zd = -0.12, W = 0
    if (lourd) { ed = mel(0.3, 0.34 + bal * 0.16, m) + souffle * 0.015; cd = 1.950 - bal * 0.1 * m; W = -0.66 - Math.sin(f * 2) * 0.05 * m; zd = -0.2 } else if (arme === 'arc') { ed = mel(0.2, ed, m); cd = mel(0.5, plie, m); W = 0.35 } else if (arme) { ed = mel(0.55, 0.6 + bal * 0.2, m); cd = 0.9; W = 0.05 }
    if (p.joie) { const j = Math.abs(Math.sin(s * 6)); eg = ed = 2.7; cg = cd = 0.3 + j * 0.4; saut = j * 6; W = 0 }
    if (p.assis) { g = [1.45, 1.500, 0]; r = [1.4, 1.450, 0] }
    if (p.coup > 0) {
      const k = p.coup
      if (p.geste === 'tir') { const [a, b] = suivre(k, [[0, 0, 0], [0.36, 1, 0], [0.5, 1, 1], [1, 0, 0]]); ed = mel(ed, 1.55, a); cd = mel(cd, 0.05, a); W = mel(W, 0, a); eg = mel(eg, 1.35, a); cg = mel(cg, 2.3 - b * 1.500, a); by += 0.5 * a; bx -= 0.05 * a }
      else if (p.geste === 'magie') { const [a, b] = suivre(k, [[0, 0, 0], [0.38, 1, 0], [0.56, 1, 1], [1, 0, 0]]); eg = mel(eg, 2.5 - b * 1.1, a); ed = mel(ed, 2.5 - b * 1.1, a); cg = mel(cg, 0.5, a); cd = mel(cd, 0.5, a); W = mel(W, 0.2 + b * 0.8, a); bx += (-0.16 + b * 0.36) * a; saut = 3 * a * (1 - b) }
      else {
        // Le grand coup : on arme par-dessus l'épaule, le bassin part, puis tout le poids tombe devant.
        const [E, C, w, B, Y, f1, k1, f2, a] = suivre(k, [[0, ed, cd, W, bx, by, g[0], g[1], r[0], 0], [0.32, 2.9, 1.1, -1.500, -0.24, -0.5, 0.5, 0.5, -0.3, 1], [0.38, 2.95, 1.1, -1.6, -0.26, -0.52, 0.55, 0.55, -0.32, 1], [0.5, 1.05, 0.12, 1.750, 0.5, 0.36, 0.8, 0.85, -0.55, 1], [0.66, 1, 0.15, 1.8, 0.46, 0.32, 0.78, 0.85, -0.5, 1], [1, ed, cd, W, bx, by, g[0], g[1], r[0], 0]])
        ed = E; cd = C; W = w; bx = B; by = Y; g = [f1, k1, (k1 - f1) * 0.9]; r = [f2, mel(r[1], 0.25, a), 0.3 * a]; if (lourd) { eg = mel(eg, E * 0.94, a); cg = mel(cg, C + 0.25, a); zg = mel(zg, -0.5, a) }
        tx = -B * 0.7
      }
    }
    if (p.touche > 0) { const q = Math.sin(p.touche * Math.PI); bx -= 0.42 * q; tx -= 0.25 * q; eg += 0.7 * q; by += 0.25 * q; r = [r[0] - 0.3 * q, r[1] + 0.2 * q, r[2]] }
    const mort = p.mort ? lisse(p.mort) : 0
    if (mort) { g = [mel(g[0], 0.9, mort), mel(g[1], 1.9, mort), 0]; r = [mel(r[0], 0.3, mort), mel(r[1], 1.3, mort), 0]; bx = mel(bx, 0.5, mort); tx = 0.4 * mort }
    // Le bassin descend juste ce qu'il faut pour que le pied le plus bas touche le sol : personne ne glisse ni ne flotte.
    const long = ([h, k]: number[]) => CUISSE * Math.cos(h) + TIBIA * Math.cos(h - k), vol = c * m * 3.4 * Math.max(0, Math.sin(2 * f + 0.6)), bassin = O[0]
    bassin.position.set(Math.sin(f) * -0.8 * m, (p.assis ? 16 : Math.max(long(g), long(r)) + CHEVILLE) * (1 - mort * 0.45) + vol + saut, 0); bassin.rotation.set(mort * -1.1, by * -0.5, Math.cos(f) * 0.05 * m)
    R('reins', bx * 0.5, by * 0.6); R('torse', bx * 0.5, by * 0.8 , -Math.cos(f) * 0.04 * m); R('tete', tx, -by * 0.8 + ty)
    R('hancheG', -g[0], 0, 0.05); R('genouG', g[1]); R('piedG', -g[2] * 0.95 + (p.assis ? 0 : 0)); R('hancheD', -r[0], 0, -0.05); R('genouD', r[1]); R('piedD', -r[2] * 0.95)
    // Un pied qui porte annule l'inclinaison de sa jambe ; un pied levé pointe vers le bas.
    for (const [n, q, w] of [['piedG', g, f], ['piedD', r, f + Math.PI]] as const) { const leve = m * Math.max(0, Math.min(1, Math.cos(w) * 1.6)); O[N[n]].rotation.x = mel(q[0] - q[1], 0.5, leve) }
    R('epauleG', -eg, 0, zg); R('coudeG', -cg); R('epauleD', -ed, 0, zd); R('coudeD', -cd); R('arme', W + ed + cd - bx)
    // La cape prend le vent de la course, avec du retard.
    this.traine = vers(this.traine, 0.05 + m * mel(0.2, 0.5, c) - bx * 0.6 * (1 - m), 170); const o = Math.sin(s * 2 + f * m) * (0.03 + 0.07 * m); R('cape1', this.traine + bx * 0.6); R('cape2', this.traine * 0.34 + o, 0, Math.sin(s * 1.3) * 0.02); R('cape3', -this.traine * 0.1 + Math.sin(s * 2.3 - 1 + f * m) * (0.04 + 0.12 * m))
    this.racine.rotation.set(0, this.cap, 0); this.racine.rotateZ(-this.penche); this.racine.scale.setScalar(1.08)
    const E = this.g.enfant; O[N.tete].scale.setScalar(E ? 1.28 : 1)
  }
  jeter() { this.mailles[0].skeleton.dispose(); this.racine.removeFromParent() }
}

const gabarits = new Map<string, Gabarit>()
const COTE = 204, HAUT = 168, COLS = 5, RANGS = 4
/** Le photographe des personnages : une planche de vignettes, retirée à chaque image. */
export class Troupe {
  private scene = new T.Scene(); private camera = new T.OrthographicCamera(-COTE / 2, COTE / 2, HAUT, HAUT - COTE, 1, 900)
  private planche: T.WebGLRenderTarget; private corps = new Map<Etre, Corps>(); private page: number
  constructor(atlas: Atlas, private px: number) {
    this.planche = new T.WebGLRenderTarget(px * COLS, px * RANGS, { samples: 4, generateMipmaps: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, stencilBuffer: false })
    this.page = atlas.pages.push({ tex: this.planche.texture }) - 1
    this.camera.position.set(0.612 * 400, 0.5 * 400, 0.612 * 400); this.camera.lookAt(0, 0, 0); this.camera.updateProjectionMatrix()
  }
  /** Tire tout le monde. Rend la vignette de chacun ; au-delà de vingt, les suivants gardent leur silhouette à plat. */
  tirer(R: T.WebGLRenderer, l: Etre[], t: number, poseDe: (e: Etre) => Pose, cle: (e: Etre) => string): Map<Etre, Image2> {
    const r = new Map<Etre, Image2>(), vus = new Set(l)
    for (const [e, c] of this.corps) if (!vus.has(e)) { c.jeter(); this.corps.delete(e) }
    const net = R.autoClear, ratio = R.getPixelRatio(); void ratio
    R.setRenderTarget(this.planche); R.getClearColor(gris); const al = R.getClearAlpha(); R.setClearColor(0, 0); this.planche.scissorTest = false; this.planche.viewport.set(0, 0, this.px * COLS, this.px * RANGS); R.setRenderTarget(this.planche); R.clear(); R.autoClear = false
    l.slice(0, COLS * RANGS).forEach((e, i) => {
      if (e.modele.g !== 'perso') return
      let c = this.corps.get(e)
      if (!c) { const k = cle(e); let g = gabarits.get(k); if (!g) gabarits.set(k, (g = sculpter(e.modele.a))); this.corps.set(e, (c = new Corps(g))) }
      c.animer(e, poseDe(e), t)
      const x = (i % COLS) * this.px, y = Math.floor(i / COLS) * this.px, p = this.px
      this.planche.viewport.set(x, y, p, p); this.planche.scissor.set(x, y, p, p); this.planche.scissorTest = true; R.setRenderTarget(this.planche)
      this.scene.add(c.racine); R.render(this.scene, this.camera); this.scene.remove(c.racine)
      r.set(e, { page: this.page, u0: x / (p * COLS), u1: (x + p) / (p * COLS), v0: (y + p) / (p * RANGS), v1: y / (p * RANGS), x: -COTE / 2, y: -HAUT, l: COTE, h: COTE })
    })
    R.setRenderTarget(null); R.autoClear = net; R.setClearColor(gris, al)
    return r
  }
  vider() { this.corps.forEach((c) => c.jeter()); this.corps.clear(); this.planche.dispose() }
}
const gris = new T.Color()
