import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { Categorie, Depense } from './budget.ts'
import { choixPour, dejaSaisies, deviner, figer, fusionner, ranger, type Choix } from './commun.ts'
import { trouve } from './recherche.ts'
import type { Comptes, Operation } from './suivi.ts'

const cat = (id: string, nom: string, genre: Categorie['genre'], theme: string, montant = 0, extra: Partial<Categorie> = {}): Categorie =>
  ({ id, nom, genre, theme, montant, foyer_id: 'f', portee: 'commun', personne: null, periodicite: 'mensuel', jour: null, couleur: 'sable', icone: 'circle', ordre: 0, archivee: false, ...extra })
// Les catégories communes de départ (donnees.ts), avec de faux montants.
const CATS = [
  cat('courses', 'Courses', 'variable', 'alimentation', 400), cat('eau', 'Eau', 'fixe', 'energie', 30), cat('elec', 'Électricité', 'fixe', 'energie', 90),
  cat('internet', 'Internet', 'fixe', 'abonnements', 30), cat('frais', 'Frais bancaires Boursorama', 'fixe', 'banque', 5), cat('nourriture', 'Nourriture chat', 'variable', 'animaux', 40),
  cat('litiere', 'Litière chat', 'variable', 'animaux', 20), cat('spotify', 'Spotify', 'fixe', 'abonnements', 18), cat('iptv', 'IPTV', 'fixe', 'abonnements', 10),
  cat('habitation', 'Assurance habitation', 'fixe', 'logement', 25), cat('fonciere', 'Taxe foncière', 'fixe', 'logement', 1200, { periodicite: 'annuel' }),
  cat('prime', 'Amazon Prime', 'fixe', 'abonnements', 7), cat('credit', 'Crédit', 'fixe', 'banque', 800), cat('fonds', 'Épargne fonds d’urgence', 'cagnotte', 'epargne', 3000),
  cat('sorties', 'Sorties', 'variable', 'loisirs', 150), cat('autres', 'Autres', 'variable', 'autres', 100),
  cat('perso', 'Essence', 'variable', 'transport', 80, { portee: 'perso', personne: 'lea' }),
]
const op = (id: string, libelle: string, theme: string, montant: number, date = '2026-12-10', extra: Partial<Operation> = {}): Operation =>
  ({ id, compte: 'bourso', date, montant, theme, nature: 'depense', libelle, marchand: libelle, ...extra })
const comptes = (operations: Operation[]): Comptes => ({ comptes: [{ id: 'bourso', nom: 'BoursoBank', proprietaire: null }, { id: 'lea', nom: 'Léa', proprietaire: 'lea' }], operations })
const dep = (id: string, categorie_id: string, montant: number, le: string): Depense => ({ id, categorie_id, montant, le, foyer_id: 'f', paye_par: 'lea', note: null })
const communes = CATS.filter((c) => c.portee === 'commun' && c.genre !== 'cagnotte')
const etats = (ops: Operation[], choix: Choix[] = []) => Object.fromEntries(ranger(comptes(ops), CATS, choix, 2026).map((o) => [o.id, o.etat === 'rangee' ? o.categorie : o.etat]))

test('les dépenses courantes trouvent leur catégorie', () => {
  const attendu: [string, string, number, string | null][] = [
    ['CARTE CARREFOUR CITY', 'alimentation', -4210, 'courses'], ['PRLV EDF CLIENTS', 'energie', -9100, 'elec'], ['VEOLIA EAU', 'energie', -3100, 'eau'],
    ['PRLV FREE HAUT DEBIT', 'abonnements', -2999, 'internet'], ['SPOTIFY P1234', 'abonnements', -1799, 'spotify'], ['AMAZON PRIME FR', 'abonnements', -699, 'prime'],
    ['MAIF ASSURANCE', 'banque', -2500, 'habitation'], ['DGFIP TAXE FONCIERE', 'impots', -120000, 'fonciere'], ['ECHEANCE PRET 0123', 'banque', -80000, 'credit'],
    ['RESTAURANT LE PORT', 'loisirs', -5200, 'sorties'], ['PHARMACIE DU CENTRE', 'sante', -1200, 'autres'], ['AMAZON EU', 'achats', -2300, 'autres'],
    // Dans le doute, on demande.
    ['ZOOPLUS', 'animaux', -3500, null], ['VIR MARTIN', 'virements', -5000, null], ['XYZ 42', 'autres', -900, null], ['VIR LIVRET A', 'epargne', -20000, null],
  ]
  for (const [libelle, theme, montant, id] of attendu) assert.equal(deviner(op('o', libelle, theme, montant), communes), id, libelle)
})

