import { useEffect, useMemo, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { creerAlertes, type EtatAlertes } from './notifications'
import { Erreur } from './connect'

const TEXTES: Record<EtatAlertes, string> = {
  oui: 'Une notification arrive sur cet appareil dès qu’une machine a fini, même Nido fermé.',
  non: 'Une notification sur cet appareil dès qu’une machine a fini, même Nido fermé.',
  bloque: 'Les notifications de Nido sont coupées. Rallume-les dans les réglages de cet appareil : Notifications, puis Nido.',
  accueil: 'Ouvre Nido depuis son icône sur l’écran d’accueil. Pour l’ajouter : bouton Partager de Safari, puis « Sur l’écran d’accueil ».',
  impossible: 'Ce navigateur ne sait pas recevoir de notifications.',
}

export function Alertes({ client, uid, sw }: { client: SupabaseClient; uid: string; sw: string }) {
  const alertes = useMemo(() => creerAlertes(client, uid, sw), [client, uid, sw])
  const [etat, setEtat] = useState<EtatAlertes | null>(null)
  const [occupe, setOccupe] = useState(false)
  const [erreur, setErreur] = useState('')
  useEffect(() => { alertes.etat().then(setEtat, () => setEtat('non')) }, [alertes])
  useEffect(() => {
    const voir = () => { if (document.visibilityState === 'visible') alertes.vues().catch(() => {}) }
    voir()
    document.addEventListener('visibilitychange', voir)
    return () => document.removeEventListener('visibilitychange', voir)
  }, [alertes])

  const basculer = async () => {
    setOccupe(true)
    setErreur('')
    try {
      setEtat(await (etat === 'oui' ? alertes.couper() : alertes.activer()))
    } catch (e) {
      setErreur(e instanceof Erreur ? e.message : 'Ça n’a pas marché. Réessaie.')
    }
    setOccupe(false)
  }
  if (!etat) return null
  return (
    <section className="nc-compte nc-alertes">
      <div className="nc-haut">
        <span className="nc-emoji">🔔</span>
        <div className="nc-mots"><h2>Me prévenir</h2><p className="nc-discret">{TEXTES[etat]}</p></div>
        {(etat === 'oui' || etat === 'non') && <button className="nc-marche" role="switch" aria-checked={etat === 'oui'} aria-label="Me prévenir quand une machine a fini" disabled={occupe} onClick={() => void basculer()}><i /></button>}
      </div>
      {erreur && <p className="nc-erreur" role="alert">{erreur}</p>}
    </section>
  )
}
