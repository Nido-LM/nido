import { useEffect, useMemo, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import { kit } from './lib/nido'
import { apresEcriture, useServeur } from './lib/serveur'
import { capterCode, prendreCode } from './code'
import { creerRelais, message } from './relais'
import { Installer, Reglages } from './Reglages'
import { Telecommande } from './Telecommande'

capterCode()

export function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])
  useEffect(() => { if (session === null) kit()?.login() }, [session])
  if (session === undefined) return <p className="r-attente">Chargement…</p>
  if (session === null) return <p className="r-attente">Connexion via Nido…</p>
  return <main className="r-page"><Remote key={session.user.id} uid={session.user.id} /></main>
}

const CHOISIE = 'nido.remote.choisie'

/** S'ouvre droit sur la télécommande. Sans box, explique comment en relier une. */
function Remote({ uid }: { uid: string }) {
  const relais = useMemo(() => creerRelais(supabase, uid), [uid])
  const { donnees: boites, erreur, recharger, remplacer } = useServeur(uid, relais.boites, { sujets: ['remote'] })
  const [choisie, setChoisie] = useState(() => localStorage.getItem(CHOISIE))
  const [reglages, setReglages] = useState(false)
  const [info, setInfo] = useState('')
  const choisir = (id: string) => { localStorage.setItem(CHOISIE, id); setChoisie(id) }

  useEffect(() => {
    const secret = prendreCode()
    if (!secret) return
    // Un lien reçu ne doit pas pouvoir brancher la télécommande sur la box de quelqu'un d'autre sans qu'on le voie.
    if (!confirm('Relier la box TV affichée à l’écran ?')) return
    setInfo('Je relie la box…')
    apresEcriture(relais.relier(secret), 'remote').then((r) => { choisir(r.appareils[0].id); setInfo('') }, (e) => setInfo(message(e)))
  }, [relais])

  if (!boites) return <p className="r-discret">{erreur ? <>Nido ne répond pas. <button className="r-lien" onClick={() => void recharger()}>Réessayer</button></> : 'Chargement…'}</p>
  const box = boites.find((b) => b.id === choisie) ?? boites[0]
  return (
    <>
      {info && <p className="r-info" role="status">{info}<button className="r-lien" aria-label="Fermer" onClick={() => setInfo('')}>✕</button></p>}
      {boites.length > 1 && (
        <div className="r-modes" role="radiogroup" aria-label="Box">
          {boites.map((b, i) => <button key={b.id} role="radio" aria-checked={b === box} onClick={() => choisir(b.id)}>{boites.some((x) => x !== b && x.nom === b.nom) ? `${b.nom} ${i + 1}` : b.nom}</button>)}
        </div>
      )}
      {box ? (
        <Telecommande key={`${box.proprietaire}:${box.id}`} nom={box.nom} client={supabase} seance={() => relais.seance(box.proprietaire)} sources={box.sources} regler={() => setReglages(true)}
          garder={async (sources) => {
            try {
              await relais.garderSources(box, sources)
              remplacer((v) => v?.map((b) => (b.id === box.id ? { ...b, sources } : b)))
              void recharger()
              return true
            } catch {
              return false
            }
          }} />
      ) : <><h1>Remote</h1><Installer /></>}
      {reglages && <Reglages relais={relais} uid={uid} mienne={boites.find((b) => b.proprietaire === uid)} fermer={() => setReglages(false)} retiree={recharger} />}
    </>
  )
}
