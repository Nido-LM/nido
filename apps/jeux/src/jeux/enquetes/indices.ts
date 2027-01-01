import { PAR_NOM, type Genre } from './gens'
import { geo, MEUBLES, type Meuble, type Plan } from './plan'
import { PAR_THEME } from './themes'

/**
 * Les indices. `q` : de qui il parle ; `p` : l'autre personne citée. Chacun est vrai ou faux pour une disposition complète (`vrai`),
 * et peut être écarté avant la fin, quand plus aucune case ne le permet (`possible`).
 */
export type Indice = { q: number } & (
  | { t: 'zone'; z: number } | { t: 'ligne'; k: number } | { t: 'colonne'; k: number }
  | { t: 'sur'; m: Meuble } | { t: 'cote'; m: Meuble } | { t: 'pasCote'; m: Meuble } | { t: 'coin' } | { t: 'mur' } | { t: 'pasMur' } | { t: 'porte' }
  | { t: 'dir'; p: number; d: Dir } | { t: 'exact'; p: number; d: Axe; k: number } | { t: 'memeZone'; p: number } | { t: 'diag'; p: number }
  | { t: 'seul' } | { t: 'duo' } | { t: 'duoGenre'; g: Genre } | { t: 'duoAvec'; p: number } | { t: 'trio' } | { t: 'seulSur'; m: Meuble } | { t: 'seulCote'; m: Meuble } | { t: 'seulPorte' } | { t: 'avecSur'; m: Meuble }
  | { t: 'victime' }
)
type Axe = 'N' | 'S' | 'E' | 'O'
export type Dir = Axe | 'NE' | 'NO' | 'SE' | 'SO'
export type Enquete = {
  plan: Plan; gens: string[]; victime: number; indices: Indice[]; solution: number[]
  /** 0 débutant … 4 expert ; `effort` : note du raisonnement nécessaire. */
  niveau: number; effort: number
}

/** Écart de `a` vers `b` dans la direction d : positif si `a` est de ce côté de `b`. */
const ecart = (n: number, a: number, b: number, d: Axe) => {
  const y = ((a / n) | 0) - ((b / n) | 0), x = (a % n) - (b % n)
  return d === 'N' ? -y : d === 'S' ? y : d === 'E' ? x : -x
}

/** Indices qui ne dépendent que de la case de la personne. */
export function seulCase(plan: Plan, i: Indice, c: number): boolean {
  const g = geo(plan)
  switch (i.t) {
    case 'zone': return plan.zones[c] === i.z
    case 'ligne': return ((c / plan.n) | 0) === i.k
    case 'colonne': return c % plan.n === i.k
    case 'sur': case 'seulSur': return plan.meubles[c] === i.m
    case 'cote': case 'seulCote': return g.voisins[c].some((v) => plan.meubles[v] === i.m)
    case 'pasCote': return !g.voisins[c].some((v) => plan.meubles[v] === i.m)
    case 'coin': return g.coin[c]
    case 'mur': return g.mur[c]
    case 'pasMur': return !g.mur[c]
    case 'porte': case 'seulPorte': return g.porte[c]
    default: return true
  }
}
const deCase = new Set(['zone', 'ligne', 'colonne', 'sur', 'cote', 'pasCote', 'coin', 'mur', 'pasMur', 'porte'])
export const estDeCase = (i: Indice) => deCase.has(i.t)
/** « La seule personne dans un fauteuil, à côté d'une table… » : la case compte, et personne d'autre, pas même la victime, n'est dans ce cas. */
const uniques = new Set(['seulSur', 'seulCote', 'seulPorte'])
export const limiteCase = (i: Indice) => estDeCase(i) || uniques.has(i.t)

const paire = (n: number, i: Indice, a: number, b: number, zones: number[]): boolean => {
  if (a % n === b % n || ((a / n) | 0) === ((b / n) | 0)) return false
  switch (i.t) {
    case 'dir': return [...i.d].every((d) => ecart(n, a, b, d as Axe) > 0)
    case 'exact': return ecart(n, a, b, i.d) === i.k
    case 'memeZone': return zones[a] === zones[b]
    case 'diag': return Math.abs((a % n) - (b % n)) === Math.abs(((a / n) | 0) - ((b / n) | 0))
    default: return true
  }
}

/** Cases encore possibles pour chaque personne. */
export type Etat = number[][]

