import { changerPreference, preferences } from './preferences'

/** Étoiles de Huis clos, rangées avec le compte : les mêmes sur tous les appareils. `d` : dossiers, `j` : enquêtes du jour, `n` : enquêtes libres résolues. */
export type Palmares = { d: Record<string, number>; j: Record<string, number>; n: number }
export const VIDE: Palmares = { d: {}, j: {}, n: 0 }
const notes = (x: unknown): Record<string, number> => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).filter((e): e is [string, number] => [1, 2, 3].includes(e[1] as number))) : {})
export const lirePalmares = (x: unknown): Palmares => {
  const p = (x ?? {}) as Partial<Palmares>
  return { d: notes(p.d), j: notes(p.j), n: typeof p.n === 'number' && p.n > 0 ? Math.floor(p.n) : 0 }
}
/** Ajoute un résultat : on garde toujours le meilleur. */
export function ajouter(p: Palmares, id: string, etoiles: number): Palmares {
  if (id.startsWith('jour:')) {
    const j = { ...p.j, [id.slice(5)]: Math.max(etoiles, p.j[id.slice(5)] ?? 0) }
    // Deux mois suffisent.
    return { ...p, j: Object.fromEntries(Object.entries(j).sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, 60)) }
  }
  if (id.startsWith('libre:')) return { ...p, n: p.n + 1 }
  return { ...p, d: { ...p.d, [id]: Math.max(etoiles, p.d[id] ?? 0) } }
}
export const palmares = async (uid: string) => lirePalmares((await preferences(uid)).jeux_huisclos)
export const noterResultat = (uid: string, id: string, etoiles: number) => changerPreference(uid, 'jeux_huisclos', (x) => ajouter(lirePalmares(x), id, etoiles))
