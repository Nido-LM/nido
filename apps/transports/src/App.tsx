import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import { kit } from './lib/nido'
import { useServeur } from './lib/serveur'
import { lireReglages } from './donnees'
import { Choix } from './Choix'
import { Encart } from './Encart'
import { Lignes } from './Lignes'

/** /transports/?encart : seulement le prochain train, pour la tablette de l'entrée. */
const ENCART = new URLSearchParams(location.search).has('encart')

export function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])
  useEffect(() => { if (session === null) kit()?.login() }, [session])
  if (session === undefined) return <p className="t-attente">Chargement…</p>
  if (session === null) return <p className="t-attente">Connexion via Nido…</p>
  return <Transports key={session.user.id} uid={session.user.id} />
}

function Transports({ uid }: { uid: string }) {
  const { donnees: reglages, erreur, recharger } = useServeur(uid, () => lireReglages(uid), { sujets: ['transports'] })
  const [changer, setChanger] = useState(false)
  if (reglages === undefined) {
    return <p className="t-attente">{erreur ? <>Nido ne répond pas. <button className="t-lien" onClick={() => void recharger()}>Réessayer</button></> : 'Chargement…'}</p>
  }
  if (ENCART && reglages) return <Encart reglages={reglages} />
  return (
    <main className="t-page">
      {reglages && !changer
        ? <Lignes reglages={reglages} changer={() => setChanger(true)} />
        : <Choix uid={uid} avant={reglages} fini={() => setChanger(false)} annuler={reglages ? () => setChanger(false) : undefined} />}
    </main>
  )
}
