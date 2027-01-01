import { expect, test } from 'vitest'
import { agir, courant, creer, type Combat } from './combat'
import { fixerNiveau, nouveau, porter, recevoir, versCombat, xpPour } from './heros'
import { penser } from './ia'
import { CARTE } from './monde'
import { OBJETS } from './objets'
import { CLASSES, CLASSE, type ClasseId } from './sorts'

export function jouer(classe: ClasseId, niveau: number, qui: string[], g: number, carte = 'pre'): { c: Combat; n: number } {
  const h = nouveau('T', classe, { corps: 0, peau: 0, coiffe: 0, cheveux: 0, tenue: 0 })
  fixerNiveau(h, niveau)
  // Un équipement un peu en retard sur le niveau, comme en vrai.
  for (const o of OBJETS) if (o.genre === 'equipement' && o.niveau <= niveau - 1 && (!o.pour || o.pour === classe) && o.id !== 'pelle_royale') { recevoir(h, o.id, 1, { g }); porter(h, h.pieces[h.pieces.length - 1].id) }
  h.carac[CLASSE[classe].conseil as 'terre'] += Math.floor(h.points * 0.7); h.carac.vie += Math.ceil(h.points * 0.3)
  let p = h.pointsSort; const a = CLASSE[classe].sorts[0].id
  for (let gr = 1; gr < 5 && p >= gr; gr++) { p -= gr; h.grades[a] = gr + 1 }
  h.pv = 9999
  let c = creer(CARTE[carte].sol, [versCombat(h, 0)], qui, CARTE[carte].arrivee, g, true)
  c = agir(c, { t: 'pret', id: 1 })!.c
  let n = 0
  while (c.phase === 'jeu' && n++ < 1500) {
    const x = penser(c), r = agir(c, x)
    if (!r) throw new Error(`refusé : ${JSON.stringify(x)} par ${courant(c)!.modele}`)
    c = r.c
  }
  return { c, n }
}
const CAS: [number, string[], string][] = [
  [1, ['toupin'], 'pre'], [1, ['toupin', 'toupin'], 'pre'], [2, ['toupin', 'pollinette'], 'pre'], [3, ['epilou', 'toupin'], 'champs'], [4, ['epilou', 'radichef'], 'champs'], [5, ['gobulle', 'nenuflan'], 'mare'],
  [6, ['lumiole', 'souchard'], 'pins'], [7, ['souchard', 'lumiole'], 'mousse'], [8, ['cailloutin', 'cailloutin'], 'carriere'], [9, ['taupinot', 'ventrillon', 'cailloutin'], 'eboulis'], [10, ['cailloutin', 'taupinot', 'cailloutin'], 'terrier3'], [10, ['avalelune', 'taupinot'], 'terrier4'], [11, ['avalelune', 'taupinot'], 'terrier4'], [13, ['avalelune', 'taupinot'], 'terrier4'],
]
test('les combats se terminent, et un joueur moyen les gagne à son niveau', () => {
  const l: string[] = []
  for (const [niv, qui, carte] of CAS) for (const k of CLASSES) {
    let g = 0, tours = 0, pv = 0; const N = 8
    for (let i = 0; i < N; i++) { const { c } = jouer(k.id, niv, qui, i * 77 + 5, carte); expect(c.phase).toBe('fin'); if (c.gagnant === 0) { g++; pv += c.gens[0].pv / c.gens[0].pvMax } tours += c.tour }
    l.push(`${String(niv).padStart(2)} ${k.id.padEnd(10)} ${qui.join('+').padEnd(40)} ${g}/${N}  ${(tours / N).toFixed(1)} tours  ${g ? Math.round(pv / g * 100) : 0}% PV`)
    if (niv <= 9 && qui.length < 3) expect(g, l[l.length - 1]).toBeGreaterThanOrEqual(N / 2)
  }
  if (import.meta.env.VITE_VOIR) throw new Error('\n' + l.join('\n'))
  expect(xpPour(1)).toBe(40)
}, 120_000)
