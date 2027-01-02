import { test } from 'node:test'
import assert from 'node:assert/strict'
import { annee, anneeAPreparer, anneesConnues, arrondi, budgetMensuel, budgetReel, convertir, depensesParTheme, euros, finCategorie, lignesModifiees, lireBudget, lireMontant, mois, moisDe, partsAnnee, partsDuMois, partsSelonSalaires, pourAnnee, pourMois, prochainsPrelevements, prevuAnnuel, reelMoyen, resume, versement, vueAnnee, type Categorie, type Depense, type Reel } from './budget.ts'
import { couleurTheme, parOrdre } from '../themes.ts'

const cat = (o: Partial<Categorie>): Categorie => ({
  id: 'x', foyer_id: 'f', nom: 'x', portee: 'commun', personne: null, genre: 'variable', montant: 0,
  periodicite: 'mensuel', jour: null, couleur: 'peche', icone: 'circle', theme: 'autres', ordre: 0, archivee: false, ...o,
})
const dep = (categorie_id: string, montant: number, le: string): Depense =>
  ({ id: le + montant, foyer_id: 'f', categorie_id, montant, le, paye_par: null, note: null })

const depense = (a: ReturnType<typeof annee>) => arrondi(a.mensuel.reduce((s, x) => s + x.reel, 0))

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
  for (const s of ['40 €', '40€', '40\u00a0€', '40,00 euros', '40,']) assert.equal(lireBudget(s), 40, s)
  assert.equal(lireBudget('1.200,50 €'), 1200.5)
  for (const s of ['', ' ', '0', '0,00', '0 €', '00']) assert.equal(lireBudget(s), 0, s)
  for (const s of ['-3', 'abc', '40,,5', '4O']) assert.equal(lireBudget(s), null, s)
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
  assert.equal(depense(a), 1150)
  assert.equal(a.prevu, 1200)
})

test('année : prévu lissé, réel à date et répartition par thème', () => {
  const l = [cat({ id: 'courses', montant: 400, theme: 'alimentation' }), cat({ id: 'internet', genre: 'fixe', montant: 30, jour: 5, theme: 'abonnements' })]
  const a = annee(l, deps, [], 'commun', 2026, le18dec)
  assert.equal(a.prevu, 5160)
  assert.equal(a.lisse, 430)
  assert.equal(depense(a), 300 + 87.7 + 12 * 30)  // courses de nov. et déc. + internet prélevé chaque mois
  assert.deepEqual(a.themes.map((t) => [t.theme, t.prevu]), [['alimentation', 4800], ['abonnements', 360]])
})

test('charge tous les 3 mois : 1/3 par mois, et le vrai montant remplace son trimestre seulement', () => {
  const eau = cat({ id: 'eau', genre: 'fixe', montant: 90, periodicite: 'trimestriel' })
  assert.equal(budgetMensuel(eau), 30)
  assert.equal(prevuAnnuel(eau, 2026), 360)
  // Facture de 100 € en mai : le 2e trimestre compte 100, les trois autres gardent 90.
  const a = annee([eau], [], [{ categorie_id: 'eau', mois: '2026-05-01', montant: 100 }], 'commun', 2026, le18dec)
  assert.equal(depense(a), 370)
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
  const en = (an: number) => annee(vueAnnee(l, b, an), [...deps, dep('courses', 80, '2025-03-01')], [], 'commun', an, le18dec)
  const noms = (an: number) => en(an).themes.flatMap((t) => t.lignes).map((x) => x.c.id)
  assert.deepEqual(noms(2025), ['courses', 'eau', 'canal'])
  assert.deepEqual([en(2025).prevu, depense(en(2025))], [4200 + 360 + 220, 80 + 360 + 220]) // canal s'arrête en novembre : 11 mois
  assert.deepEqual(noms(2026), ['courses', 'eau', 'chat'])
  assert.equal(en(2026).prevu, 4800 + 420 + 480)
  assert.deepEqual(anneesConnues(l, [...b, { ...b[0], annee: 2027 }], 2026), [2027, 2026, 2025])
})

test('prochains prélèvements : dans l’ordre, au montant de l’année où ils tombent', () => {
  const l = [cat({ id: 'internet', genre: 'fixe', montant: 30, jour: 5 }), cat({ id: 'elec', genre: 'fixe', montant: 78, jour: 25 }),
    cat({ id: 'jour', genre: 'fixe', montant: 10, jour: 18 }), cat({ id: 'taxe', genre: 'fixe', montant: 1200, periodicite: 'annuel', jour: 20 }),
    cat({ id: 'perso', genre: 'fixe', montant: 9, jour: 19, portee: 'perso', personne: 'lea' }), cat({ id: 'zero', genre: 'fixe', jour: 20 })]
  const b = [{ categorie_id: 'internet', annee: 2027, montant: 32, periodicite: 'mensuel' as const }]
  assert.deepEqual(prochainsPrelevements(l, b, le18dec).map(({ c, le }) => [c.id, c.montant, le.getDate(), le.getMonth()]),
    [['elec', 78, 25, 11], ['internet', 32, 5, 0], ['jour', 10, 18, 0]])
  const fin = prochainsPrelevements([cat({ id: 'loyer', genre: 'fixe', montant: 1, jour: 31 })], [], new Date(2027, 0, 31))
  assert.deepEqual([fin[0].le.getDate(), fin[0].le.getMonth()], [28, 1])
})

