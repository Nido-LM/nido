import { entre, tirer, type Graine } from './alea'
import { alignees, caseUV, cases, CASES, chemin, distance, DUV, EAU, LIBRE, MUR, portee, U, V, versDir, VOISINES, voisine, vue, type Dir, type Sol, type Zone } from './grille'
import { MONSTRE } from './monstres'
import { auGrade, SORT, type Cle, type Effet, type Elt, type Sort, type Stats } from './sorts'

/**
 * Les combats au tour par tour. Tout l'état est un simple objet : il se copie, s'envoie à l'autre joueur et se rejoue.
 * `agir` applique une action et rend la liste de ce qui s'est passé, que l'écran anime ensuite.
 */
export type Bonus = { k: Cle; v: number; d: number; s: string }
export type Poison = { e: Elt; v: number; d: number; s: string; de: number }
export type Combattant = {
  id: number; camp: 0 | 1; nom: string; modele: string; heros: boolean
  /** Rôle du joueur qui le dirige ; null pour l'ordinateur. */
  joueur: number | null
  /** Apparence, pour les héros (voir heros.ts). */
  look?: unknown
  niveau: number; case: number; dir: Dir; pv: number; pvMax: number; pa: number; pm: number
  base: Stats; sorts: { id: string; g: number }[]
  bonus: Bonus[]; poisons: Poison[]; boucliers: { v: number; d: number }[]
  recharge: Record<string, number>; lances: Record<string, number>
  pere?: number; mort?: boolean; taille?: number; pret?: boolean
}
export type Glyphe = { case: number; z: Zone; e: Elt; v: number; d: number; de: number; camp: 0 | 1 }
export type DefiId = 'rapide' | 'intact' | 'distance' | 'pieds' | 'sobre'
export const DEFIS: Record<DefiId, { nom: string; texte: (n: number) => string; bonus: number }> = {
  rapide: { nom: 'Vite fait', texte: (n) => `Gagner en ${n} tours au plus`, bonus: 30 },
  intact: { nom: 'Peau dure', texte: () => 'Ne jamais descendre sous la moitié de ses PV', bonus: 30 },
  distance: { nom: 'Pas touche', texte: () => 'Ne jamais finir son tour collé à un ennemi', bonus: 35 },
  pieds: { nom: 'Fourmis dans les jambes', texte: () => 'Finir chaque tour sur une autre case', bonus: 20 },
  sobre: { nom: 'Cible unique', texte: () => 'Achever un ennemi blessé avant d’en attaquer un autre', bonus: 25 },
}
export type Defi = { id: DefiId; n: number; rate?: boolean }
export type Combat = Graine & {
  sol: Sol[]; phase: 'place' | 'jeu' | 'fin'; gagnant: 0 | 1 | null
  gens: Combattant[]; ordre: number[]; i: number; tour: number
  places: [number[], number[]]; glyphes: Glyphe[]; defi: Defi | null; depart: number
  /** Dernier ennemi blessé par un héros, pour le défi « Cible unique ». */
  proie?: number
  /** Entraînement : dégâts encaissés par l'épouvantail depuis le début de mon tour. */
  recus?: number
}
export type Action =
  | { t: 'place'; id: number; case: number }
  | { t: 'pret'; id: number }
  | { t: 'bouge'; id: number; case: number }
  | { t: 'sort'; id: number; sort: string; case: number }
  | { t: 'passe'; id: number }
  | { t: 'abandon'; id: number }
export type Evt =
  | { k: 'tour'; id: number; n: number }
  | { k: 'bouge'; id: number; chemin: number[] }
  | { k: 'tacle'; id: number; n: number }
  | { k: 'sort'; id: number; sort: string; case: number; crit: boolean; zone: number[] }
  | { k: 'pv'; id: number; v: number; e?: Elt }
  | { k: 'bouclier'; id: number; v: number }
  | { k: 'glisse'; id: number; a: number; choc: boolean }
  | { k: 'saut'; id: number; a: number }
  | { k: 'invoque'; g: Combattant }
  | { k: 'effet'; id: number; x: string; bon: boolean }
  | { k: 'glyphes' }
  | { k: 'mort'; id: number }
  | { k: 'fin'; gagnant: 0 | 1 }

