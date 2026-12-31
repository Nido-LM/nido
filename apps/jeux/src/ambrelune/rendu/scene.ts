import * as T from 'three'
import type { Modele } from '../allure'
import { caseEn, CASES, EAU, HAUTEUR, HC, LARGEUR, LC, LIBRE, px, py, U, V, VOISINES, type Sol } from '../grille'
import type { Carte } from '../monde'
import { AMBIANCE } from '../rendu3d/forge'
import type { Pantin, Pose3D } from '../rendu3d/pantin'
import { cleModele, eclairer, rendeur, sculpter } from '../rendu3d/studio'
import { Encreur } from '../rendu3d/encreur'
import { batirTerrain, type Qualite, type Terrain } from '../rendu3d/terrain'
import { CARTES_2D, Peintre } from '../rendu2d/peintre'
import { ENCRE, halo, type Ctx } from './trait'

/** Pixels de la carte par unité du monde 3D, au sol et en hauteur : les deux calques se superposent exactement. */
const UNITE = LC / Math.SQRT2, VERTICAL = UNITE * Math.cos(Math.PI / 6)
const versMonde = (x: number, y: number) => { const a = (x - LC / 2) / (LC / 2), b = (y - HC / 2) / (HC / 2); return { x: (a + b) / 2, z: (b - a) / 2 } }

/** Un être affiché : héros, habitant, créature. `modele` dit à quoi il ressemble ; la scène s'occupe du reste. */
export type Etre = {
  cle: string; x: number; y: number; z: number; gauche: boolean; taille: number; haut: number; alpha: number
  modele: Modele
  /** Cap, en radians : 0 vers le bas-gauche, π/2 vers le bas-droite. */
  cap: number; capVu?: number; pantin?: Pantin; cle3d?: string; tache?: T.Mesh; anneau?: T.Mesh
  route: { x: number; y: number; k?: number }[]; vitesse: number; /** Vitesse réelle, avec l'élan. */ elan?: number; /** Où en était la foulée : on repart du même pied. */ foulee?: number; pas: number | null; auPas?: (k: number) => void; auBout?: () => void
  coup?: { t0: number; duree: number; geste: Pose3D['geste'] }; toucheT?: number; mortT?: number; joie?: boolean; assis?: boolean
  /** Pendant une visée : cible possible, ou non. */
  cible?: boolean
  nom?: string; marque?: '!' | '?' | '…'; vie?: { pv: number; max: number; bouclier: number; camp: 0 | 1; moi?: boolean }; vieVue?: number; actif?: boolean
  decale: number
}
export type Effet = { t0: number; duree: number; dessine: (x: Ctx, k: number, t: number) => void; dessus?: boolean }
export type Teinte = 'marche' | 'chemin' | 'portee' | 'cache' | 'zone' | 'allies' | 'ennemis' | 'glyphe' | 'danger'
const COULEURS: Record<Teinte, [string, number]> = {
  marche: ['#6fe07a', 0.5], chemin: ['#2fc05a', 0.8], portee: ['#4aa8ff', 0.5], cache: ['#6a6f8a', 0.26], zone: ['#ee5a3a', 0.6], allies: ['#3f8fe0', 0.55], ennemis: ['#e2503a', 0.55], glyphe: ['#ff9a3c', 0.42], danger: ['#e2503a', 0.24],
}
/** Tout le monde est un peu plus grand que nature, pour se lire de loin. */
const GRAND = 1.22
const NUIT = new T.Color().setRGB(0x2a / 255, 0x21 / 255, 0x40 / 255, T.LinearSRGBColorSpace)
const PAS_ROUTE = 3
/** De case en case, mais sans angle : la route est échantillonnée puis lissée, chaque case prévient encore au passage. */
function arrondir(e: { x: number; y: number }, l: number[]): Etre['route'] {
  const S = [{ x: e.x, y: e.y }, ...l.map((k) => ({ x: px(k), y: py(k) }))], fins: { x: number; y: number; k?: number }[] = []
  for (let i = 1; i < S.length; i++) { const a = S[i - 1], b = S[i], n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / PAS_ROUTE)); for (let j = 1; j <= n; j++) fins.push({ x: a.x + ((b.x - a.x) * j) / n, y: a.y + ((b.y - a.y) * j) / n, k: j === n ? l[i - 1] : undefined }) }
  const tout = [S[0], ...fins]
  return fins.map((p, i) => { const r = Math.min(6, i + 1, fins.length - 1 - i); let x = 0, y = 0; for (let j = -r; j <= r; j++) { x += tout[i + 1 + j].x; y += tout[i + 1 + j].y } return { x: x / (r * 2 + 1), y: y / (r * 2 + 1), k: p.k } })
}
export type Appui = { case: number; x: number; y: number; etre?: Etre; cible?: Etre }

