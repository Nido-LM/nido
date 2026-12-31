import { halo, P, ton, type Ctx } from '../rendu/trait'

/** Le trait 2D d'Ambrelune (voir STYLE_GUIDE.md) : contour brun, aplats en trois tons, lumière en haut à gauche. */
export const BRUN = '#4a2a26'
export type Coup = { t?: number; o?: number; clair?: number; ombre?: number; encre?: string | null }
const chemin = (p: Path2D | string) => (typeof p === 'string' ? P(p) : p)
/** Une matière : ton de base, ombre en bas à droite, reflet en haut à gauche, puis le contour. */
export function piece(x: Ctx, d: Path2D | string, c: string, { t = 1.7, o = 3, clair = 0.22, ombre = -0.24, encre = BRUN }: Coup = {}) {
  const p = chemin(d)
  x.save(); x.fillStyle = ombre ? ton(c, ombre) : c; x.fill(p); x.clip(p)
  if (ombre) { x.translate(-o, -o * 1.1); x.fillStyle = c; x.fill(p); x.translate(o, o * 1.1) }
  if (clair) { const q = new Path2D(); q.rect(-900, -900, 1800, 1800); q.addPath(p, new DOMMatrix().translate(o * 0.75, o * 0.85)); x.fillStyle = ton(c, clair); x.fill(q, 'evenodd') }
  x.restore()
  if (encre && t) trait(x, p, encre, t)
}
export function trait(x: Ctx, d: Path2D | string, c = BRUN, t = 1.7) { x.strokeStyle = c; x.lineWidth = t; x.lineCap = x.lineJoin = 'round'; x.stroke(chemin(d)) }
export const plein = (x: Ctx, d: Path2D | string, c: string) => { x.fillStyle = c; x.fill(chemin(d)) }
/** Tout ce que dessine `f` reste à l'intérieur de `d`. */
export function dans(x: Ctx, d: Path2D | string, f: () => void) { x.save(); x.clip(chemin(d)); f(); x.restore() }
/** Un nuage de boules soudées : feuillages, buissons, mousses. */
export function touffe(l: [number, number, number][]) { const p = new Path2D(); for (const [a, b, r] of l) { p.moveTo(a + r, b); p.arc(a, b, r, 0, 7) } return p }
/** Un feuillage : la silhouette soudée, l'ombre dessous, puis des paquets de lumière. */
/** Des paquets de feuilles : un bord en pointes irrégulières, jamais une boule. */
function rameaux(l: [number, number, number][]) {
  const p = new Path2D()
  for (const [a, b, r] of l) { const n = r > 12 ? 13 : 9; for (let i = 0; i <= n; i++) { const w = (i / n) * 6.2832 + a * 0.13, k = r * (1.12 + (((i * 5 + Math.round(Math.abs(a + b))) % 4) - 1.5) * 0.07), v = w - 3.1416 / n; if (!i) p.moveTo(a + Math.cos(w) * k, b + Math.sin(w) * k); else { p.lineTo(a + Math.cos(v) * r * 0.86, b + Math.sin(v) * r * 0.86); p.lineTo(a + Math.cos(w) * k, b + Math.sin(w) * k) } } p.closePath() }
  return p
}
export function feuillage(x: Ctx, l: [number, number, number][], c: string, t = 2.6) {
  const p = rameaux(l)
  trait(x, p, BRUN, t * 2); plein(x, p, ton(c, -0.32))
  dans(x, p, () => {
    plein(x, rameaux(l.map(([a, b, r]) => [a - r * 0.14, b - r * 0.26, r * 0.86])), c)
    for (const [a, b, r] of l) { plein(x, rameaux([[a - r * 0.32, b - r * 0.42, r * 0.42]]), ton(c, 0.13)); trait(x, `M${a + r * 0.1} ${b + r * 0.62} q${r * 0.2} ${r * 0.16} ${r * 0.42} ${-r * 0.06} M${a - r * 0.55} ${b + r * 0.3} q${r * 0.14} ${r * 0.16} ${r * 0.32} ${r * 0.04}`, ton(c, -0.42), 1.5) }
  })
}
/** Une lueur d'ambre. Elle ne compte pas dans la silhouette, sinon le contour baverait. */
let eteint = false
export const sansLueur = (f: () => void) => { eteint = true; try { f() } finally { eteint = false } }
export const lueur: typeof halo = (...a) => { if (!eteint) halo(...a) }
