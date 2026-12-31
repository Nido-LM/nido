/**
 * Huis clos : le plan d'une enquête et ce qu'on peut en dire.
 * Une grille n × n, des zones séparées par des murs, un meuble au plus par case. Certaines cases n'existent pas (zone -1).
 */
export type Meuble =
  | 'table' | 'comptoir' | 'plante' | 'etagere' | 'tonneau' | 'caisse' | 'rocher' | 'arbre' | 'bassin' | 'cheminee' | 'statue' | 'piano' | 'fourneau'
  | 'chaise' | 'fauteuil' | 'lit' | 'tapis' | 'banc' | 'flaque'
/** `dessus` : la façon de dire que quelqu'un occupe la case. Sans `dessus`, personne ne peut s'y tenir. */
export const MEUBLES: Record<Meuble, { un: string; de: string; dessus?: [il: string, elle: string]; seul?: string }> = {
  table: { un: 'une table', de: 'd’une table' },
  comptoir: { un: 'un comptoir', de: 'd’un comptoir' },
  plante: { un: 'une plante', de: 'd’une plante' },
  etagere: { un: 'une étagère', de: 'd’une étagère' },
  tonneau: { un: 'un tonneau', de: 'd’un tonneau' },
  caisse: { un: 'une caisse', de: 'd’une caisse' },
  rocher: { un: 'un rocher', de: 'd’un rocher' },
  arbre: { un: 'un arbre', de: 'd’un arbre' },
  bassin: { un: 'un bassin', de: 'd’un bassin' },
  cheminee: { un: 'une cheminée', de: 'd’une cheminée' },
  statue: { un: 'une statue', de: 'd’une statue' },
  piano: { un: 'un piano', de: 'd’un piano' },
  fourneau: { un: 'un fourneau', de: 'd’un fourneau' },
  chaise: { un: 'une chaise', de: 'd’une chaise', dessus: ['assis sur une chaise', 'assise sur une chaise'], seul: 'assise sur une chaise' },
  fauteuil: { un: 'un fauteuil', de: 'd’un fauteuil', dessus: ['assis dans un fauteuil', 'assise dans un fauteuil'], seul: 'assise dans un fauteuil' },
  lit: { un: 'un lit', de: 'd’un lit', dessus: ['sur un lit', 'sur un lit'], seul: 'sur un lit' },
  tapis: { un: 'un tapis', de: 'd’un tapis', dessus: ['debout sur un tapis', 'debout sur un tapis'], seul: 'sur un tapis' },
  banc: { un: 'un banc', de: 'd’un banc', dessus: ['assis sur un banc', 'assise sur un banc'], seul: 'assise sur un banc' },
  flaque: { un: 'une flaque', de: 'd’une flaque', dessus: ['les pieds dans une flaque', 'les pieds dans une flaque'], seul: 'les pieds dans une flaque' },
}
export const occupable = (m: Meuble | null) => !m || !!MEUBLES[m].dessus

export type Plan = { n: number; theme: string; zones: number[]; meubles: (Meuble | null)[]; /** Numéros des pièces du thème, dans l'ordre des zones. */ pieces: number[] }

const DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const
export type Geo = {
  n: number; /** Cases où l'on peut se tenir. */ libres: number[]
  murs: boolean[][]; coin: boolean[]; mur: boolean[]; voisins: number[][]
}
const memo = new WeakMap<Plan, Geo>()
/** Ce qui se déduit du plan : murs (haut, droite, bas, gauche), coins, cases voisines de la même zone. */
export function geo(p: Plan): Geo {
  const deja = memo.get(p)
  if (deja) return deja
  const { n, zones } = p
  const g: Geo = { n, libres: [], murs: [], coin: [], mur: [], voisins: [] }
  for (let c = 0; c < n * n; c++) {
    const x = c % n, y = (c / n) | 0
    const murs: boolean[] = [], v: number[] = []
    for (const [dx, dy] of DIR) {
      const X = x + dx, Y = y + dy
      const d = X < 0 || Y < 0 || X >= n || Y >= n ? -1 : Y * n + X
      const m = d < 0 || zones[d] !== zones[c]
      murs.push(m)
      if (!m) v.push(d)
    }
    g.murs.push(murs)
    g.voisins.push(v)
    g.mur.push(murs.some(Boolean))
    g.coin.push(murs.some((m, i) => m && murs[(i + 1) % 4]))
    if (zones[c] >= 0 && occupable(p.meubles[c])) g.libres.push(c)
  }
  memo.set(p, g)
  return g
}