export class Scene {
  readonly toile: HTMLCanvasElement
  private x: CanvasRenderingContext2D
  private image = 0
  /** Le calque 3D, glissé sous la toile des effets. */
  private fond: HTMLCanvasElement
  private R: T.WebGLRenderer
  private monde3 = new T.Scene()
  /** L'image passe d'abord ici : l'encreur y lit la profondeur pour tracer les contours. */
  private encre: Encreur | null = null
  private cam3 = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 140)
  private lampes: ReturnType<typeof eclairer>
  private terrain: Terrain | null = null
  /** Les cartes redessinées en 2D passent par lui ; les autres gardent le rendu en volume. */
  private peintre: Peintre | null = null
  private cam2 = new T.OrthographicCamera(0, 1, 0, 1, -10, 10)
  /** Effets réduits : ni poussières, ni feuillage qui bouge, ni secousses. */
  calme = false
  private dalles: T.InstancedMesh; private cadres: T.InstancedMesh
  private qualite: Qualite
  private figer = 0
  private lentes = 0; private mesure = 0
  /** Prévient quand l'image est trop lente pour la qualité choisie. */
  auRalenti: () => void = () => {}
  carte: Carte | null = null
  etres = new Map<string, Etre>()
  effets: Effet[] = []
  teintes: [Teinte, number[]][] = []
  solCombat: Sol[] | null = null
  /** Récoltes prêtes ? */
  pret: (id: string) => boolean = () => true
  /** Le phare est-il rallumé ? */
  phare: () => boolean = () => false
  /** En combat : décor effacé, cases nettes. */
  tactique = false
  private plan: { g: T.Group; sol: Sol[] } | null = null
  private brume = new T.Color('#1b1128')
  /** Route de la boussole, posée par le jeu. */
  route: number[] | null = null
  but: number | null = null
  suivi: string | null = null
  survol = -1
  auToucher: (a: Appui) => void = () => {}
  auSurvol: (c: number) => void = () => {}
  /** Appui long : lire, sans rien déclencher. */
  auMaintien: (a: Appui) => void = () => {}
  /** Clic droit : annuler. */
  auRenoncer: () => void = () => {}
  private tenue?: ReturnType<typeof setTimeout>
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

  constructor(toile: HTMLCanvasElement, qualite: Qualite = 'haute') {
    this.toile = toile
    this.qualite = qualite
    this.x = toile.getContext('2d')!
    this.fond = document.createElement('canvas')
    this.fond.className = 'am-fond'
    toile.before(this.fond)
    this.R = rendeur(this.fond)
    this.R.shadowMap.enabled = qualite !== 'legere'; this.R.shadowMap.type = T.PCFShadowMap; this.R.shadowMap.autoUpdate = false
    if (qualite !== 'legere') this.encre = new Encreur()
    this.lampes = eclairer(this.monde3, qualite === 'legere' ? 0 : 2048)
    const o = this.lampes.soleil.shadow.camera; Object.assign(o, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 60 }); o.updateProjectionMatrix()
    this.lampes.soleil.position.set(13 - 12, 22, 0.5 + 15); this.lampes.soleil.target.position.set(13, 0, 0.5)
    const plein = (e: number, bord: number) => { const f = new T.Shape(), q = 0.1; const tour = (p: T.Path, k: number) => { p.moveTo(-k + q, -k); p.lineTo(k - q, -k); p.quadraticCurveTo(k, -k, k, -k + q); p.lineTo(k, k - q); p.quadraticCurveTo(k, k, k - q, k); p.lineTo(-k + q, k); p.quadraticCurveTo(-k, k, -k, k - q); p.lineTo(-k, -k + q); p.quadraticCurveTo(-k, -k, -k + q, -k) }; tour(f, e); if (bord) { const t = new T.Path(); tour(t, e - bord); f.holes.push(t) } const g = new T.ShapeGeometry(f, 2); g.rotateX(-Math.PI / 2); return g }
    const calque = (g: T.BufferGeometry, a: number) => { const m = new T.InstancedMesh(g, new T.MeshBasicMaterial({ transparent: true, opacity: a, depthWrite: false, toneMapped: false }), CASES * 3); m.count = 0; m.frustumCulled = false; m.renderOrder = 2; this.monde3.add(m); return m }
    this.dalles = calque(plein(0.47, 0), 0.34); this.cadres = calque(plein(0.47, 0.05), 0.85)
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
    cancelAnimationFrame(this.image); clearTimeout(this.tenue)
    this.obs.disconnect()
    this.toile.removeEventListener('wheel', this.molette)
    this.toile.width = this.toile.height = 1
    this.tactique = false; if (this.terrain) this.epurer()
    this.terrain?.vider(); this.peintre?.vider()
    this.encre?.vider(); this.R.dispose(); this.R.forceContextLoss()
    this.fond.remove()
  }

  /* ---------- Cadre et caméra ---------- */
  private mesurer() {
    const l = this.toile.clientWidth, h = this.toile.clientHeight
    if (!l || !h) return
    this.dpr = Math.min(2, devicePixelRatio || 1)
    this.L = l; this.H = h
    this.toile.width = Math.round(l * this.dpr); this.toile.height = Math.round(h * this.dpr)
    this.R.setPixelRatio(this.qualite === 'legere' ? 1 : this.qualite === 'moyenne' ? Math.min(1.5, this.dpr) : this.dpr)
    this.R.setSize(l, h, false)
    this.encre?.tailler(this.R)
    this.viser(true)
  }
  private get libreL() { return this.L - this.marges.g - this.marges.d }
  private get libreH() { return this.H - this.marges.h - this.marges.b }
  private get zMin() { return Math.min(this.libreL / LARGEUR, this.libreH / HAUTEUR) }
  /** Où la caméra veut aller : la carte entière, ou de plus près les combattants. */
  viser(net = false) {
    if (!this.aLaMain) {
      const min = this.zMin
      if (this.cadre) {
        const { x0, x1, y0, y1 } = this.cadre
        this.vise = { z: Math.max(min, Math.min(this.libreL / (x1 - x0), this.libreH / (y1 - y0), 1.15)), x: (x0 + x1) / 2, y: (y0 + y1) / 2 }
      } else {
        // Hors combat, toute la carte tient à l'écran : on ne fait jamais défiler.
        this.vise = { z: min, x: LARGEUR / 2, y: HAUTEUR / 2 }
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
    const neuve = this.carte !== c || !(this.terrain || this.peintre)
    this.carte = c
    this.effets = []; this.teintes = []
    this.aLaMain = false
    if (!neuve) return
    this.terrain?.vider(); this.terrain = null
    this.peintre?.vider(); this.peintre = null
    this.mesure = 0; this.lentes = 0
    if (CARTES_2D.has(c.id)) { this.peintre = new Peintre(c, this.qualite === 'legere' ? 1 : 2); return }
    this.terrain = batirTerrain(c, this.qualite)
    this.monde3.add(this.terrain.groupe)
    const k = this.terrain.climat
    this.lampes.soleil.color.set(k.soleil); this.lampes.soleil.intensity = k.force; this.lampes.ciel.color.set(k.ciel); this.lampes.ciel.groundColor.set(k.bas)
    this.brume = new T.Color(k.brume); this.monde3.background = this.brume
    this.figer = 0; this.mesure = 0; this.lentes = 0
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
    if (e.button === 2) { this.auRenoncer(); return }
    clearTimeout(this.tenue)
    if (e.pointerType !== 'mouse' && !this.doigts.size) this.tenue = setTimeout(() => { if (this.debut && !this.debut.bouge && this.doigts.size === 1) { this.debut.bouge = true; this.auMaintien(this.sous(p)) } }, 430)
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
    clearTimeout(this.tenue)
    this.doigts.delete(e.pointerId)
    if (this.doigts.size) return
    this.debut = null
    if (d && !d.bouge) this.auToucher(this.sous(p))
    if (e.pointerType !== 'mouse') this.survol = -1
  }
  private annule = (e: PointerEvent) => { clearTimeout(this.tenue); this.doigts.delete(e.pointerId); this.debut = null }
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
    const l = [...this.etres.values()].filter((e) => e.alpha > 0.4 && Math.abs(m.x - e.x) < 32 * e.taille && m.y < e.y + 14 && m.y > e.y - e.haut * e.taille * 0.92 - e.z).sort((a, b) => b.y - a.y)
    const c = caseEn(m.x, m.y)
    // En combat, viser une case vide passe avant la tête de quelqu'un placé plus bas.
    const etre = this.solCombat ? l.find((e) => caseEn(e.x, e.y) === c) ?? l.find((e) => m.y > e.y - e.haut * e.taille * 0.7) : l[0]
    // Pendant une visée, une cible possible sous le doigt l'emporte : la plus proche du point touché.
    const milieu = (e: Etre) => Math.hypot(m.x - e.x, m.y - (e.y - e.haut * e.taille * 0.4))
    return { case: c, x: m.x, y: m.y, etre, cible: l.filter((e) => e.cible).sort((a, b) => milieu(a) - milieu(b))[0] }
  }

  /* ---------- Animation ---------- */
  ajouter(e: Partial<Etre> & Pick<Etre, 'cle' | 'x' | 'y' | 'modele'>): Etre {
    this.oublier(this.etres.get(e.cle))
    const n: Etre = { z: 0, gauche: false, cap: e.gauche ? 0 : Math.PI / 2, haut: 92, alpha: 1, route: [], vitesse: 0.2, pas: null, decale: Math.random() * 5000, ...e, taille: (e.taille ?? 1) * GRAND }
    this.etres.set(e.cle, n)
    return n
  }
  retirer(cle: string) { this.oublier(this.etres.get(cle)); this.etres.delete(cle) }
  viderEtres() { this.etres.forEach((e) => this.oublier(e)); this.etres.clear() }
  private oublier(e?: Etre) { if (!e) return; e.pantin?.racine.removeFromParent(); e.tache?.removeFromParent(); e.anneau?.removeFromParent(); e.pantin = undefined }
  tourner(e: Etre, x: number, y: number) { const dx = x - e.x, dy = y - e.y; if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return; if (Math.abs(dx) > 1) e.gauche = dx < 0; const a = dx / LC, b = dy / HC; e.cap = Math.atan2(a + b, b - a) }
  marcher(e: Etre, l: number[], vitesse: number, auPas?: (k: number) => void): Promise<void> {
    return new Promise((ok) => {
      if (!l.length) return ok()
      e.route = arrondir(e, l); e.vitesse = vitesse; e.auPas = auPas; e.auBout = ok; e.pas ??= e.foulee ?? 0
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
  /** Bulle de parole au-dessus de quelqu'un. */
  bulle(e: Etre, s: string) {
    this.effet(3600, (g, k) => {
      if (e.alpha < 0.5) return
      const a = Math.min(1, k * 14, (1 - k) * 9), y = e.y - e.haut * e.taille - 30
      g.save(); g.globalAlpha = a; g.font = '700 17px "Nunito", system-ui, sans-serif'
      const l = g.measureText(s).width / 2 + 12, x = Math.max(l + 6, Math.min(LARGEUR - l - 6, e.x))
      g.translate(x, y + (1 - a) * 6); g.fillStyle = '#fff6dc'; g.strokeStyle = ENCRE; g.lineWidth = 2.5; g.lineJoin = 'round'
      const q = e.x - x
      g.beginPath(); g.roundRect(-l, -17, l * 2, 31, 13); g.stroke(); g.fill()
      g.beginPath(); g.moveTo(q - 7, 13); g.lineTo(q, 24); g.lineTo(q + 7, 13); g.stroke(); g.fill()
      g.fillStyle = '#4a2f2a'; g.textAlign = 'center'; g.fillText(s, 0, 5); g.restore()
    })
  }
  /** Fondu au noir ; rend la main quand l'écran est sombre. */
  fondre(vers: 0 | 1): Promise<void> { this.voileVers = vers; return new Promise((ok) => setTimeout(ok, 230)) }

  private boucle = (t: number) => {
    this.image = requestAnimationFrame(this.boucle)
    const dt = Math.min(60, t - (this.derniere || t))
    this.derniere = t
    if (!this.carte || !(this.terrain || this.peintre)) return
    this.surveiller(t, dt)
    for (const e of this.etres.values()) this.avancer(e, dt)
    this.viser()
    const k = Math.min(1, dt / (this.cadre ? 260 : 150))
    if (!this.aLaMain) { this.cam.x += (this.vise.x - this.cam.x) * k; this.cam.y += (this.vise.y - this.cam.y) * k; this.cam.z += (this.vise.z - this.cam.z) * k }
    this.voile += (this.voileVers - this.voile) * Math.min(1, dt / 70)
    this.secousse *= 0.86
    this.dessiner(t)
  }
  private avancer(e: Etre, dt: number) {
    // On prend de l'élan, et on ralentit juste avant d'arriver.
    const fin = e.route.length, va = fin ? e.vitesse * Math.min(1, 0.45 + (fin * PAS_ROUTE) / 34) : 0
    e.elan = fin ? (e.elan ?? 0) + (va - (e.elan ?? 0)) * (1 - Math.exp(-dt / 70)) : 0
    let reste = fin ? Math.max(0.03, e.elan) * dt : 0
    const allant = reste
    while (e.route.length && reste > 0) {
      const b = e.route[0], d = Math.hypot(b.x - e.x, b.y - e.y)
      this.tourner(e, (e.route[4] ?? e.route.at(-1)!).x, (e.route[4] ?? e.route.at(-1)!).y)
      if (d <= reste) {
        e.x = b.x; e.y = b.y; reste -= d
        e.route.shift()
        if (b.k !== undefined) e.auPas?.(b.k)
        if (!e.route.length) { e.pas = null; const f = e.auBout; e.auBout = undefined; f?.() }
      } else { e.x += ((b.x - e.x) / d) * reste; e.y += ((b.y - e.y) / d) * reste; reste = 0 }
    }
    if (e.route.length) { e.pas = (e.pas ?? 0) + allant / (e.modele.g === 'perso' ? 12.5 + 6.5 * Math.max(0, Math.min(1, ((e.elan ?? 0) - 0.12) / 0.1)) : 13.5); e.foulee = e.pas }
    if (e.vie) { e.vieVue ??= e.vie.pv; e.vieVue += (e.vie.pv - e.vieVue) * Math.min(1, dt / 170) }
  }
  private dessiner(t: number) {
    const x = this.x, o = this.origine, z = this.cam.z
    const s = this.secousse > 0.4 && !this.calme ? this.secousse : 0, sx = Math.sin(t / 17) * s, sy = Math.cos(t / 13) * s * 0.6
    if (this.peintre) this.rendre2D(this.peintre, t, sx, sy); else this.rendre3D(t, sx, sy)
    x.setTransform(1, 0, 0, 1, 0, 0)
    x.clearRect(0, 0, this.toile.width, this.toile.height)
    x.setTransform(this.dpr * z, 0, 0, this.dpr * z, this.dpr * (o.x - this.cam.x * z + sx), this.dpr * (o.y - this.cam.y * z + sy))
    this.effets = this.effets.filter((e) => t < e.t0 + e.duree)
    const fx = (dessus: boolean) => { for (const e of this.effets) if (!!e.dessus === dessus && t >= e.t0) { x.save(); e.dessine(x, (t - e.t0) / e.duree, t); x.restore() } }
    fx(false)
    this.jalons(x, t)
    const etres = [...this.etres.values()]
    fx(true)
    for (const e of etres) this.etiquette(x, e, t)
    // Des poussières d'ambre flottent partout : c'est la lune qui s'émiette.
    const air = '#ffcf7a'
    if (!this.plan && !this.calme && !(this.tactique && this.solCombat)) for (const p of this.poussieres) {
      const a = (p.a + t * 0.008 * p.v + Math.sin(t / 1700 + p.s) * 22 + LARGEUR) % LARGEUR, b = (((p.b - t * 0.012 * p.v) % HAUTEUR) + HAUTEUR) % HAUTEUR
      x.globalAlpha = 0.3 + Math.sin(t / 620 + p.s * 1.7) * 0.26; x.fillStyle = air; x.beginPath(); x.arc(a, b, 1.6 + (p.s % 3) * 0.7, 0, 7); x.fill()
    }
    x.globalAlpha = 1
    if (this.voile > 0.01) { x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = this.voile; x.fillStyle = '#241329'; x.fillRect(0, 0, this.toile.width, this.toile.height); x.globalAlpha = 1 }
  }
  /** L'image dessinée : la caméra compte directement en pixels de la carte. */
  private rendre2D(p: Peintre, t: number, sx: number, sy: number) {
    const o = this.origine, z = this.cam.z, k = this.cam2
    k.left = this.cam.x - (o.x + sx) / z; k.right = k.left + this.L / z; k.top = this.cam.y - (o.y + sy) / z; k.bottom = k.top + this.H / z; k.updateProjectionMatrix()
    p.peindre(this.R, t, { etres: this.etres.values(), teintes: this.teintes, couleurs: COULEURS, sol: this.solCombat, tactique: this.tactique, survol: this.survol, calme: this.calme, route: this.route, but: this.but, phare: this.phare(), pret: this.pret, poseDe: (e) => this.poseDe(e, t) })
    p.monde.background = this.tactique && this.solCombat ? NUIT : p.fond
    this.R.render(p.monde, k)
  }
  private poseDe(e: Etre, t: number): Pose3D & { mort?: number } {
    let coup = 0
    if (e.coup) { coup = Math.max(0.001, (t - e.coup.t0) / e.coup.duree); if (coup >= 1) { e.coup = undefined; coup = 0 } }
    return { t: t / 1000, pas: e.pas, coup, geste: e.coup?.geste, touche: e.toucheT ? Math.max(0, 1 - (t - e.toucheT) / 300) : 0, joie: e.joie, assis: e.assis, mort: e.mortT ? Math.min(1, (t - e.mortT) / 420) : 0 }
  }
  /** L'image 3D : même cadre que le calque des effets, au pixel près. */
  private rendre3D(t: number, sx: number, sy: number) {
    const e = UNITE * this.cam.z, o = this.origine, k = this.cam3, m = versMonde(this.cam.x, this.cam.y), s = t / 1000
    k.left = -(o.x + sx) / e; k.right = (this.L - o.x - sx) / e; k.top = (o.y + sy) / e; k.bottom = -(this.H - o.y - sy) / e
    k.position.set(m.x + 0.612 * 60, 0.5 * 60, m.z + 0.612 * 60); k.lookAt(m.x, 0, m.z); k.updateProjectionMatrix()
    AMBIANCE.temps.value = s
    this.terrain!.animer(s); this.terrain!.recoltes(this.pret)
    this.epurer()
    this.quadriller(t)
    for (const q of this.etres.values()) this.incarner(q, t)
    // Un grand décor devient transparent quand quelqu'un passe derrière.
    const l = [...this.etres.values()], combat = !!this.solCombat
    this.terrain!.fondre((c, large) => { const X = px(c), Y = py(c), w = large ? 62 : 26, h = large ? 135 : 95; return l.some((q) => q.y < Y - (large ? 30 : 3) && q.y > Y - h && Math.abs(q.x - X) < w) ? (combat ? 0.72 : 0.5) : 0 })
    // Les ombres du décor ne bougent pas : on ne les recalcule qu'en haute qualité, où les personnages en ont aussi.
    if (this.R.shadowMap.enabled && (this.figer < 3 || this.qualite === 'haute')) { this.figer++; this.R.shadowMap.needsUpdate = true }
    if (this.encre) this.encre.rendre(this.R, this.monde3, k); else this.R.render(this.monde3, k)
  }
  /** Mode tactique : pierres claires pour marcher, blocs hauts pour ce qui cache la vue, creux bleus pour ce qui n'arrête que les pas. */
  private epurer() {
    const voulu = this.tactique && this.solCombat ? this.solCombat : null
    if (voulu === (this.plan?.sol ?? null)) return
    if (this.plan) { this.monde3.remove(this.plan.g); this.plan.g.traverse((o) => { if (o instanceof T.InstancedMesh) { o.geometry.dispose(); (o.material as T.Material).dispose(); o.dispose() } }); this.plan = null }
    this.terrain!.groupe.visible = !voulu; this.figer = 0
    this.monde3.background = voulu ? new T.Color('#2a2140') : this.brume
    this.dalles.material = Object.assign(this.dalles.material as T.MeshBasicMaterial, { opacity: voulu ? 0.86 : 0.34 })
    if (!voulu) return
    const g = new T.Group(), lots: [number[], T.BufferGeometry, number, (k: number) => string][] = [
      [[], new T.BoxGeometry(0.96, 0.1, 0.96), 0, (k) => ((U[k] + V[k]) & 1 ? '#d9d2e6' : '#c9c0da')],
      [[], new T.BoxGeometry(0.9, 0.62, 0.9), 0.3, () => '#7a5a86'],
      [[], new T.BoxGeometry(0.96, 0.06, 0.96), -0.12, () => '#3f6f9e'],
    ]
    for (let k = 0; k < CASES; k++) { if (voulu[k] === LIBRE) lots[0][0].push(k); else if (VOISINES[k].some((v) => voulu[v] === LIBRE)) lots[voulu[k] === EAU ? 2 : 1][0].push(k) }
    const m = new T.Matrix4()
    for (const [l, geo, y, teinte] of lots) {
      // Le dessus reste franc, les côtés plus sombres : le relief se lit sans lumière.
      const n = geo.attributes.normal, c = new Float32Array(n.count * 3)
      for (let i = 0; i < n.count; i++) c.fill(n.getY(i) > 0.5 ? 1 : n.getX(i) > 0.5 ? 0.62 : 0.45, i * 3, i * 3 + 3)
      geo.setAttribute('color', new T.BufferAttribute(c, 3))
      const M = new T.InstancedMesh(geo, new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), Math.max(1, l.length))
      M.count = l.length; M.frustumCulled = false
      l.forEach((k, i) => { const q = versMonde(px(k), py(k)); m.makeTranslation(q.x, y, q.z); M.setMatrixAt(i, m); M.setColorAt(i, new T.Color(teinte(k))) })
      g.add(M)
    }
    this.monde3.add(g); this.plan = { g, sol: voulu }
  }
  private quadriller(t: number) {
    const m = new T.Matrix4(), c = new T.Color()
    let n = 0, p = 0
    const case_ = (k: number, h: number, col: string, force: number, plein: boolean) => { const q = versMonde(px(k), py(k)); m.makeTranslation(q.x, h, q.z); c.set(col).multiplyScalar(force); if (plein) { this.dalles.setMatrixAt(p, m); this.dalles.setColorAt(p++, c) } this.cadres.setMatrixAt(n, m); this.cadres.setColorAt(n++, c) }
    const max = CASES * 3 - 1
    if (this.solCombat) {
      const teint = new Set(this.teintes.flatMap(([, l]) => l))
      // Le quadrillage n'apparaît qu'en combat, et seulement là où l'on peut marcher.
      for (let k = 0; k < CASES && n < max; k++) if (this.solCombat[k] === LIBRE && !teint.has(k)) case_(k, 0.085, '#fff2d6', 0.3, false)
      this.teintes.forEach(([nom, l], i) => { for (const k of l) if (n < max) case_(k, 0.09 + i * 0.006, COULEURS[nom][0], nom === 'glyphe' ? 0.9 + Math.sin(t / 260) * 0.2 : 0.6 + COULEURS[nom][1] * 0.7, true) })
    }
    if (this.plan) for (const e of this.etres.values()) if (e.vie && n < max && !this.teintes.some(([nom, l]) => nom === 'zone' && l.includes(caseEn(e.x, e.y)))) case_(caseEn(e.x, e.y), 0.125, e.vie.camp ? '#e2503a' : e.vie.moi ? '#ffb52e' : '#3f8fe0', 1, true)
    if (this.survol >= 0 && this.carte!.sol[this.survol] === LIBRE) case_(this.survol, 0.13, '#fff4d8', 1, false)
    for (const [q, k] of [[this.dalles, p], [this.cadres, n]] as const) { q.count = k; q.instanceMatrix.needsUpdate = true; if (q.instanceColor) q.instanceColor.needsUpdate = true }
  }
  private static disque = new T.CircleGeometry(0.34, 20).rotateX(-Math.PI / 2)
  private static rond = new T.RingGeometry(0.4, 0.46, 36).rotateX(-Math.PI / 2)
  private incarner(e: Etre, t: number) {
    const k = cleModele(e.modele)
    if (!e.pantin || e.cle3d !== k) {
      this.oublier(e)
      e.pantin = sculpter(e.modele); e.cle3d = k
      if (this.encre) e.pantin.racine.traverse((o) => { if (o.name === 'trait') o.visible = false })
      this.monde3.add(e.pantin.racine)
      if (this.qualite !== 'haute') { e.tache = new T.Mesh(Scene.disque, new T.MeshBasicMaterial({ color: '#20122c', transparent: true, opacity: 0.38, depthWrite: false })); e.tache.renderOrder = 1; this.monde3.add(e.tache) }
    }
    const r = e.pantin.racine, m = versMonde(e.x, e.y), sol = 0.06
    r.visible = e.alpha > 0.05
    r.position.set(m.x, sol + e.z / VERTICAL, m.z); { // Souplesse de dessin animé : ça respire, ça rebondit, ça s'écrase sous les coups.
      const vif = e.toucheT ? Math.max(0, 1 - (t - e.toucheT) / 320) : 0, y = 1 + (e.pas !== null ? Math.abs(Math.sin(e.pas)) * 0.06 - 0.02 : Math.sin((t + e.decale) / 420) * 0.018) - vif * 0.22 * Math.cos(vif * 9) + (e.z > 2 ? 0.08 : 0), q = e.taille * 0.98
      r.scale.set(q / Math.sqrt(y), q * y, q / Math.sqrt(y)) }
    let d = e.cap - (e.capVu ?? e.cap); d = Math.atan2(Math.sin(d), Math.cos(d)); e.capVu = (e.capVu ?? e.cap) + d * 0.28; r.rotation.y = e.capVu
    let coup = 0
    if (e.coup) { coup = Math.max(0.001, (t - e.coup.t0) / e.coup.duree); if (coup >= 1) { e.coup = undefined; coup = 0 } }
    e.pantin.animer((t + e.decale) / 1000, { t: t / 1000, pas: e.pas, coup, geste: e.coup?.geste, touche: e.toucheT ? Math.max(0, 1 - (t - e.toucheT) / 300) : 0, joie: e.joie, assis: e.assis })
    if (e.tache) { e.tache.position.set(m.x, sol + 0.03, m.z); e.tache.scale.setScalar(e.taille * (e.z ? 0.75 : 1)); e.tache.visible = r.visible }
    if (e.vie && !e.anneau) { e.anneau = new T.Mesh(Scene.rond, new T.MeshBasicMaterial({ transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false })); e.anneau.renderOrder = 3; this.monde3.add(e.anneau) }
    if (e.anneau) { e.anneau.visible = !!e.vie; e.anneau.position.set(m.x, 0.15, m.z); e.anneau.scale.setScalar(e.actif ? 1.06 + Math.sin(t / 170) * 0.06 : 0.92); (e.anneau.material as T.MeshBasicMaterial).color.set(e.vie?.camp ? '#ff5a3c' : e.vie?.moi ? '#ffc84a' : '#4fa8ff') }
  }
  /** Sous 24 images par seconde pendant cinq secondes, on le signale une fois. */
  private surveiller(t: number, dt: number) {
    if (document.hidden || !dt || this.mesure < 0) return
    this.mesure += dt; if (this.mesure > 2500 && dt > 42) this.lentes++
    if (this.mesure > 7500) { if (this.lentes > 90) { this.mesure = -1; this.auRalenti() } else { this.mesure = 2500; this.lentes = 0 } }
    void t
  }
  private etiquette(x: Ctx, e: Etre, t: number) {
    if (e.alpha < 0.5) return
    const y = e.y - e.haut * e.taille - e.z - 10
    if (e.vie) {
      const w = 54, v = Math.max(0, (e.vieVue ?? e.vie.pv) / e.vie.max), h = 9
      if (e.cible === false) x.globalAlpha = 0.45
      if (e.cible) { const b = y - 14 - Math.abs(Math.sin(t / 220)) * 9; x.beginPath(); x.moveTo(e.x - 13, b - 17); x.lineTo(e.x + 13, b - 17); x.lineTo(e.x, b); x.closePath(); x.lineJoin = 'round'; x.strokeStyle = ENCRE; x.lineWidth = 6; x.stroke(); x.fillStyle = '#ffc23c'; x.fill() }
      x.fillStyle = ENCRE; x.beginPath(); x.roundRect(e.x - w / 2 - 2, y - 2, w + 4, h + 4, 5); x.fill()
      x.fillStyle = 'rgba(255,255,255,.2)'; x.beginPath(); x.roundRect(e.x - w / 2, y, w, h, 3); x.fill()
      x.fillStyle = e.vie.camp ? '#ef6a4a' : '#6fce6a'; if (v > 0) { x.beginPath(); x.roundRect(e.x - w / 2, y, Math.max(3, w * v), h, 3); x.fill() }
      if (e.vie.bouclier) { x.strokeStyle = '#9fd8ff'; x.lineWidth = 2.4; x.beginPath(); x.roundRect(e.x - w / 2 - 3, y - 3, w + 6, h + 6, 6); x.stroke() }
      x.globalAlpha = 1
    } else if (e.nom) {
      x.font = '800 18px "Baloo 2", ui-rounded, "Nunito", system-ui, sans-serif'; x.textAlign = 'center'; x.lineJoin = 'round'
      x.strokeStyle = 'rgba(56,34,46,.85)'; x.lineWidth = 5; x.strokeText(e.nom, e.x, y + 4); x.fillStyle = '#fff6dc'; x.fillText(e.nom, e.x, y + 4)
    }
    if (e.marque) {
      const b = Math.sin(t / 260) * 3, Y = y - 24 + b
      halo(x, e.x, Y, 24, '#ffcf5e', 0.55)
      x.font = '900 32px "Baloo 2", ui-rounded, system-ui, sans-serif'; x.textAlign = 'center'; x.lineJoin = 'round'; x.strokeStyle = ENCRE; x.lineWidth = 7; x.strokeText(e.marque, e.x, Y + 10); x.fillStyle = e.marque === '…' ? '#e6ddc8' : '#ffcf5e'; x.fillText(e.marque, e.x, Y + 10)
    }
  }
  /** La route de la boussole : des éclats d'ambre qui filent vers l'étape, et une flèche au bout. */
  private jalons(x: Ctx, t: number) {
    if (this.solCombat || this.but === null) return
    const l = this.route ?? []
    if (!this.peintre) for (let i = 0; i < l.length; i++) {
      const X = px(l[i]), Y = py(l[i]), v = Math.max(0, Math.sin(t / 190 - i * 0.75)), r = 4.5 + v * 3
      x.globalAlpha = 0.65 + v * 0.35; x.beginPath(); x.moveTo(X, Y - r); x.lineTo(X + r * 1.7, Y); x.lineTo(X, Y + r); x.lineTo(X - r * 1.7, Y); x.closePath()
      x.lineJoin = 'round'; x.strokeStyle = ENCRE; x.lineWidth = 4; x.stroke(); x.fillStyle = v > 0.6 ? '#fff0b8' : '#ffb63c'; x.fill()
    }
    const X = Math.max(26, Math.min(LARGEUR - 26, px(this.but))), Y = Math.max(60, py(this.but)), b = Math.abs(Math.sin(t / 260)) * 8
    x.globalAlpha = this.peintre ? 0 : 0.9; x.strokeStyle = '#ffc84a'; x.lineWidth = 4; x.beginPath(); x.ellipse(X, Y, 30 + b * 0.5, 15 + b * 0.25, 0, 0, 7); x.stroke()
    // Au-dessus de quelqu'un, son « ! » ou son « ? » suffit déjà.
    if (![...this.etres.values()].some((e) => e.marque && Math.hypot(e.x - px(this.but!), e.y - py(this.but!)) < 30)) {
      const y = Y - (this.route && !this.route.includes(this.but) ? 104 : 26) - b
      x.globalAlpha = 1; x.beginPath(); x.moveTo(X - 9, y - 30); x.lineTo(X + 9, y - 30); x.lineTo(X + 9, y - 16); x.lineTo(X + 20, y - 16); x.lineTo(X, y + 4); x.lineTo(X - 20, y - 16); x.lineTo(X - 9, y - 16); x.closePath()
      x.lineJoin = 'round'; x.strokeStyle = ENCRE; x.lineWidth = 7; x.stroke(); x.fillStyle = '#ffc23c'; x.fill()
    }
    x.globalAlpha = 1
  }
  /** Un chemin montré au sol. */
  repere(k: number) { this.effet(520, (x, q) => { x.globalAlpha = 1 - q; x.beginPath(); x.ellipse(px(k), py(k), 10 + q * 22, 5 + q * 11, 0, 0, 7); x.strokeStyle = '#fff3cf'; x.lineWidth = 3; x.beginPath(); x.ellipse(px(k), py(k), 10 + q * 22, 5 + q * 11, 0, 0, 7); x.stroke() }, false) }
}
