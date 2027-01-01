import { test } from 'node:test'
import assert from 'node:assert/strict'
import { annee, anneeAPreparer, anneesConnues, budgetMensuel, convertir, euros, historique, lignesModifiees, lireMontant, mois, partsDuMois, pourAnnee, prevuAnnuel, reelMoyen, resume, type Categorie, type Depense, type Reel } from './budget.ts'

const cat = (o: Partial<Categorie>): Categorie => ({
  id: 'x', foyer_id: 'f', nom: 'x', portee: 'commun', personne: null, genre: 'variable', montant: 0,
  periodicite: 'mensuel', jour: null, couleur: 'peche', icone: 'circle', theme: 'autres', ordre: 0, archivee: false, ...o,
})
const dep = (categorie_id: string, montant: number, le: string): Depense =>
  ({ id: le + montant, foyer_id: 'f', categorie_id, montant, le, paye_par: null, note: null })

const le18dec = new Date(2026, 11, 18)
const dec = mois(le18dec)
const cats = [
  cat({ id: 'courses', montant: 400 }),
  cat({ id: 'internet', genre: 'fixe', montant: 30, jour: 5 }),
  cat({ id: 'elec', genre: 'fixe', montant: 78, jour: 25 }),
  cat({ id: 'taxe', genre: 'fixe', montant: 1200, periodicite: 'annuel' }),
  cat({ id: 'vacances', genre: 'cagnotte', montant: 2000 }),
  cat({ id: 'essence', portee: 'perso', personne: 'lea', montant: 120 }),
]
const deps = [dep('courses', 64.2, '2026-12-18'), dep('courses', 23.5, '2026-12-02'), dep('courses', 300, '2026-11-30'),
  dep('vacances', 100, '2026-12-01'), dep('essence', 50, '2026-12-10')]

test('taxe annuelle comptée 1/12 par mois', () => assert.equal(budgetMensuel(cats[3]), 100))

test('résumé du mois commun', () => {
  // budget : 400 + 30 + 78 + 100 ; dépensé : 87,70 de courses + internet (le 5) + taxe ; l'électricité (le 25) pas encore.
  assert.deepEqual(resume(cats, deps, 'commun', dec, le18dec), { budget: 608, depense: 217.7, reste: 390.3 })
})

test('mois passé : toutes les charges sont prélevées, dépenses de novembre seulement', () => {
  assert.deepEqual(resume(cats, deps, 'commun', dec - 1, le18dec), { budget: 608, depense: 508, reste: 100 })
})

test('frais perso séparés du commun', () => {
  assert.deepEqual(resume(cats, deps, 'lea', dec, le18dec), { budget: 120, depense: 50, reste: 70 })
})

test('lecture des montants', () => {
  assert.equal(lireMontant('12,5'), 12.5)
  assert.equal(lireMontant(' 1 200.456 '), 1200.46)
  assert.equal(lireMontant('-3'), null)
  assert.equal(lireMontant('abc'), null)
})

test('affichage des euros', () => {
  assert.equal(euros(400).replace(/\s/g, ' '), '400 €')
  assert.equal(euros(129.5).replace(/\s/g, ' '), '129,50 €')
})

test('vrai montant du mois à la place de l’estimation', () => {
  const reels: Reel[] = [{ categorie_id: 'elec', mois: '2026-11-01', montant: 92 }]
  // Novembre : 78 d'électricité estimés deviennent 92.
  assert.equal(resume(cats, deps, 'commun', dec - 1, le18dec, reels).depense, 522)
})

test('taxe annuelle : un vrai montant remplace les provisions de l’année', () => {
  const reels: Reel[] = [{ categorie_id: 'taxe', mois: '2026-10-01', montant: 1150 }]
  const a = annee([cats[3]], [], reels, 'commun', 2026, le18dec)
  assert.equal(a.reelADate, 1150)
  assert.equal(a.prevu, 1200)
})

test('année : prévu lissé, réel à date et répartition par thème', () => {
  const l = [cat({ id: 'courses', montant: 400, theme: 'alimentation' }), cat({ id: 'internet', genre: 'fixe', montant: 30, jour: 5, theme: 'abonnements' })]
  const a = annee(l, deps, [], 'commun', 2026, le18dec)
  assert.equal(a.prevu, 5160)
  assert.equal(a.lisse, 430)
  assert.equal(a.prevuADate, 5160)  // décembre en cours : les 12 mois sont entamés
  assert.equal(a.reelADate, 300 + 87.7 + 12 * 30)  // courses de nov. et déc. + internet prélevé chaque mois
  assert.deepEqual(a.themes.map((t) => [t.theme, t.prevu]), [['alimentation', 4800], ['abonnements', 360]])
})

test('charge tous les 3 mois : 1/3 par mois, et le vrai montant remplace son trimestre seulement', () => {
  const eau = cat({ id: 'eau', genre: 'fixe', montant: 90, periodicite: 'trimestriel' })
  assert.equal(budgetMensuel(eau), 30)
  assert.equal(prevuAnnuel(eau), 360)
  // Facture de 100 € en mai : le 2e trimestre compte 100, les trois autres gardent 90.
  const a = annee([eau], [], [{ categorie_id: 'eau', mois: '2026-05-01', montant: 100 }], 'commun', 2026, le18dec)
  assert.equal(a.reelADate, 370)
})

