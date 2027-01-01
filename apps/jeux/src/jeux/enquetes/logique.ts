import { possible, limiteCase, seulCase, type Enquete, type Etat, type Indice } from './indices'
import { geo } from './plan'

/** Pourquoi des cases tombent. `i` : numéros des indices en cause ; `et` : personnes en cause. */
export type Raison = { t: 'indice'; i: number } | { t: 'pose'; p: number } | { t: 'rang'; axe: 'ligne' | 'colonne'; k: number; p: number } | { t: 'paire'; axe: 'ligne' | 'colonne'; ps: number[] } | { t: 'essai'; fort: boolean; i: number | null }
export type Etape = { p: number; cases: number[]; r: Raison; /** Case trouvée, si l'étape suffit à placer la personne. */ trouve: number | null }

const L = (n: number, c: number) => (c / n) | 0
export const depart = (e: Enquete): Etat => {
  const { libres } = geo(e.plan)
  return e.gens.map((_, q) => libres.filter((c) => e.indices.every((i) => i.q !== q || !limiteCase(i) || seulCase(e.plan, i, c))))
}

/** Place p en c dans une copie : la ligne et la colonne se ferment pour les autres. */
const poser = (n: number, C: Etat, p: number, c: number): Etat => C.map((l, q) => (q === p ? [c] : l.filter((d) => d % n !== c % n && L(n, d) !== L(n, c))))

/** Première contradiction visible : un indice devenu impossible, une personne sans case, une ligne ou une colonne vide. -1 : pas d'indice en cause. */
function faille(e: Enquete, C: Etat): number | null {
  const n = e.plan.n
  if (C.some((l) => !l.length)) return -1
  let lig = 0, col = 0
  for (const l of C) for (const c of l) { lig |= 1 << L(n, c); col |= 1 << c % n }
  if (lig !== (1 << n) - 1 || col !== (1 << n) - 1) return -1
  for (let i = 0; i < e.indices.length; i++) if (!possible(e, e.indices[i], C)) return i
  return null
}

/** Déductions immédiates, comme au sudoku : une personne placée ferme sa ligne et sa colonne, etc. Renvoie une étape, ou null. */
function simple(e: Enquete, C: Etat): Etape | null {
  const n = e.plan.n
  const oter = (p: number, garder: (c: number) => boolean, r: Raison): Etape | null => {
    const hors = C[p].filter((c) => !garder(c))
    if (!hors.length) return null
    C[p] = C[p].filter(garder)
    return { p, cases: hors, r, trouve: C[p].length === 1 ? C[p][0] : null }
  }
  for (let p = 0; p < C.length; p++) if (C[p].length === 1) {
    const c = C[p][0]
    for (let q = 0; q < C.length; q++) if (q !== p) {
      const s = oter(q, (d) => d % n !== c % n && L(n, d) !== L(n, c), { t: 'pose', p })
      if (s) return s
    }
  }
  for (const axe of ['ligne', 'colonne'] as const) {
    const rg = (c: number) => (axe === 'ligne' ? L(n, c) : c % n)
    for (let k = 0; k < n; k++) {
      const qui = C.flatMap((l, p) => (l.some((c) => rg(c) === k) ? [p] : []))
      if (qui.length === 1) {
        const s = oter(qui[0], (c) => rg(c) === k, { t: 'rang', axe, k, p: qui[0] })
        if (s) return s
      }
    }
    // Une personne (ou deux) enfermée dans une (deux) lignes : personne d'autre n'y tient.
    const M = C.map((l) => l.reduce((m, c) => m | (1 << rg(c)), 0))
    const bits = (m: number) => { let b = 0; for (; m; m &= m - 1) b++; return b }
    for (let a = 0; a < C.length; a++) for (let b = a; b < C.length; b++) {
      const m = M[a] | M[b]
      if (bits(m) !== (a === b ? 1 : 2) || C[a].length === 1) continue
      for (let q = 0; q < C.length; q++) if (q !== a && q !== b) {
        const s = oter(q, (c) => !(m & (1 << rg(c))), { t: 'paire', axe, ps: a === b ? [a] : [a, b] })
        if (s) return s
      }
    }
  }
  return null
}

export type Bilan = { fini: boolean; C: Etat; etapes: Etape[]; effort: number; forts: number }
/**
 * Résout comme une personne : déductions immédiates, puis « si Rose était ici, tel indice serait faux », puis le même essai poussé plus loin.
 * Toutes les déductions sont sûres : si `fini`, la solution est unique. `arret` : s'arrêter à la première personne trouvée.
 */
