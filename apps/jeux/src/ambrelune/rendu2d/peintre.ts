import * as T from 'three'
import type { Modele } from '../allure'
import { CASES, EAU, LIBRE, px, py, U, V, VOISINES, type Sol } from '../grille'
import { CARTES, type Carte, type TypeDecor } from '../monde'
import type { Etre, Teinte } from '../rendu/scene'
import { ovale, ton, type Ctx } from '../rendu/trait'
import { cleModele } from '../rendu3d/studio'
import { Atlas, Lot, pose, type Image2 } from './atlas'
import { DECORS2 } from './decors'
import { ailes, recolte2 } from './decors2'
import { Pantin2, sait2D, Timbre, type Pose } from './pantin2d'
import { dans, lueur, piece, plein, trait } from './pinceau'
import { Troupe } from './volume'
import { abords, BORD, peindreSol } from './sol'
import { AMBIANCES, SOIR, type Ambiance2 } from './themes'

/** Les cartes dessinées en 2D : toutes, désormais. */
export const CARTES_2D = new Set(CARTES.map((c) => c.id))

const BRAISES: Record<string, number> = { souchard: 0.3, lumiole: 0.5, avalelune: 0.5, taupinot: 0.25, cailloutin: 0.25 }
const PETITS = new Set<TypeDecor>(['fleurs', 'herbes', 'cailloux', 'nenuphar', 'os']), FEUILLU = new Set<TypeDecor>(['arbre', 'buisson'])
const FEUX: Partial<Record<TypeDecor, [number, number, number, number]>> = { lampion: [0, -46, 150, 0.62], phare: [0, -170, 210, 0.6], maison: [30, -10, 120, 0.42], cristal: [0, -24, 95, 0.4], gueule: [0, 0, 170, 0.5], pilier: [0, -40, 60, 0.3], moulin: [10, -40, 100, 0.3], champi: [0, -20, 44, 0.2], atelier: [-8, -6, 85, 0.34] }
const LOSANGE = 'M0 -18.6 Q1.6 -18.6 4 -17.2 L34 -2.2 Q38.4 0 34 2.2 L4 17.2 Q0 19.2 -4 17.2 L-34 2.2 Q-38.4 0 -34 -2.2 L-4 -17.2 Q-1.6 -18.6 0 -18.6 Z'
type Teintes = Record<Teinte, [string, number]>
type Pose2 = { i: Image2; f: Image2 | null; x: number; y: number; souple: number; s: number; ombre: [number, number, number]; c: number; haut: number; large: number; /** Une récolte : ce qu'on en voit une fois cueillie. */ id?: string; vide?: [Image2, Image2]; moulin?: boolean }
const rvb = (c: string) => { const n = parseInt(c.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255] as const }

