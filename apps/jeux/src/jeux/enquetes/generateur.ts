import { alea, type Alea } from '../../noyau/alea'
import { GENS, lettre, PAR_NOM } from './gens'
import { vrai, type Dir, type Enquete, type Indice } from './indices'
import { autreSolution, direct, raisonner } from './logique'
import { NIVEAUX } from './niveaux'
import { geo, occupable, type Meuble, type Plan } from './plan'
import { PAR_THEME, THEMES } from './themes'

/** Un plan tiré au sort : la grille est coupée en pièces, puis meublée. */
export function nouveauPlan(n: number, theme: string, h: Alea): Plan | null {
  const zones = new Array<number>(n * n).fill(0)
  // Quelques cases en moins dans un coin, pour que tous les bâtiments ne soient pas carrés.
  type R = [x: number, y: number, l: number, h: number]
  let pieces: R[] = [[0, 0, n, n]]
  const vise = n <= 5 ? 3 : n === 6 ? 4 : n === 7 ? 4 + h.entier(2) : n === 8 ? 5 + h.entier(2) : 6 + h.entier(2)
  while (pieces.length < vise) {
    pieces.sort((a, b) => b[2] * b[3] - a[2] * a[3])
    const coupables = pieces.flatMap(([, , l, H], i) => (l >= 4 || H >= 4 ? [i] : []))
    if (!coupables.length) break
    const [x, y, l, H] = pieces.splice(h.n() < 0.75 ? coupables[0] : coupables[coupables.length - 1], 1)[0]
    const vert = l > H || (l === H && h.n() < 0.5)
    const k = 2 + h.entier((vert ? l : H) - 3)
    pieces.push(...((vert ? [[x, y, k, H], [x + k, y, l - k, H]] : [[x, y, l, k], [x, y + k, l, H - k]]) as R[]))
  }
  pieces = pieces.sort((a, b) => a[1] - b[1] || a[0] - b[0])
  pieces.forEach(([x, y, l, H], z) => { for (let j = y; j < y + H; j++) for (let i = x; i < x + l; i++) zones[j * n + i] = z })
  const taille = (z: number) => zones.filter((v) => v === z).length
  const relie = (z: number) => {
    const l = zones.flatMap((v, c) => (v === z ? [c] : []))
    const vus = new Set([l[0]]), file = [l[0]]
    while (file.length) { const c = file.pop()!; for (const d of [c - n, c + n, c % n ? c - 1 : -1, c % n < n - 1 ? c + 1 : -1]) if (zones[d] === z && !vus.has(d)) { vus.add(d); file.push(d) } }
    return vus.size === l.length
  }
  // Les pièces mordent un peu l'une sur l'autre.
  for (let k = 0; k < n; k++) {
    const c = h.entier(n * n), v = h.choix([c - n, c + n, c % n ? c - 1 : -1, c % n < n - 1 ? c + 1 : -1].filter((d) => d >= 0 && d < n * n))
    const a = zones[c], b = zones[v]
    if (a === b || taille(a) <= 5) continue
    // On déplace un segment de deux cases, pour éviter les dents de scie.
    const pas = Math.abs(c - v) === n ? 1 : n
    const d = c + pas
    if (d >= n * n || (pas === 1 && d % n === 0) || zones[d] !== a || zones[d + (v - c)] !== b) continue
    zones[c] = zones[d] = b
    if (!relie(a)) zones[c] = zones[d] = a
  }
  if (n >= 7 && h.n() < 0.7) for (const coin of h.melange([0, n - 1, n * (n - 1), n * n - 1]).slice(0, 1 + h.entier(2))) {
    const sx = coin % n ? -1 : 1, sy = coin < n ? n : -n
    const l = h.choix([[0, sx], [0, sy], [0, sx, sy, sx + sy], [0, sx, 2 * sx]]).map((d) => coin + d)
    const z = zones[coin]
    if (l.some((c) => zones[c] !== z) || taille(z) - l.length < 5) continue
    l.forEach((c) => { zones[c] = -1 })
    if (!relie(z)) l.forEach((c) => { zones[c] = z })
  }
  const nb = pieces.length
  const T = PAR_THEME[theme]
  const plan: Plan = { n, theme, zones, meubles: new Array(n * n).fill(null), pieces: h.melange(T.pieces.map((_, i) => i)).slice(0, nb), portes: [] }
  const g = geo({ ...plan, meubles: [...plan.meubles] })
  for (let z = 0; z < nb; z++) {
    const cases = h.melange(zones.flatMap((v, c) => (v === z ? [c] : [])))
    const choix = h.melange(T.pieces[plan.pieces[z]].meubles)
    let bloques = 0
    for (const m of choix.slice(0, Math.max(1, Math.round(cases.length * (0.36 + h.n() * 0.16))))) {
      if (!occupable(m) && bloques >= cases.length * 0.34) continue
      const vides = cases.filter((c) => !plan.meubles[c])
      const pres = (c: number, x: Meuble) => g.voisins[c].some((v) => plan.meubles[v] === x)
      if (m === 'lit') {
        // Un lit prend deux cases et ne touche pas un autre lit : on les confondrait.
        const paires = vides.flatMap((c) => g.voisins[c].filter((v) => v > c && !plan.meubles[v] && !pres(c, 'lit') && !pres(v, 'lit')).map((v) => [c, v]))
        const contre = paires.filter((p) => g.mur[p[0]])
        const p = (contre.length ? contre : paires)[0]
        if (p) p.forEach((c) => { plan.meubles[c] = m })
        continue
      }
      if (!vides.length) break
      // Les tables s'allongent, les fauteuils s'approchent d'une table, les étagères se rangent contre un mur.
      const l = m === 'table' ? vides.filter((c) => pres(c, 'table')) : m === 'fauteuil' ? vides.filter((c) => pres(c, 'table')) : m === 'etagere' ? vides.filter((c) => g.mur[c]) : []
      plan.meubles[(l.length ? l : vides)[0]] = m
      if (!occupable(m)) bloques++
    }
  }
  // Des portes : assez pour aller partout, et parfois une de plus. Jamais devant un meuble qui bloque.
  const lien = zones.map((_, z) => z) // zones déjà reliées entre elles
  for (const [c, d] of h.melange(zones.flatMap((z, c) => [c % n < n - 1 ? c + 1 : -1, c + n].filter((d) => d >= 0 && d < n * n && z >= 0 && zones[d] >= 0 && zones[d] !== z).map((d) => [c, d] as [number, number])))) {
    const [a, b] = [zones[c], zones[d]]
    if (!occupable(plan.meubles[c]) || !occupable(plan.meubles[d]) || plan.portes.some((p) => p.includes(c) || p.includes(d))) continue
    const neuf = lien[a] !== lien[b]
    if (!neuf && (h.n() > 0.12 || plan.portes.some(([x, y]) => (zones[x] === a && zones[y] === b) || (zones[x] === b && zones[y] === a)))) continue
    plan.portes.push([c, d])
    const v = lien[b]
    for (let z = 0; z < nb; z++) if (lien[z] === v) lien[z] = lien[a]
  }
  if (new Set(lien.slice(0, nb)).size > 1) return null
  plan.portes.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  // Il faut de la place dans chaque ligne, chaque colonne et chaque pièce.
  const fin: Plan = { ...plan }
  const libres = geo(fin).libres
  for (let k = 0; k < n; k++) if (libres.filter((c) => ((c / n) | 0) === k).length < 3 || libres.filter((c) => c % n === k).length < 3) return null
  for (let z = 0; z < nb; z++) if (libres.filter((c) => zones[c] === z).length < 3) return null
  return fin
}

