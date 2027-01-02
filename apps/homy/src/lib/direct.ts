import { useEffect, useRef } from 'react'
import { ECRIT, supabase } from './supabase'

// Le même contenu sur tous les appareils du foyer. Quand l'un enregistre quelque chose, il prévient les autres, qui relisent le serveur.
// Le message est vide : il dit seulement « relis », et chaque lecture passe par les règles d'accès habituelles.
const CHANGE = 'homy:change'

export function usePrevenir(foyer: string | undefined) {
  useEffect(() => {
    if (!foyer) return
    let attente: ReturnType<typeof setTimeout> | undefined
    let pret = false
    const canal = supabase.channel(`homy-${foyer}`)
    canal.on('broadcast', { event: 'change' }, () => window.dispatchEvent(new Event(CHANGE))).subscribe((etat) => { pret = etat === 'SUBSCRIBED' })
    // Plusieurs écritures de suite ne font qu'un message. Sans temps réel, la relecture régulière prend le relais.
    const ecrit = () => { clearTimeout(attente); attente = setTimeout(() => { if (pret) void canal.send({ type: 'broadcast', event: 'change', payload: {} }) }, 300) }
    window.addEventListener(ECRIT, ecrit)
    return () => { clearTimeout(attente); window.removeEventListener(ECRIT, ecrit); void supabase.removeChannel(canal) }
  }, [foyer])
}

/** Relit quand un autre appareil a enregistré, au retour sur l'appli, au retour du réseau, et toutes les 20 s tant qu'elle est visible. */
export function useAJour(relire: () => void) {
  const f = useRef(relire)
  f.current = relire
  useEffect(() => {
    const si = () => { if (document.visibilityState === 'visible') f.current() }
    const quand = [CHANGE, 'focus', 'online']
    for (const e of quand) window.addEventListener(e, si)
    document.addEventListener('visibilitychange', si)
    const minuteur = setInterval(si, 20_000)
    return () => {
      for (const e of quand) window.removeEventListener(e, si)
      document.removeEventListener('visibilitychange', si)
      clearInterval(minuteur)
    }
  }, [])
}