test('préparer 2027 : un frais supprimé ou ajouté ne change rien à 2026', () => {
  const l = [cat({ id: 'courses', montant: 400, cree_le: '2025-01-01' }),
    cat({ id: 'iptv', genre: 'fixe', montant: 10, jour: 25, cree_le: '2025-01-01', archivee_le: '2026-12-31' }),
    cat({ id: 'netflix', genre: 'fixe', montant: 15, jour: 3, cree_le: '2027-01-01T12:00:00+00:00' })]
  const noms = (an: number) => pourAnnee(l, [], an).filter((c) => !c.archivee).map((c) => c.id)
  assert.deepEqual(noms(2026), ['courses', 'iptv'])
  assert.deepEqual(noms(2027), ['courses', 'netflix'])
  assert.equal(resume(pourAnnee(l, [], 2026), [], 'commun', dec, le18dec).budget, 410)
  assert.deepEqual(prochainsPrelevements(l, [], new Date(2026, 11, 28)).map((x) => x.c.id), ['netflix'])
})

test('dépenses du mois par thème, avec le détail', () => {
  const l = [cat({ id: 'courses', montant: 400, theme: 'alimentation' }), cat({ id: 'internet', genre: 'fixe', montant: 30, jour: 5, theme: 'abonnements' }),
    cat({ id: 'elec', genre: 'fixe', montant: 78, jour: 25, theme: 'energie' })]
  const t = depensesParTheme(l, deps, 'commun', dec, le18dec)
  assert.deepEqual(t.map((x) => [x.theme, x.reel, x.lignes.length]), [['alimentation', 87.7, 1], ['abonnements', 30, 1]])
})

test('qui paye quoi sur l’année', () => {
  const l = [cat({ id: 'courses', montant: 400 }), cat({ id: 'internet', genre: 'fixe', montant: 30, parts: { lea: 100 } })]
  const p = partsAnnee(annee(l, [], [], 'commun', 2026, le18dec).themes, ['lea', 'max'])
  assert.deepEqual(p.map((x) => [x.id, x.prevu, x.lignes.map((y) => y.c.id)]), [['lea', 2760, ['courses', 'internet']], ['max', 2400, ['courses']]])
})

test('camembert : ordre fixe (verts, violets, neutres) et couleur fixe, quel que soit le montant', () => {
  const l = ['autres', 'inconnu', 'transport', 'banque', 'energie', 'logement'].map((theme) => ({ theme }))
  assert.deepEqual(parOrdre(l).map((t) => t.theme), ['logement', 'energie', 'banque', 'transport', 'autres', 'inconnu'])
  assert.deepEqual([couleurTheme('animaux'), couleurTheme('inconnu')], ['var(--t-animaux)', 'var(--t-autres)'])
})

test("versement au compte commun : fixe, fonds d'urgence compris, cagnottes en plus", () => {
  // 1 800 € d'électricité en 2026 : 100 € le mois le plus bas, 220 € en hiver. 2027 garde la même estimation.
  const factures = [200, 200, 180, 150, 110, 100, 100, 100, 110, 150, 180, 220]
  const l = [cat({ id: 'courses', montant: 400 }), cat({ id: 'elec', genre: 'fixe', montant: 150 }), cat({ id: 'internet', genre: 'fixe', montant: 30, parts: { lea: 100, max: 0 } }),
    cat({ id: 'taxe', genre: 'fixe', montant: 1200, periodicite: 'annuel' }), cat({ id: 'vacances', genre: 'cagnotte', montant: 2400 }),
    cat({ id: 'fonds', nom: 'Épargne fonds d’urgence', genre: 'cagnotte', montant: 1200 }), cat({ id: 'essence', portee: 'perso', personne: 'lea', montant: 120 })]
  const reels = factures.flatMap((montant, i) => [{ categorie_id: 'elec', mois: `2026-${String(i + 1).padStart(2, '0')}-01`, montant },
    { categorie_id: 'internet', mois: `2026-${String(i + 1).padStart(2, '0')}-01`, montant: 29 }])
  const v = versement(l, [...reels, { categorie_id: 'elec', mois: '2027-01-01', montant: 5 }], ['lea', 'max'], 2027)
  assert.deepEqual([v.total, v.courant, v.fonds], [880, 530, 150]) // 680 de budget + 200 de vacances ; le fonds est dans les 680
  assert.deepEqual(v.factures.map((x) => [x.c.id, x.montant]), [['elec', 50], ['taxe', 100]]) // internet ne bouge pas
  assert.deepEqual(v.parts, [{ id: 'lea', montant: 455 }, { id: 'max', montant: 425 }])
  assert.equal(versement(l, [], ['lea', 'max'], 2027).fonds, 100) // sans factures connues, seulement la taxe
})

