import * as T from 'three'
import type { Ctx } from '../rendu/trait'
import { sansLueur } from './pinceau'

/** Une image rangée dans une planche : ses coins dans la texture, et sa boîte en pixels de la carte autour de son point d'appui. */
export type Image2 = { page: number; u0: number; v0: number; u1: number; v1: number; x: number; y: number; l: number; h: number }
export type Boite = [x: number, y: number, l: number, h: number]
const COTE = 2048, MARGE = 3
type Page = { toile: HTMLCanvasElement; x: CanvasRenderingContext2D; tex: T.CanvasTexture; cx: number; cy: number; haut: number }

/** Les planches : chaque dessin y est posé une seule fois, à la première demande. */
export class Atlas {
  pages: { tex: T.Texture }[] = []
  private planches: Page[] = []
  private memo = new Map<string, Image2>()
  private texture(c: HTMLCanvasElement) { const t = new T.CanvasTexture(c); t.colorSpace = T.NoColorSpace; t.flipY = false; t.premultiplyAlpha = true; t.generateMipmaps = false; t.minFilter = t.magFilter = T.LinearFilter; return t }
  private place(l: number, h: number): Page {
    let p = this.planches.at(-1)
    if (p && p.cx + l + MARGE > COTE) { p.cx = MARGE; p.cy += p.haut + MARGE; p.haut = 0 }
    if (!p || p.cy + h + MARGE > COTE) {
      const toile = document.createElement('canvas'); toile.width = toile.height = COTE
      p = { toile, x: toile.getContext('2d')!, tex: this.texture(toile), cx: MARGE, cy: MARGE, haut: 0 }
      this.planches.push(p); this.pages.push(p)
    }
    return p
  }
  /** `contour` : épaisseur de la silhouette brune à tirer du dessin, au lieu du dessin lui-même. */
  image(cle: string, [bx, by, l, h]: Boite, dessine: (x: Ctx) => void, e = 2, contour = 0): Image2 {
    const deja = this.memo.get(cle)
    if (deja) return deja
    const L = Math.ceil(l * e), H = Math.ceil(h * e), p = this.place(L, H), X = p.cx, Y = p.cy
    p.x.save(); p.x.beginPath(); p.x.rect(X, Y, L, H); p.x.clip()
    if (contour) {
      const c = document.createElement('canvas'); c.width = L; c.height = H
      const x = c.getContext('2d')!; x.setTransform(e, 0, 0, e, -bx * e, -by * e); sansLueur(() => dessine(x))
      x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#120d14'; x.fillRect(0, 0, L, H)
      for (let i = 0; i < 16; i++) p.x.drawImage(c, X + Math.cos(i * 0.3927) * contour * 0.55 * e, Y + Math.sin(i * 0.3927) * contour * 0.55 * e)
      c.width = 1
    } else { p.x.setTransform(e, 0, 0, e, X - bx * e, Y - by * e); dessine(p.x) }
    p.x.restore()
    p.cx += L + MARGE; p.haut = Math.max(p.haut, H); p.tex.needsUpdate = true
    const r = { page: this.pages.indexOf(p), u0: X / COTE, v0: Y / COTE, u1: (X + L) / COTE, v1: (Y + H) / COTE, x: bx, y: by, l, h }
    this.memo.set(cle, r)
    return r
  }
  /** Recopie une image dans un canvas ordinaire (portraits de l'interface). */
  copier(x: Ctx, i: Image2) { x.drawImage(this.planches.find((p) => p === (this.pages[i.page] as unknown))!.toile, i.u0 * COTE, i.v0 * COTE, (i.u1 - i.u0) * COTE, (i.v1 - i.v0) * COTE, i.x, i.y, i.l, i.h) }
  /** Une grande image seule dans sa texture (morceaux de sol). */
  seule([bx, by, l, h]: Boite, dessine: (x: Ctx) => void, e: number): Image2 {
    const c = document.createElement('canvas'); c.width = Math.round(l * e); c.height = Math.round(h * e)
    const x = c.getContext('2d')!; x.setTransform(e, 0, 0, e, -bx * e, -by * e); dessine(x)
    this.pages.push({ tex: this.texture(c) })
    return { page: this.pages.length - 1, u0: 0, v0: 0, u1: 1, v1: 1, x: bx, y: by, l, h }
  }
  vider() { this.pages.forEach((p) => p.tex.dispose()); this.planches.forEach((p) => { p.toile.width = 1 }); this.pages = []; this.planches = []; this.memo.clear() }
}

/** Transformation à plat : [a b c d e f], comme un canvas. */
export type Aff = [number, number, number, number, number, number]
export const fois = (m: Aff, n: Aff): Aff => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]]
export const pose = (x: number, y: number, r = 0, sx = 1, sy = sx): Aff => { const c = Math.cos(r), s = Math.sin(r); return [c * sx, s * sx, -s * sy, c * sy, x, y] }