export const vivants = (c: Combat) => c.gens.filter((g) => !g.mort)
export const sur = (c: Combat, k: number) => c.gens.find((g) => !g.mort && g.case === k)
export const qui = (c: Combat, id: number) => c.gens.find((g) => g.id === id)!
export const courant = (c: Combat) => (c.phase === 'jeu' ? qui(c, c.ordre[c.i]) : null)
export const stat = (g: Combattant, k: Cle) => (g.base[k] ?? 0) + g.bonus.reduce((s, b) => s + (b.k === k ? b.v : 0), 0)
export const sortDe = (g: Combattant, id: string): Sort | null => { const s = g.sorts.find((x) => x.id === id); return s ? auGrade(SORT[id], s.g) : null }
export const libre = (c: Combat) => (k: number) => c.sol[k] === LIBRE && !sur(c, k)
export const bouche = (c: Combat) => (k: number) => c.sol[k] === MUR || !!sur(c, k)
export const bouclier = (g: Combattant) => g.boucliers.reduce((s, b) => s + b.v, 0)
const ennemisAuContact = (c: Combat, g: Combattant, k = g.case) => vivants(c).filter((x) => x.camp !== g.camp && distance(x.case, k) === 1)

/** PM perdus si `g` quitte sa case maintenant. */
export function tacle(c: Combat, g: Combattant): number {
  const t = ennemisAuContact(c, g).reduce((s, x) => s + 4 + stat(x, 'tacle'), 0)
  if (!t || !g.pm) return 0
  return Math.min(g.pm, Math.max(0, Math.round(g.pm * Math.min(1, (t - stat(g, 'fuite')) / (t + 6)))))
}

