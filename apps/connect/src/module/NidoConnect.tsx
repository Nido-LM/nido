import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useServeur } from './serveur'
import { type Appareil, appliquer, creerRelais, Erreur, type Liaison, MARQUES, type Marque, type Ordre, ORDRE_MARQUES } from './connect'
import { Carte } from './Carte'
import { Comptes } from './Comptes'
import { CLE_RETOUR } from './retour'
import './connect.css'

const message = (e: unknown) => (e instanceof Erreur ? e.message : 'Quelque chose n’a pas marché. Réessaie.')

type Props = {
  /** Client Supabase de l'appli qui accueille le module, déjà connecté. */
  client: SupabaseClient
  uid: string
  /** Adresse complète de la page qui affiche le module. À ajouter aussi à RETOURS, dans connect-relais. */
  retour: string
  titre?: string
}

export function NidoConnect({ client, uid, retour, titre = 'Connect' }: Props) {
  const relais = useMemo(() => creerRelais(client), [client])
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
    const rangees = await relais.liaisons()
    setVues((v) => rangees.map((r) => (enRoute.current[r.marque] ? v?.find((x) => x.marque === r.marque) ?? r : r)))
    await Promise.all(rangees.filter((r) => r.etat === 'ok').map(async ({ marque }) => {
      try {
        const lu = await relais.lire(marque, forcer)
        if (!enRoute.current[marque]) recevoir(marque, lu)
        setSoucis((s) => ({ ...s, [marque]: undefined }))
      } catch (e) {
        if (e instanceof Erreur && e.code === 'a_refaire') recevoir(marque, { etat: 'a_refaire' })
        else setSoucis((s) => ({ ...s, [marque]: message(e) }))
      }
    }))
  }, [recevoir, relais])

  // Le relais garde la dernière lecture : redemander chaque minute n'interroge les marques que quand il le faut.
  const { erreur, recharger } = useServeur(uid, () => lireTout(false).then(() => true), { periode: 60_000 })

  useEffect(() => {
    const t = setInterval(() => minute((n) => n + 1), 20_000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    const brut = sessionStorage.getItem(CLE_RETOUR)
    if (!brut) return
    sessionStorage.removeItem(CLE_RETOUR)
    const { code, etat } = JSON.parse(brut) as { code: string | null; etat: string }
    if (!code) { setInfo('Connexion Daikin annulée.'); return }
    setInfo('Connexion à Daikin…')
    relais.finirDaikin(code, etat).then(
      (r) => { recevoir('daikin', { ...r, etat: 'ok' }); setInfo(r.appareils.length ? 'Tes clims sont là.' : 'Daikin est relié, mais aucune clim n’est sur ce compte.') },
      (e) => setInfo(message(e)),
    )
  }, [recevoir, relais])

  const ordonner = async (a: Appareil, ordre: Ordre) => {
    const m = a.marque
    const avec = (f: (x: Appareil) => Appareil) =>
      setVues((v) => v?.map((l) => (l.marque === m ? { ...l, appareils: l.appareils.map((x) => (x.id === a.id ? f(x) : x)) } : l)) ?? v)
    enRoute.current[m] = (enRoute.current[m] ?? 0) + 1
    avec((x) => appliquer(x, ordre))
    setInfo('')
    try {
      await relais.commander(a, ordre)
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

  if (!vues) return <p className="nc nc-discret">{erreur ? <>Nido ne répond pas. <button className="nc-lien" onClick={() => void recharger()}>Réessayer</button></> : 'Chargement…'}</p>

  const parMarque = ORDRE_MARQUES.map((m) => vues.find((v) => v.marque === m)).filter((v): v is Liaison => !!v)
  const appareils = parMarque.filter((l) => l.etat === 'ok').flatMap((l) => l.appareils)
  const actifs = appareils.filter((a) => a.allume || a.cycle === 'en_cours').length
  const reliees = parMarque.some((l) => l.etat !== 'attente')

  return (
    <div className="nc nc-appli">
      <header className="nc-titre">
        <div>
          <h1>{titre}</h1>
          {appareils.length > 0 && <p className="nc-discret">{actifs === 0 ? 'Tout est éteint' : `${actifs} appareil${actifs > 1 ? 's' : ''} en marche`}</p>}
        </div>
        {reliees && (
          <div className="nc-gestes">
            <button className="nc-rond" aria-label="Actualiser" disabled={force} onClick={() => void actualiser()}><span className={force ? 'nc-tourne' : ''}>↻</span></button>
            <button className="nc-rond" aria-label="Comptes reliés" onClick={() => setComptes(true)}>⚙︎</button>
          </div>
        )}
      </header>

      {info && <p className="nc-info" role="status">{info}<button className="nc-lien" aria-label="Fermer" onClick={() => setInfo('')}>✕</button></p>}
      {parMarque.map((l) => l.etat === 'a_refaire'
        ? <p key={l.marque} className="nc-info nc-alerte">{MARQUES[l.marque].nom} demande une nouvelle connexion.<button className="nc-lien" onClick={() => setComptes(true)}>Relier</button></p>
        : soucis[l.marque] && <p key={l.marque} className="nc-info nc-alerte">{soucis[l.marque]}</p>)}

      {!reliees ? (
        <>
          <p className="nc-accueil">Relie tes marques une seule fois. Ensuite, tout se commande d’ici.</p>
          <Comptes relais={relais} retour={retour} liaisons={parMarque} recevoir={recevoir} />
        </>
      ) : appareils.length ? (
        <div className="nc-cartes">{appareils.map((a) => <Carte key={`${a.marque}:${a.id}`} a={a} ordonner={(o) => void ordonner(a, o)} />)}</div>
      ) : <p className="nc-discret">Aucun appareil trouvé sur tes comptes.</p>}

      {comptes && <Comptes feuille relais={relais} retour={retour} liaisons={parMarque} recevoir={recevoir} fermer={() => setComptes(false)} retirer={(m) => setVues((v) => v?.filter((x) => x.marque !== m) ?? v)} />}
    </div>
  )
}
