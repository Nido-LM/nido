import { caseEn, CASES, HAUTEUR, HC, LARGEUR, LC, LIBRE, px, py, type Sol } from '../grille'
import type { Carte } from '../monde'
import { ailes, recolte } from './decor'
import type { Pose } from './persos'
import { MARGE, peindreDecors, peindreSol, TEINTES, type Debout } from './sol'
import { ENCRE, halo, ombre, type Ctx } from './trait'

/** Un être affiché : héros, habitant, créature. Son dessin est fourni par l'appelant. */
export type Etre = {
  cle: string; x: number; y: number; z: number; dos: boolean; gauche: boolean; taille: number; haut: number; alpha: number
  dessin: (x: Ctx, p: Pose) => void
  route: { x: number; y: number; k?: number }[]; vitesse: number; pas: number | null; auPas?: (k: number) => void; auBout?: () => void
  coup?: { t0: number; duree: number; geste: Pose['geste'] }; toucheT?: number; joie?: boolean; assis?: boolean
  nom?: string; marque?: '!' | '?' | '…'; vie?: { pv: number; max: number; bouclier: number; camp: 0 | 1; moi?: boolean }; vieVue?: number; actif?: boolean
  decale: number
}
export type Effet = { t0: number; duree: number; dessine: (x: Ctx, k: number, t: number) => void; dessus?: boolean }
export type Teinte = 'marche' | 'chemin' | 'portee' | 'cache' | 'zone' | 'allies' | 'ennemis' | 'glyphe' | 'danger'
const COULEURS: Record<Teinte, [string, number]> = {
  marche: ['#58c46a', 0.36], chemin: ['#2f9e4c', 0.72], portee: ['#3f8fe0', 0.42], cache: ['#6a6f8a', 0.26], zone: ['#ee5a3a', 0.6], allies: ['#3f8fe0', 0.55], ennemis: ['#e2503a', 0.55], glyphe: ['#ff9a3c', 0.42], danger: ['#e2503a', 0.24],
}
export type Appui = { case: number; x: number; y: number; etre?: Etre }

export class Scene {
  readonly toile: HTMLCanvasElement
  private x: CanvasRenderingContext2D
  private image = 0
  private sol: HTMLCanvasElement | null = null
  private debout: Debout[] = []
  private echelle = 0
  carte: Carte | null = null
  etres = new Map<string, Etre>()
  effets: Effet[] = []
  teintes: [Teinte, number[]][] = []
  solCombat: Sol[] | null = null
  /** Récoltes prêtes ? */
  pret: (id: string) => boolean = () => true
  suivi: string | null = null
  survol = -1
  auToucher: (a: Appui) => void = () => {}
  auSurvol: (c: number) => void = () => {}
  private secousse = 0
  private L = 1; private H = 1; private dpr = 1
  /** Caméra : zoom, et point du monde au centre de la zone libre. */
  private cam = { z: 1, x: LARGEUR / 2, y: HAUTEUR / 2 }
  private vise = { z: 1, x: LARGEUR / 2, y: HAUTEUR / 2 }
  private aLaMain = false
  cadre: { x0: number; y0: number; x1: number; y1: number } | null = null
  /** Bandes couvertes par l'interface, en pixels d'écran. */
  marges = { h: 0, b: 0, g: 0, d: 0 }
  private voile = 0; private voileVers = 0
  private poussieres = Array.from({ length: 26 }, (_, i) => ({ a: (i * 97) % LARGEUR, b: (i * 211) % HAUTEUR, v: 0.4 + (i % 5) * 0.14, s: i }))
  private obs: ResizeObserver
  private doigts = new Map<number, { x: number; y: number }>()
  private debut: { x: number; y: number; t: number; bouge: boolean } | null = null
  private derniere = 0

  constructor(toile: HTMLCanvasElement) {
    this.toile = toile
    this.x = toile.getContext('2d', { alpha: false })!
    this.obs = new ResizeObserver(() => this.mesurer())
    this.obs.observe(toile)
    toile.addEventListener('pointerdown', this.bas)
    toile.addEventListener('pointermove', this.bouge)
    toile.addEventListener('pointerup', this.haut)
    toile.addEventListener('pointercancel', this.annule)
    toile.addEventListener('pointerleave', this.sort)
    toile.addEventListener('wheel', this.molette, { passive: false })
    this.mesurer()
    this.image = requestAnimationFrame(this.boucle)
  }
  detruire() {
    cancelAnimationFrame(this.image)
    this.obs.disconnect()
    this.toile.removeEventListener('wheel', this.molette)
    this.toile.width = this.toile.height = 1
  }