/** Une personne par ligne et par colonne, et la victime seule avec quelqu'un. */
function disposer(plan: Plan, h: Alea): { sol: number[]; victime: number } | null {
  const n = plan.n, { libres } = geo(plan)
  for (let essai = 0; essai < 60; essai++) {
    const cols = h.melange([...Array(n).keys()])
    const sol = cols.map((x, y) => y * n + x)
    if (sol.some((c) => !libres.includes(c))) continue
    const par = new Map<number, number[]>()
    sol.forEach((c, q) => par.set(plan.zones[c], [...(par.get(plan.zones[c]) ?? []), q]))
    const duos = [...par.values()].filter((l) => l.length === 2)
    if (!duos.length) continue
    return { sol, victime: h.choix(h.choix(duos)) }
  }
  return null
}

/** Tous les indices vrais au sujet de q, avec une note : plus elle est haute, plus l'indice est volontiers choisi. */
function vrais(e: Enquete, q: number, niveau: number): { i: Indice; poids: number }[] {
  const { plan, solution: sol, victime } = e, n = plan.n, c = sol[q], g = geo(plan)
  const l: { i: Indice; poids: number }[] = []
  const dur = niveau / 4
  const ajoute = (poids: number, i: Indice) => { if (poids > 0) l.push({ i, poids }) }
  const y = (c / n) | 0, x = c % n, m = plan.meubles[c]
  ajoute(3 - 2.2 * dur, { q, t: 'zone', z: plan.zones[c] })
  ajoute(1 - 0.6 * dur, { q, t: 'ligne', k: y })
  ajoute(1 - 0.6 * dur, { q, t: 'colonne', k: x })
  if (m) { ajoute(3, { q, t: 'sur', m }); ajoute(3, { q, t: 'seulSur', m }) }
  ajoute(2, { q, t: 'porte' }); ajoute(1.4, { q, t: 'seulPorte' })
  const autour = new Set(g.voisins[c].map((v) => plan.meubles[v]).filter((v): v is Meuble => !!v))
  for (const k of autour) { ajoute(2.4, { q, t: 'cote', m: k }); ajoute(1.8, { q, t: 'seulCote', m: k }) }
  for (const k of new Set(plan.meubles)) if (k && plan.meubles.filter((v) => v === k).length >= 3) ajoute(0.7, { q, t: 'pasCote', m: k })
  ajoute(1.4, { q, t: 'coin' }); ajoute(0.3, { q, t: 'mur' }); ajoute(2, { q, t: 'pasMur' })
  for (let p = 0; p < n; p++) if (p !== q) {
    const X = sol[p] % n, Y = (sol[p] / n) | 0
    for (const [d, k] of [['N', Y - y], ['S', y - Y], ['E', x - X], ['O', X - x]] as ['N' | 'S' | 'E' | 'O', number][]) if (k > 0) {
      ajoute((1 + dur) * (k > 1 ? 1 : 0.6), { q, t: 'dir', p, d })
      ajoute(0.9, { q, t: 'exact', p, d, k })
    }
    ajoute(1 + dur, { q, t: 'dir', p, d: `${y < Y ? 'N' : 'S'}${x > X ? 'E' : 'O'}` as Dir })
    ajoute(0.8, { q, t: 'diag', p })
    // Citer la victime dans ces deux-là donnerait le coupable.
    if (p !== victime && q !== victime) { ajoute(1.2, { q, t: 'memeZone', p }); ajoute(0.8, { q, t: 'duoAvec', p }) }
  }
  ajoute(2, { q, t: 'seul' }); ajoute(1 + dur, { q, t: 'duo' }); ajoute(0.8 + dur, { q, t: 'duoGenre', g: 'f' }); ajoute(0.8 + dur, { q, t: 'duoGenre', g: 'h' }); ajoute(1 + dur, { q, t: 'trio' })
  for (const k of new Set(plan.meubles)) if (k && occupable(k)) ajoute(1 + dur, { q, t: 'avecSur', m: k })
  const { types } = NIVEAUX[niveau]
  return l.filter(({ i }) => (!types || types.includes(i.t)) && vrai(e, i, sol))
}