/* ---------- Mise en place ---------- */
/** Choisit des cases de départ, deux groupes qui se font face, dans la partie de la carte où se trouve `centre`. */
export function placer(sol: Sol[], centre: number, s: Graine, n = 7): [number[], number[]] {
  const ok = (k: number) => sol[k] === LIBRE
  const zone = [...portee(centre, 40, ok).keys()]
  let mieux: [number, number] = [centre, centre], note = -Infinity
  for (let i = 0; i < 160; i++) {
    const a = zone[Math.floor(tirer(s) * zone.length)], b = zone[Math.floor(tirer(s) * zone.length)]
    const autour = (x: number) => portee(x, 2, ok).size
    const d = distance(a, b), bord = (x: number) => Math.min(x % 14, 13 - (x % 14)) + Math.min(Math.floor(x / 14), 27 - Math.floor(x / 14)) / 2
    const v = -Math.abs(d - 8) * 4 + Math.min(12, autour(a)) + Math.min(12, autour(b)) + Math.min(3, bord(a)) + Math.min(3, bord(b)) - (distance(a, centre) + distance(b, centre)) / 3
    if (v > note) { note = v; mieux = [a, b] }
  }
  const [a, b] = mieux
  const pres = (x: number, y: number) => [...portee(x, 5, ok).keys()].filter((k) => distance(k, x) < distance(k, y) && distance(k, y) >= 4)
    .sort((p, q) => distance(p, x) - distance(q, x) || p - q)
  const A = pres(a, b).slice(0, n), B = pres(b, a).filter((k) => !A.includes(k)).slice(0, n)
  return [A, B]
}
export type Entree = Omit<Combattant, 'id' | 'case' | 'dir' | 'bonus' | 'poisons' | 'boucliers' | 'recharge' | 'lances' | 'pa' | 'pm'>
export function depuisMonstre(id: string, niveau?: number): Entree {
  const m = MONSTRE[id], n = niveau ?? m.niveau, k = 1 + 0.07 * (n - m.niveau)
  return { camp: 1, nom: m.nom, modele: id, heros: false, joueur: null, niveau: n, pv: Math.round(m.vie * k), pvMax: Math.round(m.vie * k), base: { ...m.stats, degats: (m.stats.degats ?? 0) + Math.floor((n - m.niveau) / 2), pa: m.pa, pm: m.pm }, sorts: m.sorts.map((x) => ({ id: x, g: 1 })), taille: m.taille }
}
export function creer(sol: Sol[], heros: Entree[], monstres: string[], centre: number, graine: number, defi: boolean): Combat {
  const c: Combat = { g: graine, sol, phase: 'place', gagnant: null, gens: [], ordre: [], i: 0, tour: 0, places: [[], []], glyphes: [], defi: null, depart: monstres.length }
  c.places = placer(sol, centre, c)
  heros.forEach((h) => ajouter(c, h, c.places[0][c.gens.length]))
  const libres = [...c.places[1]]
  for (const m of monstres) {
    // Une créature, un niveau : quelques-unes sont un peu plus coriaces que les autres.
    const e = depuisMonstre(m, MONSTRE[m].niveau + (MONSTRE[m].chef ? 0 : Math.floor(tirer(c) * 2.4)))
    // La difficulté suit la taille du groupe : seul, tout reste faisable ; à quatre, les créatures sont bien plus solides.
    if (heros.length > 1) e.pv = e.pvMax = Math.round(e.pvMax * (1 + 0.3 * (heros.length - 1)))
    ajouter(c, e, libres.splice(Math.floor(tirer(c) * libres.length), 1)[0])
  }
  if (defi) {
    const l: DefiId[] = heros.length > 1 ? ['rapide', 'pieds', 'intact'] : ['rapide', 'intact', 'distance', 'pieds', ...(monstres.length > 1 ? ['sobre' as const] : [])]
    c.defi = { id: l[Math.floor(tirer(c) * l.length)], n: 4 + monstres.length * 2 }
  }
  return c
}
export function ajouter(c: Combat, e: Entree, k: number, pere?: number): Combattant {
  const id = c.gens.reduce((m, g) => Math.max(m, g.id), 0) + 1
  const g: Combattant = { ...e, id, case: k, dir: e.camp ? 1 : 3, bonus: [], poisons: [], boucliers: [], recharge: {}, lances: {}, pa: 0, pm: 0, pere }
  g.pa = stat(g, 'pa'); g.pm = stat(g, 'pm')
  c.gens.push(g)
  return g
}
function commencer(c: Combat): Evt[] {
  // On alterne les camps, en partant du plus vif.
  const tri = (camp: number) => c.gens.filter((g) => g.camp === camp).sort((a, b) => stat(b, 'ini') - stat(a, 'ini') || a.id - b.id).map((g) => g.id)
  const l = [tri(0), tri(1)]
  const p = stat(qui(c, l[0][0]), 'ini') >= stat(qui(c, l[1][0]), 'ini') ? 0 : 1
  for (let i = 0; l[0].length || l[1].length; i++) { const x = l[(p + i) % 2].shift(); if (x) c.ordre.push(x) }
  c.phase = 'jeu'
  c.i = -1
  return suivant(c)
}