/** L'indice peut-il encore être vrai ? (Condition nécessaire ; exacte quand chacun n'a plus qu'une case.) */
export function possible(e: Pick<Enquete, 'plan' | 'gens'>, i: Indice, C: Etat): boolean {
  const { plan } = e, { n, zones, meubles } = plan, moi = C[i.q]
  if (estDeCase(i)) return moi.some((c) => seulCase(plan, i, c))
  if (i.t === 'dir' || i.t === 'exact' || i.t === 'memeZone' || i.t === 'diag') {
    const lui = C[i.p]
    return moi.some((a) => lui.some((b) => paire(n, i, a, b, zones)))
  }
  if (uniques.has(i.t)) return moi.some((c) => seulCase(plan, i, c)) && !C.some((l, q) => q !== i.q && l.every((c) => seulCase(plan, i, c)))
  // Le reste compte les gens d'une zone.
  const vues = new Set<number>()
  for (const c of moi) {
    const z = zones[c]
    if (vues.has(z)) continue
    vues.add(z)
    let fixes = 0, libres = 0, ok = false, mauvais = false
    for (let q = 0; q < C.length; q++) {
      if (q === i.q) continue
      let dedans = 0, bon = false
      for (const d of C[q]) if (zones[d] === z) { dedans++; if (i.t === 'avecSur' && meubles[d] === i.m) bon = true }
      if (!dedans) continue
      libres++
      const fixe = dedans === C[q].length
      if (fixe) fixes++
      if (i.t === 'duoGenre') { if (PAR_NOM[e.gens[q]].g === i.g) ok = true; else if (fixe) mauvais = true }
      else if (i.t === 'duoAvec') { if (q === i.p) ok = true; else if (fixe) mauvais = true }
      else if (bon) ok = true
    }
    if (mauvais) continue
    if (i.t === 'seul' ? fixes === 0
      : i.t === 'duo' || i.t === 'victime' ? fixes <= 1 && libres >= 1
        : i.t === 'trio' ? fixes <= 2 && libres >= 2
          : i.t === 'avecSur' ? ok
            : ok && fixes <= 1) return true
  }
  return false
}
export const vrai = (e: Pick<Enquete, 'plan' | 'gens'>, i: Indice, sol: number[]) => possible(e, i, sol.map((c) => [c]))

/* ---------- En français ---------- */
const RANGS = ['première', 'deuxième', 'troisième', 'quatrième', 'cinquième', 'sixième', 'septième', 'huitième', 'neuvième']
const NOMBRES = ['zéro', 'une', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit']
const COTE: Record<Dir, string> = { N: 'au nord', S: 'au sud', E: 'à l’est', O: 'à l’ouest', NE: 'au nord-est', NO: 'au nord-ouest', SE: 'au sud-est', SO: 'au sud-ouest' }
const rang = (k: number, n: number) => (k === n - 1 ? 'dernière' : RANGS[k])
export const de = (nom: string) => (/^[aeéèiouyhAEÉÈIOUYH]/.test(nom) ? `d’${nom}` : `de ${nom}`)
export const que = (nom: string) => (/^[aeéèiouyhAEÉÈIOUYH]/.test(nom) ? `qu’${nom}` : `que ${nom}`)
export const piece = (plan: Plan, z: number) => PAR_THEME[plan.theme].pieces[plan.pieces[z]]

/** L'indice en une phrase ; les mots entre * sont mis en valeur. */
export function phrase(e: Pick<Enquete, 'plan' | 'gens'>, i: Indice): string {
  const f = PAR_NOM[e.gens[i.q]].g === 'f'
  const Il = f ? 'Elle' : 'Il', ee = f ? 'e' : '', n = e.plan.n
  const lui = 'p' in i ? e.gens[i.p] : ''
  switch (i.t) {
    case 'zone': return `${Il} était *${piece(e.plan, i.z).dans}*.`
    case 'ligne': return `${Il} était dans la *${rang(i.k, n)} ligne*.`
    case 'colonne': return `${Il} était dans la *${rang(i.k, n)} colonne*.`
    case 'sur': return `${Il} était *${MEUBLES[i.m].dessus![f ? 1 : 0]}*.`
    case 'cote': return `${Il} était *à côté ${MEUBLES[i.m].de}*.`
    case 'pasCote': return `${Il} n’était *pas à côté ${MEUBLES[i.m].de}*.`
    case 'coin': return `${Il} était dans *un coin* de sa zone.`
    case 'mur': return `${Il} était *à côté d’un mur*.`
    case 'pasMur': return `${Il} n’était *pas à côté d’un mur*.`
    case 'porte': return `${Il} était *devant une porte*.`
    case 'dir': return `${Il} était *${COTE[i.d]}* ${de(lui)}.`
    case 'exact': return `${Il} était exactement *${NOMBRES[i.k]} ${i.d === 'N' || i.d === 'S' ? 'ligne' : 'colonne'}${i.k > 1 ? 's' : ''} ${COTE[i.d]}* ${de(lui)}.`
    case 'memeZone': return `${Il} était *avec ${lui}*.`
    case 'diag': return `${Il} était *à la diagonale* ${de(lui)}.`
    case 'seul': return `${Il} était *seul${ee}* dans sa zone.`
    case 'duo': return `${Il} était *seul${ee} avec quelqu’un* d’autre.`
    case 'duoGenre': return `${Il} était *seul${ee} avec ${i.g === 'f' ? 'une femme' : 'un homme'}*.`
    case 'duoAvec': return `${Il} était *seul${ee} avec ${lui}*.`
    case 'trio': return `Ils étaient *exactement trois* dans sa zone.`
    case 'seulSur': return `C’était la *seule personne ${MEUBLES[i.m].dessus![1]}*.`
    case 'seulCote': return `C’était la *seule personne à côté ${MEUBLES[i.m].de}*.`
    case 'seulPorte': return `C’était la *seule personne devant une porte*.`
    case 'avecSur': return `${Il} était *avec quelqu’un ${MEUBLES[i.m].dessus![0]}*.`
    case 'victime': return `La victime. ${Il} était *seul${ee} avec le meurtrier*.`
  }
}