  /* ---------- Cadre et caméra ---------- */
  private mesurer() {
    const l = this.toile.clientWidth, h = this.toile.clientHeight
    if (!l || !h) return
    this.dpr = Math.min(2, devicePixelRatio || 1)
    this.L = l; this.H = h
    this.toile.width = Math.round(l * this.dpr); this.toile.height = Math.round(h * this.dpr)
    this.viser(true)
    this.repeindre()
  }
  private get libreL() { return this.L - this.marges.g - this.marges.d }
  private get libreH() { return this.H - this.marges.h - this.marges.b }
  private get zMin() { return Math.min(this.libreL / LARGEUR, this.libreH / HAUTEUR) }
  /** Où la caméra veut aller : tout le combat, ou le héros si l'écran est petit. */
  viser(net = false) {
    if (!this.aLaMain) {
      const min = this.zMin
      if (this.cadre) {
        const { x0, x1, y0, y1 } = this.cadre
        this.vise = { z: Math.max(min, Math.min(this.libreL / (x1 - x0), this.libreH / (y1 - y0), 1.5)), x: (x0 + x1) / 2, y: (y0 + y1) / 2 }
      } else {
        const e = this.suivi ? this.etres.get(this.suivi) : null
        this.vise = { z: Math.max(min, Math.min(1.5, this.L < 1000 ? 0.86 : min)), x: e?.x ?? LARGEUR / 2, y: (e?.y ?? HAUTEUR / 2) - 20 }
      }
    }
    this.borner(this.vise)
    if (net) this.cam = { ...this.vise }
  }
  private borner(c: { z: number; x: number; y: number }) {
    c.z = Math.max(this.zMin * 0.98, Math.min(2.4, c.z))
    const w = this.libreL / c.z / 2, h = this.libreH / c.z / 2
    c.x = w * 2 >= LARGEUR ? LARGEUR / 2 : Math.max(w - 10, Math.min(LARGEUR - w + 10, c.x))
    c.y = h * 2 >= HAUTEUR ? HAUTEUR / 2 : Math.max(h - 20, Math.min(HAUTEUR - h + 20, c.y))
  }
  recadrer() { this.aLaMain = false; this.viser() }
  private get origine() { return { x: this.marges.g + this.libreL / 2, y: this.marges.h + this.libreH / 2 } }
  /** Position d'un point du monde dans la page, pour y ancrer une bulle. */
  ecran(x: number, y: number) { const o = this.origine; return { x: (x - this.cam.x) * this.cam.z + o.x, y: (y - this.cam.y) * this.cam.z + o.y } }
  private monde(sx: number, sy: number) { const o = this.origine; return { x: (sx - o.x) / this.cam.z + this.cam.x, y: (sy - o.y) / this.cam.z + this.cam.y } }

  charger(c: Carte) {
    this.carte = c
    this.echelle = 0
    this.effets = []; this.teintes = []
    this.aLaMain = false
    this.repeindre()
  }
  private repeindre() {
    if (!this.carte) return
    const e = Math.min(1.7, Math.max(0.6, Math.ceil(Math.max(this.vise.z, this.L < 1000 ? 0.86 : this.zMin) * this.dpr * 10) / 10))
    if (e === this.echelle) return
    this.echelle = e
    this.sol = peindreSol(this.carte, e)
    this.debout = peindreDecors(this.carte, e)
  }

