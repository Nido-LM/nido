import { entre, type Graine } from './alea'
import type { Entree } from './combat'
import { CARTE } from './monde'
import { EMPLACEMENTS, OBJET, PANOPLIES, type Emplacement, type MetierId } from './objets'
import { CLASSE, coutGrade, GRADE_MAX, type ClasseId, type Cle, type Stats } from './sorts'

export type Look = { corps: 0 | 1; peau: number; coiffe: number; cheveux: number; tenue: number }
export type Piece = { id: number; o: string; s: Stats }
export const CARAC = ['vie', 'savoir', 'terre', 'feu', 'eau', 'air'] as const
export type Carac = (typeof CARAC)[number]
export type Heros = {
  format: 1; n: number; nom: string; classe: ClasseId; look: Look
  niveau: number; xp: number; points: number; pointsSort: number; carac: Record<Carac, number>
  grades: Record<string, number>; barre: string[]
  pv: number; lunes: number; sac: Record<string, number>; pieces: Piece[]; porte: Record<string, number>; suite: number
  carte: string; case: number; phare: string; phares: string[]
  metiers: Partial<Record<MetierId, number>>
  quetes: Record<string, number[]>; finies: string[]; tues: Record<string, number>; vues: string[]
  /** Mode admin : caractéristiques ajoutées à la main. Sa présence marque le personnage, le serveur en vérifie le droit. */
  admin?: Stats
  /** Mode admin : toutes les attaques de la classe, sans attendre le niveau. */
  toutSort?: boolean
  /** Quête suivie par la boussole. */
  guide?: string
  /** Ce qu'on a répondu aux habitants : ils s'en souviennent. */
  reponses?: Record<string, number>
}
export const NIVEAU_MAX = 15
const XP = [0, 40, 90, 170, 280, 430, 620, 860, 1150, 1500, 1900, 2400, 3000, 3700, 4500]
export const xpPour = (n: number) => XP[n] ?? Infinity
export const POINTS_NIVEAU = 5

export function nouveau(nom: string, classe: ClasseId, look: Look): Heros {
  const c = CLASSE[classe]
  const h: Heros = {
    format: 1, n: 1, nom, classe, look, niveau: 1, xp: 0, points: 0, pointsSort: 0, carac: { vie: 0, savoir: 0, terre: 0, feu: 0, eau: 0, air: 0 },
    grades: {}, barre: c.sorts.filter((s) => s.niveau === 1).map((s) => s.id), pv: 0, lunes: 10, sac: { pain: 3 }, pieces: [], porte: {}, suite: 1,
    carte: 'village', case: CARTE.village.arrivee, phare: 'village', phares: ['village'], metiers: {}, quetes: {}, finies: [], tues: {}, vues: ['village'],
  }
  const arme = { cabosseur: 'maillet', plumette: 'arc_noisetier', sevine: 'baton_saule', tintemps: 'cloche_fele' }[classe]
  recevoir(h, arme, 1, { g: 1 })
  h.porte.arme = h.pieces[0].id
  h.pv = stats(h).vie!
  return h
}

/* ---------- Caractéristiques ---------- */
export const places = EMPLACEMENTS.flatMap((e) => Array.from({ length: e.n }, (_, i) => ({ cle: i ? `${e.id}${i + 1}` : e.id, ou: e.id, nom: e.nom })))
export const portees = (h: Heros) => places.map((p) => h.pieces.find((x) => x.id === h.porte[p.cle])).filter((x): x is Piece => !!x)
export function panoplies(h: Heros) {
  const n: Record<string, Set<string>> = {}
  for (const p of portees(h)) { const s = OBJET[p.o].panoplie; if (s) (n[s] ??= new Set()).add(p.o) }
  return Object.entries(n).map(([id, s]) => ({ id, nom: PANOPLIES[id].nom, n: s.size, bonus: s.size >= 2 ? PANOPLIES[id].paliers[Math.min(s.size, 4) - 2] : null }))
}
export function stats(h: Heros): Stats {
  const s: Stats = { vie: CLASSE[h.classe].vie + (h.niveau - 1) * 6 + h.carac.vie * 2, pa: 6, pm: 3, ini: 40, butin: 100, savoir: h.carac.savoir, terre: h.carac.terre, feu: h.carac.feu, eau: h.carac.eau, air: h.carac.air }
  const plus = (x: Stats) => { for (const [k, v] of Object.entries(x) as [Cle, number][]) s[k] = (s[k] ?? 0) + v }
  portees(h).forEach((p) => plus(p.s))
  panoplies(h).forEach((p) => p.bonus && plus(p.bonus))
  if (h.admin) plus(h.admin)
  // Chaque caractéristique donne aussi un petit avantage qui lui ressemble.
  s.tacle = (s.tacle ?? 0) + Math.floor((s.terre ?? 0) / 12)
  s.fuite = (s.fuite ?? 0) + Math.floor((s.air ?? 0) / 12)
  s.butin = (s.butin ?? 0) + Math.floor((s.eau ?? 0) / 4)
  s.ini = (s.ini ?? 0) + Math.floor(((s.feu ?? 0) + (s.air ?? 0)) / 3)
  s.vie = Math.max(1, s.vie ?? 1)
  s.pa = Math.min(h.admin ? 99 : 9, Math.max(0, s.pa ?? 0))
  s.pm = Math.min(h.admin ? 99 : 6, Math.max(0, s.pm ?? 0))
  return s
}
export function versCombat(h: Heros, joueur: number): Entree {
  const s = stats(h)
  return { camp: 0, nom: h.nom, modele: h.classe, heros: true, joueur, look: { ...h.look, porte: tenueDe(h) }, niveau: h.niveau, pv: Math.min(h.pv, s.vie!), pvMax: s.vie!, base: s, sorts: sortsConnus(h).map((x) => ({ id: x.id, g: h.grades[x.id] ?? 1 })) }
}
export const tenueDe = (h: Heros) => Object.fromEntries((['chapeau', 'cape', 'arme'] as const).map((e) => [e, h.pieces.find((p) => p.id === h.porte[e])?.o]))
export const sortsConnus = (h: Heros) => CLASSE[h.classe].sorts.filter((s) => s.niveau <= h.niveau || (h.admin && h.toutSort))