test('qui paye quoi : parts égales par défaut, sinon les pourcentages', () => {
  const l = [cat({ id: 'courses', montant: 400 }), cat({ id: 'internet', genre: 'fixe', montant: 30, jour: 5, parts: { lea: 100 } }),
    cat({ id: 'sorties', montant: 100, parts: { lea: 30, max: 70 } }), cat({ id: 'essence', portee: 'perso', personne: 'lea', montant: 120 })]
  assert.deepEqual(partsDuMois(l, deps, ['lea', 'max'], dec, le18dec), [
    { id: 'lea', budget: 260, depense: 73.85 },  // 200 + 30 + 30 ; la moitié de 87,70 + internet
    { id: 'max', budget: 270, depense: 43.85 },
  ])
})

test('budgets par année : 2027 change sans toucher 2026, et vaut encore en 2028', () => {
  const b = [{ categorie_id: 'courses', annee: 2027, montant: 450, periodicite: 'mensuel' as const }]
  const en = (an: number) => pourAnnee(cats, b, an).find((c) => c.id === 'courses')!.montant
  assert.deepEqual([en(2026), en(2027), en(2028)], [400, 450, 450])
})

test('année à préparer : la suivante dès décembre', () => {
  assert.equal(anneeAPreparer(le18dec), 2027)
  assert.equal(anneeAPreparer(new Date(2027, 0, 3)), 2027)
})

test('réel moyen : mois complets depuis la première saisie, factures pour les charges', () => {
  assert.equal(reelMoyen(cats[0], deps, [], 2026, le18dec), 300)  // novembre seulement
  assert.equal(reelMoyen(cats[0], [dep('courses', 20, '2026-12-02')], [], 2026, le18dec), null)
  const factures: Reel[] = [{ categorie_id: 'elec', mois: '2026-01-01', montant: 110 }, { categorie_id: 'elec', mois: '2026-02-01', montant: 90 }]
  assert.equal(reelMoyen(cats[2], [], factures, 2026, le18dec), 100)
  assert.equal(reelMoyen(cats[1], [], factures, 2026, le18dec), null)
})

test('changer la fréquence garde le même coût pour les autres années', () => {
  assert.equal(convertir(35, 'mensuel', 'trimestriel'), 105)
  assert.equal(convertir(1200, 'annuel', 'mensuel'), 100)
})

test('modifier une catégorie : année en cours et années préparées, jamais le passé', () => {
  const eau = cat({ id: 'eau', genre: 'fixe', montant: 30 })
  const b = [2025, 2027].map((annee) => ({ categorie_id: 'eau', annee, montant: 35, periodicite: 'mensuel' as const, parts: null }))
  const l = lignesModifiees(b, eau, 2026, { genre: 'fixe', montant: 99, periodicite: 'trimestriel', parts: { max: 100 } })
  assert.deepEqual(l.map((x) => [x.annee, x.montant, x.periodicite, x.parts]), [[2026, 99, 'trimestriel', { max: 100 }], [2027, 105, 'trimestriel', { max: 100 }]])
})

test('historique : chaque année garde ses montants, ses catégories et sa fréquence', () => {
  const l = [
    cat({ id: 'courses', montant: 350, cree_le: '2025-01-01' }),
    cat({ id: 'eau', genre: 'fixe', montant: 30, cree_le: '2025-01-01' }),
    cat({ id: 'canal', genre: 'fixe', montant: 20, cree_le: '2025-01-01', archivee: true, archivee_le: '2025-11-02' }),
    cat({ id: 'chat', montant: 40, cree_le: '2026-02-01' }),
    cat({ id: 'vacances', genre: 'cagnotte', montant: 2000, cree_le: '2025-01-01' }),
  ]
  const b = [{ categorie_id: 'courses', annee: 2026, montant: 400, periodicite: 'mensuel' as const },
    { categorie_id: 'eau', annee: 2026, montant: 105, periodicite: 'trimestriel' as const }]
  const en = (an: number) => historique(l, b, [...deps, dep('courses', 80, '2025-03-01')], [], 'commun', an, le18dec)
  assert.deepEqual(en(2025).lignes.map((x) => x.c.id), ['courses', 'eau', 'canal', 'vacances'])
  assert.deepEqual([en(2025).prevu, en(2025).reel, en(2025).avant], [4800, 80 + 360 + 240, null])
  assert.deepEqual(en(2026).lignes.map((x) => x.c.id), ['courses', 'eau', 'chat', 'vacances'])
  assert.deepEqual([en(2026).prevu, en(2026).avant], [4800 + 420 + 480, 4800])
  assert.equal(en(2026).lignes[3].reel, 100)  // versé dans la cagnotte, hors total
  assert.deepEqual(anneesConnues(l, [...b, { ...b[0], annee: 2027 }], 2026), [2027, 2026, 2025])
})
