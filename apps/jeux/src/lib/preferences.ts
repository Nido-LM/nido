import { supabase } from './supabase'

/**
 * Préférences du compte (portail_profiles.preferences), partagées par toutes les applis de Nido.
 * On relit juste avant d'écrire, une écriture à la fois, pour ne toucher à aucune autre préférence.
 */
type Prefs = Record<string, unknown>
export async function preferences(uid: string): Promise<Prefs> {
  const { data, error } = await supabase.from('portail_profiles').select('preferences').eq('user_id', uid).maybeSingle()
  if (error) throw new Error(error.message)
  return (data?.preferences as Prefs | null) ?? {}
}
let file: Promise<unknown> = Promise.resolve()
/** `calcul` reçoit la valeur du serveur et rend celle à ranger. */
export function changerPreference<T>(uid: string, cle: string, calcul: (avant: unknown) => T): Promise<T> {
  const suite = file.then(async () => {
    const p = await preferences(uid)
    const v = calcul(p[cle])
    const { error } = await supabase.from('portail_profiles').upsert({ user_id: uid, preferences: { ...p, [cle]: v } })
    if (error) throw new Error(error.message)
    return v
  })
  file = suite.catch(() => {})
  return suite
}
