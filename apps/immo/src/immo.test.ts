import { describe, expect, it } from 'vitest'
import { choisir, distances, preparer, type Bien, type Recherche } from './immo'

const R: Recherche = { ville: 'Presles', lat: 49.1147, lon: 2.2815, rayon: 20, prix_max: 300000, lu_le: null, total: null, erreur: null }
const bien = (id: string, plus: Partial<Bien> = {}): Bien => ({
  id, titre: id, texte: '', prix: 200000, prixInitial: null, surface: 100, terrain: null, pieces: null, dpe: null, travaux: 'renover',
  ville: 'Presles', cp: '95590', insee: '95504', lat: 49.1147, lon: 2.2815, photos: [], liens: [], parue: null, ...plus,
})
const vieux = '2026-01-01T00:00:00Z'
const fiches = preparer([
  { bien: bien('ici'), avis: null, cree_le: vieux },
  { bien: bien('chantilly', { lat: 49.194, lon: 2.471, prix: 150000, insee: '60141' }), avis: null, cree_le: vieux },
  { bien: bien('sans-lieu', { lat: null, lon: null, prix: 90000, surface: null }), avis: null, cree_le: vieux },
  { bien: bien('chere', { prix: 280000, parue: '2026-12-29T00:00:00Z' }), avis: 'favori', cree_le: vieux },
  { bien: bien('non', { prix: 50000 }), avis: 'masque', cree_le: vieux },
], R, [{ insee: '95504', mediane: 2500 }], Date.parse('2026-12-30T00:00:00Z'))
const ids = (o: Partial<Parameters<typeof choisir>[1]>) => choisir(fiches, { vue: 'toutes', km: null, tri: 'prix', prixMax: 300000, ...o }).map((x) => x.id)

describe('maisons à rénover', () => {
  it('les moins chères d’abord, sans les masquées', () => expect(ids({})).toEqual(['sans-lieu', 'chantilly', 'ici', 'chere']))
  it('filtre par distance', () => {
    expect(fiches[1].km).toBeGreaterThan(15)
    expect(fiches[1].km).toBeLessThan(18)
    expect(ids({ km: 10 })).toEqual(['ici', 'chere'])
  })
  it('filtre par prix, mais garde les favoris dans leur onglet', () => {
    expect(ids({ prixMax: 210000, km: 10 })).toEqual(['ici'])
    expect(ids({ prixMax: 210000, vue: 'favori' })).toEqual(['chere'])
    expect(ids({ vue: 'masque' })).toEqual(['non'])
  })
  it('compare aux ventes de la commune', () => {
    expect(fiches[0].ecart).toBeCloseTo(-0.2)
    expect(fiches[1].ecart).toBeNull()
    expect(ids({ tri: 'ecart' })).toEqual(['ici', 'chere', 'sans-lieu', 'chantilly'])
  })
  it('repère les nouvelles', () => expect(fiches.filter((f) => f.nouvelle).map((f) => f.id)).toEqual(['chere']))
  it('propose des distances sous le rayon', () => expect(distances(20)).toEqual([5, 10, 15]))
})
