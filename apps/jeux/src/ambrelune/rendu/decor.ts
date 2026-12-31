import type { TypeDecor } from '../monde'
import type { MetierId } from '../objets'
import { des, ENCRE, forme, halo, ligne, membre, ombre, ovale, P, ton, type Ctx } from './trait'

type D = (x: Ctx, r: () => number, v?: string) => void
/** Un feuillage : une grappe de boules, dessinée d'un seul contour. */
function feuillage(x: Ctx, boules: [number, number, number][], c: string) {
  const p = new Path2D()
  for (const [a, b, r] of boules) { const q = ovale(a, b, r, r * 0.94); p.addPath(q) }
  x.lineJoin = 'round'
  x.strokeStyle = ENCRE; x.lineWidth = 5; x.stroke(p)
  x.fillStyle = ton(c, -0.24); x.fill(p)
  for (const [a, b, r] of boules) { x.fillStyle = c; x.beginPath(); x.ellipse(a - r * 0.1, b - r * 0.14, r * 0.88, r * 0.8, 0, 0, 7); x.fill() }
  for (const [a, b, r] of boules) { x.fillStyle = ton(c, 0.2); x.beginPath(); x.ellipse(a - r * 0.28, b - r * 0.34, r * 0.46, r * 0.36, -0.4, 0, 7); x.fill() }
}
/** Un bloc posé sur la grille : demi-largeur a, demi-longueur b (en cases), hauteur h. Faces gauche et droite visibles. */
export function bloc(x: Ctx, a: number, b: number, h: number, g: string, d: string, dessus?: string, z = 0) {
  const pt = (u: number, v: number, y: number) => `${(u - v) * 40} ${(u + v) * 20 - y - z}`
  forme(x, P(`M${pt(-a, b, 0)} L${pt(a, b, 0)} L${pt(a, b, h)} L${pt(-a, b, h)} Z`), g, { ombre: 0 })
  forme(x, P(`M${pt(a, b, 0)} L${pt(a, -b, 0)} L${pt(a, -b, h)} L${pt(a, b, h)} Z`), d, { ombre: 0 })
  if (dessus) forme(x, P(`M${pt(-a, b, h)} L${pt(a, b, h)} L${pt(a, -b, h)} L${pt(-a, -b, h)} Z`), dessus, { ombre: 0 })
}
const TOITS: Record<string, string> = { rouge: '#c8553d', bleu: '#4a7794', vert: '#6d8f45', jaune: '#d99a3e' }