  /* ---------- Doigts et souris ---------- */
  private local(ev: { clientX: number; clientY: number }) {
    const r = this.toile.getBoundingClientRect()
    // Écran tenu debout : le jeu est affiché couché, tourné d'un quart de tour.
    if (r.width < r.height !== this.L < this.H) return { x: ev.clientY - r.top, y: r.right - ev.clientX }
    return { x: ev.clientX - r.left, y: ev.clientY - r.top }
  }
  private bas = (e: PointerEvent) => {
    const p = this.local(e)
    this.toile.setPointerCapture(e.pointerId)
    this.doigts.set(e.pointerId, p)
    if (this.doigts.size === 1) this.debut = { ...p, t: performance.now(), bouge: false }
    else if (this.debut) this.debut.bouge = true
  }
  private bouge = (e: PointerEvent) => {
    const p = this.local(e), avant = this.doigts.get(e.pointerId)
    if (!avant) { if (e.pointerType === 'mouse') this.pointer(p); return }
    if (this.doigts.size === 1 && this.debut) {
      if (!this.debut.bouge && Math.hypot(p.x - this.debut.x, p.y - this.debut.y) < 10) return
      this.debut.bouge = true
      this.main(); this.vise.x -= (p.x - avant.x) / this.cam.z; this.vise.y -= (p.y - avant.y) / this.cam.z
    } else if (this.doigts.size === 2) {
      const autre = [...this.doigts].find(([i]) => i !== e.pointerId)![1]
      const d0 = Math.hypot(avant.x - autre.x, avant.y - autre.y), d1 = Math.hypot(p.x - autre.x, p.y - autre.y)
      this.zoomer((p.x + autre.x) / 2, (p.y + autre.y) / 2, d1 / Math.max(1, d0))
      this.vise.x -= (p.x - avant.x) / 2 / this.cam.z; this.vise.y -= (p.y - avant.y) / 2 / this.cam.z
    }
    this.borner(this.vise); this.cam = { ...this.vise }
    this.doigts.set(e.pointerId, p)
  }
  private haut = (e: PointerEvent) => {
    const p = this.local(e)
    const d = this.debut
    this.doigts.delete(e.pointerId)
    if (this.doigts.size) return
    this.debut = null
    if (d && !d.bouge) this.auToucher(this.sous(p))
    if (e.pointerType !== 'mouse') this.survol = -1
  }
  private annule = (e: PointerEvent) => { this.doigts.delete(e.pointerId); this.debut = null }
  private sort = () => { if (!this.doigts.size) { this.survol = -1; this.auSurvol(-1) } }
  private molette = (e: WheelEvent) => { e.preventDefault(); const p = this.local(e); this.zoomer(p.x, p.y, Math.exp(-e.deltaY * 0.0014)); this.borner(this.vise); this.cam = { ...this.vise } }
  private main() { if (!this.aLaMain) { this.aLaMain = true; this.vise = { ...this.cam } } }
  private zoomer(sx: number, sy: number, k: number) {
    this.main()
    const a = this.monde(sx, sy)
    this.vise.z = Math.max(this.zMin, Math.min(2.4, this.vise.z * k)); this.cam.z = this.vise.z
    const b = this.monde(sx, sy)
    this.vise.x += a.x - b.x; this.vise.y += a.y - b.y; this.cam.x = this.vise.x; this.cam.y = this.vise.y
  }
  private pointer(p: { x: number; y: number }) {
    const m = this.sous(p)
    this.toile.style.cursor = m.etre && m.etre.cle !== this.suivi ? 'pointer' : 'default'
    const c = m.etre && this.solCombat ? caseEn(m.etre.x, m.etre.y) : m.case
    if (c !== this.survol) { this.survol = c; this.auSurvol(c) }
  }
  private sous(p: { x: number; y: number }): Appui {
    const m = this.monde(p.x, p.y)
    // Un être se touche sur tout son corps, pas seulement à ses pieds. Le plus proche de l'écran d'abord.
    const l = [...this.etres.values()].filter((e) => e.alpha > 0.4 && Math.abs(m.x - e.x) < 27 * e.taille && m.y < e.y + 14 && m.y > e.y - e.haut * e.taille * 0.92 - e.z).sort((a, b) => b.y - a.y)
    const c = caseEn(m.x, m.y)
    // En combat, viser une case vide passe avant la tête de quelqu'un placé plus bas.
    const etre = this.solCombat ? l.find((e) => caseEn(e.x, e.y) === c) ?? l.find((e) => m.y > e.y - e.haut * e.taille * 0.7) : l[0]
    return { case: c, x: m.x, y: m.y, etre }
  }

