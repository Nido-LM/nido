import { supabase } from './supabase'

// Ne redonner le code qu'une fois, même avec plusieurs appareils. Ce que le premier retient (lib/banque.ts) est le code, chiffré par un secret
// que seule la clé d'accès Face ID ou Touch ID peut rendre. Cette clé suit la personne d'un appareil à l'autre (trousseau iCloud par exemple) ;
// Homy fait suivre le code chiffré (table homy_reliures, lisible par elle seule). Le serveur ne peut pas l'ouvrir.
const ici = (qui: string) => `nido-banque-partage.${qui}` // le nom choisi par lib/banque.ts
const refusee = (qui: string) => `homy-reliure-refusee.${qui}`

/** L'appli Nido pour Mac ne sait pas utiliser Touch ID (limite de sa fenêtre) : le code y reste nécessaire, et une reliure n'y servirait à rien. */
export const sansFaceId = () => typeof PublicKeyCredential === 'undefined'
  || (window as unknown as { __APPLI_MERE__?: { systeme: string } }).__APPLI_MERE__?.systeme === 'macos'

/** À la première lecture : reçoit la reliure d'un autre appareil, ou donne la sienne si le serveur n'en a pas. Une panne ne bloque rien. */
export async function accorderReliure(qui: string): Promise<void> {
  if (sansFaceId()) return
  const locale = localStorage.getItem(ici(qui))
  const { data, error } = await supabase.from('homy_reliures').select('reliure').eq('user_id', qui).limit(1)
  if (error) return
  const serveur = (data as { reliure: string }[])[0]?.reliure
  if (locale && !serveur) await envoyerReliure(qui)
  else if (!locale && serveur && serveur !== localStorage.getItem(refusee(qui))) localStorage.setItem(ici(qui), serveur)
}

/** Après « Activer Face ID ». */
export async function envoyerReliure(qui: string): Promise<void> {
  const reliure = localStorage.getItem(ici(qui))
  if (reliure) await supabase.from('homy_reliures').upsert({ user_id: qui, reliure }, { onConflict: 'user_id' })
}

/** Face ID n'a pas pu ouvrir ici et le code a servi : on oublie cette reliure sur cet appareil, et Homy repropose d'activer Face ID. */
export function refuserReliure(qui: string): void {
  const reliure = localStorage.getItem(ici(qui))
  if (reliure) localStorage.setItem(refusee(qui), reliure)
  localStorage.removeItem(ici(qui))
}
