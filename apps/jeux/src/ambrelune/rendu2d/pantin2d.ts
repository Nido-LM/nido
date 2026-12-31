import type { Modele } from '../allure'
import type { Pose3D } from '../rendu3d/pantin'
import { Atlas, fois, pose, type Aff, type Image2, type Lot } from './atlas'
import { portrait } from '../rendu3d/studio'
import { ovale } from '../rendu/trait'
import { BETES } from './betes'
import { personnage, type Membre, type Vue } from './perso'

/** Ce qu'une pose demande en plus : la chute, de 0 (debout) à 1 (à terre). */
export type Pose = Pose3D & { mort?: number }
type Os = Record<string, [r: number, x?: number, y?: number, sx?: number, sy?: number]>
const lisse = (k: number) => k * k * (3 - 2 * k)
/** Suit des étapes [instant, valeur…] en douceur. */
const suivre = (k: number, l: number[][]) => { for (let i = 1; i < l.length; i++) if (k <= l[i][0]) { const q = lisse((k - l[i - 1][0]) / (l[i][0] - l[i - 1][0])); return l[i].slice(1).map((v, n) => l[i - 1][n + 1] + (v - l[i - 1][n + 1]) * q) } return l.at(-1)!.slice(1) }

function humain(p: Pose, t: number, arme: string): Os {
  const s = Math.sin(t * 2.1), o: Os = {}
  const lourd = arme === 'marteau' || arme === 'pelle'
  // Repos : le souffle soulève le buste, la tête suit avec un temps de retard.
  o.buste = [s * 0.012, 0, s * 0.7]; o.tete = [Math.sin(t * 2.1 - 0.7) * 0.03, 0, s * 0.4]; o.cape = [0.08 + Math.sin(t * 1.7) * 0.05]
  let bp = [lourd ? 0.42 : 0.25, lourd ? -1.0 : -0.75, lourd ? 0.02 : 0.45], bl = [-0.22, -0.3]
  if (p.pas !== null) {
    const m = Math.sin(p.pas), c = Math.abs(Math.cos(p.pas))
    o.jambeP = [-m * 0.72]; o.botteP = [Math.max(0, m) * 0.75]; o.jambeL = [m * 0.72]; o.botteL = [Math.max(0, -m) * 0.75]
    o.buste = [0.09, 0, -c * 3.2]; o.tete = [-0.05 + m * 0.03, 0, c * 1.1]; o.cape = [0.42 + m * 0.12]; bp = [bp[0] + m * 0.2, bp[1], bp[2]]; bl = [-m * 0.75, -0.7]
  }
  if (p.joie) { const j = Math.abs(Math.sin(t * 7)); bp = [2.5, 0.3, 2.9]; bl = [-2.5 - j * 0.3, -0.3]; o.buste = [0, 0, -j * 5]; o.tete = [Math.sin(t * 7) * 0.12] }
  if (p.coup > 0) {
    const k = p.coup
    if (p.geste === 'tir') { const [a, b, r] = suivre(k, [[0, 0, 0, 0], [0.4, 1, 0, -0.1], [0.52, 1, 1, 0.08], [1, 0, 0, 0]]); bp = [bp[0] + (-1.5 - bp[0]) * a, bp[1] * (1 - a), bp[2] + (1.5 - bp[2]) * a]; bl = [-1.3 * a - 0.2, (-0.9 + b * 1.2) * a - 0.2]; o.buste = [r, 0, 0]; o.tete = [-r * 0.5] }
    else if (p.geste === 'magie') { const [a] = suivre(k, [[0, 0], [0.42, 1], [0.7, 1], [1, 0]]); bp = [bp[0] + (2.6 - bp[0]) * a, bp[1] * (1 - a), bp[2] + (3 - bp[2]) * a]; bl = [-0.22 - 2.2 * a, -0.3]; o.buste = [-0.05 * a, 0, -5 * a]; o.tete = [-0.12 * a] }
    else { // Le grand moulinet : on arme derrière, tout le corps bascule, et le marteau s'écrase devant.
      const [e, c, w, b, x, y] = suivre(k, [[0, ...bp, 0, 0, 0], [0.3, 2.5, -0.35, 2.7, -0.2, -5, -2], [0.38, 2.7, -0.4, 2.6, -0.22, -6, -2], [0.5, 5.15, -0.1, 3.3, 0.3, 11, 4], [0.66, 5.15, -0.1, 3.3, 0.26, 10, 3], [1, bp[0] + 6.283, bp[1], bp[2] + 6.283, 0, 0, 0]])
      bp = [e, c, w]; o.buste = [b, x, y]; o.tete = [-b * 0.6]; bl = [-0.3 - b * 1.6, -0.5]; o.cape = [0.1 - b]; o.jambeP = [b * 1.1]; o.jambeL = [-b * 1.5]; o.botteL = [b * 1.2]
    }
  }
  if (p.touche > 0) { const q = Math.sin(p.touche * Math.PI); o.buste = [-0.3 * q, -5 * q, 0]; o.tete = [-0.25 * q]; bl = [-1.2 * q - 0.2, -0.6]; bp = [bp[0] + 0.7 * q, bp[1], bp[2]] }
  if (p.assis) { o.jambeP = [-1.3]; o.jambeL = [-1.4]; o.botteP = [0.9]; o.botteL = [0.9]; o.buste = [0.05, 0, 14] }
  o.brasP = [bp[0]]; o.avantP = [bp[1]]; o.arme = [bp[2]]; o.brasL = [bl[0]]; o.avantL = [bl[1]]
  return o
}
/** Toutes les autres : on respire, on se dandine, on prend son élan. Celles qui flottent n'ont pas de pas. */
const FLOTTE = new Set(['lumiole', 'cailloutin']), GELEE = new Set(['nenuflan', 'gobulle', 'bourgeon']), GROS = new Set(['avalelune', 'souchard'])
function vivant(id: string, p: Pose, t: number): Os {
  const o: Os = {}, lent = GROS.has(id) ? 0.6 : 1, s = Math.sin(t * 2.6 * lent), l = FLOTTE.has(id) ? Math.sin(t * 2.2) * 4 - (id === 'lumiole' ? 8 : 0) : 0, g = GELEE.has(id) ? 0.045 : 0.018, pas = p.pas, m = pas === null ? 0 : Math.sin(pas), saut = pas === null ? 0 : Math.abs(Math.cos(pas))
  o.corps = [m * 0.05, 0, l - saut * (GELEE.has(id) ? 9 : 3.4), 1 + s * g, 1 - s * g]; o.tete = [Math.sin(t * 2.6 * lent - 0.8) * 0.035 - m * 0.03, 0, id === 'cailloutin' ? l * 1.3 - saut * 3 : s * 0.5]
  o.patteG = [m * 0.5, 0, id === 'cailloutin' ? l * 0.2 : -Math.max(0, m) * 3]; o.patteD = [-m * 0.5, 0, id === 'cailloutin' ? l * 0.3 : -Math.max(0, -m) * 3]
  o.brasG = [0.08 * s + m * 0.4, 0, id === 'cailloutin' ? Math.sin(t * 2.2 - 0.6) * 5 : 0]; o.brasD = [-0.08 * s + m * 0.35, 0, id === 'cailloutin' ? Math.sin(t * 2.2 - 1.2) * 5 : 0]
  const bat = id === 'lumiole' ? Math.sin(t * 26) * 0.42 : s * 0.06 + saut * 0.5; o.aileG = [bat]; o.aileD = [-bat]; o.plume = [Math.sin(t * 2.6 - 1.2) * 0.08 + m * 0.12]; o.queue = [Math.sin(t * 2.6 - 1) * 0.03, 0, 0, 1 + s * 0.02]
  const corps = (r: number, x: number, y: number, sx: number, sy: number) => { const [a, b, c, d = 1, e = 1] = o.corps; o.corps = [a + r, (b ?? 0) + x, (c ?? 0) + y, d * sx, e * sy]; if (id === 'cailloutin') o.tete = [r, x * 1.2, (o.tete[2] ?? 0) + y] }
  if (p.joie) corps(0, 0, -Math.abs(Math.sin(t * 7)) * 9, 1, 1)
  if (p.coup > 0) {
    if (p.geste === 'magie' || p.geste === 'tir') { const [a, r] = suivre(p.coup, [[0, 0, 0], [0.4, 1, -0.16], [0.56, 1, 0.2], [1, 0, 0]]); corps(r, 0, -7 * a, 1 - 0.06 * a, 1 + 0.1 * a); o.brasG = [1.9 * a]; o.brasD = [-1.9 * a]; o.aileG = [bat + 0.7 * a]; o.aileD = [-bat - 0.7 * a]; o.plume = [-r * 1.6] } else {
      const [r, x, y, e, b] = suivre(p.coup, [[0, 0, 0, 0, 1, 0], [0.34, -0.24, -10, 3, 0.86, -1.7], [0.5, 0.3, 24, -6, 1.08, 0.9], [0.68, 0.14, 13, 0, 0.96, 0.5], [1, 0, 0, 0, 1, 0]]); corps(r, x, y, 2 - e, e); o.brasD = [b]; o.brasG = [-b * 0.5]; o.tete = [r * 0.5, id === 'cailloutin' ? x : 0, o.tete[2] ?? 0]; o.plume = [-r]; o.patteG = [-r * 1.2, x * 0.4]; o.patteD = [r * 1.2, x * 0.6]
    }
  }
  if (p.touche > 0) { const q = Math.sin(p.touche * Math.PI); corps(-0.24 * q, -7 * q, 0, 1 + 0.12 * q, 1 - 0.14 * q); o.tete = [-0.2 * q, 0, o.tete[2] ?? 0]; o.brasG = [1.3 * q]; o.brasD = [-1.3 * q]; o.plume = [0.5 * q] }
  return o
}
function bete(id: string, p: Pose, t: number): Os {
  if (id === 'mannequin') { const q = p.touche; return { corps: [Math.sin(q * 20) * q * 0.3 + Math.sin(t) * 0.012], tete: [Math.sin(q * 20 - 1) * q * 0.4 + Math.sin(t * 1.3) * 0.03] } }
  if (id !== 'toupin') return vivant(id, p, t)
  const vif = p.pas !== null ? 1 : 0, s = Math.sin(t * 3), b = vif ? Math.abs(Math.sin(p.pas!)) : 0, o: Os = {}
  // Une toupie ne se tient jamais droite : elle penche, tourne et rattrape.
  o.pied = [Math.sin(t * 2.2) * 0.1 + vif * 0.12, 0, -b * 7]; o.corps = [Math.sin(t * 2.2 - 0.5) * 0.07 + vif * 0.14, 0, s * 1.2 - b * 9, 1 + s * 0.018, 1 - s * 0.018]
  o.meche = [Math.sin(t * 3 - 1) * 0.12 - b * 0.35]
  if (p.coup > 0) { const [r, x, y, sy] = suivre(p.coup, [[0, 0, 0, 0, 1], [0.34, -0.5, -10, 3, 0.8], [0.5, 0.55, 26, -9, 1.12], [0.7, 0.2, 12, 0, 0.94], [1, 0, 0, 0, 1]]); o.corps = [r, x, y, 2 - sy, sy]; o.pied = [r * 0.7, x * 0.9, Math.min(0, y)]; o.meche = [-r * 0.9] }
  if (p.touche > 0) { const q = Math.sin(p.touche * Math.PI); o.corps = [-0.35 * q, -6 * q, 0, 1 + 0.16 * q, 1 - 0.2 * q]; o.meche = [0.6 * q] }
  return o
}
type Piece2 = Membre & { fond: Image2; dessus: Image2 }
/** Une marionnette à plat : ses membres sont peints une fois, puis simplement tournés. */
export class Pantin2 {
  private vues: Partial<Record<Vue, Piece2[]>> = {}
  private arme = ''
  constructor(private atlas: Atlas, private m: Modele, private cle: string, private nu = false) {
    if (m.g === 'perso' && m.a.classe) this.arme = { cabosseur: 'marteau', plumette: 'arc', sevine: 'baton', tintemps: 'cloche' }[m.a.classe]
  }
  private vue(v: Vue) {
    return this.vues[v] ??= (this.m.g === 'perso' ? personnage(this.m.a, v) : BETES[this.m.id](v)).filter((q) => !(this.nu && q.nom === 'arme')).map((q) => {
      const k = `${this.cle}/${v}/${q.nom}`, [x, y, l, h] = q.boite, g = 3
      return { ...q, fond: this.atlas.image(k + '/f', [x - g, y - g, l + g * 2, h + g * 2], q.dessine, 2.4, 1.1), dessus: this.atlas.image(k, q.boite, q.dessine, 2.4) }
    })
  }
  /** Pose la marionnette dans le lot : d'abord toutes les silhouettes, puis les couleurs, pour un contour épais qui ne coupe pas le corps. */
  poser(lot: Lot, x: number, y: number, taille: number, gauche: boolean, dos: boolean, t: number, p: Pose, alpha = 1, eclat = 0) {
    const l = this.vue(dos ? 'dos' : 'face'), os = this.m.g === 'perso' ? humain(p, t, this.arme) : bete(this.m.id, p, t), enfant = this.m.g === 'perso' && this.m.a.age === 'enfant'
    const e = taille * (enfant ? 0.74 : 1), chute = p.mort ?? 0
    let base = pose(x, y, 0, gauche ? -e : e, e)
    if (chute) base = fois(base, pose(-14 * chute, -6 * Math.sin(chute * Math.PI) * 3, -1.45 * lisse(chute)))
    const faits = new Map<string, Aff>()
    const place = (q: Piece2): Aff => {
      const deja = faits.get(q.nom)
      if (deja) return deja
      const [r, dx = 0, dy = 0, sx = 1, sy = 1] = os[q.nom] ?? [0], parent = q.dans ? l.find((z) => z.nom === q.dans) : undefined, k = enfant && q.nom === 'tete' ? 1.2 : 1
      const m = fois(parent ? place(parent) : base, pose(q.en[0] + dx, q.en[1] + dy, r, sx * k, sy * k)); faits.set(q.nom, m); return m
    }
    for (const q of l) lot.poser(q.fond, place(q), alpha)
    const c = 1 + eclat * 0.9
    for (const q of l) lot.poser(q.dessus, place(q), alpha, c, c, c)
  }
}

