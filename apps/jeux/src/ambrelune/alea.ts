/** Hasard rejouable : la graine est rangée dans l'état, deux appareils tirent donc la même chose. */
export type Graine = { g: number }
export function tirer(s: Graine): number {
  s.g = (s.g + 0x6d2b79f5) | 0
  let t = Math.imul(s.g ^ (s.g >>> 15), 1 | s.g)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
export const entre = (s: Graine, [a, b]: readonly [number, number]) => a + Math.floor(tirer(s) * (b - a + 1))
export const parmi = <T,>(s: Graine, l: readonly T[]): T => l[Math.floor(tirer(s) * l.length)]
export const graineDe = (t: string) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return h | 0 }