test('ne garde que les dépenses du compte commun', () => {
  const l = ranger(comptes([op('a', 'LIDL', 'alimentation', -100), op('b', 'LIDL', 'alimentation', -100, undefined, { compte: 'lea' }),
    op('c', 'VIR', 'revenus', 500, undefined, { nature: 'revenu' }), op('d', 'VIR', 'virements', -500, undefined, { nature: 'interne' })]), CATS, [], 2026)
  assert.deepEqual(l.map((o) => o.id), ['a'])
})

test('un choix sert d’exemple pour le même commerçant, sauf « seulement celle-ci »', () => {
  const ops = [op('z1', 'ZOOPLUS', 'animaux', -3500, '2026-11-02'), op('z2', 'ZOOPLUS', 'animaux', -3600, '2026-12-02')]
  assert.deepEqual(etats(ops), { z1: 'a_classer', z2: 'a_classer' })
  assert.deepEqual(etats(ops, [{ operation: 'z1', categorie_id: 'litiere', seule: false }]), { z1: 'litiere', z2: 'litiere' })
  assert.deepEqual(etats(ops, [{ operation: 'z1', categorie_id: 'litiere', seule: true }]), { z1: 'litiere', z2: 'a_classer' })
  assert.deepEqual(etats(ops, [{ operation: 'z1', categorie_id: null, seule: false }]), { z1: 'ignoree', z2: 'ignoree' })
  assert.deepEqual(etats(ops, [{ operation: 'z1', categorie_id: 'disparue', seule: false }]), { z1: 'a_classer', z2: 'a_classer' })
  // Changer d'avis pour tout le commerçant corrige aussi les anciens choix.
  const l = ranger(comptes(ops), CATS, [{ operation: 'z1', categorie_id: 'litiere', seule: true }], 2026)
  assert.deepEqual(choixPour(l[1], 'nourriture', true, l, [{ operation: 'z1', categorie_id: 'litiere', seule: true }]),
    [{ operation: 'z2', categorie_id: 'nourriture', seule: false, sous: null }, { operation: 'z1', categorie_id: 'nourriture', seule: false, sous: null }])
})

test('une dépense saisie à la main et vue en banque compte une seule fois', () => {
  const l = ranger(comptes([op('a', 'LIDL', 'alimentation', -4210, '2026-12-12'), op('b', 'LIDL', 'alimentation', -4210, '2026-12-20')]), CATS, [], 2026)
  const f = fusionner({ depenses: [dep('main', 'courses', 42.1, '2026-12-10')], reels: [] }, l, CATS)
  assert.deepEqual(f.depenses.map((d) => [d.id, d.banque, d.montant]), [['b', 'seule', 42.1], ['main', 'saisie', 42.1]])
  // Une saisie perso du même montant n'est pas concernée, ni une date trop lointaine.
  assert.equal(dejaSaisies(l, [dep('p', 'perso', 42.1, '2026-12-12'), dep('loin', 'courses', 42.1, '2026-12-01')], new Set(['courses'])).size, 0)
})