const DECORS: Partial<Record<TypeDecor, D>> = {
  arbre(x, r) {
    const h = 58 + r() * 18, c = ['#6fa84a', '#7fb552', '#5f9a50'][Math.floor(r() * 3)], b = (r() - 0.5) * 10
    ombre(x, 40, 17, 0.24)
    forme(x, P(`M-11 3 C-6 -6 -8 -24 ${b - 7} ${-h + 10} L${b + 7} ${-h + 10} C8 -24 6 -8 13 3 C6 6 -5 6 -11 3 Z`), '#8a5f42')
    feuillage(x, [[b - 25, -h, 21], [b + 25, -h - 3, 20], [b - 13, -h - 25, 23], [b + 15, -h - 27, 22], [b, -h - 5, 25], [b, -h - 43, 19]], c)
  },
  fruitier(x, r) {
    const h = 42 + r() * 8, f = r() < 0.5 ? '#e2553f' : '#f2a52c'
    ombre(x, 34, 15, 0.24)
    forme(x, P(`M-9 3 C-5 -8 -7 -20 -6 ${-h + 8} L7 ${-h + 8} C7 -18 5 -8 11 3 C5 6 -4 6 -9 3 Z`), '#9a6b4a')
    feuillage(x, [[-22, -h, 18], [22, -h - 2, 18], [-9, -h - 19, 20], [13, -h - 19, 18], [0, -h, 21]], '#93bf4e')
    for (let i = 0; i < 7; i++) forme(x, ovale(-26 + r() * 52, -h - 24 + r() * 32, 4.6), f, { t: 1.6, clair: 0.4, o: [-1.2, -1.2] })
  },
  pin(x, r) {
    const h = 96 + r() * 34, c = ['#3f7f68', '#4a8a63', '#38725f'][Math.floor(r() * 3)]
    ombre(x, 34, 15, 0.26)
    forme(x, P('M-7 3 L-5 -22 L5 -22 L8 3 C3 5 -3 5 -7 3 Z'), '#7a4f38')
    for (let i = 0; i < 4; i++) {
      const y = -14 - i * (h * 0.2), w = 36 - i * 7.5, k = h * 0.36
      forme(x, P(`M0 ${y - k} C${w * 0.3} ${y - k * 0.6} ${w * 0.7} ${y - k * 0.24} ${w} ${y} C${w * 0.6} ${y + 6} ${w * 0.45} ${y + 1} ${w * 0.3} ${y + 7} C${w * 0.1} ${y + 2} ${-w * 0.1} ${y + 8} ${-w * 0.35} ${y + 5} C${-w * 0.55} ${y + 2} ${-w * 0.7} ${y + 6} ${-w} ${y} C${-w * 0.7} ${y - k * 0.24} ${-w * 0.3} ${y - k * 0.6} 0 ${y - k} Z`), ton(c, i * 0.05), { clair: 0.13, o: [-4, -3] })
    }
  },
  buisson(x, r) {
    ombre(x, 29, 12, 0.22)
    feuillage(x, [[-15, -11, 13], [14, -12, 13], [0, -19, 15], [0, -8, 13]], r() < 0.5 ? '#86b552' : '#74a85a')
    if (r() < 0.45) for (let i = 0; i < 5; i++) forme(x, ovale(-18 + r() * 36, -24 + r() * 18, 2.8), '#e2638f', { t: 1.2, ombre: 0 })
  },
  champi(x, r) {
    const c = ['#c8553d', '#8d6fc4', '#e8a24a'][Math.floor(r() * 3)]
    const un = (a: number, b: number, k: number) => { x.save(); x.translate(a, b); x.scale(k, k); forme(x, P('M-6 2 C-4 -6 -5 -14 -4 -20 L5 -20 C6 -14 5 -6 7 2 C3 5 -3 5 -6 2 Z'), '#f3e6d2'); forme(x, P('M-22 -18 C-22 -36 -8 -44 2 -43 C14 -43 24 -34 23 -18 C10 -13 -10 -13 -22 -18 Z'), c, { clair: 0.2 }); for (const [q, w, e] of [[-10, -28, 4], [4, -35, 3.4], [13, -25, 4]]) { x.fillStyle = '#fbeed6'; x.beginPath(); x.ellipse(q, w, e, e * 0.8, 0, 0, 7); x.fill() } x.restore() }
    ombre(x, 24, 10, 0.22); un(-15, -3, 0.62); un(16, 1, 0.5); un(1, 2, 1)
  },
  rocher(x, r) {
    const k = 0.85 + r() * 0.35, c = v3(r, ['#a29aa6', '#b3a294', '#8f93a3'])
    ombre(x, 34 * k, 15 * k, 0.26); x.scale(r() < 0.5 ? k : -k, k)
    forme(x, P('M-31 1 L-29 -20 L-14 -38 L8 -42 L25 -26 L31 -4 L20 5 L-16 7 Z'), c, { clair: 0.22, o: [-5, -5] })
    ligne(x, 'M-14 -38 L-5 -22 L-13 6 M-5 -22 L14 -18 L25 -26 M14 -18 L20 5', ton(c, -0.32), 1.8)
    if (r() < 0.5) forme(x, P('M-28 -21 C-20 -26 -12 -34 -4 -38 C-2 -32 -10 -28 -14 -22 C-20 -18 -25 -18 -28 -21 Z'), '#86b04f', { t: 1.6 })
  },
  cristal(x, r) {
    ombre(x, 28, 12, 0.24); halo(x, 0, -24, 62, '#ffb84a', 0.5)
    const f = (a: number, w: number, h: number, i: number) => { x.save(); x.translate(a, 0); x.rotate(i); forme(x, P(`M${-w} 0 L${-w} ${-h * 0.72} L0 ${-h} L${w} ${-h * 0.72} L${w} 0 L0 5 Z`), '#f2a52c', { clair: 0.4, o: [-w * 0.7, 0] }); ligne(x, `M0 ${-h} L${w * 0.2} ${-h * 0.62} L${w * 0.2} 3`, '#ffe2a0', 1.8); x.restore() }
    f(-13, 7, 30 + r() * 8, -0.35); f(14, 7, 28 + r() * 10, 0.36); f(1, 9, 48 + r() * 14, 0.03)
  },
  souche(x) { ombre(x, 24, 11, 0.22); forme(x, P('M-20 0 C-16 -6 -17 -12 -16 -19 L16 -19 C17 -12 16 -6 21 0 C12 6 -10 6 -20 0 Z'), '#8a6348'); forme(x, ovale(0, -19, 16, 7), '#dcb680', { ombre: 0 }); ligne(x, ovale(0, -19, 9, 3.800), '#a87a4c', 1.5) },
  barriere(x) { ombre(x, 30, 9, 0.18); for (const a of [-24, 24]) forme(x, P(`M${a - 4} ${a / 2.4} L${a - 4} ${a / 2.4 - 28} L${a} ${a / 2.4 - 33} L${a + 4} ${a / 2.4 - 28} L${a + 4} ${a / 2.4} Z`), '#b98a5a', { clair: 0.15 }); for (const y of [-11, -22]) forme(x, P(`M-30 ${y - 14} L30 ${y + 11} L30 ${y + 16} L-30 ${y - 9} Z`), '#cda06c', { t: 1.8 }) },
  puits(x) {
    ombre(x, 38, 18, 0.26)
    forme(x, P('M-29 -6 L-29 -24 C-20 -34 20 -34 29 -24 L29 -6 C20 9 -20 9 -29 -6 Z'), '#a8a0a8', { clair: 0.15 }); forme(x, ovale(0, -24, 29, 13), '#c3bbc0', { ombre: 0 }); forme(x, ovale(0, -23, 21, 8.500), '#3a5f7a', { ombre: 0 }); ligne(x, 'M-29 -14 C-12 -2 12 -2 29 -14 M-14 -9 L-14 1 M12 -9 L12 1', '#7d7580', 1.8)
    for (const a of [-25, 25]) membre(x, `M${a} -24 L${a} -62`, '#8a5f42', 5)
    forme(x, P('M-37 -58 L0 -84 L37 -58 L30 -53 L0 -74 L-30 -53 Z'), '#c8553d', { clair: 0.15 }); ligne(x, 'M0 -66 L0 -40', '#e8d9b8', 2); forme(x, P('M-6 -40 L6 -40 L5 -29 L-5 -29 Z'), '#b98a5a', { t: 1.8 })
  },
  phare(x) {
    // Le phare de Loupiote : il sert aussi à voyager d'un phare à l'autre.
    ombre(x, 42, 20, 0.28)
    forme(x, P('M-31 0 L-22 -16 L22 -16 L31 0 C18 12 -18 12 -31 0 Z'), '#9a939f')
    forme(x, P('M-21 -13 L-13 -118 L13 -118 L21 -13 C10 -5 -10 -5 -21 -13 Z'), '#f3e6d2', { o: [-7, 0], ombre: -0.2 })
    for (const [y, w] of [[-38, 19.3], [-72, 16.7], [-104, 14.2]]) forme(x, P(`M${-w} ${y} C-6 ${y + 6} 6 ${y + 6} ${w} ${y} L${w - 1.1} ${y - 14} C6 ${y - 8} -6 ${y - 8} ${-w + 1.1} ${y - 14} Z`), '#c8553d', { t: 1.8, o: [-7, 0] })
    forme(x, P('M-6 -11 L-6 -26 C-6 -33 6 -33 6 -26 L6 -10 Z'), '#7a4f38')
    halo(x, 0, -132, 74, '#ffcf5e', 0.75)
    forme(x, P('M-19 -118 L19 -118 L17 -112 L-17 -112 Z'), '#5a4a5e', { ombre: 0 }); forme(x, P('M-11 -118 L-11 -142 L11 -142 L11 -118 Z'), '#ffd96e', { ombre: 0 }); ligne(x, 'M-4 -142 L-4 -118 M4 -142 L4 -118', '#5a4a5e', 2)
    forme(x, P('M-17 -141 L0 -162 L17 -141 Z'), '#4a7794', { clair: 0.2 }); forme(x, ovale(0, -164, 3.4), '#f2b43c', { t: 1.6 })
  },
  lampion(x) { ombre(x, 14, 6, 0.24); halo(x, 9, -58, 48, '#ffcf5e', 0.6); membre(x, 'M0 0 L0 -70 C0 -78 9 -78 9 -72', '#5f4a55', 4); forme(x, P('M1 -70 L17 -70 L20 -50 L-2 -50 Z'), '#ffd96e', { clair: 0.3 }); ligne(x, 'M9 -70 L9 -50 M-2 -50 L20 -50 M1 -70 L17 -70', '#5f4a55', 2.4) },
  tonneau(x) { ombre(x, 21, 10, 0.24); forme(x, P('M-15 -3 C-20 -13 -20 -23 -15 -34 L15 -34 C20 -23 20 -13 15 -3 C8 3 -8 3 -15 -3 Z'), '#a87646', { clair: 0.15 }); forme(x, ovale(0, -34, 15, 6), '#c99a66', { ombre: 0 }); ligne(x, 'M-18 -12 C-8 -6 8 -6 18 -12 M-18 -25 C-8 -19 8 -19 18 -25', '#6d5a60', 3) },
  charrette(x) { ombre(x, 40, 17, 0.24); membre(x, 'M20 -12 L46 2', '#8a5f42', 4); forme(x, P('M-34 -34 L18 -14 L18 2 L-34 -16 Z'), '#a87646'); forme(x, P('M18 -14 L36 -26 L36 -9 L18 2 Z'), '#8a5f42'); feuillage(x, [[-18, -38, 12], [2, -34, 13], [18, -30, 11]], '#e6bd55'); for (const [a, b] of [[-18, -4], [16, 6]]) { forme(x, ovale(a, b, 12), '#7a4f38'); forme(x, ovale(a, b, 7), '#c99a66', { t: 1.8, ombre: 0 }); ligne(x, `M${a - 7} ${b} L${a + 7} ${b} M${a} ${b - 7} L${a} ${b + 7}`, '#7a4f38', 2) } },
  etal(x) {
    ombre(x, 46, 20, 0.26); for (const [a, b] of [[-38, -3], [38, -3]]) membre(x, `M${a} ${b} L${a} -66`, '#8a5f42', 5)
    bloc(x, 0.5, 0.42, 22, '#a87646', '#8a5f42', '#c99a66')
    for (const [a, b, c] of [[-18, -26, '#e2553f'], [-7, -31, '#e2553f'], [6, -26, '#f2a52c'], [17, -30, '#6fbf73'], [0, -19, '#8d6fc4']] as const) forme(x, ovale(a, b, 6), c, { t: 1.8, clair: 0.3 })
    for (let i = 0; i < 6; i++) forme(x, P(`M${-48 + i * 16} -56 L${-40 + i * 13.4} -80 L${-26.600 + i * 13.4} -80 L${-32 + i * 16} -56 C${-34 + i * 16} -48 ${-46 + i * 16} -48 ${-48 + i * 16} -56 Z`), i % 2 ? '#f3e2b0' : '#c8553d', { t: 1.8 })
  },
  epouvantail(x) { ombre(x, 18, 8, 0.24); membre(x, 'M0 0 L0 -40', '#8a5f42', 5); membre(x, 'M-28 -46 L28 -42', '#8a5f42', 4); forme(x, P('M-22 -54 L22 -50 L24 -38 L12 -40 L14 -16 L-12 -16 L-12 -42 L-24 -42 Z'), '#5a86a8', { clair: 0.12 }); forme(x, ovale(0, -64, 12), '#e6cf94'); ligne(x, 'M-6 -66 l4 4 m0 -4 l-4 4 M4 -66 l4 4 m0 -4 l-4 4 M-5 -57 Q1 -54 7 -57', ENCRE, 1.8); forme(x, ovale(0, -73, 19, 6), '#c99433'); forme(x, P('M-10 -74 L-6 -90 L8 -88 L11 -74 Z'), '#c99433') },
  meule(x) { ombre(x, 34, 15, 0.24); forme(x, P('M-31 -2 C-34 -30 -20 -54 0 -60 C20 -54 34 -30 31 -2 C16 7 -16 7 -31 -2 Z'), '#e6bd55', { clair: 0.25, o: [-5, -4] }); ligne(x, 'M-28 -20 C-12 -12 12 -12 28 -20 M-20 -42 C-8 -36 8 -36 20 -42 M-10 -30 L-13 -20 M8 -28 L10 -17 M0 -52 L0 -43', '#b88a34', 2) },
  ruche(x) { ombre(x, 22, 10, 0.24); for (const [y, w] of [[-6, 20], [-18, 19], [-29, 15], [-38, 9]]) forme(x, ovale(0, y, w, 8.500), '#e6b04a', { clair: 0.25 }); forme(x, ovale(3, -10, 5, 5.500), ENCRE, { ombre: 0 }); for (const [a, b] of [[24, -34], [-24, -22], [16, -50]]) { forme(x, ovale(a, b, 3.4, 2.600), '#ffcf5e', { t: 1.4, ombre: 0 }); ligne(x, `M${a - 1} ${b - 3} l-2 -4 M${a + 1} ${b - 3} l2 -4`, '#fff', 2) } },
  maison(x, r, v = 'rouge') {
    const t = TOITS[v] ?? v, mur = '#f1dfbd'
    ombre(x, 116, 52, 0.22, 0, 4)
    bloc(x, 1.3, 1.3, 12, '#9a8f98', '#7f7682')
    bloc(x, 1.24, 1.24, 66, mur, ton(mur, -0.18), undefined, 10)
    // Colombages, porte et fenêtres
    const G = (u: number, y: number): string => `${(u - 1.24) * 40} ${(u + 1.24) * 20 - y}`, R = (w: number, y: number): string => `${(1.24 - w) * 40} ${(1.24 + w) * 20 - y}`
    ligne(x, `M${G(-1.24, 48)} L${G(1.24, 48)} M${R(1.24, 48)} L${R(-1.24, 48)} M${G(-0.4, 12)} L${G(-0.4, 74)} M${R(0.42, 48)} L${R(0.42, 74)} M${R(-0.42, 48)} L${R(-0.42, 74)}`, '#8a5f42', 4)
    forme(x, P(`M${G(0.02, 10)} L${G(0.02, 44)} C${G(0.1, 58)} ${G(0.64, 58)} ${G(0.72, 44)} L${G(0.72, 10)} Z`), '#8a4f38', { clair: 0.12 }); forme(x, ovale(...(G(0.6, 28).split(' ').map(Number) as [number, number]), 2.4), '#f2b43c', { t: 1.2, ombre: 0 })
    const fen = (f: (u: number, y: number) => string, a: number, b: number) => { forme(x, P(`M${f(a, 24)} L${f(b, 24)} L${f(b, 45)} L${f(a, 45)} Z`), '#ffd980', { ombre: 0 }); ligne(x, `M${f((a + b) / 2, 24)} L${f((a + b) / 2, 45)} M${f(a, 35)} L${f(b, 35)}`, '#8a5f42', 2.2); forme(x, P(`M${f(a - 0.06, 17)} L${f(b + 0.06, 17)} L${f(b + 0.06, 24)} L${f(a - 0.06, 24)} Z`), '#a87646', { t: 1.6 }); const m = f((a + b) / 2, 26).split(' ').map(Number); for (let i = -1; i < 2; i++) forme(x, ovale(m[0] + i * 6, m[1] + (f === G ? i * 3 : -i * 3) - 1, 3.4), i ? '#e2638f' : '#f7c544', { t: 1.2, ombre: 0 }) }
    fen(G, -1.02, -0.56); fen(R, 0.32, -0.32)
    // Toit à deux pentes, avec ses tuiles
    const H = (u: number, w: number, y: number) => `${(u - w) * 40} ${(u + w) * 20 - y}`
    forme(x, P(`M${H(1.24, 1.24, 74)} L${H(1.24, -1.24, 74)} L${H(1.24, 0, 128)} Z`), ton(mur, -0.18), { ombre: 0 })
    ligne(x, `M${H(1.24, 0, 78)} L${H(1.24, 0, 122)}`, '#8a5f42', 3.4)
    forme(x, P(`M${H(-1.5, 1.55, 64)} L${H(1.5, 1.55, 64)} L${H(1.5, 0, 136)} L${H(-1.5, 0, 136)} Z`), t, { clair: 0.16, o: [0, -5] })
    for (let i = 1; i < 5; i++) { const w = 1.55 * (1 - i / 5), y = 64 + (72 * i) / 5; ligne(x, `M${H(-1.5, w, y)} L${H(1.5, w, y)}`, ton(t, -0.25), 2); for (let j = 0; j < 7; j++) { const u = -1.4 + j * 0.45 + (i % 2) * 0.2; if (u < 1.45) ligne(x, `M${H(u, w, y)} L${H(u, w + 0.28, y - 13)}`, ton(t, -0.25), 1.6) } }
    forme(x, P(`M${H(1.5, 1.55, 64)} L${H(1.5, 1.55, 56)} L${H(1.5, 0, 127)} L${H(1.5, -1.55, 56)} L${H(1.5, -1.55, 64)} L${H(1.5, 0, 136)} Z`), ton(t, 0.12), { ombre: 0 })
    x.save(); x.translate(-52, -122); bloc(x, 0.18, 0.18, 32, '#b3a294', '#8f8078', '#5a4a4e'); x.restore()
    if (r() < 2) halo(x, 0, -10, 40, '#ffcf5e', 0.0)
  },
  moulin(x) {
    ombre(x, 74, 34, 0.24)
    forme(x, P('M-52 0 L-34 -104 L34 -104 L52 0 C34 20 -34 20 -52 0 Z'), '#f1dfbd', { o: [-14, 0], ombre: -0.18 }); ligne(x, 'M-46 -30 C-24 -20 24 -20 46 -30', '#c8a878', 2)
    forme(x, P('M-13 11 L-13 -22 C-12 -34 12 -34 13 -22 L13 11 Z'), '#8a4f38'); forme(x, ovale(0, -62, 9), '#ffd980', { ombre: 0 })
    forme(x, P('M-42 -100 C-36 -138 36 -138 42 -100 C24 -90 -24 -90 -42 -100 Z'), '#c8553d', { clair: 0.18 })
  },
  gueule(x) {
    // L'entrée du Terrier : une gueule de pierre.
    ombre(x, 124, 52, 0.28)
    forme(x, P('M-124 8 L-116 -56 L-78 -112 L-34 -128 L-14 -152 L6 -130 L58 -126 L98 -80 L124 -30 L118 14 L60 40 L-58 40 Z'), '#8a7f8c', { clair: 0.16, o: [-9, -8] })
    ligne(x, 'M-116 -56 L-74 -58 L-78 -112 M-74 -58 L-60 -84 M98 -80 L70 -66 L118 14 M70 -66 L58 -126', '#6a5f70', 2.4)
    halo(x, 0, -8, 80, '#ffb84a', 0.6)
    forme(x, P('M-54 38 C-60 -40 -30 -76 0 -76 C30 -76 60 -40 54 38 Z'), '#33202f', { ombre: 0, t: 3 })
    for (const [a, h] of [[-36, 20], [-14, 26], [10, 26], [32, 19]]) forme(x, P(`M${a - 9} ${-Math.sqrt(Math.max(0, 1 - (a / 56) ** 2)) * 76 + 2} L${a + 9} ${-Math.sqrt(Math.max(0, 1 - (a / 56) ** 2)) * 76 + 2} L${a} ${-Math.sqrt(Math.max(0, 1 - (a / 56) ** 2)) * 76 + h} Z`), '#f3e6d2', { t: 1.8 })
    for (const a of [-52, 54]) { forme(x, ovale(a, -92, 11, 9), '#ffcf5e', { clair: 0.4 }); halo(x, a, -92, 34, '#ffb84a', 0.6) }
    ligne(x, 'M-40 38 L-40 -10 M-20 40 L-20 -20 M0 40 L0 -24 M20 40 L20 -20 M40 38 L40 -10 M-48 8 L48 8', '#6b6470', 4)
  },
  bateau(x) {
    ombre(x, 100, 30, 0.18, 0, 14); membre(x, 'M0 -10 L0 -168', '#8a5f42', 7)
    forme(x, P('M6 -160 C60 -140 74 -90 60 -48 L6 -40 Z'), '#f3e6d2', { clair: 0.1, o: [-8, -2] }); forme(x, P('M-6 -150 C-40 -120 -52 -80 -46 -48 L-6 -44 Z'), '#e8a24a', { clair: 0.1 }); ligne(x, 'M20 -112 l12 4 l-4 12', '#c8553d', 3)
    forme(x, P('M-92 -30 C-60 -22 60 -22 100 -40 C94 0 60 22 20 24 C-40 26 -80 10 -92 -30 Z'), '#a8623f', { clair: 0.14 }); ligne(x, 'M-84 -12 C-40 2 50 2 92 -18 M-68 4 C-30 14 40 14 74 2', '#7a4230', 2.2); forme(x, P('M0 -168 L30 -160 L0 -150 Z'), '#c8553d')
  },
  pilier(x) { ombre(x, 24, 11, 0.3); forme(x, P('M-17 0 L-14 -96 L14 -96 L17 0 C9 7 -9 7 -17 0 Z'), '#8f7f8f', { o: [-6, 0], clair: 0.12 }); ligne(x, 'M-16 -28 C-6 -22 6 -22 16 -28 M-15 -62 C-6 -56 6 -56 15 -62', '#6a5a70', 2); forme(x, P('M-22 -92 L22 -92 L25 -108 L-25 -108 Z'), '#a5939f', { clair: 0.12 }) },
  atelier(x, _r, v) {
    ombre(x, 40, 18, 0.26); bloc(x, 0.42, 0.42, 20, '#a87646', '#8a5f42', '#c99a66')
    switch (v as MetierId) {
      case 'mineur': forme(x, P('M-20 -30 L16 -30 L24 -36 L20 -24 L8 -22 L10 -12 L-12 -12 L-10 -22 C-18 -22 -20 -26 -20 -30 Z'), '#6d6a7a', { clair: 0.3 }); halo(x, 4, -34, 30, '#ff8a3c', 0.6); ligne(x, 'M-4 -33 L12 -33', '#ffb84a', 4); break
      case 'bucheron': membre(x, 'M-22 -30 L20 -24', '#c99a66', 8); ligne(x, 'M-10 -46 L16 -22', '#cfd6dc', 5); membre(x, 'M-12 -48 L-20 -54', '#7a4f38', 4); break
      case 'tailleur': forme(x, P('M-22 -28 L4 -16 L22 -26 L-4 -38 Z'), '#c06a9a', { t: 1.8 }); forme(x, ovale(-10, -36, 7, 5), '#f7c544'); ligne(x, 'M6 -40 L14 -24 M14 -40 L6 -24', '#cfd6dc', 2.6); break
      case 'paysan': x.translate(0, -4); forme(x, P('M-26 -10 C-28 -52 28 -52 26 -10 C14 0 -14 0 -26 -10 Z'), '#c97b5a', { clair: 0.18 }); forme(x, P('M-13 -6 C-14 -28 14 -28 13 -6 C6 -2 -6 -2 -13 -6 Z'), '#4a2a2e', { ombre: 0 }); halo(x, 0, -12, 28, '#ff9a3c', 0.85); forme(x, P('M-5 -40 L-5 -62 L7 -62 L7 -40 Z'), '#a85f48'); break
      case 'herboriste': forme(x, P('M-4 -48 L6 -48 L6 -38 C20 -32 18 -14 1 -14 C-16 -14 -18 -32 -4 -38 Z'), '#8fd6a0', { clair: 0.35 }); forme(x, P('M-6 -52 L8 -52 L8 -46 L-6 -46 Z'), '#a87646', { t: 1.8 }); membre(x, 'M8 -42 C22 -48 24 -34 24 -26', '#d98a4a', 3); break
      default: for (const a of [-20, 20]) membre(x, `M${a} -14 L${a} -56`, '#8a5f42', 4); membre(x, 'M-22 -54 L22 -54', '#8a5f42', 4); for (const a of [-11, 1, 13]) { x.save(); x.translate(a, -52); x.rotate(1.57); forme(x, P('M0 0 C8 -7 18 -6 22 0 L28 -5 L28 5 L22 0 C18 6 8 7 0 0 Z'), '#e8a24a', { t: 1.6 }); x.restore() }
    }
  },
  fleurs(x, r) { const c = ['#f6a9c3', '#fff3cf', '#f7c544', '#9db7f0', '#e8755a'][Math.floor(r() * 5)]; for (let i = 0; i < 4; i++) { const a = -24 + r() * 48, b = -8 + r() * 16; ligne(x, `M${a} ${b} L${a + 1} ${b - 9}`, '#5f8f3f', 2); for (let j = 0; j < 5; j++) { x.fillStyle = c; x.beginPath(); x.arc(a + 1 + Math.cos(j * 1.257) * 3.2, b - 11 + Math.sin(j * 1.257) * 2.8, 2.4, 0, 7); x.fill() } x.fillStyle = '#c9853f'; x.beginPath(); x.arc(a + 1, b - 11, 1.7, 0, 7); x.fill() } },
  herbes(x, r) { for (let i = 0; i < 3; i++) { const a = -22 + r() * 44, b = -6 + r() * 14, c = r() < 0.5 ? 'rgba(70,110,50,.55)' : 'rgba(120,160,70,.7)'; ligne(x, `M${a} ${b} Q${a - 3} ${b - 7} ${a - 6} ${b - 10} M${a + 2} ${b} L${a + 2} ${b - 14} M${a + 4} ${b} Q${a + 6} ${b - 7} ${a + 10} ${b - 9}`, c, 2.2) } },
  cailloux(x, r) { for (let i = 0; i < 4; i++) { const a = -26 + r() * 52, b = -8 + r() * 16, k = 2.5 + r() * 4; forme(x, ovale(a, b, k * 1.3, k * 0.8), '#b0a4a0', { t: 1.3, o: [-1, -1] }) } },
  roseaux(x, r) { for (let i = 0; i < 6; i++) { const a = -22 + r() * 44, b = -4 + r() * 10, h = 30 + r() * 22; ligne(x, `M${a} ${b} Q${a + 2} ${b - h / 2} ${a + 5 - r() * 10} ${b - h}`, '#5f8f4a', 3); if (i % 2) forme(x, ovale(a + 1, b - h * 0.86, 3.2, 8), '#8a5436', { t: 1.4 }) } },
  nenuphar(x, r) { for (let i = 0; i < 2; i++) { const a = -15 + i * 27, b = (r() - 0.5) * 10, k = 0.8 + r() * 0.4; forme(x, P(`M${a} ${b} L${a + 15 * k} ${b - 5 * k} A${16 * k} ${8 * k} 0 1 0 ${a + 14 * k} ${b + 4 * k} Z`), '#6fa84a', { t: 1.6 }) } if (r() < 0.5) { for (const a of [-0.8, 0, 0.8]) { x.save(); x.translate(-14, -3); x.rotate(a); forme(x, P('M-4 0 C-5 -7 -2 -11 0 -13 C2 -11 5 -7 4 0 Z'), '#f8c3d6', { t: 1.4 }); x.restore() } } },
  os(x, r) { x.rotate(r() * 3); membre(x, 'M-11 0 L11 0', '#f3e6d2', 4, 1.6); for (const [a, b] of [[-12, -3], [-12, 3], [12, -3], [12, 3]]) forme(x, ovale(a, b, 3.4), '#f3e6d2', { t: 1.4, ombre: 0 }) },
}
const v3 = (r: () => number, l: string[]) => l[Math.floor(r() * l.length)]
/** Décors plats, peints avec le sol. */
export const PLATS: TypeDecor[] = ['fleurs', 'herbes', 'cailloux', 'nenuphar', 'os']
export function decor(x: Ctx, t: TypeDecor, g: number, v?: string) { x.save(); DECORS[t]?.(x, des(g + 7), v); x.restore() }
/** Les ailes du moulin tournent : dessinées à chaque image. */
export function ailes(x: Ctx, t: number) {
  x.save(); x.translate(0, -106); x.rotate(t / 2600)
  for (let i = 0; i < 4; i++) { x.rotate(Math.PI / 2); membre(x, 'M0 0 L0 -74', '#8a5f42', 4); forme(x, P('M3 -20 L20 -20 L20 -74 L3 -74 Z'), '#f3e6d2', { t: 1.8, ombre: -0.08 }); ligne(x, 'M3 -38 L20 -38 M3 -56 L20 -56', '#c8a878', 1.6) }
  forme(x, ovale(0, 0, 7), '#d98a4a', { clair: 0.3 }); x.restore()
}