test('fréquences : tous les 6 mois, et un budget de dépenses à l’année', () => {
  const assurance = cat({ id: 'assurance', genre: 'fixe', montant: 240, periodicite: 'semestriel' })
  const habits = cat({ id: 'habits', montant: 600, periodicite: 'annuel' })
  assert.deepEqual([budgetMensuel(assurance), prevuAnnuel(assurance, 2026)], [40, 480])
  assert.deepEqual([budgetMensuel(habits), prevuAnnuel(habits, 2026)], [50, 600])
  assert.equal(convertir(40, 'mensuel', 'semestriel'), 240)
  assert.equal(reelMoyen(habits, [dep('habits', 30, '2026-11-02')], [], 2026, le18dec), 360) // 30 € en novembre, soit 360 € par an
  // Une facture saisie en février compte pour tout le semestre, pas pour le suivant.
  const a = annee([assurance], [], [{ categorie_id: 'assurance', mois: '2026-02-01', montant: 250 }], 'commun', 2026, le18dec)
  assert.deepEqual(a.mensuel.map((x) => x.reel), [0, 250, 0, 0, 0, 0, 40, 40, 40, 40, 40, 40])
})

test('simulateur : au prorata des salaires, sauf ce qui a déjà sa répartition', () => {
  const l = [cat({ id: 'courses', montant: 400 }), cat({ id: 'internet', genre: 'fixe', montant: 30, parts: { lea: 100, max: 0 } })]
  const { themes } = annee(l, [], [], 'commun', 2026, le18dec)
  const s = partsSelonSalaires(themes, { lea: 1500, max: 2500 })
  assert.deepEqual(s.map((p) => [p.id, p.prevu]), [['lea', 4800 * 0.375 + 360], ['max', 3000]])
})

test('supprimer une catégorie en 2027 : elle reste en 2026, et dans les mois où elle a servi', () => {
  const c = cat({ id: 'netflix', genre: 'fixe', montant: 15, cree_le: '2025-03-01', archivee: true })
  const visible = (fin: string, m: string) => !pourMois([{ ...c, archivee_le: fin }], [], moisDe(m))[0].archivee
  const en2027 = (fin: string) => annee(vueAnnee([{ ...c, archivee_le: fin }], [], 2027), [], [], 'commun', 2027, new Date(2027, 8, 5))
  // Le 2 janvier, pas encore servie : rien en 2027.
  const janvier = finCategorie(c, 2027, false, new Date(2027, 0, 2))
  assert.deepEqual(['2026-12-01', '2027-01-01'].map((m) => visible(janvier, m)), [true, false])
  assert.equal(en2027(janvier).prevu, 0)
  // Une facture ou une dépense déjà saisie en janvier : janvier la garde.
  assert.deepEqual(['2027-01-01', '2027-02-01'].map((m) => visible(finCategorie(c, 2027, true, new Date(2027, 0, 20)), m)), [true, false])
  // En juin : de janvier à juin compris, puis plus rien. Le budget de l'année compte ces 6 mois.
  const juin = finCategorie(c, 2027, false, new Date(2027, 5, 10))
  assert.deepEqual(['2026-12-01', '2027-01-01', '2027-06-01', '2027-07-01', '2028-01-01'].map((m) => visible(juin, m)), [true, true, true, false, false])
  assert.equal(en2027(juin).prevu, 90)
  assert.deepEqual(en2027(juin).mensuel.map((x) => x.reel), [15, 15, 15, 15, 15, 15, 0, 0, 0, 0, 0, 0])
  // Créée par erreur ce mois-ci : elle ne reste nulle part.
  assert.equal(finCategorie({ ...c, cree_le: '2027-06-01' }, 2027, false, new Date(2027, 5, 10)), '2026-12-31')
})

test('budget d’après les vraies dépenses : le total de l’année tombe juste, sinon la moyenne des mois connus', () => {
  const [courses, eau, taxe] = [cat({ id: 'courses' }), cat({ id: 'eau', genre: 'fixe' }), cat({ id: 'taxe', genre: 'fixe', periodicite: 'annuel' })]
  const communes = new Set(['courses', 'eau', 'taxe'])
  const janvier = new Date(2027, 0, 2)
  const reels: Reel[] = [{ categorie_id: 'eau', mois: '2026-02-01', montant: 60 }, { categorie_id: 'eau', mois: '2026-08-01', montant: 60 }, { categorie_id: 'taxe', mois: '2026-10-01', montant: 1100 }]
  const an = { depenses: [dep('courses', 500, '2026-01-10'), dep('courses', 700, '2026-12-30'), dep('perso', 999, '2026-01-02')], reels }
  const b = (c: Categorie, d = an, auj = janvier) => budgetReel(c, d, communes, 2026, auj)
  assert.deepEqual([b(courses), b(eau), b(taxe), b(cat({ id: 'vide' }))], [100, 10, 1100, null])
  const partiel = { depenses: [dep('courses', 300, '2026-10-10'), dep('courses', 600, '2026-11-10')], reels: reels.slice(2) }
  assert.deepEqual([b(courses, partiel), b(taxe, partiel)], [300, 1100]) // octobre à décembre
  assert.equal(b(courses, partiel, le18dec), 450) // décembre, pas fini, ne compte pas
})
