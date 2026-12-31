/**
 * Huis clos : le plan d'une enquête et ce qu'on peut en dire.
 * Une grille n × n, des zones séparées par des murs, un meuble au plus par case. Certaines cases n'existent pas (zone -1).
 */
export type Meuble = 'fauteuil' | 'tapis' | 'lit' | 'table' | 'etagere' | 'arbre' | 'buisson' | 'caisse' | 'tonneau' | 'rocher'
/** `dessus` : la façon de dire que quelqu'un occupe la case. Sans `dessus`, personne ne peut s'y tenir. Un lit prend deux cases, toutes deux occupables. */
export const MEUBLES: Record<Meuble, { un: string; de: string; dessus?: [il: string, elle: string] }> = {
  fauteuil: { un: 'un fauteuil', de: 'd’un fauteuil', dessus: ['assis dans un fauteuil', 'assise dans un fauteuil'] },
  tapis: { un: 'un tapis', de: 'd’un tapis', dessus: ['sur un tapis', 'sur un tapis'] },
  lit: { un: 'un lit', de: 'd’un lit', dessus: ['sur un lit', 'sur un lit'] },
  table: { un: 'une table', de: 'd’une table' },
  etagere: { un: 'une étagère', de: 'd’une étagère' },
  arbre: { un: 'un arbre', de: 'd’un arbre' },
  buisson: { un: 'un buisson', de: 'd’un buisson' },
  caisse: { un: 'une caisse', de: 'd’une caisse' },
  tonneau: { un: 'un tonneau', de: 'd’un tonneau' },
  rocher: { un: 'un rocher', de: 'd’un rocher' },
}
export const occupable = (m: Meuble | null) => !m || !!MEUBLES[m].dessus

export type Plan = { n: number; theme: string; zones: number[]; meubles: (Meuble | null)[]; /** Numéros des pièces du thème, dans l'ordre des zones. */ pieces: number[]; /** Portes : les deux cases de part et d'autre, la plus petite d'abord. */ portes: [number, number][] }

const DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const
export type Geo = {
  n: number; /** Cases où l'on peut se tenir. */ libres: number[]
  murs: boolean[][]; coin: boolean[]; mur: boolean[]; /** Devant une porte. */ porte: boolean[]; voisins: number[][]
}
const memo = new WeakMap<Plan, Geo>()
/** Ce qui se déduit du plan : murs (haut, droite, bas, gauche), coins, cases voisines de la même zone. */
export function geo(p: Plan): Geo {
  const deja = memo.get(p)
  if (deja) return deja
  const { n, zones } = p
  const g: Geo = { n, libres: [], murs: [], coin: [], mur: [], voisins: [], porte: zones.map((_, c) => p.portes.some((d) => d.includes(c))) }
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
