import { expect, test } from 'vitest'
import { etape } from './guide'
import { combien, gagnerXp, nouveau, recevoir, retirer } from './heros'
import { OBJET } from './objets'
import { cible, dispo, HABITANTS, QUETE, QUETES } from './quetes'
import { ECHOS, MURMURES, RECITS, SERIES, SOUVENIRS, type Ligne } from './recits'

const heros = () => nouveau('Bram', 'cabosseur', { corps: 0, peau: 0, coiffe: 0, cheveux: 0, tenue: 0 })
const toutes = (l: Ligne[]): Ligne[] => l.flatMap((x) => (Array.isArray(x) ? [x] : [x, ...x.choix.flatMap(([, s]) => s)]))
const choix = Object.values(RECITS).flatMap((r) => [r.avant, r.apres, ...Object.values(r.chez ?? {})]).flatMap((l) => toutes(l ?? [])).filter((x) => !Array.isArray(x))

test('chaque quête a sa série, ses gens, ses objets et ses scènes', () => {
  expect(new Set(QUETES.map((q) => q.id)).size).toBe(QUETES.length)
  for (const q of QUETES) {
    expect(SERIES[q.serie], q.id).toBeTruthy(); expect(HABITANTS[q.de] && HABITANTS[q.rend], q.id).toBeTruthy(); expect(RECITS[q.id], q.id).toBeTruthy()
    for (const [o] of [...(q.gain.objets ?? []), ...(q.donne ?? [])]) expect(OBJET[o], `${q.id} ${o}`).toBeTruthy()
    for (const b of q.buts) if (b.t === 'donner') expect(b.a, q.id).toBe(q.rend)
  }
  for (const [id, r] of Object.entries(RECITS)) {
    expect(QUETE[id], id).toBeTruthy()
    for (const [qui, l] of Object.entries(r.chez ?? {})) { expect(QUETE[id].buts.some((b) => b.t === 'parler' && b.a === qui), `${id} ${qui}`).toBe(true); expect(l.length).toBeGreaterThan(0) }
    for (const l of toutes([...(r.avant ?? []), ...(r.apres ?? []), ...Object.values(r.chez ?? {}).flat()])) if (Array.isArray(l)) expect(l[0] === 'moi' || HABITANTS[l[0]], `${id} ${l[0]}`).toBeTruthy()
  }
  for (const [qui, l] of Object.entries(ECHOS)) { expect(HABITANTS[qui]).toBeTruthy(); l.forEach(([q]) => expect(QUETE[q], q).toBeTruthy()) }
  for (const [qui, cle, n, q] of SOUVENIRS) { expect(HABITANTS[qui] && QUETE[q]).toBeTruthy(); const c = choix.find((x) => !Array.isArray(x) && x.cle === cle); expect(c && !Array.isArray(c) && c.choix[n], cle).toBeTruthy() }
  for (const qui of Object.keys(MURMURES)) expect(HABITANTS[qui]).toBeTruthy()
})
test('toutes les histoires se terminent, dans l’ordre, en suivant la boussole', () => {
  const h = heros()
  for (let tour = 0; h.finies.length < QUETES.length; tour++) {
    expect(tour, `bloqué, reste ${QUETES.filter((q) => !h.finies.includes(q.id)).map((q) => q.id)}`).toBeLessThan(200)
    const q = QUETES.find((x) => dispo(h, x))
    if (!q) { const n = h.niveau; gagnerXp(h, 100); expect(h.niveau > n || h.niveau < 15).toBe(true); continue }
    h.quetes[q.id] = q.buts.map(() => 0)
    q.donne?.forEach(([o, n]) => recevoir(h, o, n, { g: 1 }))
    q.buts.forEach((b, i) => {
      expect(etape(h, q.id)?.texte, `${q.id}/${i}`).toBeTruthy()
      if (b.t === 'donner') { const manque = b.n - combien(h, b.o); if (manque > 0) { expect(etape(h, q.id)!.lieu, `${q.id} ${b.o}`).not.toBeNull(); recevoir(h, b.o, manque, { g: 1 }) } } else h.quetes[q.id][i] = cible(b)
    })
    expect(etape(h, q.id)!.lieu!.id).toBe(q.rend)
    for (const b of q.buts) if (b.t === 'donner') expect(retirer(h, b.o, b.n)).toBe(true)
    delete h.quetes[q.id]; h.finies.push(q.id); gagnerXp(h, q.gain.xp)
    q.gain.objets?.forEach(([o, n]) => recevoir(h, o, n, { g: 1 }))
  }
})
