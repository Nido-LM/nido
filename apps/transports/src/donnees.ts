import { FunctionsHttpError } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import type { Etat, Gare, Ligne, Reglages, Trains, Trajet } from './transports'

async function relais<T>(corps: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('transports-relais', { body: corps })
  if (!error) return data as T
  const dit = error instanceof FunctionsHttpError ? ((await error.context.json().catch(() => null)) as { erreur?: string } | null)?.erreur : null
  throw new Error(dit ?? 'Nido ne répond pas. Vérifie ta connexion.')
}
export const message = (e: unknown) => (e instanceof Error ? e.message : 'Nido ne répond pas.')

export const catalogue = async () => (await relais<{ lignes: Ligne[] }>({ action: 'catalogue' })).lignes
export const garesDe = async (ligne: string) => (await relais<{ gares: Gare[] }>({ action: 'gares', ligne })).gares
export const etats = (lignes: Ligne[]) => relais<{ etats: Record<string, Etat | null>; erreur: string | null }>({ action: 'etat', lignes: lignes.map((l) => l.id) })
export const trains = (t: Trajet) => relais<Trains>({ action: 'trains', ligne: t.ligne, de: t.de.id, vers: t.vers.id })

export async function lireReglages(uid: string): Promise<Reglages | null> {
  const { data, error } = await supabase.from('transports_reglages').select('lignes, trajet').eq('user_id', uid).maybeSingle()
  if (error) throw error
  return data as Reglages | null
}
export async function ecrireReglages(uid: string, r: Reglages): Promise<void> {
  const { error } = await supabase.from('transports_reglages').upsert({ user_id: uid, ...r, maj_le: new Date().toISOString() })
  if (error) throw error
}
