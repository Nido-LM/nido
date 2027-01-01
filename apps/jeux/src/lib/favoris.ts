import { changerPreference, preferences } from './preferences'

/** Jeux favoris, rangés avec les autres préférences du compte, donc les mêmes sur tous les appareils. */
export const SUJET_FAVORIS = 'jeux.favoris'
export const nettoyer = (x: unknown): string[] => (Array.isArray(x) ? [...new Set(x.filter((i): i is string => typeof i === 'string'))] : [])
export const lireFavoris = async (uid: string) => nettoyer((await preferences(uid)).jeux_favoris)
export async function ecrireFavoris(uid: string, l: string[]) {
  await changerPreference(uid, 'jeux_favoris', () => l)
}