export function raisonner(e: Enquete, C0: Etat = depart(e), fortMax = 2, arret?: (s: Etape) => boolean): Bilan {
  const C = C0.map((l) => [...l]), n = e.plan.n
  const etapes: Etape[] = []
  let effort = 0, forts = 0
  const noter = (s: Etape) => { etapes.push(s); return !!arret?.(s) }
  boucle: for (;;) {
    for (let s; (s = simple(e, C)); ) { effort += s.r.t === 'paire' ? 0.6 : 0.1; if (noter(s)) break boucle }
    if (C.every((l) => l.length === 1) || C.some((l) => !l.length)) break
    let avance = false
    for (const fort of [false, true]) {
      if (fort && forts >= fortMax * n) break
      for (let p = 0; p < C.length; p++) {
        if (C[p].length < 2) continue
        const morts: number[] = []
        let cause: number | null = null
        for (const c of C[p]) {
          const K = poser(n, C, p, c)
          let f = faille(e, K)
          if (f === null && fort) { while (f === null && simple(e, K)) f = faille(e, K) }
          if (f !== null) { morts.push(c); if (cause === null || cause < 0) cause = f }
        }
        if (!morts.length) continue
        C[p] = C[p].filter((c) => !morts.includes(c))
        effort += fort ? 3 : 0.7
        if (fort) forts++
        avance = true
        if (noter({ p, cases: morts, r: { t: 'essai', fort, i: cause !== null && cause >= 0 ? cause : null }, trouve: C[p].length === 1 ? C[p][0] : null })) break boucle
        if (fort) break
      }
      if (avance) break
    }
    if (!avance) break
  }
  return { fini: C.every((l) => l.length === 1), C, etapes, effort: Math.round(effort * 10) / 10, forts }
}

/** Cherche une solution différente de `connue` (ou n'importe laquelle), par essais complets. Indépendant du raisonnement ci-dessus. */
export function autreSolution(e: Enquete, connue: number[] | null, melange?: (l: number[]) => number[], budget = { n: 40000 }): number[] | null | 'trop long' {
  const n = e.plan.n
  const suivre = (C: Etat): number[] | null | 'trop long' => {
    if (budget.n-- <= 0) return 'trop long'
    if (faille(e, C) !== null) return null
    let p = -1
    for (let q = 0; q < C.length; q++) if (C[q].length > 1 && (p < 0 || C[q].length < C[p].length)) p = q
    if (p < 0) {
      const s = C.map((l) => l[0])
      if (new Set(s.map((c) => c % n)).size < n || new Set(s.map((c) => L(n, c))).size < n) return null
      return connue && s.every((c, i) => c === connue[i]) ? null : s
    }
    for (const c of melange ? melange(C[p]) : C[p]) {
      const r = suivre(poser(n, C, p, c))
      if (r) return r
    }
    return null
  }
  return suivre(depart(e))
}
/**
 * La façon la plus simple de chercher : placer qui n'a plus qu'une case, barrer sa ligne et sa colonne, relire les indices qui parlent de lui.
 * Dit si cela suffit pour tout placer, et combien de cases chaque suspect a au départ.
 */
export function direct(e: Enquete): { fini: boolean; cases: number[] } {
  const n = e.plan.n, { libres } = geo(e.plan)
  const poses: (number | null)[] = e.gens.map(() => null)
  const cases = (q: number) => libres.filter((c) => !poses.some((d) => d !== null && (d % n === c % n || L(n, d) === L(n, c)))
    && e.indices.every((i) => i.q !== q || ('p' in i ? poses[i.p] === null || i.t === 'duoAvec' || possible(e, i, e.gens.map((_, k) => (k === q ? [c] : k === i.p ? [poses[i.p]!] : libres))) : !limiteCase(i) || seulCase(e.plan, i, c))))
  const debut = e.gens.map((_, q) => cases(q).length)
  for (let avance = true; avance; ) {
    avance = false
    for (let q = 0; q < e.gens.length; q++) if (poses[q] === null) { const l = cases(q); if (l.length === 1) { poses[q] = l[0]; avance = true } }
  }
  return { fini: poses.every((c) => c !== null), cases: debut }
}
export const indicesDe = (e: Enquete, q: number): Indice[] => e.indices.filter((i) => i.q === q)
/** Qui était seul avec la victime. */
export const coupable = (e: Enquete) => e.solution.findIndex((c, q) => q !== e.victime && e.plan.zones[c] === e.plan.zones[e.solution[e.victime]])
