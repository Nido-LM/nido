import { useCallback, useEffect, useRef, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import { kit } from './lib/nido'
import { useServeur } from './lib/serveur'
import {
  appliquer, commander, type Appareil, Erreur, finirDaikin, lire, type Liaison, liaisons, MARQUES, type Marque, type Ordre, ORDRE_MARQUES,
} from './lib/maison'
import { Carte } from './composants/Carte'
import { Comptes } from './composants/Comptes'

/** Retour de Daikin : le code est retiré de l'adresse tout de suite, et survit à un passage par la connexion Nido. */
const RETOUR = 'nido.maison.daikin'
const adresse = new URL(location.href)
if (adresse.searchParams.has('state')) {
  sessionStorage.setItem(RETOUR, JSON.stringify({ code: adresse.searchParams.get('code'), etat: adresse.searchParams.get('state') }))
  history.replaceState(null, '', adresse.pathname)
}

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
  return <Maison key={session.user.id} uid={session.user.id} />
}

const message = (e: unknown) => (e instanceof Erreur ? e.message : 'Quelque chose n’a pas marché. Réessaie.')

function Maison({ uid }: { uid: string }) {
  const [vues, setVues] = useState<Liaison[] | null>(null)
  const [soucis, setSoucis] = useState<Partial<Record<Marque, string>>>({})
  const [info, setInfo] = useState('')
  const [comptes, setComptes] = useState(false)
  const [force, setForce] = useState(false)
  const [, minute] = useState(0)
  /** Commandes en route par marque : une lecture arrivée entre-temps ne doit pas ramener l'ancien état à l'écran. */
  const enRoute = useRef<Partial<Record<Marque, number>>>({})

  const recevoir = useCallback((marque: Marque, l: Partial<Liaison>) =>
    setVues((v) => {
      const autres = (v ?? []).filter((x) => x.marque !== marque)
      return [...autres, { marque, etat: 'ok', appareils: [], lu_le: null, ...v?.find((x) => x.marque === marque), ...l }]
    }), [])

  const lireTout = useCallback(async (forcer: boolean) => {
    const rangees = await liaisons()
    setVues((v) => rangees.map((r) => (enRoute.current[r.marque] ? v?.find((x) => x.marque === r.marque) ?? r : r)))
    await Promise.all(rangees.filter((r) => r.etat === 'ok').map(async ({ marque }) => {
      try {
        const lu = await lire(marque, forcer)
        if (!enRoute.current[marque]) recevoir(marque, lu)
        setSoucis((s) => ({ ...s, [marque]: undefined }))
      } catch (e) {
        if (e instanceof Erreur && e.code === 'a_refaire') recevoir(marque, { etat: 'a_refaire' })
        else setSoucis((s) => ({ ...s, [marque]: message(e) }))
      }
    }))
  }, [recevoir])

  // Le relais garde la dernière lecture : redemander chaque minute n'interroge les marques que quand il le faut.
  const { erreur, recharger } = useServeur(uid, () => lireTout(false).then(() => true), { periode: 60_000 })

  useEffect(() => {
    const t = setInterval(() => minute((n) => n + 1), 20_000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    const brut = sessionStorage.getItem(RETOUR)
    if (!brut) return
    sessionStorage.removeItem(RETOUR)
    const { code, etat } = JSON.parse(brut) as { code: string | null; etat: string }
    if (!code) { setInfo('Connexion Daikin annulée.'); return }
    setInfo('Connexion à Daikin…')
    finirDaikin(code, etat).then(
      (r) => { recevoir('daikin', { ...r, etat: 'ok' }); setInfo(r.appareils.length ? 'Tes clims sont là.' : 'Daikin est relié, mais aucune clim n’est sur ce compte.') },
      (e) => setInfo(message(e)),
    )
  }, [recevoir])

  const ordonner = async (a: Appareil, ordre: Ordre) => {
    const m = a.marque
    const avec = (f: (x: Appareil) => Appareil) =>
      setVues((v) => v?.map((l) => (l.marque === m ? { ...l, appareils: l.appareils.map((x) => (x.id === a.id ? f(x) : x)) } : l)) ?? v)
    enRoute.current[m] = (enRoute.current[m] ?? 0) + 1
    avec((x) => appliquer(x, ordre))
    setInfo('')
    try {
      await commander(a, ordre)
    } catch (e) {
      setInfo(message(e))
      avec(() => a)
    } finally {
      enRoute.current[m]! -= 1
    }
  }

  const actualiser = async () => {
    setForce(true)
    await lireTout(true).catch((e) => setInfo(message(e)))
    setForce(false)
  }

  if (!vues) return <p className="attente">{erreur ? <>Nido ne répond pas. <button className="lien" onClick={() => void recharger()}>Réessayer</button></> : 'Chargement…'}</p>

  const parMarque = ORDRE_MARQUES.map((m) => vues.find((v) => v.marque === m)).filter((v): v is Liaison => !!v)
  const appareils = parMarque.filter((l) => l.etat === 'ok').flatMap((l) => l.appareils)
  const actifs = appareils.filter((a) => a.allume || a.cycle === 'en_cours').length
  const reliees = parMarque.some((l) => l.etat !== 'attente')

  return (
    <main className="appli">
      <header className="titre">
        <div>
          <h1>Maison</h1>
          {appareils.length > 0 && <p className="discret">{actifs === 0 ? 'Tout est éteint' : `${actifs} appareil${actifs > 1 ? 's' : ''} en marche`}</p>}
        </div>
        {reliees && (
          <div className="gestes">
            <button className="rond" aria-label="Actualiser" disabled={force} onClick={() => void actualiser()}><span className={force ? 'tourne' : ''}>↻</span></button>
            <button className="rond" aria-label="Comptes reliés" onClick={() => setComptes(true)}>⚙︎</button>
          </div>
        )}
      </header>

      {info && <p className="info" role="status">{info}<button className="lien" aria-label="Fermer" onClick={() => setInfo('')}>✕</button></p>}
      {parMarque.map((l) => l.etat === 'a_refaire'
        ? <p key={l.marque} className="info alerte">{MARQUES[l.marque].nom} demande une nouvelle connexion.<button className="lien" onClick={() => setComptes(true)}>Relier</button></p>
        : soucis[l.marque] && <p key={l.marque} className="info alerte">{soucis[l.marque]}</p>)}

      {!reliees ? (
        <>
          <p className="accueil">Relie tes marques une seule fois. Ensuite, tout se commande d’ici.</p>
          <Comptes liaisons={parMarque} recevoir={recevoir} />
        </>
      ) : appareils.length ? (
        <div className="cartes">{appareils.map((a) => <Carte key={`${a.marque}:${a.id}`} a={a} ordonner={(o) => void ordonner(a, o)} />)}</div>
      ) : <p className="discret">Aucun appareil trouvé sur tes comptes.</p>}

      {comptes && <Comptes feuille liaisons={parMarque} recevoir={recevoir} fermer={() => setComptes(false)} retirer={(m) => setVues((v) => v?.filter((x) => x.marque !== m) ?? v)} />}
    </main>
  )
}