const MAX = 6000
/** Le lot : tous les dessins d'une image de jeu, du plus lointain au plus proche, envoyés en quelques appels. */
export class Lot {
  readonly maille: T.Mesh
  private pos = new Float32Array(MAX * 8); private uv = new Float32Array(MAX * 8); private col = new Float32Array(MAX * 16)
  private n = 0; private mats: T.ShaderMaterial[] = []; private geo = new T.BufferGeometry(); private debut = 0; private page = -1
  constructor(private atlas: Atlas) {
    const i = new Uint16Array(MAX * 6)
    for (let q = 0; q < MAX; q++) i.set([q * 4, q * 4 + 1, q * 4 + 2, q * 4 + 2, q * 4 + 1, q * 4 + 3], q * 6)
    this.geo.setIndex(new T.BufferAttribute(i, 1))
    for (const [nom, a, k] of [['position', this.pos, 2], ['uv', this.uv, 2], ['teinte', this.col, 4]] as const) this.geo.setAttribute(nom, new T.BufferAttribute(a, k).setUsage(T.DynamicDrawUsage))
    this.geo.boundingSphere = new T.Sphere(new T.Vector3(), 1e6)
    this.maille = new T.Mesh(this.geo, this.mats); this.maille.frustumCulled = false
  }
  vider() { this.n = 0; this.debut = 0; this.page = -1; this.geo.clearGroups() }
  /** `alpha` négatif : la lumière s'ajoute à ce qui est dessous, au lieu de le couvrir. */
  poser(i: Image2, m: Aff, alpha = 1, r = 1, v = 1, b = 1) {
    if (this.n >= MAX || !alpha) return
    if (i.page !== this.page) { this.clore(); this.page = i.page }
    const k = this.n * 8, x1 = i.x + i.l, y1 = i.y + i.h, P = this.pos, U = this.uv, C = this.col
    P[k] = m[0] * i.x + m[2] * i.y + m[4]; P[k + 1] = m[1] * i.x + m[3] * i.y + m[5]; P[k + 2] = m[0] * x1 + m[2] * i.y + m[4]; P[k + 3] = m[1] * x1 + m[3] * i.y + m[5]
    P[k + 4] = m[0] * i.x + m[2] * y1 + m[4]; P[k + 5] = m[1] * i.x + m[3] * y1 + m[5]; P[k + 6] = m[0] * x1 + m[2] * y1 + m[4]; P[k + 7] = m[1] * x1 + m[3] * y1 + m[5]
    U[k] = U[k + 4] = i.u0; U[k + 2] = U[k + 6] = i.u1; U[k + 1] = U[k + 3] = i.v0; U[k + 5] = U[k + 7] = i.v1
    for (let q = 0; q < 4; q++) { const c = this.n * 16 + q * 4; C[c] = r; C[c + 1] = v; C[c + 2] = b; C[c + 3] = alpha }
    this.n++
  }
  private clore() { if (this.page >= 0 && this.n > this.debut) this.geo.addGroup(this.debut * 6, (this.n - this.debut) * 6, this.page); this.debut = this.n }
  finir() {
    this.clore(); this.page = -1
    this.atlas.pages.forEach((p, i) => { const m = this.mats[i]; if (!m) this.mats[i] = matiere(p.tex); else if (m.uniforms.t.value !== p.tex) m.uniforms.t.value = p.tex })
    for (const [nom, k] of [['position', 8], ['uv', 8], ['teinte', 16]] as const) { const a = this.geo.getAttribute(nom) as T.BufferAttribute; a.clearUpdateRanges(); a.addUpdateRange(0, this.n * k); a.needsUpdate = true }
  }
  jeter() { this.geo.dispose(); this.mats.forEach((m) => m.dispose()) }
}
const matiere = (tex: T.Texture) => new T.ShaderMaterial({
  uniforms: { t: { value: tex }, net: { value: tex.isRenderTargetTexture ? -0.9 : 0 } }, transparent: true, depthTest: false, depthWrite: false, side: T.DoubleSide, toneMapped: false,
  blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
  vertexShader: 'attribute vec4 teinte; varying vec2 q; varying vec4 c; void main(){ q=uv; c=teinte; gl_Position=projectionMatrix*viewMatrix*vec4(position.xy,0.,1.); }',
  fragmentShader: 'uniform sampler2D t; uniform float net; varying vec2 q; varying vec4 c; void main(){ vec4 k=texture2D(t,q,net); if(c.a<0.){ gl_FragColor=vec4(k.rgb*c.rgb*-c.a,0.); return; } vec3 h=k.rgb*c.rgb; float g=dot(h,vec3(.3,.59,.11)); h=mix(vec3(g),h,.94)*vec3(1.06,1.03,.97); gl_FragColor=vec4(h,k.a)*c.a; }',
})
