import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import { kit } from './lib/nido'
import { capterRetour, NidoConnect } from './module'

capterRetour()

/** L'enveloppe Nido : connexion et thème. Tout le reste est dans ./module, qui peut vivre dans une autre appli. */
export function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [, redessiner] = useState(0)
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    const stop = kit()?.onChange(() => redessiner((n) => n + 1))
    return () => { data.subscription.unsubscribe(); stop?.() }
  }, [])
  if (session === undefined) return <p className="attente">Chargement…</p>
  if (session === null) {
    kit()?.login()
    return <p className="attente">Connexion via Nido…</p>
  }
  return (
    <main className="page">
      <NidoConnect key={session.user.id} client={supabase} uid={session.user.id} retour="https://diay-ten.vercel.app/connect/" />
    </main>
  )
}