/* ---------- Coups ---------- */
export function estimer(g: Combattant, cible: Combattant, base: number, e: Elt): number {
  const brut = base * (1 + Math.max(-90, stat(g, e)) / 100) + stat(g, 'degats')
  return Math.max(0, Math.round(brut * (1 - Math.min(70, stat(cible, `r${e}` as Cle)) / 100)))
}
function blesser(c: Combat, cible: Combattant, v: number, e: Elt | undefined, ev: Evt[], de?: Combattant): number {
  if (cible.mort || v <= 0) return 0
  let reste = v, absorbe = 0
  for (const b of cible.boucliers) { const x = Math.min(b.v, reste); b.v -= x; reste -= x; absorbe += x }
  cible.boucliers = cible.boucliers.filter((b) => b.v > 0)
  if (absorbe) ev.push({ k: 'bouclier', id: cible.id, v: -absorbe })
  if (!MONSTRE[cible.modele]?.mannequin) reste = Math.min(reste, cible.pv)
  if (reste) { cible.pv -= reste; ev.push({ k: 'pv', id: cible.id, v: -reste, e }) }
  if (c.defi && cible.heros && cible.pv < cible.pvMax / 2 && c.defi.id === 'intact') c.defi.rate = true
  if (c.defi?.id === 'sobre' && de?.heros && cible.camp === 1) {
    const p = c.proie !== undefined ? c.gens.find((x) => x.id === c.proie) : null
    if (p && !p.mort && p.id !== cible.id && p.pv > 0) c.defi.rate = true
    c.proie = cible.id
  }
  // L'épouvantail se regarnit de paille : les dégâts s'affichent en entier, il ne tombe jamais.
  if (MONSTRE[cible.modele]?.mannequin) { c.recus = (c.recus ?? 0) + v; if (cible.pv <= 0) { cible.pv = cible.pvMax; ev.push({ k: 'pv', id: cible.id, v: cible.pvMax }) } return reste }
  if (cible.pv <= 0) tuer(c, cible, ev)
  return reste
}
function tuer(c: Combat, g: Combattant, ev: Evt[]) {
  if (g.mort) return
  g.mort = true
  g.pv = 0
  ev.push({ k: 'mort', id: g.id })
  c.glyphes = c.glyphes.filter((x) => x.de !== g.id)
  for (const x of c.gens) if (x.pere === g.id) tuer(c, x, ev)
}
function soigner(g: Combattant, v: number, ev: Evt[]) {
  const x = Math.min(v, g.pvMax - g.pv)
  if (g.mort || x <= 0) return
  g.pv += x
  ev.push({ k: 'pv', id: g.id, v: x })
}
function glisser(c: Combat, g: Combattant, dir: number, n: number, ev: Evt[], de: Combattant, choc: boolean) {
  let k = g.case, i = 0
  for (; i < n; i++) { const s = voisine(k, dir); if (s < 0 || c.sol[s] !== LIBRE || sur(c, s)) break; k = s }
  if (i || choc) ev.push({ k: 'glisse', id: g.id, a: k, choc: choc && i < n })
  g.case = k
  if (choc && i < n) {
    const v = (n - i) * (3 + Math.floor(de.niveau / 2)), mur = voisine(k, dir), autre = mur >= 0 ? sur(c, mur) : undefined
    blesser(c, g, v, undefined, ev, de)
    if (autre) blesser(c, autre, Math.ceil(v / 2), undefined, ev, de)
  }
}
/** Direction qui éloigne `b` de `a`. */
const loinDe = (a: number, b: number) => versDir(a, b)

const TEXTE: Partial<Record<Cle, string>> = { pa: 'PA', pm: 'PM', portee: 'portée', crit: '% crit.', degats: 'dégâts', tacle: 'tacle', fuite: 'fuite', feu: 'Ardeur', terre: 'Poigne', eau: 'Flair', air: 'Adresse' }
const touche = (e: Effet, g: Combattant, x: Combattant) => {
  const q = 'q' in e ? e.q : undefined
  return !q || (q === 'soi' ? x.id === g.id : q === 'allies' ? x.camp === g.camp : x.camp !== g.camp)
}

