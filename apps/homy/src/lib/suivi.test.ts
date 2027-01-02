import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ajouterRubrique, ajouterSous, nomLibre, RUBRIQUES, rubriquesAvec } from './rubriques.ts'
import { analyse, rangerSuivi, type Comptes, type Operation } from './suivi.ts'

const op = (id: string, date: string, montant: number, theme: string, nature: Operation['nature'] = 'depense', compte = 'a'): Operation =>
  ({ id, date, montant, theme, nature, compte, libelle: id })
const c: Comptes = {
  comptes: [{ id: 'a', nom: 'A', proprietaire: 'lea' }, { id: 'b', nom: 'B', proprietaire: 'max' }, { id: 'c', nom: 'C', proprietaire: null }],
  operations: [
    op('courses', '2026-12-03', -1010, 'alimentation'), { ...op('marche', '2026-12-20', -2020, 'alimentation'), rythme: 'mensuel', sous: 'alimentation-supermarche' }, op('inconnu', '2026-12-04', -500, 'autres'),
    { ...op('rangé', '2026-12-05', -300, 'autres'), sous: 'divers-dons' },
    op('paie', '2026-12-01', 200000, 'revenus', 'revenu'), op('virement', '2026-12-02', -56633, 'virements', 'interne'),
    op('hors mois', '2026-11-30', -9999, 'loisirs'), op('à max', '2026-12-10', -7777, 'loisirs', 'depense', 'b'), op('commun', '2026-12-10', -8888, 'energie', 'depense', 'c'),
  ],
}

const DEC = 2026 * 12 + 11

const vue = (v: Parameters<typeof analyse>[4], compte = '', l = RUBRIQUES) => analyse(c, l, 'lea', DEC, v, compte)

test('sorties : ses comptes seulement, sans les virements internes, la plus grosse catégorie d’abord, les vides à zéro', () => {
  const m = vue('sorties')
  assert.equal(m.total, 38.3)
  assert.equal(m.aClasser, 1)
  assert.deepEqual(m.rubriques.slice(0, 3).map((r) => [r.id, r.valeur, r.nombre]), [['alimentation', 30.3, 2], ['divers', 8, 2], ['abonnements', 0, 0]])
  assert.deepEqual(m.rubriques[0].sous.slice(0, 2).map((s) => [s.id, s.valeur]), [['alimentation-supermarche', 20.2], ['alimentation-autres', 10.1]])
  assert.equal(m.rubriques.length, 14)
})
test('entrées, récurrences et filtre par compte', () => {
  assert.equal(vue('entrees').rubriques[0].valeur, 2000)
  assert.equal(vue('recurrences').total, 20.2)
  assert.equal(vue('sorties', 'b').total, 0) // le compte de Max ne passe pas par l'onglet de Léa
})
test('créer une catégorie et une sous-catégorie, sans doublon ni id en double', () => {
  let l = ajouterRubrique(RUBRIQUES, { nom: ' Mariage ', icone: 'gift', teinte: 'achats' })
  const mariage = l.at(-1)!
  assert.deepEqual([mariage.nom, mariage.sous.map((s) => s.nom)], ['Mariage', ['Mariage - Autres']])
  l = ajouterSous(l, mariage.id, { nom: 'Traiteur', icone: 'fork-knife' })
  assert.equal(l.at(-1)!.sous.at(-1)!.nom, 'Traiteur')
  assert.equal(nomLibre(l, 'mariage'), false)
  assert.equal(nomLibre(l, '  '), false)
  const ids = l.flatMap((r) => r.sous.map((s) => s.id))
  assert.equal(new Set(ids).size, ids.length)
})

test('un choix vaut pour les mois suivants, dans l’onglet de la personne seulement', () => {
  const o = (id: string, marchand: string, date: string, compte = 'a') => ({ ...op(id, date, -900, 'loisirs', 'depense', compte), marchand })
  const comptes: Comptes = { ...c, operations: [o('1', 'Piscine exemple', '2026-11-02'), o('2', 'Piscine exemple', '2026-12-02'), o('3', 'Piscine du lac', '2026-12-03'), o('4', 'Piscine exemple', '2026-12-04', 'b')] }
  const choix = [{ operation: '1', sous: 'loisirs-sport', seule: false }]
  assert.deepEqual(rangerSuivi(comptes, 'lea', choix).operations.map((x) => x.sous), ['loisirs-sport', 'loisirs-sport', 'loisirs-sport'])
  assert.deepEqual(rangerSuivi(comptes, 'max', choix).operations.map((x) => x.sous), [undefined])
})
test('les catégories enregistrées reviennent avec leurs sous-catégories', () => {
  const base = { icone: 'gift', teinte: 'achats', entree: false }
  const l = rubriquesAvec([{ ...base, id: 's', parent: 'x', nom: 'Traiteur' }, { ...base, id: 'x', parent: null, nom: 'Fête' }])
  assert.deepEqual(l.at(-1)!.sous.map((s) => s.id), ['x-autres', 's'])
})
