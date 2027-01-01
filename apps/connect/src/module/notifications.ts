import type { SupabaseClient } from '@supabase/supabase-js'
import { Erreur } from './connect'

/** Notifications « une machine a fini », Nido fermé. Réglage propre à chaque téléphone ou ordinateur. */
export type EtatAlertes = 'oui' | 'non' | 'bloque' | 'accueil' | 'impossible'

const SUJET = 'machines'
/** Cet appareil veut les alertes : si le téléphone perd l'abonnement (ça arrive), on le refait sans rien demander. */
const CLE_VOULU = 'nido.alertes.machines'
const iphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
const possible = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
const octets = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))

export function creerAlertes(client: SupabaseClient, uid: string, sw: string) {
  const appeler = async <T,>(corps: object): Promise<T> => {
    const { data, error } = await client.functions.invoke('nido-alertes', { body: corps })
    if (error) throw new Erreur('reseau', 'Nido ne répond pas. Réessaie.')
    return data as T
  }
  const inscription = async () => {
    await navigator.serviceWorker.register(sw)
    return navigator.serviceWorker.ready
  }
  const abonner = async () => {
    const reg = await inscription()
    const { cle } = await appeler<{ cle: string }>({ action: 'cle' })
    const options = { userVisibleOnly: true, applicationServerKey: octets(cle) }
    let s: PushSubscription
    try {
      s = await reg.pushManager.subscribe(options)
    } catch {
      // Ancien abonnement fait avec une autre clé : on repart de zéro.
      await (await reg.pushManager.getSubscription())?.unsubscribe()
      s = await reg.pushManager.subscribe(options)
    }
    const { endpoint, keys } = s.toJSON()
    const { error } = await client.rpc('nido_push_abonner', { p_endpoint: endpoint, p_p256dh: keys?.p256dh, p_auth: keys?.auth, p_sujet: SUJET })
    if (error) throw new Erreur('abonnement', 'Ce téléphone n’a pas pu être inscrit. Réessaie.')
    localStorage.setItem(CLE_VOULU, uid)
    return endpoint!
  }

  return {
    async etat(): Promise<EtatAlertes> {
      if (!possible()) return iphone() ? 'accueil' : 'impossible'
      if (Notification.permission === 'denied') return 'bloque'
      if (Notification.permission !== 'granted') return 'non'
      const s = await (await inscription()).pushManager.getSubscription()
      if (s) {
        const { data, error } = await client.from('nido_push').select('sujets').eq('endpoint', s.endpoint)
        if (error) throw error
        if ((data as { sujets: string[] }[])[0]?.sujets.includes(SUJET)) return 'oui'
      }
      if (localStorage.getItem(CLE_VOULU) !== uid) return 'non'
      await abonner()
      return 'oui'
    },
    /** À appeler directement depuis un appui : sans ça, l'iPhone ne pose pas la question. */
    async activer(): Promise<EtatAlertes> {
      const r = await Notification.requestPermission()
      if (r !== 'granted') return r === 'denied' ? 'bloque' : 'non'
      const endpoint = await abonner()
      await appeler({ action: 'essai', endpoint }).catch(() => {})
      return 'oui'
    },
    async couper(): Promise<EtatAlertes> {
      const s = await (await inscription()).pushManager.getSubscription()
      if (s) {
        const { error } = await client.rpc('nido_push_retirer', { p_endpoint: s.endpoint, p_sujet: SUJET })
        if (error) throw new Erreur('abonnement', 'Ça n’a pas marché. Réessaie.')
      }
      localStorage.removeItem(CLE_VOULU)
      return 'non'
    },
    /** Connect est à l'écran : ses alertes sont vues, le rond rouge de l'icône suit. */
    async vues(): Promise<void> {
      const { data, error } = await client.rpc('nido_alertes_vues', { p_appli: 'connect' })
      if (!error && 'setAppBadge' in navigator) await navigator.setAppBadge(Number(data) || 0).catch(() => {})
    },
  }
}