test('une charge fixe prend le vrai montant de la banque, sauf s’il est déjà saisi', () => {
  const l = ranger(comptes([op('a', 'EDF', 'energie', -6000, '2026-12-12'), op('b', 'EDF', 'energie', -3150, '2026-12-28'), op('c', 'EDF', 'energie', -8000, '2026-11-12')]), CATS, [], 2026)
  const f = fusionner({ depenses: [], reels: [{ categorie_id: 'elec', mois: '2026-11-01', montant: 75 }] }, l, CATS)
  assert.deepEqual(f.reels, [{ categorie_id: 'elec', mois: '2026-11-01', montant: 75 }, { categorie_id: 'elec', mois: '2026-12-01', montant: 91.5, banque: true }])
  assert.equal(f.depenses.length, 0)
})

test('créer une catégorie ne déplace pas les dépenses déjà rangées', () => {
  const ops = comptes([op('a', 'CHEZ EXEMPLE', 'alimentation', -1200), op('b', 'TABLE INVENTEE', 'alimentation', -3000)])
  const avant = ranger(ops, CATS, [], 2026)
  assert.deepEqual(avant.map((o) => o.categorie), ['courses', 'courses'])
  const choix = [{ operation: 'b', categorie_id: 'midi', seule: false }]
  const cats = [...CATS, cat('midi', 'Midi', 'variable', 'alimentation')]
  const apres = ranger(ops, cats, choix, 2026)
  assert.equal(apres[0].etat, 'a_classer') // sans rien faire, Homy hésiterait
  const figes = figer(avant, apres).filter((c) => c.operation !== 'b')
  assert.deepEqual(ranger(ops, cats, [...choix, ...figes], 2026).map((o) => o.categorie), ['courses', 'midi'])
})

test('chercher une catégorie ignore accents, majuscules et ordre des mots', () => {
  assert.ok(trouve('electri', 'Électricité'))
  assert.ok(trouve('chat NOUR', 'Nourriture chat'))
  assert.ok(trouve(' ', 'Courses') && trouve('energie', 'Eau', 'Énergie'))
  assert.ok(!trouve('eau loisirs', 'Eau', 'Énergie'))
})

test('une dépense rangée à la main sert d’exemple aux identiques et aux similaires, le mois suivant', () => {
  const o = (id: string, libelle: string, theme: string, date = '2027-01-10', extra: Partial<Operation> = {}) => op(id, libelle, theme, -1500, date, extra)
  const ops = [
    o('a', 'JARDIN EXEMPLE NORD', 'achats', '2026-12-05'), o('b', 'JARDIN EXEMPLE NORD', 'achats'), o('c', 'JARDIN EXEMPLE SUD', 'achats'),
    o('d', 'CB INCONNU 05/12 1234', 'autres', '2026-12-05', { marchand: undefined }), o('e', 'CB INCONNU 07/01 9876', 'autres', '2027-01-07', { marchand: undefined }),
    o('f', 'MME DURAND', 'autres', '2026-12-06'), o('g', 'MME MARTIN', 'autres'),
    o('h', 'AMAZON EU', 'achats', '2026-12-07'), o('i', 'AMAZON PRIME FR', 'abonnements'),
    o('j', 'CARREFOUR STATION', 'transport', '2026-12-08'), o('k', 'CARREFOUR CITY', 'alimentation'),
  ]
  const choix: Choix[] = [['a', 'sorties'], ['d', 'litiere'], ['f', 'sorties'], ['h', 'sorties'], ['j', 'autres']].map(([operation, categorie_id]) => ({ operation, categorie_id, seule: false }))
  const r = etats(ops, choix)
  assert.deepEqual([r.b, r.c], ['sorties', 'sorties']) // le même, puis la même enseigne
  assert.equal(r.e, 'litiere') // sans nom de commerçant : le libellé sans ses numéros
  assert.equal(r.g, 'a_classer') // une autre personne
  assert.equal(r.i, 'prime') // une catégorie à son nom
  assert.equal(r.k, 'courses') // même enseigne, mais pas le même genre de dépense
  assert.equal(etats(ops, choix.map((c) => ({ ...c, seule: true }))).c, 'autres') // « seulement celle-ci » n'apprend rien
})