const cle = (i: Indice) => JSON.stringify(i)
/** Deux indices sur la même personne ne doivent pas dire la même chose. */
const FAMILLE: Partial<Record<Indice['t'], string>> = { sur: 'case', seulSur: 'case', porte: 'porte', seulPorte: 'porte', seulCote: 'cote', mur: 'mur', coin: 'mur', pasMur: 'mur', seul: 'gens', duo: 'gens', duoGenre: 'gens', duoAvec: 'gens', trio: 'gens', avecSur: 'gens', memeZone: 'gens', cote: 'cote', pasCote: 'cote', ligne: 'rang', colonne: 'rang', zone: 'zone' }
const famille = (i: Indice) => FAMILLE[i.t] ?? i.t

function tenter(graine: number, niveau: number, theme?: string): Enquete | null {
  const h = alea(graine), N = NIVEAUX[niveau]
  const plan = nouveauPlan(N.n, theme ?? h.choix(THEMES).id, h)
  if (!plan) return null
  const d = disposer(plan, h)
  if (!d) return null
  // Des prénoms aux initiales toutes différentes : on note les suspects par leur lettre.
  const gens: string[] = []
  for (const p of h.melange(GENS)) if (gens.length < N.n && !gens.some((g) => lettre(g) === lettre(p.nom))) gens.push(p.nom)
  if (gens.length < N.n || Math.abs(gens.filter((g) => PAR_NOM[g].g === 'f').length - N.n / 2) > N.n / 4) return null
  gens.sort((a, b) => a.localeCompare(b, 'fr'))
  const place = h.melange(gens.map((_, i) => i)) // place[personne] = rang dans d.sol
  const e: Enquete = { plan, gens, victime: place.indexOf(d.victime), solution: place.map((k) => d.sol[k]), indices: [], niveau, effort: 0 }
  const V: Indice = { q: e.victime, t: 'victime' }
  const catalogue = gens.map((_, q) => (q === e.victime ? [] : vrais(e, q, niveau)))
  const garde: Indice[][] = gens.map(() => [])
  const emplois = new Map<string, number>()
  const tirer = (l: { i: Indice; poids: number }[]) => {
    const nb = new Map<string, number>() // un type d'indice qui se décline beaucoup n'a pas plus de chances pour autant
    for (const x of l) nb.set(x.i.t, (nb.get(x.i.t) ?? 0) + 1)
    const pese = l.map((x) => x.poids / nb.get(x.i.t)! ** 0.8 / (1 + 1.6 * (emplois.get(x.i.t) ?? 0)))
    let r = h.n() * pese.reduce((a, b) => a + b, 0)
    return l[Math.max(0, pese.findIndex((w) => (r -= w) <= 0))]
  }
  const prendre = (i: Indice) => { garde[i.q].push(i); emplois.set(i.t, (emplois.get(i.t) ?? 0) + 1) }
  // Un indice vague ne vient jamais seul, et on limite les indices qui parlent des autres.
  const vague = (i: Indice) => !!N.vagues?.includes(i.t)
  const lies = () => garde.filter((l) => l.some((i) => 'p' in i)).length
  const admis = (i: Indice) => (!vague(i) || garde[i.q].some((j) => !vague(j))) && (!('p' in i) || garde[i.q].some((j) => 'p' in j) || lies() < Math.round(N.liens * (gens.length - 1)))
  const SITUE = new Set<Indice['t']>(['zone', 'ligne', 'colonne'])
  for (const q of h.melange(gens.map((_, k) => k))) {
    if (q === e.victime) continue
    // En débutant, chacun sait au moins sa zone, sa ligne ou sa colonne, puis un détail.
    const l = catalogue[q].filter(({ i }) => admis(i) && (niveau > 0 || SITUE.has(i.t)))
    if (!l.length) return null
    prendre(tirer(l).i)
    const detail = niveau > 0 ? [] : catalogue[q].filter(({ i }) => !SITUE.has(i.t))
    if (detail.length) prendre(tirer(detail).i)
  }
  const assembler = () => { e.indices = [...garde.flat(), V] }
  // Tant qu'une autre disposition est possible, on ajoute un indice qui la contredit.
  for (let tour = 0; ; tour++) {
    assembler()
    const autre = autreSolution(e, e.solution, h.melange)
    if (autre === null) break
    if (autre === 'trop long' || tour > 40) return null
    const utiles = catalogue.flat().filter(({ i }) => garde[i.q].length < 2 && admis(i) && !garde[i.q].some((j) => famille(j) === famille(i)) && !vrai(e, i, autre))
    if (!utiles.length) {
      // Plus de place : on remplace un indice par un autre qui contredit cette disposition.
      const rempl = catalogue.flat().filter(({ i }) => !garde[i.q].some((j) => cle(j) === cle(i)) && !vague(i) && admis(i) && !vrai(e, i, autre))
      if (!rempl.length) return null
      const { i } = tirer(rempl)
      garde[i.q] = []
      prendre(i)
    } else prendre(tirer(utiles).i)
  }
  // Puis on retire ce qui ne sert à rien, sauf aux deux premiers niveaux, où un indice de trop aide à démarrer.
  if (!N.direct) for (const i of h.melange(garde.flat())) {
    if (garde[i.q].length < 2 || garde[i.q].every((j) => j === i || vague(j))) continue
    garde[i.q] = garde[i.q].filter((j) => j !== i)
    assembler()
    if (autreSolution(e, e.solution) !== null) garde[i.q].push(i)
  }
  assembler()
  // L'indice qui situe se lit en premier.
  e.indices = [...garde.flatMap((l) => [...l].sort((a, b) => +SITUE.has(b.t) - +SITUE.has(a.t))), V]
  if (niveau === 0 && garde.some((l, q) => q !== e.victime && !l.some((i) => SITUE.has(i.t)))) return null
  const s = direct(e), suspects = s.cases.filter((_, q) => q !== e.victime)
  if ((N.direct && !s.fini) || suspects.filter((k) => k === 1).length < N.surs || Math.max(...suspects) > (N.large ?? 99)) return null
  const b = raisonner(e)
  if (b.etapes.filter((x) => x.r.t === 'essai').length > N.essais) return null
  if (!b.fini || b.forts > N.forts || b.effort < N.effort[0] || b.effort > N.effort[1]) return null
  e.effort = b.effort
  return e
}

/** Une enquête neuve, à solution unique. La même graine donne la même enquête sur tous les appareils. */
export function nouvelleEnquete(graine: number, niveau: number, theme?: string): Enquete {
  const h = alea(graine)
  for (let k = 0; k < 4000; k++) {
    const e = tenter(h.entier(2 ** 31), niveau, theme)
    if (e) return e
  }
  throw new Error('Aucune enquête trouvée')
}