/** Pourquoi ce sort ne peut pas partir ? null si tout va bien (hors choix de la case). */
export function empeche(c: Combat, g: Combattant, s: Sort): string | null {
  if (g.pa < s.pa) return 'Pas assez de PA'
  if ((g.recharge[s.id] ?? 0) > 0) return `Prêt dans ${g.recharge[s.id]} tour${g.recharge[s.id] > 1 ? 's' : ''}`
  if (s.parTour && (g.lances[s.id] ?? 0) >= s.parTour) return 'Plus ce tour-ci'
  if (s.effets.some((e) => e.t === 'invoque') && vivants(c).filter((x) => x.pere === g.id).length >= 1 + stat(g, 'invoc') + (g.camp ? 1 : 0)) return 'Trop d’invocations'
  return null
}
export function aPortee(g: Combattant, s: Sort, de: number, k: number): boolean {
  const d = distance(de, k), max = Math.max(s.portee[0], s.portee[1] + (s.modif ? stat(g, 'portee') : 0))
  return d >= s.portee[0] && d <= max && (!s.ligne || alignees(de, k))
}
export function ciblable(c: Combat, g: Combattant, s: Sort, k: number, de = g.case): boolean {
  if (c.sol[k] !== LIBRE || !aPortee(g, s, de, k)) return false
  const x = k === g.case && de !== g.case ? undefined : sur(c, k)
  if (s.vide && x) return false
  if (x && s.parCible && (g.lances[`${s.id}:${x.id}`] ?? 0) >= s.parCible) return false
  if (s.effets[0].t === 'echange' && (!x || x.id === g.id)) return false
  return !!s.sansVue || vue(de, k, (z) => c.sol[z] === MUR || (z !== g.case && !!sur(c, z)))
}
export const casesAPortee = (c: Combat, g: Combattant, s: Sort) => { const l: number[] = []; for (let k = 0; k < CASES; k++) if (c.sol[k] === LIBRE && aPortee(g, s, g.case, k)) l.push(k); return l }

function lancer(c: Combat, g: Combattant, s: Sort, k: number): Evt[] {
  const ev: Evt[] = []
  g.pa -= s.pa
  g.lances[s.id] = (g.lances[s.id] ?? 0) + 1
  const vise = sur(c, k)
  if (vise) g.lances[`${s.id}:${vise.id}`] = (g.lances[`${s.id}:${vise.id}`] ?? 0) + 1
  if (s.recharge) g.recharge[s.id] = s.recharge
  if (k !== g.case) g.dir = versDir(g.case, k)
  const crit = !!s.crit && tirer(c) * 100 < s.crit + stat(g, 'crit')
  const zone = cases(s.zone, g.case, k).filter((x) => c.sol[x] !== MUR)
  ev.push({ k: 'sort', id: g.id, sort: s.id, case: k, crit, zone })
  const origine = g.case
  for (const e of s.effets) {
    if (g.mort) break
    if (e.t === 'saut') { g.case = k; ev.push({ k: 'saut', id: g.id, a: k }); continue }
    if (e.t === 'echange') {
      if (vise && !vise.mort) { const a = g.case; g.case = vise.case; vise.case = a; ev.push({ k: 'saut', id: g.id, a: g.case }, { k: 'saut', id: vise.id, a }) }
      continue
    }
    if (e.t === 'invoque') {
      const n = Math.max(MONSTRE[e.m].niveau, g.niveau)
      const b = ajouter(c, { ...depuisMonstre(e.m, n), camp: g.camp }, k, g.id)
      b.dir = g.dir
      c.ordre.splice(c.i + 1, 0, b.id)
      ev.push({ k: 'invoque', g: structuredClone(b) })
      continue
    }
    if (e.t === 'glyphe') {
      c.glyphes.push({ case: k, z: e.z, e: e.e, v: Math.round(e.v * (1 + stat(g, e.e) / 100)) + stat(g, 'degats'), d: e.d, de: g.id, camp: g.camp })
      ev.push({ k: 'glyphes' })
      continue
    }
    if (e.t === 'recul') { glisser(c, g, (versDir(origine, k) + 2) % 4, e.n, ev, g, false); continue }
    const soi = 'q' in e && e.q === 'soi'
    // Les poussées partent du plus loin, pour que les corps ne se gênent pas.
    const cibles = soi ? [g] : c.gens.filter((x) => !x.mort && (vise === x || zone.includes(x.case)) && touche(e, g, x))
    if (e.t === 'pousse') cibles.sort((a, b) => distance(b.case, origine) - distance(a.case, origine))
    let vole = 0
    for (const x of cibles) {
      if (e.t === 'degats' || e.t === 'vol') {
        const v = estimer(g, x, entre(c, e.v) * (crit ? 1.35 : 1), e.e)
        const pris = blesser(c, x, v, e.e, ev, g)
        if (e.t === 'vol') vole += Math.ceil(pris / 2)
      } else if (e.t === 'soin') soigner(x, Math.round(entre(c, e.v) * (crit ? 1.35 : 1) * (1 + stat(g, 'eau') / 100)) + stat(g, 'soin'), ev)
      else if (e.t === 'pousse') { if (x !== g) glisser(c, x, loinDe(origine === x.case ? k : origine, x.case), e.n, ev, g, true) }
      else if (e.t === 'attire') { if (x !== g) glisser(c, x, versDir(x.case, origine), Math.min(e.n, distance(x.case, origine) - 1), ev, g, false) }
      else if (e.t === 'bonus') {
        x.bonus.push({ k: e.k, v: e.v, d: e.d, s: s.id })
        if (e.k === 'pa' && (x === g || e.v > 0)) x.pa = Math.max(0, x.pa + (x === g ? e.v : 0))
        if (e.k === 'pm' && x === g) x.pm = Math.max(0, x.pm + e.v)
        ev.push({ k: 'effet', id: x.id, x: `${e.v > 0 ? '+' : '−'}${Math.abs(e.v)} ${TEXTE[e.k] ?? ''}`, bon: e.v > 0 })
      } else if (e.t === 'poison') {
        x.poisons.push({ e: e.e, v: Math.round(e.v * (1 + stat(g, e.e) / 100)) + Math.floor(stat(g, 'degats') / 2), d: e.d, s: s.id, de: g.id })
        ev.push({ k: 'effet', id: x.id, x: 'Brûlure', bon: false })
      } else if (e.t === 'bouclier') {
        const v = Math.round(e.v * (1 + g.niveau / 25))
        x.boucliers.push({ v, d: e.d })
        ev.push({ k: 'bouclier', id: x.id, v })
      }
    }
    if (vole) soigner(g, vole, ev)
  }
  return ev
}

