import { coupable, depart, indicesDe, raisonner } from './logique'
import { vrai, type Enquete, type Indice } from './indices'
import { geo } from './plan'
import type { Recit } from './recit'

/** Une enquête en cours, telle qu'elle est gardée sur l'appareil. */
export type Partie = {
  /** Version des règles : une partie d'une version précédente n'est pas reprise. */ v: number
  id: string; e: Enquete; recit: Recit
  poses: (number | null)[]; notes: Record<number, number[]>; croix: number[]
  temps: number; aides: number; fautes: number; etoiles: number | null; maj: number
}
export const VERSION = 2
export type Outil = 'placer' | 'noter' | 'croix'
export const nouvelle = (id: string, e: Enquete, recit: Recit): Partie => ({ v: VERSION, id, e, recit, poses: e.gens.map(() => null), notes: {}, croix: [], temps: 0, aides: 0, fautes: 0, etoiles: null, maj: Date.now() })

/** Cases fermées par les personnes déjà placées (même ligne ou même colonne). */
export function fermees(p: Partie): Set<number> {
  const n = p.e.plan.n, f = new Set<number>()
  for (const c of p.poses) if (c !== null) for (let k = 0; k < n; k++) { f.add(((c / n) | 0) * n + k); f.add(k * n + (c % n)) }
  for (const c of p.poses) if (c !== null) f.delete(c)
  return f
}
export function placer(p: Partie, q: number, c: number): Partie {
  if (!geo(p.e.plan).libres.includes(c)) return p
  const la = p.poses.indexOf(c)
  if (la >= 0 && la !== q) return p
  const poses = [...p.poses]
  poses[q] = la === q ? null : c
  return { ...p, poses, croix: p.croix.filter((d) => d !== c) }
}
export function noter(p: Partie, q: number, c: number): Partie {
  if (!geo(p.e.plan).libres.includes(c) || p.poses.includes(c)) return p
  const l = p.notes[c] ?? []
  const notes = { ...p.notes, [c]: l.includes(q) ? l.filter((x) => x !== q) : [...l, q].sort((a, b) => a - b) }
  if (!notes[c].length) delete notes[c]
  return { ...p, notes, croix: p.croix.filter((d) => d !== c) }
}
export function croiser(p: Partie, c: number, oui: boolean): Partie {
  if (!geo(p.e.plan).libres.includes(c) || p.poses.includes(c) || p.croix.includes(c) === oui) return p
  return { ...p, croix: oui ? [...p.croix, c] : p.croix.filter((d) => d !== c) }
}
export const complet = (p: Partie) => p.poses.every((c) => c !== null)
/** Deux personnes sur une même ligne ou colonne. */
export function chocs(p: Partie): number[] {
  const n = p.e.plan.n
  return p.poses.flatMap((c, q) => (c !== null && p.poses.some((d, r) => r !== q && d !== null && (d % n === c % n || ((d / n) | 0) === ((c / n) | 0))) ? [q] : []))
}

export type Verdict = { t: 'chocs'; qui: number[] } | { t: 'indices'; faux: Indice[] } | { t: 'innocent' } | { t: 'gagne'; etoiles: number }
export function accuser(p: Partie, q: number): { p: Partie; v: Verdict } {
  const rate = (v: Verdict) => ({ p: { ...p, fautes: p.fautes + 1 }, v })
  const c = chocs(p)
  if (c.length) return rate({ t: 'chocs', qui: c })
  const sol = p.poses as number[]
  const faux = p.e.indices.filter((i) => !vrai(p.e, i, sol))
  if (faux.length) return rate({ t: 'indices', faux })
  if (q !== coupable(p.e)) return rate({ t: 'innocent' })
  const k = p.aides + p.fautes
  const etoiles = k === 0 ? 3 : k <= 2 ? 2 : 1
  return { p: { ...p, etoiles }, v: { t: 'gagne', etoiles } }
}

export type Aide = { t: 'erreur'; q: number } | { t: 'suite'; q: number; case: number; indices: Indice[] } | null
/** Le prochain pas logique depuis ce qui est déjà bien placé, avec les indices qui y mènent. */
export function aide(p: Partie): Aide {
  const { e } = p
  const faux = p.poses.findIndex((c, q) => c !== null && c !== e.solution[q])
  if (faux >= 0) return { t: 'erreur', q: faux }
  if (complet(p)) return null
  const C = depart(e).map((l, q) => (p.poses[q] !== null ? [p.poses[q]!] : l))
  const deja = C.findIndex((l, q) => l.length === 1 && p.poses[q] === null)
  if (deja >= 0) return { t: 'suite', q: deja, case: C[deja][0], indices: indicesDe(e, deja) }
  const b = raisonner(e, C, 9, (s) => s.trouve !== null)
  const s = b.etapes.at(-1)
  if (!s || s.trouve === null) return null
  // Les indices utiles : ceux qui parlent de cette personne, et ceux qui ont fait tomber une de ses cases.
  const n = new Set<Indice>(indicesDe(e, s.p))
  for (const x of b.etapes) if (x.p === s.p && x.r.t === 'essai' && x.r.i !== null) n.add(e.indices[x.r.i])
  return { t: 'suite', q: s.p, case: s.trouve, indices: [...n].slice(0, 4) }
}
