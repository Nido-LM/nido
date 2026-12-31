/**
 * Le trait d'Ambrelune : contour chaud et épais, deux tons par forme, et une lumière d'ambre qui vient d'en haut à gauche.
 * Tout est dessiné par le code, aucun fichier d'image.
 */
export type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
export const ENCRE = '#38222e'

const memo = new Map<string, string>()
/** Assombrit (k < 0) ou éclaircit (k > 0) une couleur #rrggbb. Les ombres tirent vers le violet, les lumières vers l'ambre. */
export function ton(c: string, k: number): string {
  const cle = c + k
  let r = memo.get(cle)
  if (r) return r
  const n = parseInt(c.slice(1), 16), vers = k < 0 ? [52, 26, 62] : [255, 240, 196], a = Math.min(1, Math.abs(k))
  r = '#' + [n >> 16, (n >> 8) & 255, n & 255].map((x, i) => Math.round(x + (vers[i] - x) * a).toString(16).padStart(2, '0')).join('')
  memo.set(cle, r)
  return r
}
export type Opt = { t?: number; o?: [number, number]; ombre?: number; clair?: number; encre?: string | null }
/** Une forme pleine : ombre portée à l'intérieur, liseré clair, contour. */
export function forme(x: Ctx, p: Path2D, c: string, { t = 2.2, o = [-2.5, -3], ombre = -0.26, clair = 0, encre = ENCRE }: Opt = {}) {
  x.fillStyle = ombre ? ton(c, ombre) : c
  x.fill(p)
  if (ombre) {
    x.save()
    x.clip(p)
    x.translate(o[0], o[1])
    x.fillStyle = c
    x.fill(p)
    if (clair) {
      x.clip(p)
      x.translate(-o[0] * 2.2, -o[1] * 2.2)
      x.globalCompositeOperation = 'source-atop'
      const q = new Path2D()
      q.rect(-500, -500, 1000, 1000)
      q.addPath(p)
      x.fillStyle = ton(c, clair)
      x.fill(q, 'evenodd')
    }
    x.restore()
  }
  if (encre) {
    x.strokeStyle = encre
    x.lineWidth = t
    x.lineJoin = 'round'
    x.lineCap = 'round'
    x.stroke(p)
  }
}
export const P = (d: string) => new Path2D(d)
export function ovale(cx: number, cy: number, rx: number, ry = rx, a = 0) { const p = new Path2D(); p.ellipse(cx, cy, rx, ry, a, 0, 7); return p }
export function ligne(x: Ctx, d: string | Path2D, c = ENCRE, t = 2) {
  x.strokeStyle = c; x.lineWidth = t; x.lineCap = 'round'; x.lineJoin = 'round'
  x.stroke(typeof d === 'string' ? new Path2D(d) : d)
}
/** Un membre : trait épais arrondi, avec contour. */
export function membre(x: Ctx, d: string | Path2D, c: string, e: number, t = 2.2) {
  const p = typeof d === 'string' ? new Path2D(d) : d
  x.lineCap = 'round'; x.lineJoin = 'round'
  x.strokeStyle = ENCRE; x.lineWidth = e + t * 2; x.stroke(p)
  x.strokeStyle = c; x.lineWidth = e; x.stroke(p)
}
export function halo(x: Ctx, cx: number, cy: number, r: number, c: string, a = 0.5) {
  const g = x.createRadialGradient(cx, cy, 0, cx, cy, r)
  const h = (k: number) => c + Math.round(k * 255).toString(16).padStart(2, '0')
  g.addColorStop(0, h(a)); g.addColorStop(0.4, h(a * 0.45)); g.addColorStop(1, h(0))
  x.fillStyle = g
  x.fillRect(cx - r, cy - r, r * 2, r * 2)
}
export function ombre(x: Ctx, rx: number, ry = rx * 0.45, a = 0.26, cx = 0, cy = 0) {
  x.fillStyle = `rgba(48,24,58,${a})`
  x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, 7); x.fill()
}
/** Petit hasard fixe pour un dessin donné. */
export function des(g: number) { let s = g | 0; return () => { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; return s / 0x7fffffff } }