  /* ---------- Animation ---------- */
  ajouter(e: Partial<Etre> & Pick<Etre, 'cle' | 'x' | 'y' | 'dessin'>): Etre {
    const n: Etre = { z: 0, dos: false, gauche: false, taille: 1, haut: 92, alpha: 1, route: [], vitesse: 0.2, pas: null, decale: Math.random() * 5000, ...e }
    this.etres.set(e.cle, n)
    return n
  }
  tourner(e: Etre, x: number, y: number) { const dx = x - e.x, dy = y - e.y; if (Math.abs(dx) > 1) e.gauche = dx < 0; if (Math.abs(dx) > 1 || Math.abs(dy) > 1) e.dos = dy < -2 }
  marcher(e: Etre, l: number[], vitesse: number, auPas?: (k: number) => void): Promise<void> {
    return new Promise((ok) => {
      if (!l.length) return ok()
      e.route = l.map((k) => ({ x: px(k), y: py(k), k })); e.vitesse = vitesse; e.auPas = auPas; e.auBout = ok; e.pas ??= 0
    })
  }
  /** Déplace quelqu'un d'un coup sec (`arc` : hauteur du bond), sans marcher ni se retourner. */
  projeter(e: Etre, k: number, ms: number, arc = 0): Promise<void> {
    const x0 = e.x, y0 = e.y
    this.arreter(e)
    return new Promise((ok) => {
      let fini = false
      const pose = (q: number) => { const r = arc ? q : 1 - (1 - q) ** 2; e.x = x0 + (px(k) - x0) * r; e.y = y0 + (py(k) - y0) * r; e.z = Math.sin(q * Math.PI) * arc }
      this.effet(ms, (_x, q) => { if (!fini) pose(q) })
      setTimeout(() => { fini = true; pose(1); e.z = 0; ok() }, ms)
    })
  }
  arreter(e: Etre) { e.route = []; e.pas = null; const f = e.auBout; e.auBout = undefined; f?.() }
  effet(duree: number, dessine: Effet['dessine'], dessus = true, retard = 0) { this.effets.push({ t0: performance.now() + retard, duree, dessine, dessus }) }
  secouer(n = 7) { this.secousse = Math.max(this.secousse, n) }
  texte(x: number, y: number, s: string, c: string, taille = 24, retard = 0) {
    const dx = (Math.random() - 0.5) * 16
    this.effet(1050, (g, k) => {
      const r = k < 0.16 ? 0.5 + k * 4.4 : 1.2 - Math.min(0.2, (k - 0.16) * 1.4)
      g.save(); g.translate(x + dx, y - 26 * (1 - (1 - k) ** 2)); g.scale(r, r); g.globalAlpha = k > 0.72 ? (1 - k) / 0.28 : 1
      g.font = `800 ${taille}px "Baloo 2", ui-rounded, "Nunito", system-ui, sans-serif`; g.textAlign = 'center'; g.lineJoin = 'round'
      g.strokeStyle = ENCRE; g.lineWidth = 6; g.strokeText(s, 0, 0); g.fillStyle = c; g.fillText(s, 0, 0); g.restore()
    }, true, retard)
  }
  /** Fondu au noir ; rend la main quand l'écran est sombre. */
  fondre(vers: 0 | 1): Promise<void> { this.voileVers = vers; return new Promise((ok) => setTimeout(ok, 230)) }

  private boucle = (t: number) => {
    this.image = requestAnimationFrame(this.boucle)
    const dt = Math.min(60, t - (this.derniere || t))
    this.derniere = t
    if (!this.carte || !this.sol) return
    for (const e of this.etres.values()) this.avancer(e, dt)
    this.viser()
    const k = Math.min(1, dt / (this.cadre ? 260 : 150))
    if (!this.aLaMain) { this.cam.x += (this.vise.x - this.cam.x) * k; this.cam.y += (this.vise.y - this.cam.y) * k; this.cam.z += (this.vise.z - this.cam.z) * k }
    this.voile += (this.voileVers - this.voile) * Math.min(1, dt / 70)
    this.secousse *= 0.86
    this.dessiner(t)
  }
  private avancer(e: Etre, dt: number) {
    let reste = e.vitesse * dt
    while (e.route.length && reste > 0) {
      const b = e.route[0], d = Math.hypot(b.x - e.x, b.y - e.y)
      this.tourner(e, b.x, b.y)
      if (d <= reste) {
        e.x = b.x; e.y = b.y; reste -= d
        e.route.shift()
        if (b.k !== undefined) e.auPas?.(b.k)
        if (!e.route.length) { e.pas = null; const f = e.auBout; e.auBout = undefined; f?.() }
      } else { e.x += ((b.x - e.x) / d) * reste; e.y += ((b.y - e.y) / d) * reste; reste = 0 }
    }
    if (e.route.length) e.pas = (e.pas ?? 0) + (e.vitesse * dt) / 13.5
    if (e.vie) { e.vieVue ??= e.vie.pv; e.vieVue += (e.vie.pv - e.vieVue) * Math.min(1, dt / 170) }
  }
  private losange(x: Ctx, k: number, m = 1.5) { const a = px(k), b = py(k), w = LC / 2 - m, h = HC / 2 - m / 2; x.moveTo(a, b - h); x.lineTo(a + w, b); x.lineTo(a, b + h); x.lineTo(a - w, b); x.closePath() }

