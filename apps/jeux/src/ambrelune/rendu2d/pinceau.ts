import { des, halo, P, ton, type Ctx } from '../rendu/trait'

/** Le pinceau d'Ambrelune (voir STYLE_GUIDE.md) : des matières peintes, une lumière rasante venue d'en haut à gauche, presque pas de contour. */
export const BRUN = '#2b1f20'
export type Coup = { t?: number; o?: number; clair?: number; ombre?: number; encre?: string | null }
const chemin = (p: Path2D | string) => (typeof p === 'string' ? P(p) : p)
/** Une couleur de conte, ramenée à une couleur de terre, de laine ou de pierre. */
const sourds = new Map<string, string>()
export function sourd(c: string, k = 0.3) {
  const cle = c + k, d = sourds.get(cle)
  if (d) return d
  const n = parseInt(c.slice(1), 16), v = [n >> 16, (n >> 8) & 255, n & 255], g = v[0] * 0.3 + v[1] * 0.59 + v[2] * 0.11
  const r = '#' + v.map((q, i) => Math.round((q + (g * [1.02, 0.95, 0.9][i] - q) * k) * 0.98).toString(16).padStart(2, '0')).join('')
  sourds.set(cle, r); return r
}
/** La trame : des centaines de petites touches, posées une fois et réutilisées partout. */
let trame: HTMLCanvasElement | null = null
function toile() {
  if (trame) return trame
  const c = document.createElement('canvas'), s = des(4242); c.width = c.height = 256
  const x = c.getContext('2d')!; x.fillStyle = '#808080'; x.fillRect(0, 0, 256, 256); x.lineCap = 'round'
  for (let i = 0; i < 2600; i++) { const a = s() * 256, b = s() * 256, w = -0.7 + (s() - 0.5) * 0.9, l = 3 + s() * 13; x.strokeStyle = s() < 0.5 ? `rgba(20,16,30,${0.05 + s() * 0.16})` : `rgba(255,244,220,${0.04 + s() * 0.14})`; x.lineWidth = 0.8 + s() * 2.6; for (const [u, v] of [[0, 0], [a > 128 ? -256 : 256, 0], [0, b > 128 ? -256 : 256]]) { x.beginPath(); x.moveTo(a + u, b + v); x.lineTo(a + u + Math.cos(w) * l, b + v + Math.sin(w) * l); x.stroke() } }
  return (trame = c)
}
/** Recouvre la zone de découpe courante de coups de brosse. */
export function brosse(x: Ctx, force = 0.5, e = 0.5) {
  x.save(); x.globalCompositeOperation = 'overlay'; x.globalAlpha *= force; x.scale(e, e); x.fillStyle = x.createPattern(toile(), 'repeat')!; x.fillRect(-4000, -4000, 8000, 8000); x.restore()
}
/** Une ombre (ou une lumière) douce qui entre dans la forme par un bord. */
function bord(x: Ctx, p: Path2D, c: string, dx: number, dy: number, flou: number) {
  const m = x.getTransform(), k = Math.hypot(m.a, m.b), q = new Path2D(); q.rect(-1500, -1500, 3000, 3000); q.addPath(p)
  x.save(); x.shadowColor = c; x.shadowBlur = flou * k; x.shadowOffsetX = dx * k; x.shadowOffsetY = dy * k; x.fillStyle = '#000'; x.fill(q, 'evenodd'); x.restore()
}
const voile = (c: string, a: number) => c + Math.round(Math.min(1, Math.max(0, a)) * 255).toString(16).padStart(2, '0')
/** Une matière : son ton, l'ombre qui la tourne, la lumière qui la frôle, la brosse, puis un bord à peine plus sombre. */
export function piece(x: Ctx, d: Path2D | string, c: string, { t = 1.7, o = 3, clair = 0.22, ombre = -0.24, encre }: Coup = {}) {
  const p = chemin(d)
  x.save(); x.fillStyle = c; x.fill(p); x.clip(p)
  if (ombre) bord(x, p, voile(ton(c, -0.78), Math.min(0.9, -ombre * 3)), -o * 1.1, -o * 1.3, o * 3.2)
  if (clair) bord(x, p, voile(ton(c, 0.62), Math.min(0.8, clair * 2.2)), o * 0.4, o * 0.5, o * 1.1)
  brosse(x, 0.55); x.restore()
  if (encre !== null && t) trait(x, p, encre ?? ton(c, -0.68), t * 0.42)
}
export function trait(x: Ctx, d: Path2D | string, c = BRUN, t = 1.7) { x.strokeStyle = c; x.lineWidth = t; x.lineCap = x.lineJoin = 'round'; x.stroke(chemin(d)) }
export const plein = (x: Ctx, d: Path2D | string, c: string) => { x.fillStyle = c; x.fill(chemin(d)) }
/** Tout ce que dessine `f` reste à l'intérieur de `d`. */
export function dans(x: Ctx, d: Path2D | string, f: () => void) { x.save(); x.clip(chemin(d)); f(); x.restore() }
/** Un nuage de disques soudés : la base des nappes de terre et d'eau. */
export function touffe(l: [number, number, number][]) { const p = new Path2D(); for (const [a, b, r] of l) { p.moveTo(a + r, b); p.arc(a, b, r, 0, 7) } return p }
/** Un feuillage : des centaines de feuilles posées une à une, du creux sombre vers la lumière. */
export function feuillage(x: Ctx, l: [number, number, number][], c: string, _t = 2.6) {
  const s = des(Math.round(l.reduce((q, [a, b, r]) => q + a * 7 + b * 13 + r, 91))), f = sourd(c, 0.18), haut = Math.min(...l.map(([, b, r]) => b - r)), bas = Math.max(...l.map(([, b, r]) => b + r))
  const passe = (n: number, etale: number, dx: number, dy: number, tons: number[], g: number) => {
    const lots = tons.map(() => new Path2D())
    for (const [a, b, r] of l) for (let i = 0; i < n * (r * r) / 110; i++) {
      const w = s() * 6.283, q = Math.sqrt(s()) * r * etale, u = a + dx * r + Math.cos(w) * q, v = b + dy * r + Math.sin(w) * q * 0.88, e = g * (0.65 + s() * 0.8), z = w + (s() - 0.5) * 1.6
      const h = (v - haut) / (bas - haut), k = Math.min(tons.length - 1, Math.max(0, Math.floor((h * 0.8 + s() * 0.35) * tons.length))), p = lots[k], C = Math.cos(z), S = Math.sin(z)
      p.moveTo(u, v); p.quadraticCurveTo(u + C * e - S * e * 0.5, v + S * e + C * e * 0.5, u + C * e * 2, v + S * e * 2); p.quadraticCurveTo(u + C * e + S * e * 0.5, v + S * e - C * e * 0.5, u, v)
    }
    lots.forEach((p, i) => plein(x, p, ton(f, tons[i])))
  }
  plein(x, touffe(l.map(([a, b, r]) => [a, b, r * 0.84])), ton(f, -0.66))
  passe(26, 1.12, 0, 0.04, [-0.3, -0.42, -0.54], 2.6); passe(22, 0.95, -0.08, -0.12, [0.06, -0.1, -0.28], 2.4); passe(12, 0.7, -0.24, -0.32, [0.36, 0.22, 0.02], 2)
}
/** Une lueur d'ambre. Elle ne compte pas dans la silhouette, sinon le contour baverait. */
let eteint = false
export const sansLueur = (f: () => void) => { eteint = true; try { f() } finally { eteint = false } }
export const lueur: typeof halo = (...a) => { if (!eteint) halo(...a) }