/* ---------- Tours ---------- */
function fini(c: Combat, ev: Evt[]): boolean {
  if (c.phase === 'fin') return true
  const debout = (camp: number) => c.gens.some((g) => !g.mort && g.camp === camp && !g.pere)
  if (debout(0) && debout(1)) return false
  c.phase = 'fin'
  c.gagnant = debout(0) ? 0 : 1
  if (c.gagnant === 1 && c.defi) c.defi.rate = true
  ev.push({ k: 'fin', gagnant: c.gagnant })
  return true
}
function suivant(c: Combat): Evt[] {
  const ev: Evt[] = []
  for (let garde = 0; garde < 200; garde++) {
    c.i++
    if (c.i >= c.ordre.length || c.tour === 0) {
      c.i = 0
      c.tour++
      if (c.defi?.id === 'rapide' && c.tour > c.defi.n) c.defi.rate = true
    }
    const g = qui(c, c.ordre[c.i])
    if (g.mort) continue
    g.lances = {}
    for (const k of Object.keys(g.recharge)) if (--g.recharge[k] <= 0) delete g.recharge[k]
    for (const b of g.boucliers) b.d--
    g.boucliers = g.boucliers.filter((b) => b.d >= 0)
    g.pa = Math.max(0, stat(g, 'pa'))
    g.pm = Math.max(0, stat(g, 'pm'))
    // Ce que ce combattant a posé au sol s'use quand son tour revient.
    const avant = c.glyphes.length
    for (const x of c.glyphes) if (x.de === g.id) x.d--
    c.glyphes = c.glyphes.filter((x) => x.d > 0)
    if (c.glyphes.length !== avant) ev.push({ k: 'glyphes' })
    ev.push({ k: 'tour', id: g.id, n: c.tour })
    if (g.heros) c.recus = 0
    for (const p of g.poisons) { p.d--; blesser(c, g, Math.max(1, Math.round(p.v * (1 - Math.min(70, stat(g, `r${p.e}` as Cle)) / 100))), p.e, ev) }
    g.poisons = g.poisons.filter((p) => p.d > 0)
    for (const x of c.glyphes) if (!g.mort && x.camp !== g.camp && cases(x.z, x.case, x.case).includes(g.case)) blesser(c, g, Math.max(1, Math.round(x.v * (1 - Math.min(70, stat(g, `r${x.e}` as Cle)) / 100))), x.e, ev)
    if (fini(c, ev)) return ev
    if (!g.mort) return ev
  }
  return ev
}
function terminerTour(c: Combat, g: Combattant): Evt[] {
  if (c.defi && g.heros) {
    if (c.defi.id === 'distance' && ennemisAuContact(c, g).length) c.defi.rate = true
    if (c.defi.id === 'pieds' && g.base.ini !== undefined) {
      const d = departs.get(c)?.[g.id]
      if (d === g.case) c.defi.rate = true
    }
  }
  for (const b of g.bonus) b.d--
  g.bonus = g.bonus.filter((b) => b.d > 0)
  return suivant(c)
}
/** Case occupée au début du tour, pour le défi « Fourmis dans les jambes ». Recalculée à chaque action, jamais envoyée. */
const departs = new WeakMap<Combat, Record<number, number>>()