/* ---------- Progression ---------- */
export function gagnerXp(h: Heros, v: number): number {
  let montes = 0
  h.xp += v
  while (h.niveau < NIVEAU_MAX && h.xp >= xpPour(h.niveau)) { h.xp -= xpPour(h.niveau); monter(h); montes++ }
  if (h.niveau >= NIVEAU_MAX) h.xp = 0
  return montes
}
function monter(h: Heros) {
  h.niveau++
  h.points += POINTS_NIVEAU
  h.pointsSort++
  for (const s of CLASSE[h.classe].sorts) if (s.niveau === h.niveau && !h.barre.includes(s.id)) h.barre.push(s.id)
  h.pv = stats(h).vie!
}
/** Change le niveau à la main (mode admin) en remettant points et sorts à plat. */
export function fixerNiveau(h: Heros, n: number) {
  h.niveau = 1; h.xp = 0; h.points = 0; h.pointsSort = 0; h.grades = {}
  h.carac = { vie: 0, savoir: 0, terre: 0, feu: 0, eau: 0, air: 0 }
  h.barre = CLASSE[h.classe].sorts.filter((s) => s.niveau === 1).map((s) => s.id)
  while (h.niveau < Math.min(NIVEAU_MAX, n)) monter(h)
  h.pv = stats(h).vie!
}
export function ameliorer(h: Heros, sort: string): boolean {
  const g = h.grades[sort] ?? 1
  if (g >= GRADE_MAX || h.pointsSort < coutGrade(g)) return false
  h.pointsSort -= coutGrade(g)
  h.grades[sort] = g + 1
  return true
}
/** Rend tous les points de caractéristiques et de sorts. */
export function redistribuer(h: Heros) {
  h.points = (h.niveau - 1) * POINTS_NIVEAU
  h.pointsSort = h.niveau - 1
  h.carac = { vie: 0, savoir: 0, terre: 0, feu: 0, eau: 0, air: 0 }
  h.grades = {}
  h.pv = Math.min(h.pv, stats(h).vie!)
}

/* ---------- Sac ---------- */
export const combien = (h: Heros, o: string) => (OBJET[o].genre === 'equipement' ? h.pieces.filter((p) => p.o === o && !Object.values(h.porte).includes(p.id)).length : h.sac[o] ?? 0)
export function recevoir(h: Heros, o: string, n: number, s: Graine) {
  if (OBJET[o].genre !== 'equipement') { h.sac[o] = (h.sac[o] ?? 0) + n; return }
  for (let i = 0; i < n; i++) h.pieces.push({ id: h.suite++, o, s: Object.fromEntries(Object.entries(OBJET[o].jets!).map(([k, v]) => [k, entre(s, v as [number, number])])) })
}
export function retirer(h: Heros, o: string, n: number): boolean {
  if (combien(h, o) < n) return false
  if (OBJET[o].genre === 'equipement') {
    for (let i = 0; i < n; i++) h.pieces.splice(h.pieces.findIndex((p) => p.o === o && !Object.values(h.porte).includes(p.id)), 1)
  } else if (!(h.sac[o] -= n)) delete h.sac[o]
  return true
}
export function porter(h: Heros, id: number): string | null {
  const p = h.pieces.find((x) => x.id === id)
  if (!p) return 'Objet introuvable'
  const o = OBJET[p.o]
  if (o.niveau > h.niveau) return `Il faut être niveau ${o.niveau}`
  if (o.pour && o.pour !== h.classe) return `Réservé aux ${CLASSE[o.pour].nom}s`
  const pl = places.filter((x) => x.ou === (o.ou as Emplacement))
  const meme = pl.find((x) => h.pieces.find((y) => y.id === h.porte[x.cle])?.o === p.o)
  const la = meme ?? pl.find((x) => !h.porte[x.cle]) ?? pl[0]
  h.porte[la.cle] = id
  h.pv = Math.min(h.pv, stats(h).vie!)
  return null
}
export function enlever(h: Heros, cle: string) { delete h.porte[cle]; h.pv = Math.min(h.pv, stats(h).vie!) }
export const prixVente = (o: string) => Math.max(1, Math.floor(OBJET[o].prix * (OBJET[o].genre === 'equipement' ? 0.35 : 0.6)))

/* ---------- Métiers ---------- */
/** Niveau de métier : 10 niveaux, de plus en plus longs. */
export function niveauMetier(xp = 0) { let n = 1; while (n < 10 && xp >= 12 * n * (n + 1)) n++; return n }
export const seuilMetier = (n: number) => 12 * n * (n - 1)
export function apprendre(h: Heros, m: MetierId, xp: number): boolean {
  const avant = niveauMetier(h.metiers[m])
  h.metiers[m] = (h.metiers[m] ?? 0) + xp
  return niveauMetier(h.metiers[m]) > avant
}
