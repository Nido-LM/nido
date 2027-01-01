/**
 * La grille en losanges, vue de trois quarts : 14 colonnes, 28 rangs décalés d'une demi-case.
 * Chaque case a aussi des coordonnées (u, v) le long des deux diagonales : les distances et les lignes se calculent dessus.
 */
export const COLS = 14, RANGS = 28, CASES = COLS * RANGS
/** Largeur et hauteur d'une case à l'écran, avant mise à l'échelle. */
export const LC = 80, HC = 40
export const LARGEUR = COLS * LC + LC / 2, HAUTEUR = (RANGS + 1) * (HC / 2)

/** Nature d'une case. EAU et TROU arrêtent les pas mais pas le regard ; MUR arrête les deux. */
export const LIBRE = 0, EAU = 1, MUR = 2
export type Sol = 0 | 1 | 2

export const rang = (c: number) => Math.floor(c / COLS)
export const U: number[] = [], V: number[] = []
for (let c = 0; c < CASES; c++) {
  const r = rang(c), x = 2 * (c % COLS) + (r & 1)
  U.push((x + r) / 2)
  V.push((r - x) / 2)
}
export function caseUV(u: number, v: number): number {
  const r = u + v, x = u - v
  if (r < 0 || r >= RANGS || x < (r & 1) || x > 2 * (COLS - 1) + (r & 1)) return -1
  return r * COLS + (x - (r & 1)) / 2
}
/** Centre de la case à l'écran. */
export const px = (c: number) => (c % COLS) * LC + (rang(c) & 1 ? LC : LC / 2)
export const py = (c: number) => (rang(c) + 1) * (HC / 2)
export function caseEn(x: number, y: number): number {
  const a = (x - LC / 2) / (LC / 2), b = (y - HC / 2) / (HC / 2)
  return caseUV(Math.round((a + b) / 2), Math.round((b - a) / 2))
}
export const distance = (a: number, b: number) => Math.abs(U[a] - U[b]) + Math.abs(V[a] - V[b])

/** Directions : 0 bas-droite, 1 bas-gauche, 2 haut-gauche, 3 haut-droite. */
export type Dir = 0 | 1 | 2 | 3
export const DUV: [number, number][] = [[1, 0], [0, 1], [-1, 0], [0, -1]]
export const voisine = (c: number, d: number, n = 1) => caseUV(U[c] + DUV[d][0] * n, V[c] + DUV[d][1] * n)
export const VOISINES: number[][] = Array.from({ length: CASES }, (_, c) => [0, 1, 2, 3].map((d) => voisine(c, d)).filter((x) => x >= 0))
const DIAG = Array.from({ length: CASES }, (_, c) => ([[1, 1, 40], [-1, -1, 40], [1, -1, 72], [-1, 1, 72]] as const).map(([u, v, p]) => [caseUV(U[c] + u, V[c] + v), p] as const).filter(([x]) => x >= 0))
export function versDir(a: number, b: number): Dir {
  const du = U[b] - U[a], dv = V[b] - V[a]
  return Math.abs(du) >= Math.abs(dv) ? (du >= 0 ? 0 : 2) : dv >= 0 ? 1 : 3
}
/** b est-elle sur la même diagonale que a ? */
export const alignees = (a: number, b: number) => U[a] === U[b] || V[a] === V[b]

/**
 * Plus court chemin de a à b (sans a). `diag` : pas en biais permis (balade) ; en combat, quatre directions seulement.
 * Si b est inaccessible : null, ou avec `approche` le chemin vers la case atteinte la plus proche.
 */