  private dessiner(t: number) {
    const x = this.x, c = this.carte!, o = this.origine, z = this.cam.z
    x.setTransform(1, 0, 0, 1, 0, 0)
    x.fillStyle = '#2a1832'; x.fillRect(0, 0, this.toile.width, this.toile.height)
    const s = this.secousse > 0.4 ? this.secousse : 0
    x.setTransform(this.dpr * z, 0, 0, this.dpr * z, this.dpr * (o.x - this.cam.x * z + Math.sin(t / 17) * s), this.dpr * (o.y - this.cam.y * z + Math.cos(t / 13) * s * 0.6))
    x.drawImage(this.sol!, -MARGE, -MARGE, LARGEUR + MARGE * 2, HAUTEUR + MARGE * 2)
    if (this.solCombat) {
      // Le quadrillage n'apparaît qu'en combat, et seulement là où l'on peut marcher.
      x.beginPath(); for (let k = 0; k < CASES; k++) if (this.solCombat[k] === LIBRE) this.losange(x, k, 0.5)
      x.fillStyle = 'rgba(255,248,226,.1)'; x.fill(); x.strokeStyle = 'rgba(56,34,46,.26)'; x.lineWidth = 1.2; x.stroke()
    }
    for (const [n, l] of this.teintes) {
      const [col, a] = COULEURS[n]
      x.beginPath(); for (const k of l) this.losange(x, k, 2.5)
      x.globalAlpha = n === 'glyphe' ? a + Math.sin(t / 260) * 0.12 : a; x.fillStyle = col; x.fill()
      x.globalAlpha = Math.min(1, a * 1.7); x.strokeStyle = col; x.lineWidth = 2; x.stroke(); x.globalAlpha = 1
    }
    if (this.survol >= 0 && c.sol[this.survol] === LIBRE) { x.beginPath(); this.losange(x, this.survol, 3); x.strokeStyle = 'rgba(255,248,226,.85)'; x.lineWidth = 2.4; x.stroke() }
    this.effets = this.effets.filter((e) => t < e.t0 + e.duree)
    const fx = (dessus: boolean) => { for (const e of this.effets) if (!!e.dessus === dessus && t >= e.t0) { x.save(); e.dessine(x, (t - e.t0) / e.duree, t); x.restore() } }
    fx(false)
    // Tout ce qui est debout, du fond vers le devant.
    const l: { y: number; f: () => void }[] = []
    const etres = [...this.etres.values()]
    for (const d of this.debout) l.push({ y: d.y, f: () => {
      const X = px(d.c), Y = py(d.c), w = d.toile.width / this.echelle, h = d.toile.height / this.echelle
      // Un grand décor devient transparent quand quelqu'un passe derrière.
      const derriere = !d.bas && etres.some((e) => e.y < d.y - 2 && e.y > Y - h * 0.62 && Math.abs(e.x - X) < w * 0.33)
      if (derriere) x.globalAlpha = this.solCombat ? 0.42 : 0.6
      x.drawImage(d.toile, X - d.dx, Y - d.dy, w, h)
      if (d.t === 'moulin') { x.save(); x.translate(X, Y); ailes(x, t); x.restore() }
      x.globalAlpha = 1
    } })
    for (const r of c.recoltes) l.push({ y: py(r.c), f: () => { x.save(); x.translate(px(r.c), py(r.c)); recolte(x, r.o, this.pret(r.id), r.c, t); x.restore() } })
    for (const e of etres) l.push({ y: e.y + 0.5, f: () => this.etre(x, e, t) })
    l.sort((a, b) => a.y - b.y).forEach((q) => q.f())
    fx(true)
    for (const e of etres) this.etiquette(x, e, t)
    // Des poussières d'ambre flottent partout : c'est la lune qui s'émiette.
    const air = TEINTES[c.theme].air
    for (const p of this.poussieres) {
      const a = (p.a + t * 0.008 * p.v + Math.sin(t / 1700 + p.s) * 22 + LARGEUR) % LARGEUR, b = (((p.b - t * 0.012 * p.v) % HAUTEUR) + HAUTEUR) % HAUTEUR
      x.globalAlpha = 0.3 + Math.sin(t / 620 + p.s * 1.7) * 0.26; x.fillStyle = air; x.beginPath(); x.arc(a, b, 1.6 + (p.s % 3) * 0.7, 0, 7); x.fill()
    }
    x.globalAlpha = 1
    if (this.voile > 0.01) { x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = this.voile; x.fillStyle = '#241329'; x.fillRect(0, 0, this.toile.width, this.toile.height); x.globalAlpha = 1 }
  }
  private etre(x: Ctx, e: Etre, t: number) {
    if (e.alpha <= 0.01) return
    x.save(); x.translate(e.x, e.y)
    if (e.vie) { x.globalAlpha = 0.9 * e.alpha; x.strokeStyle = e.vie.camp ? '#e2503a' : e.vie.moi ? '#ffcf5e' : '#3f8fe0'; x.lineWidth = e.actif ? 4.500 : 2.6; x.beginPath(); x.ellipse(0, 0, 27 + (e.actif ? Math.sin(t / 170) * 2 : 0), 13.5 + (e.actif ? Math.sin(t / 170) : 0), 0, 0, 7); x.stroke() }
    x.globalAlpha = e.alpha
    ombre(x, 22 * e.taille, undefined, 0.28)
    x.translate(0, -e.z); x.scale((e.gauche ? -1 : 1) * e.taille, e.taille)
    let coup = 0
    if (e.coup) { coup = (t - e.coup.t0) / e.coup.duree; if (coup >= 1) { e.coup = undefined; coup = 0 } }
    const touche = e.toucheT ? Math.max(0, 1 - (t - e.toucheT) / 300) : 0
    e.dessin(x, { t: t + e.decale, pas: e.pas, dos: e.dos, coup: Math.max(0.001, coup) * (e.coup ? 1 : 0), geste: e.coup?.geste, touche, joie: e.joie, assis: e.assis })
    x.restore()
  }
  private etiquette(x: Ctx, e: Etre, t: number) {
    if (e.alpha < 0.5) return
    const y = e.y - e.haut * e.taille - e.z - 10
    if (e.vie) {
      const w = 46, v = Math.max(0, (e.vieVue ?? e.vie.pv) / e.vie.max), h = 7
      x.fillStyle = ENCRE; x.beginPath(); x.roundRect(e.x - w / 2 - 2, y - 2, w + 4, h + 4, 5); x.fill()
      x.fillStyle = 'rgba(255,255,255,.2)'; x.beginPath(); x.roundRect(e.x - w / 2, y, w, h, 3); x.fill()
      x.fillStyle = e.vie.camp ? '#ef6a4a' : '#6fce6a'; if (v > 0) { x.beginPath(); x.roundRect(e.x - w / 2, y, Math.max(3, w * v), h, 3); x.fill() }
      if (e.vie.bouclier) { x.strokeStyle = '#9fd8ff'; x.lineWidth = 2.4; x.beginPath(); x.roundRect(e.x - w / 2 - 3, y - 3, w + 6, h + 6, 6); x.stroke() }
    } else if (e.nom) {
      x.font = '700 14px "Baloo 2", ui-rounded, "Nunito", system-ui, sans-serif'; x.textAlign = 'center'; x.lineJoin = 'round'
      x.strokeStyle = 'rgba(56,34,46,.85)'; x.lineWidth = 4; x.strokeText(e.nom, e.x, y + 4); x.fillStyle = '#fff6dc'; x.fillText(e.nom, e.x, y + 4)
    }
    if (e.marque) {
      const b = Math.sin(t / 260) * 3, Y = y - 24 + b
      halo(x, e.x, Y, 24, '#ffcf5e', 0.55)
      x.font = '900 32px "Baloo 2", ui-rounded, system-ui, sans-serif'; x.textAlign = 'center'; x.lineJoin = 'round'; x.strokeStyle = ENCRE; x.lineWidth = 7; x.strokeText(e.marque, e.x, Y + 10); x.fillStyle = e.marque === '…' ? '#e6ddc8' : '#ffcf5e'; x.fillText(e.marque, e.x, Y + 10)
    }
  }
  /** Un chemin montré au sol. */
  repere(k: number) { this.effet(520, (x, q) => { x.globalAlpha = 1 - q; x.beginPath(); x.ellipse(px(k), py(k), 10 + q * 22, 5 + q * 11, 0, 0, 7); x.strokeStyle = '#fff3cf'; x.lineWidth = 3; x.beginPath(); x.ellipse(px(k), py(k), 10 + q * 22, 5 + q * 11, 0, 0, 7); x.stroke() }, false) }
}
