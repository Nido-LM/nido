import { expect, test } from 'vitest'
import { etape, versCarte } from './guide'
import { agir, courant, creer } from './combat'
import { LIBRE, VOISINES } from './grille'
import { nouveau, recevoir, versCombat } from './heros'
import { penser } from './ia'
import { CARTE, voisineDe } from './monde'
import { cible, QUETES } from './quetes'

const heros = () => nouveau('Bram', 'cabosseur', { corps: 0, peau: 0, coiffe: 0, cheveux: 0, tenue: 0 })

test('la boussole sait où aller, à chaque étape de chaque quête', () => {
  for (const q of QUETES) for (let i = 0; i <= q.buts.length; i++) {
    const h = heros()
    // Les étapes d'avant sont faites, les autres non.
    h.quetes[q.id] = q.buts.map((b, n) => (n < i ? cible(b) : 0))
    q.buts.slice(0, i).forEach((b) => b.t === 'donner' && recevoir(h, b.o, b.n, { g: 1 }))
    // La lentille est donnée par la quête d'avant : elle ne se trouve nulle part ailleurs.
    if (q.id === 'm5') recevoir(h, 'lentille', 1, { g: 1 })
    q.donne?.forEach(([o, n]) => recevoir(h, o, n, { g: 1 }))
    const e = etape(h, q.id)!
    expect(e.texte, `${q.id}/${i}`).toBeTruthy()
    if (i < q.buts.length && q.buts[i].t === 'porter') { expect(e.lieu).toBeNull(); continue }
    expect(e.lieu, `${q.id}/${i} ${e.texte}`).not.toBeNull()
    for (const de of ['village', 'mousse', 'ponton']) expect(versCarte(de, e.lieu!.cartes), `${q.id}/${i} depuis ${de}`).not.toBeNull()
  }
})
test('la route suivie mène vraiment à destination, une carte à la fois', () => {
  let ici = 'mare', n = 0
  for (; ici !== 'eboulis' && n < 20; n++) { const r = versCarte(ici, ['eboulis'])!; expect(r.pas).toBeGreaterThan(0); ici = voisineDe(CARTE[ici], r.cote!)!.id }
  expect(ici).toBe('eboulis')
  expect(n).toBe(versCarte('mare', ['eboulis'])!.pas)
})
test('sans clé, le Terrier demande d’abord la clé', () => {
  const h = heros()
  h.quetes.m9 = [0]
  expect(etape(h, 'm9')!.lieu!.quoi).not.toBe('porte')
  recevoir(h, 'cle_terrier', 1, { g: 1 })
  expect(etape(h, 'm9')!.lieu!.quoi).toBe('porte')
})
test('l’épouvantail encaisse tout et ne tombe jamais', () => {
  const h = heros(); h.admin = { terre: 5000 }
  let c = creer(CARTE.village.sol, [versCombat(h, 0)], ['mannequin'], CARTE.village.arrivee, 3, false)
  c.gens[1].case = VOISINES[c.gens[0].case].find((k) => CARTE.village.sol[k] === LIBRE)!
  c = agir(c, { t: 'pret', id: 1 })!.c
  for (let i = 0; i < 6; i++) {
    while (courant(c)!.id !== 1) c = agir(c, penser(c))!.c
    const r = agir(c, { t: 'sort', id: 1, sort: c.gens[0].sorts[0].id, case: c.gens[1].case })
    if (r) c = r.c
    expect(c.gens[1].mort).toBeFalsy(); expect(c.gens[1].pv).toBeGreaterThan(0); expect(c.phase).toBe('jeu')
    if (r) expect(c.recus).toBeGreaterThan(200)
    c = agir(c, { t: 'passe', id: 1 })!.c
  }
})