/** Applique une action à une COPIE de l'état. Rend null si elle est refusée. */
export function agir(avant: Combat, a: Action): { c: Combat; ev: Evt[] } | null {
  const c = structuredClone(avant)
  const g = c.gens.find((x) => x.id === a.id)
  if (!g || g.mort || c.phase === 'fin') return null
  const memo = { ...(departs.get(avant) ?? {}) }
  departs.set(c, memo)
  const ev: Evt[] = []
  if (a.t === 'abandon') {
    tuer(c, g, ev)
    if (!fini(c, ev) && c.phase === 'jeu' && c.ordre[c.i] === g.id) ev.push(...suivant(c))
    noter(c, memo, ev)
    return { c, ev }
  }
  if (c.phase === 'place') {
    if (g.joueur === null) return null
    if (a.t === 'place') {
      if (g.pret || !c.places[g.camp].includes(a.case) || sur(c, a.case)) return null
      g.case = a.case
      return { c, ev }
    }
    if (a.t !== 'pret') return null
    g.pret = true
    if (c.gens.every((x) => x.joueur === null || x.pret || x.mort)) ev.push(...commencer(c))
    noter(c, memo, ev)
    return { c, ev }
  }
  if (c.ordre[c.i] !== g.id) return null
  if (a.t === 'bouge') {
    const l = chemin(g.case, a.case, libre(c))
    if (!l?.length) return null
    const perte = tacle(c, g)
    if (l.length > g.pm - perte) return null
    if (perte) { g.pm -= perte; ev.push({ k: 'tacle', id: g.id, n: perte }) }
    // En passant au contact d'un autre ennemi, on peut encore être retenu.
    const fait: number[] = []
    for (const k of l) {
      if (fait.length) { const p = tacle(c, g); if (p) { g.pm -= p; ev.push({ k: 'bouge', id: g.id, chemin: [...fait] }, { k: 'tacle', id: g.id, n: p }); fait.length = 0 } }
      if (g.pm < 1) break
      g.dir = versDir(g.case, k)
      g.case = k
      g.pm--
      fait.push(k)
    }
    if (fait.length) ev.push({ k: 'bouge', id: g.id, chemin: fait })
  } else if (a.t === 'sort') {
    const s = sortDe(g, a.sort)
    if (!s || empeche(c, g, s) || !ciblable(c, g, s, a.case)) return null
    ev.push(...lancer(c, g, s, a.case))
    if (!fini(c, ev) && g.mort) ev.push(...suivant(c))
  } else if (a.t === 'passe') ev.push(...terminerTour(c, g))
  else return null
  noter(c, memo, ev)
  return { c, ev }
}
function noter(c: Combat, memo: Record<number, number>, ev: Evt[]) {
  for (const e of ev) if (e.k === 'tour') memo[e.id] = qui(c, e.id).case
}
export { caseUV, DUV, EAU, U, V, VOISINES }