/** Peint une carte entière à plat, du fond vers l'avant. Il ne sait rien des règles : la scène lui dit qui est où. */
export class Peintre {
  readonly monde = new T.Scene()
  private atlas = new Atlas(); private lot = new Lot(this.atlas)
  private sol: Image2[] = []; private decor: Pose2[] = []
  private plein: Image2; private cadre: Image2; private rond: Image2; private anneau: Image2; private dalle: Image2; private bloc: Image2; private creux: Image2; private jalon: Image2
  private helice: [Image2, Image2] | null = null; private voile: Image2; private ride: Image2; private mouille: number[]; private A: Ambiance2
  readonly fond: T.Color
  /** Les sources de lumière : [x, y, rayon, force]. */
  private feux: [number, number, number, number][] = []; private halo: Image2
  private troupe: Troupe
  private pantins = new Map<string, Pantin2 | Timbre>()
  constructor(readonly carte: Carte, echelle: number) {
    const a = this.atlas, B: [number, number, number, number] = [-40, -21, 80, 42]
    this.plein = a.image('plein', B, (x) => plein(x, LOSANGE, '#ffffff'), 2.5); this.cadre = a.image('cadre', B, (x) => trait(x, LOSANGE, '#ffffff', 2.4), 2.5)
    this.rond = a.image('ombre', [-34, -34, 68, 68], (x) => { const g = (x as CanvasRenderingContext2D).createRadialGradient(0, 0, 8, 0, 0, 33); g.addColorStop(0, 'rgba(60,30,64,.5)'); g.addColorStop(0.72, 'rgba(60,30,64,.4)'); g.addColorStop(1, 'rgba(60,30,64,0)'); x.fillStyle = g; x.fillRect(-34, -34, 68, 68) })
    this.anneau = a.image('anneau', [-36, -20, 72, 40], (x) => { trait(x, ovale(0, 0, 30, 15), '#4a2a26', 6); trait(x, ovale(0, 0, 30, 15), '#ffffff', 3.4) }, 2.5)
    this.dalle = a.image('dalle', [-41, -21, 82, 48], (x) => { piece(x, 'M-39 0 L0 -19.5 L39 0 L39 4 L0 24 L-39 4 Z', '#8d7ea6', { t: 1, clair: 0, ombre: -0.2 }); plein(x, 'M-39 0 L0 -19.5 L39 0 L0 19.5 Z', '#ffffff') })
    this.bloc = a.image('bloc', [-41, -56, 82, 80], (x) => { plein(x, 'M-39 0 L0 19.5 L0 -14.5 L-39 -34 Z', '#6d4f8a'); plein(x, 'M39 0 L0 19.5 L0 -14.5 L39 -34 Z', '#4f3a6c'); plein(x, 'M-39 -34 L0 -53.5 L39 -34 L0 -14.5 Z', '#a98cc4'); trait(x, 'M-39 0 L-39 -34 L0 -53.5 L39 -34 L39 0 L0 19.5 Z M-39 -34 L0 -14.5 L39 -34 M0 -14.5 V19.5', '#38243f', 2) })
    this.creux = a.image('creux', B, (x) => { plein(x, LOSANGE, '#3a6a96'); trait(x, 'M-18 0 q6 -5 12 0 t12 0 M-4 7 q5 -4 10 0', '#7fb8d8', 2) })
    this.jalon = a.image('jalon', [-16, -11, 32, 22], (x) => piece(x, 'M0 -7 L12 0 L0 7 L-12 0 Z', '#ffb63c', { t: 2.4, o: 2, clair: 0.6 }), 2.5)
    this.troupe = new Troupe(a, echelle > 1 ? 512 : 340)
    this.A = AMBIANCES[carte.theme]; { const [r, v, b] = rvb(this.A.sol); this.fond = new T.Color().setRGB(r, v, b, T.LinearSRGBColorSpace) }
    this.voile = a.image('voile', [0, 0, 8, 8], (x) => { x.fillStyle = '#ffffff'; x.fillRect(0, 0, 8, 8) })
    this.halo = a.image('halo', [-64, -64, 128, 128], (x) => { const g = (x as CanvasRenderingContext2D).createRadialGradient(0, 0, 0, 0, 0, 64); g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, '#7a7a7a'); g.addColorStop(1, '#000000'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 64, 0, 7); x.fill() }, 1)
    this.ride = a.image('ride', [-22, -7, 44, 14], (x) => trait(x, 'M-19 1 q6 -6 12 0 t12 0 t12 0', '#ffffff', 2.2))
    this.mouille = [...Array(CASES).keys()].filter((k) => carte.eau[k] && (k * 7) % 5 < 2)
    const [X, Y, L, H] = BORD, l = L / 2, h = H / 2
    for (let i = 0; i < 4; i++) { const b: [number, number, number, number] = [X + (i % 2) * l, Y + (i >> 1) * h, l, h]; this.sol.push(a.seule(b, (x) => peindreSol(x, carte), Math.min(2, echelle, 2048 / l))) }
    for (const d of carte.decor) this.planter(d.t, px(d.c), py(d.c), d.g, d.c, d.x)
    for (const d of abords(carte)) this.planter(d.t, d.x, d.y, d.g, -1)
    if (carte.phare !== undefined) this.planter('phare', px(carte.phare), py(carte.phare), 0, carte.phare)
    for (const r of carte.recoltes) {
      const [m, v] = [true, false].map((mur) => { const d = recolte2(r.o, mur), k = `rec:${r.o}${mur ? 1 : 0}`; return [a.image(k, d.boite, d.dessine), a.image(k + '/f', d.boite, d.dessine, 1.5, 1.1)] as [Image2, Image2] })
      const sec = !carte.eau[r.c], gros = r.metier === 'bucheron' || r.metier === 'mineur'
      this.decor.push({ i: m[0], f: m[1], vide: v, id: r.id, x: px(r.c), y: py(r.c), souple: gros || !sec ? 0 : 0.03, s: (r.c % 13) / 2, ombre: sec ? (gros ? [32, 15, 5] : [18, 8, 2]) : [0, 0, 0], c: r.c, haut: gros ? 90 : 40, large: 0 })
    }
    if (carte.porte !== undefined && carte.salle) this.arche(px(carte.porte), py(carte.porte), carte.porte)
    this.decor.sort((p, q) => p.y - q.y)
    this.monde.add(this.lot.maille)
  }
  /** Le passage vers la salle suivante. */
  private arche(x: number, y: number, c: number) {
    const B: [number, number, number, number] = [-60, -122, 120, 146], dessine = (z: Ctx) => {
      const bord = 'M-50 14 C-56 -40 -46 -100 0 -106 C46 -100 56 -42 50 12 L30 16 C34 -34 28 -72 0 -76 C-28 -72 -34 -32 -30 18 Z', trou = 'M-31 18 C-35 -32 -28 -73 0 -77 C28 -73 35 -34 31 16 Q0 26 -31 18 Z'
      plein(z, trou, '#24123a'); dans(z, trou, () => lueur(z, 0, 4, 50, '#ffb53c', 0.7)); piece(z, bord, '#9c8a92', { o: 6 }); trait(z, 'M-48 -30 L-33 -28 M-42 -66 L-28 -56 M-18 -98 L-12 -76 M18 -98 L12 -76 M42 -66 L28 -56 M48 -30 L33 -28', ton('#9c8a92', -0.4), 2)
      piece(z, 'M0 -114 L9 -100 L0 -86 L-9 -100 Z', '#f7a928', { o: 3, clair: 0.6 })
    }
    this.decor.push({ i: this.atlas.image('arche', B, dessine), f: this.atlas.image('arche/f', B, dessine, 1.5, 1.1), x, y, souple: 0, s: 0, ombre: [46, 18, 4], c, haut: 110, large: 45 })
  }
  private planter(t: TypeDecor, x: number, y: number, g: number, c: number, v?: string) {
    const d = DECORS2[t]
    if (!d) return
    if (v === undefined && FEUILLU.has(t)) v = this.A.feuille[(g >> 2) % this.A.feuille.length]
    if (t === 'herbes') v = ton(this.A.sol, this.A.brin === 0 ? -0.1 : 0.04)
    if (FEUX[t] && t !== 'phare') this.feux.push([x + FEUX[t]![0], y + FEUX[t]![1], FEUX[t]![2], FEUX[t]![3]])
    const n = g % d.variantes, k = `${t}${n}${v ?? ''}`, dessine = (z: Ctx) => d.dessine(z, n, v), [, by, l] = d.boite, petit = PETITS.has(t)
    if (petit && c >= 0) { x += ((g >> 3) % 41) - 20; y += ((g >> 7) % 19) - 9 }
    this.decor.push({ i: this.atlas.image(k, d.boite, dessine), f: petit ? null : this.atlas.image(k + '/f', d.boite, dessine, 1.5, 1.1), x, y, souple: d.souple ?? 0, s: (g % 100) / 16, ombre: [d.ombre[0], d.ombre[1], d.ombre[2] ?? 0], c, haut: -by, large: Math.min(l / 2, petit ? 0 : 999), moulin: t === 'moulin' })
    if (t === 'moulin') { const b: [number, number, number, number] = [-84, -84, 168, 168]; this.helice = [this.atlas.image('ailes', b, ailes), this.atlas.image('ailes/f', b, ailes, 1.5, 1.1)] }
  }
  pantin(m: Modele) { const k = cleModele(m); let p = this.pantins.get(k); if (!p) this.pantins.set(k, (p = sait2D(m) ? new Pantin2(this.atlas, m, k) : new Timbre(this.atlas, m, k))); return p }
  /** Mode tactique : le décor s'efface, il ne reste que ce qui compte. */
  private plan(sol: Sol[]) {
    const n = this.lot
    for (let k = 0; k < CASES; k++) {
      const m = pose(px(k), py(k))
      if (sol[k] === LIBRE) { const q = (U[k] + V[k]) & 1 ? 1 : 0.93; n.poser(this.dalle, m, 1, 0.9 * q, 0.86 * q, 0.95 * q) } else if (sol[k] === EAU && VOISINES[k].some((v) => sol[v] === LIBRE)) n.poser(this.creux, m)
    }
  }
  peindre(R: T.WebGLRenderer, t: number, o: { etres: Iterable<Etre>; teintes: [Teinte, number[]][]; couleurs: Teintes; sol: Sol[] | null; tactique: boolean; survol: number; calme: boolean; route: number[] | null; but: number | null; phare: boolean; pret: (id: string) => boolean; poseDe: (e: Etre) => Pose }) {
    const n = this.lot, s = t / 1000, plan = o.tactique && o.sol ? o.sol : null, etres = [...o.etres].filter((e) => e.alpha > 0.05)
    const vignettes = this.troupe.tirer(R, etres.filter((e) => e.modele.g === 'perso'), t, o.poseDe, (e) => cleModele(e.modele))
    n.vider()
    if (plan) this.plan(plan); else for (const q of this.sol) n.poser(q, [1, 0, 0, 1, 0, 0])
    if (!plan) for (const k of this.mouille) { const q = (s * 0.16 + (k % 17) / 17) % 1; n.poser(this.ride, pose(px(k) + (o.calme ? 0 : Math.sin(s * 0.7 + k) * 7), py(k) + (k % 5) * 3 - 6), Math.sin(q * Math.PI) * 0.6) }
    const petits = this.decor.filter((d) => !d.f), grands = plan ? [] : this.decor.filter((d) => d.f)
    const balance = (d: Pose2): [number, number, number, number, number, number] => [1, 0, d.souple && !o.calme ? -Math.sin(s * 1.3 + d.s) * d.souple : 0, 1, d.x, d.y]
    if (!plan) { for (const d of petits) n.poser(d.i, balance(d)); for (const d of grands) n.poser(this.rond, pose(d.x + d.ombre[2], d.y + 2, 0, d.ombre[0] / 30, d.ombre[1] / 30)) }
    const case_ = (k: number, c: string, force: number, dedans: boolean) => { const [r, v, b] = rvb(c), m = pose(px(k), py(k)); if (dedans) n.poser(this.plein, m, force, r, v, b); n.poser(this.cadre, m, dedans ? 0.95 : force, dedans ? r * 0.7 : r, dedans ? v * 0.7 : v, dedans ? b * 0.7 : b) }
    if (o.sol) {
      const teint = new Set(o.teintes.flatMap(([, l]) => l))
      if (!plan) for (let k = 0; k < CASES; k++) if (o.sol[k] === LIBRE && !teint.has(k)) case_(k, '#fff6dc', 0.42, false)
      for (const [nom, l] of o.teintes) for (const k of l) case_(k, o.couleurs[nom][0], Math.min(0.9, o.couleurs[nom][1] + (nom === 'glyphe' ? Math.sin(t / 260) * 0.1 : 0.12)), true)
    }
    if (o.survol >= 0 && this.carte.sol[o.survol] === LIBRE) case_(o.survol, '#fffbe8', 0.95, false)
    // La route de la boussole est posée au sol : elle passe derrière les maisons et sous les pieds.
    if (!o.sol && o.but !== null) { (o.route ?? []).forEach((k, i) => { const v = Math.max(0, Math.sin(t / 190 - i * 0.75)); n.poser(this.jalon, pose(px(k), py(k), 0, 0.85 + v * 0.4), 0.8 + v * 0.2) }); n.poser(this.anneau, pose(px(o.but), py(o.but), 0, 1 + Math.abs(Math.sin(t / 260)) * 0.18), 1, 1, 0.8, 0.3) }
    for (const e of etres) {
      n.poser(this.rond, pose(e.x + 2, e.y + 1, 0, e.taille * (e.z ? 0.62 : 0.76), e.taille * (e.z ? 0.28 : 0.36)))
      if (e.vie) { const [r, v, b] = rvb(e.vie.camp ? '#ff6a48' : e.vie.moi ? '#ffcf4a' : '#5fb4ff'), k = e.actif ? 1.08 + Math.sin(t / 170) * 0.07 : 0.94; n.poser(this.anneau, pose(e.x, e.y, 0, k), 1, r, v, b) }
    }
    // Tri de profondeur : tout ce qui est debout, du plus haut de l'écran au plus bas.
    const blocs = plan ? [...Array(CASES).keys()].filter((k) => plan[k] !== LIBRE && plan[k] !== EAU && VOISINES[k].some((v) => plan[v] === LIBRE)).map((k) => ({ y: py(k) - 0.5, fait: () => n.poser(this.bloc, pose(px(k), py(k))) })) : []
    const debout = [
      ...blocs,
      ...grands.map((d) => ({ y: d.y, fait: () => {
        const cache = d.large > 25 && etres.some((e) => e.y < d.y - 2 && e.y > d.y - d.haut * 0.8 && Math.abs(e.x - d.x) < d.large * 0.86 && e.y - e.haut * 0.5 > d.y - d.haut), a = cache ? (o.sol ? 0.3 : 0.5) : 1, m = balance(d)
        const nu = d.id && !o.pret(d.id) ? d.vide! : null
        if (!cache) n.poser(nu ? nu[1] : d.f!, m); n.poser(nu ? nu[0] : d.i, m, a)
        if (d.moulin && this.helice) { const w = pose(d.x + 1, d.y - 132, o.calme ? 0.4 : s * 0.55); if (!cache) n.poser(this.helice[1], w); n.poser(this.helice[0], w, a) } } })),
      ...etres.map((e) => ({ y: e.y, fait: () => { const vu = vignettes.get(e), p = o.poseDe(e); if (vu) { const q = e.taille * 0.92 * (e.modele.g === 'perso' && e.modele.a.age === 'enfant' ? 0.7 : 1), k = p.touche > 0.6 ? 1.9 : 1; n.poser(vu, pose(e.x, e.y - e.z, 0, q), e.alpha, k, k, k); return } const c = e.cap, gauche = Math.sin(c) - Math.cos(c) < -0.01, dos = Math.sin(c) + Math.cos(c) < -0.01; this.pantin(e.modele).poser(n, e.x, e.y - e.z, e.taille * 0.9, gauche, dos, (t + e.decale) / 1000, p, e.alpha, p.touche > 0.6 ? 1 : 0) } })),
    ].sort((p, q) => p.y - q.y)
    for (const d of debout) d.fait()
    const nuit = SOIR[this.carte.theme]
    if (!plan && nuit) {
      // La nuit tombe sur tout, puis chaque flamme reprend un peu de terrain.
      const [c, f] = nuit, [r, v, b] = rvb(c), [X, Y, L, H] = BORD, force = o.sol ? f * 0.72 : f
      n.poser(this.voile, [L / 8, 0, 0, H / 8, X, Y], force, r, v, b)
      const feu = (x: number, y: number, R: number, q: number) => n.poser(this.halo, pose(x, y, 0, R / 64, (R * 0.8) / 64), -q, 1, 0.6, 0.22)
      for (const [x, y, R, q] of this.feux) feu(x, y, R, q * (o.calme ? 1 : 0.93 + Math.sin(s * 5 + x) * 0.04 + Math.sin(s * 11.3 + y) * 0.03))
      for (const e of etres) if (e.modele.g === 'perso' && e.cle === 'moi') feu(e.x, e.y - 40, 105, 0.24); else if (e.modele.g === 'bete' && e.modele.id in BRAISES) feu(e.x, e.y - e.haut * 0.4, 80, BRAISES[e.modele.id])
    }
    // Le phare reste éteint tant que l'histoire ne l'a pas rallumé.
    if (!plan && o.phare && this.carte.phare !== undefined) n.poser(this.halo, pose(px(this.carte.phare), py(this.carte.phare) - 178, 0, 1.3), -0.8, 1, 0.75, 0.4)
    n.finir()
  }
  vider() { this.troupe.vider(); this.lot.jeter(); this.atlas.vider() }
}