/** En attendant son dessin : l'ancienne image de la créature, posée à plat. Provisoire, voir STYLE_GUIDE.md. */
export class Timbre {
  private i: Image2 | null = null; private ombre: Image2
  constructor(atlas: Atlas, m: Modele, cle: string) {
    this.ombre = atlas.image('vide', [-2, -2, 4, 4], (x) => { x.fill(ovale(0, 0, 1)) })
    const p = new Image(); p.onload = () => { try { this.i = atlas.image(cle, [-52, -98, 104, 104], (x) => x.drawImage(p, -52, -98, 104, 104)) } catch { /* carte quittée entre-temps */ } }; p.src = portrait(m, 'pied', 260)
  }
  poser(lot: Lot, x: number, y: number, taille: number, gauche: boolean, _dos: boolean, _t: number, p: Pose, alpha = 1) { lot.poser(this.i ?? this.ombre, pose(x, y - (p.pas !== null ? Math.abs(Math.sin(p.pas)) * 6 : 0), p.touche * -0.3, gauche ? -taille : taille, taille), alpha) }
}

/** Où viser pour un portrait : [hauteur du centre, demi-côté]. */
const CADRES: Record<string, [number, number]> = { toupin: [-44, 50], pollinette: [-45, 54], epilou: [-34, 50], radichef: [-46, 58], radinette: [-36, 48], gobulle: [-32, 48], nenuflan: [-30, 46], lumiole: [-56, 60], souchard: [-62, 72], cailloutin: [-40, 54], ventrillon: [-46, 58], taupinot: [-38, 52], avalelune: [-60, 80], bourgeon: [-36, 48] }
let tireur: Atlas | null = null
const tirages = new Map<string, string>()
export const sait2D = (m: Modele) => m.g === 'perso' || m.id in BETES
/** Les portraits de l'interface, tirés des mêmes dessins que la carte. */
export function portrait2D(m: Modele, cle: string, cadre: 'pied' | 'buste', taille: number): string {
  const k = `${cadre}${taille}${cle}`, deja = tirages.get(k)
  if (deja) return deja
  const a = (tireur ??= new Atlas()), c = document.createElement('canvas'), x = c.getContext('2d')!, buste = cadre === 'buste'
  c.width = c.height = taille
  const enfant = m.g === 'perso' && m.a.age === 'enfant', armes = m.g === 'perso' && !!m.a.classe
  const [cx, cy, r] = m.g === 'perso' ? (buste ? [2, enfant ? -62 : -86, 24] : [armes ? -10 : 0, enfant ? -54 : -60, armes ? 68 : 62]) : m.id in CADRES ? [4, CADRES[m.id][0], CADRES[m.id][1] * (buste ? 0.8 : 1)] : buste ? [0, -78, 34] : [0, -56, 64]
  const lot = { poser: (i: Image2, q: Aff, al = 1) => { x.globalAlpha = al; const e = taille / (r * 2); x.setTransform(e * q[0], e * q[1], e * q[2], e * q[3], e * (q[4] - cx + r), e * (q[5] - cy + r)); a.copier(x, i) } } as unknown as Lot
  const sansArme: Modele = buste && m.g === 'perso' ? { g: 'perso', a: { ...m.a, arme: undefined } } : m
  new Pantin2(a, sansArme, (buste ? 'b' : '') + cle, buste).poser(lot, 0, 0, 1, false, false, 0.4, { t: 0, pas: null, coup: 0, touche: 0 })
  const u = c.toDataURL('image/png')
  if (tirages.size > 90) tirages.delete(tirages.keys().next().value!)
  tirages.set(k, u)
  if (a.pages.length > 3) { a.vider(); tireur = null }
  return u
}
