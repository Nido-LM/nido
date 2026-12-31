import { expect, test } from 'vitest'
import { chemin, LIBRE, VOISINES } from './grille'
import { CARTE, CARTES, passage, voisineDe, type Cote } from './monde'
import { placer } from './combat'

test('chaque carte est d’un seul tenant, et tout y est accessible', () => {
  for (const c of CARTES) {
    const ok = (z: number) => c.sol[z] === LIBRE
    expect(c.sol.filter((x) => x === LIBRE).length, c.id).toBeGreaterThan(110)
    const va = (z: number) => chemin(c.arrivee, z, ok) !== null
    expect(ok(c.arrivee), c.id).toBe(true)
    for (const x of ['d', 'g', 'h', 'b'] as Cote[]) if (voisineDe(c, x)) expect(va(passage(x)), `${c.id} sortie ${x}`).toBe(true)
    for (const r of [...c.recoltes, ...c.ateliers]) expect(VOISINES[r.c].some((v) => ok(v) && va(v)), `${c.id} ${JSON.stringify(r)}`).toBe(true)
    for (const p of c.pnj) expect(va(p.c), `${c.id} ${p.id}`).toBe(true)
    if (c.porte) expect(va(c.porte), `${c.id} porte`).toBe(true)
  }
})
test('les cartes voisines se touchent dans les deux sens', () => {
  const inv = { d: 'g', g: 'd', h: 'b', b: 'h' } as const
  for (const c of CARTES) for (const x of ['d', 'g', 'h', 'b'] as Cote[]) { const v = voisineDe(c, x); if (v) expect(voisineDe(v, inv[x])).toBe(c) }
  expect(CARTE.village).toBeTruthy()
})
test('il y a toujours la place de se battre', () => {
  for (const c of CARTES) for (let g = 0; g < 12; g++) {
    const [a, b] = placer(c.sol, c.arrivee, { g })
    expect(a.length, c.id).toBeGreaterThanOrEqual(4)
    expect(b.length, c.id).toBeGreaterThanOrEqual(5)
    expect(new Set([...a, ...b]).size).toBe(a.length + b.length)
  }
})
