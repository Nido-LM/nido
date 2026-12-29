import { describe, expect, it, vi } from 'vitest'

vi.mock('./supabase', () => ({ supabase: {} }))
const { appliquer, duree, motsMachine } = await import('./maison')

const machine = { id: 'a', marque: 'hon', type: 'lavelinge', nom: 'Linge', enligne: true } as const
const t = Date.UTC(2026, 11, 29, 20)

describe('machine', () => {
  it('fait le compte à rebours entre deux lectures', () => {
    const m = { ...machine, cycle: 'en_cours', phase: 'Rinçage', fin: new Date(t + 65 * 60_000).toISOString() } as const
    expect(motsMachine(m, t).titre).toBe('1 h 05')
    expect(motsMachine(m, t + 30 * 60_000).titre).toBe('35 min')
    expect(motsMachine(m, t + 70 * 60_000).titre).toBe('Bientôt fini')
    expect(motsMachine(m, t).detail).toContain('Rinçage · fini vers')
  })
  it('dit terminé, prête ou éteinte', () => {
    expect(motsMachine({ ...machine, cycle: 'termine', fin: null }, t).titre).toBe('Terminé')
    expect(motsMachine({ ...machine, cycle: 'pret' }, t).titre).toBe('Prête')
    expect(motsMachine({ ...machine, cycle: 'pret', enligne: false }, t).titre).toBe('Éteinte')
  })
  it('écrit les durées', () => expect([duree(5), duree(60), duree(125)]).toEqual(['5 min', '1 h', '2 h 05']))
})

it('la consigne ne change que pour le mode en cours', () => {
  const c = { valeur: 20, min: 10, max: 30, pas: 0.5 }
  const clim = { id: 'c', marque: 'daikin', type: 'clim', nom: 'Chambre', enligne: true, mode: 'heating', consignes: { heating: c, cooling: c } } as const
  const r = appliquer(clim as never, { quoi: 'consigne', valeur: 21 })
  expect([r.consignes!.heating.valeur, r.consignes!.cooling.valeur]).toEqual([21, 20])
  expect(appliquer({ ...clim, mode: 'fanOnly' } as never, { quoi: 'consigne', valeur: 21 }).consignes!.heating.valeur).toBe(20)
})
