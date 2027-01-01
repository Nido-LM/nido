import { describe, expect, it } from 'vitest'
import { dans, heure, type Ligne, pour, prochain, sens, sensDuMoment, type Train, verdict } from './transports'

const H: Ligne = { id: 'C01737', code: 'H', mode: 'train', couleur: '#000000', encre: '#ffffff' }
const T = Date.parse('2027-01-04T06:20:00Z')
const train = (attendu: string, etat: Train['etat'] = 'heure'): Train => ({ prevu: attendu, attendu, etat, voie: '', destination: '', arrivee: null })

describe('verdict', () => {
  it('dit clairement si la ligne marche', () => {
    const e = { infos: [], avenir: [], lu_le: '' }
    expect(verdict(H, { ...e, etat: 'normal' })).toBe('La ligne H marche normalement')
    expect(verdict(H, { ...e, etat: 'bloque' })).toBe('La ligne H est en vrac')
    expect(verdict({ ...H, mode: 'metro', code: '4' }, { ...e, etat: 'perturbe' })).toBe('Le métro 4 est perturbé')
  })
  it('sans données, n’annonce jamais que tout va bien', () => expect(verdict(H, null)).toBe('La ligne H : état inconnu'))
})

describe('prochain train', () => {
  it('écrit l’heure de Paris et le temps restant', () => {
    expect(heure('2027-01-04T06:32:00Z')).toBe('7 h 32')
    expect(heure('2027-01-04T23:05:00Z')).toBe('0 h 05')
    expect([dans('2027-01-04T06:32:00Z', T), dans('2027-01-04T07:25:00Z', T), dans('2027-01-04T06:20:20Z', T)]).toEqual(['12 min', '1 h 05', 'maintenant'])
  })
  it('saute les trains partis et supprimés', () => {
    const t = [train('2027-01-04T06:10:00Z'), train('2027-01-04T06:32:00Z', 'supprime'), train('2027-01-04T07:02:00Z')]
    expect(prochain(t, T)).toBe(t[2])
  })
  it('aller le matin, retour l’après-midi', () => {
    expect([sensDuMoment(T), sensDuMoment(Date.parse('2027-01-04T17:00:00Z'))]).toEqual(['aller', 'retour'])
    const a = { id: '1', nom: 'Presles - Courcelles', ville: 'Presles' }, b = { id: '2', nom: 'Gare du Nord', ville: 'Paris' }
    expect(pour(sens({ ligne: 'H', de: a, vers: b }, 'aller').vers)).toBe('Paris')
    expect(pour(sens({ ligne: 'H', de: a, vers: b }, 'retour').vers)).toBe('Presles')
  })
})