export function chemin(a: number, b: number, libre: (c: number) => boolean, diag = false, approche = false): number[] | null {
  if (a === b) return []
  const cout = new Float64Array(CASES).fill(Infinity), de = new Int16Array(CASES).fill(-1), fait = new Uint8Array(CASES)
  cout[a] = 0
  const h = (c: number) => (diag ? Math.hypot(px(c) - px(b), py(c) - py(b)) * 0.95 : distance(c, b) * 45)
  const ouverts = [a]
  let mieux = a
  while (ouverts.length) {
    let k = 0
    for (let i = 1; i < ouverts.length; i++) if (cout[ouverts[i]] + h(ouverts[i]) < cout[ouverts[k]] + h(ouverts[k])) k = i
    const c = ouverts[k]
    ouverts[k] = ouverts[ouverts.length - 1]
    ouverts.pop()
    if (fait[c]) continue
    fait[c] = 1
    if (h(c) < h(mieux)) mieux = c
    if (c === b) break
    const essai = (n: number, p: number) => {
      if (fait[n] || !libre(n) || cout[c] + p >= cout[n]) return
      cout[n] = cout[c] + p
      de[n] = c
      ouverts.push(n)
    }
    for (const n of VOISINES[c]) essai(n, 45)
    if (diag) for (const [n, p] of DIAG[c]) {
      // Pas de raccourci entre deux obstacles qui se touchent.
      const m1 = caseUV(U[c], V[n]), m2 = caseUV(U[n], V[c])
      if ((m1 >= 0 && libre(m1)) || (m2 >= 0 && libre(m2))) essai(n, p)
    }
  }
  if (!fait[b] && (!approche || mieux === a)) return null
  const l: number[] = []
  for (let c = fait[b] ? b : mieux; c !== a; c = de[c]) l.push(c)
  return l.reverse()
}
/** Cases atteignables en `pas` pas, avec leur distance. */
export function portee(a: number, pas: number, libre: (c: number) => boolean): Map<number, number> {
  const vu = new Map([[a, 0]])
  let front = [a]
  for (let i = 1; i <= pas && front.length; i++) {
    const suite: number[] = []
    for (const c of front) for (const n of VOISINES[c]) if (!vu.has(n) && libre(n)) { vu.set(n, i); suite.push(n) }
    front = suite
  }
  return vu
}
/** Voit-on b depuis a ? `bouche` : la case arrête le regard. Passer pile entre deux coins reste permis. */
export function vue(a: number, b: number, bouche: (c: number) => boolean): boolean {
  let u = U[a], v = V[a]
  const nu = Math.abs(U[b] - u), nv = Math.abs(V[b] - v), su = Math.sign(U[b] - u), sv = Math.sign(V[b] - v)
  for (let iu = 0, iv = 0; iu < nu || iv < nv;) {
    const q = (1 + 2 * iu) * nv - (1 + 2 * iv) * nu
    if (q === 0) { u += su; v += sv; iu++; iv++ } else if (q < 0) { u += su; iu++ } else { v += sv; iv++ }
    const c = caseUV(u, v)
    if (c === b) return true
    if (c < 0 || bouche(c)) return false
  }
  return true
}
export type Zone = { f: 'croix' | 'cercle' | 'ligne' | 'front' | 'anneau'; n: number }
/** Cases touchées par un sort lancé de `de` sur `sur`. */
export function cases(z: Zone | undefined, de: number, sur: number): number[] {
  if (!z) return [sur]
  if (z.f === 'ligne' || z.f === 'front') {
    const d = versDir(de, sur), l = [sur]
    for (let i = 1; i <= z.n; i++) {
      if (z.f === 'ligne') l.push(voisine(sur, d, i))
      else l.push(voisine(sur, (d + 1) % 4, i), voisine(sur, (d + 3) % 4, i))
    }
    return l.filter((c) => c >= 0)
  }
  const l: number[] = []
  for (let u = -z.n; u <= z.n; u++) for (let v = -z.n; v <= z.n; v++) {
    const d = Math.abs(u) + Math.abs(v)
    if (d > z.n || (z.f === 'croix' && u && v) || (z.f === 'anneau' && d !== z.n)) continue
    const c = caseUV(U[sur] + u, V[sur] + v)
    if (c >= 0) l.push(c)
  }
  return l
}