/** Ce qui se récolte. `mur` : prêt ; sinon il n'en reste qu'une trace. */
export function recolte(x: Ctx, o: string, pret: boolean, g: number, t: number) {
  const r = des(g)
  switch (o) {
    case 'bois': case 'bois_ancien': {
      const vieux = o === 'bois_ancien', c = vieux ? '#6b4a5a' : '#a8703f'
      ombre(x, 32, 14, 0.26)
      if (!pret) { forme(x, P('M-13 2 L-11 -14 L11 -14 L14 2 C6 7 -6 7 -13 2 Z'), c); forme(x, ovale(0, -14, 11, 5), '#e2b981', { ombre: 0 }); return }
      forme(x, P('M-11 3 C-6 -8 -8 -30 -7 -56 L7 -56 C8 -30 6 -8 13 3 C5 6 -5 6 -11 3 Z'), c); ligne(x, 'M-2 -12 L-2 -28 M3 -34 L3 -46', ton(c, -0.3), 2)
      feuillage(x, [[-21, -58, 17], [21, -60, 17], [0, -60, 20], [-9, -78, 17], [10, -80, 16]], vieux ? '#8a7ac0' : '#c9a83f')
      if (vieux) for (let i = 0; i < 6; i++) { x.fillStyle = '#efe0ff'; x.beginPath(); x.arc(-24 + r() * 48, -84 + r() * 34, 1.8, 0, 7); x.fill() }
      return
    }
    case 'ble': case 'avoine': {
      const c = o === 'ble' ? '#f0c24e' : '#86b3dc'
      for (let i = 0; i < 11; i++) { const a = -27 + i * 5.4, b = Math.sin(i * 2.1) * 7, h = pret ? 32 + r() * 12 : 7, v = pret ? Math.sin(t / 700 + i * 0.4 + g) * 3 : 0; ligne(x, `M${a} ${b} Q${a} ${b - h / 2} ${a + v} ${b - h}`, o === 'ble' ? '#b8893a' : '#5f86ac', 2.6); if (pret) forme(x, ovale(a + v, b - h - 4, 3.4, 7.500, v * 0.04), c, { t: 1.4, clair: 0.3, o: [-1, -1] }) }
      return
    }
    case 'cuivre': case 'ambre_brut': {
      const c = o === 'cuivre' ? '#e08a4a' : '#ffb530'
      ombre(x, 31, 14, 0.26); if (pret && o !== 'cuivre') halo(x, 0, -20, 52, '#ffb84a', 0.5)
      forme(x, P(pret ? 'M-29 0 L-24 -26 L-6 -38 L15 -33 L29 -13 L25 4 L-15 7 Z' : 'M-27 1 L-20 -11 L-4 -15 L13 -11 L27 -3 L21 5 L-15 6 Z'), '#8f8794', { clair: 0.18, o: [-4, -4] })
      if (pret) for (const [a, b, k] of [[-11, -20, 7.500], [8, -25, 6.500], [13, -8, 7], [-6, -4, 5]]) forme(x, P(`M${a - k} ${b} L${a - k * 0.2} ${b - k} L${a + k} ${b - k * 0.3} L${a + k * 0.5} ${b + k * 0.8} L${a - k * 0.5} ${b + k * 0.7} Z`), c, { t: 1.6, clair: 0.5, o: [-1.500, -1.500] })
      return
    }
    case 'menthe': case 'orchis': {
      if (!pret) { ligne(x, 'M-6 0 L-6 -7 M4 2 L4 -6', '#6f9a3c', 3); return }
      if (o === 'orchis') halo(x, 0, -22, 34, '#c9a8ff', 0.5)
      for (const [a, k] of [[-13, 0.8], [12, 0.85], [0, 1.1]]) { x.save(); x.translate(a, a ? 2 : 0); x.scale(k, k); x.rotate(Math.sin(t / 800 + a + g) * 0.05); ligne(x, 'M0 0 L0 -30', '#5f8f3f', 3); if (o === 'menthe') for (const y of [-8, -17, -26]) { forme(x, P(`M0 ${y} C-10 ${y - 10} -16 ${y - 4} -15 ${y} C-10 ${y + 4} -4 ${y + 3} 0 ${y} Z`), '#7fd08a', { t: 1.5, clair: 0.3 }); forme(x, P(`M0 ${y} C10 ${y - 10} 16 ${y - 4} 15 ${y} C10 ${y + 4} 4 ${y + 3} 0 ${y} Z`), '#6fbf73', { t: 1.5 }) } else { for (const y of [-17, -25, -33]) for (const d of [-5, 5]) forme(x, ovale(d, y, 5.500, 4.500), '#a58ae0', { t: 1.4, clair: 0.3 }) } x.restore() }
      return
    }
    default: {
      // Poissons : des ronds dans l'eau et une ombre qui tourne.
      const c = o === 'carpe' ? '#f2a52c' : '#cfe9f4', k = (t / 1400 + g) % 1
      x.strokeStyle = `rgba(255,255,255,${pret ? 0.7 * (1 - k) : 0.15})`; x.lineWidth = 2.4; x.beginPath(); x.ellipse(0, 0, 8 + k * 24, 4 + k * 12, 0, 0, 7); x.stroke()
      if (!pret) return
      const a = t / 1500 + g; x.save(); x.translate(Math.cos(a) * 14, Math.sin(a) * 7); x.scale(Math.sin(a) > 0 ? -1 : 1, 1); x.globalAlpha = 0.9
      forme(x, P('M-13 0 C-7 -8 6 -8 12 0 C6 7 -7 7 -13 0 Z M11 0 L20 -6 L18 0 L20 6 Z'), c, { t: 1.6 }); if (o === 'carpe') halo(x, -4, 0, 18, '#ffb84a', 0.5); x.restore()
    }
  }
}
