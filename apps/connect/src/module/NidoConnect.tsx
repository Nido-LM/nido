import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useServeur } from './serveur'
import { type Appareil, appliquer, assembler, creerRelais, Erreur, type Groupe, type Liaison, MARQUES, type Marque, type Ordre, ORDRE_MARQUES } from './connect'
import { Carte } from './Carte'
import { Comptes } from './Comptes'
import { Tele } from './Tele'
import { CLE_BOX, CLE_RETOUR } from './retour'
import './connect.css'

const cle = (l: Pick<Liaison, 'proprietaire' | 'marque'>) => `${l.proprietaire}:${l.marque}`
const message = (e: unknown) => (e instanceof Erreur ? e.message : 'Quelque chose n’a pas marché. Réessaie.')

type Props = {
  /** Client Supabase de l'appli qui accueille le module, déjà connecté. */
  client: SupabaseClient
  uid: string
  /** Adresse complète de la page qui affiche le module. À ajouter aussi à RETOURS, dans connect-relais. */
  retour: string
  titre?: string
  /** « iphone » : grand titre, verre et icônes, comme l'accueil Nido en affichage iPhone. */
  affichage?: 'iphone'
}

export function NidoConnect({ client, uid, retour, titre = 'Connect', affichage }: Props) {
  const relais = useMemo(() => creerRelais(client), [client])
  const [vues, setVues] = useState<Liaison[] | null>(null)
  const [soucis, setSoucis] = useState<Partial<Record<string, string>>>({})
  const [groupes, setGroupes] = useState<Groupe[]>([])
  const [info, setInfo] = useState('')
  const [comptes, setComptes] = useState(false)
  const [tele, setTele] = useState<{ nom: string; proprietaire: string } | null>(null)
  const [force, setForce] = useState(false)
  /** Accès refusés que le relais est en train d'essayer de rétablir. */
  const [essais, setEssais] = useState<string[]>([])
  const [, minute] = useState(0)
  /** Commandes en route par compte : une lecture arrivée entre-temps ne doit pas ramener l'ancien état à l'écran. */
  const enRoute = useRef<Partial<Record<string, number>>>({})

  /** Les accès refusés sont essayés à nouveau à chaque ouverture (ou retour) dans l'appli, pas à chaque minute. */
  const ouverture = useRef(true)
  useEffect(() => {
    const cacher = () => { if (document.visibilityState === 'hidden') ouverture.current = true }
    document.addEventListener('visibilitychange', cacher)
    return () => document.removeEventListener('visibilitychange', cacher)
  }, [])

  const changer = useCallback((qui: Pick<Liaison, 'proprietaire' | 'marque'>, l: Partial<Liaison>) =>
    setVues((v) => {
      const avant = v?.find((x) => cle(x) === cle(qui))
      return [...(v ?? []).filter((x) => x !== avant), { etat: 'ok', appareils: [], lu_le: null, ...avant, proprietaire: qui.proprietaire, marque: qui.marque, ...l }]
    }), [])
  const recevoir = useCallback((marque: Marque, l: Partial<Liaison>) => changer({ proprietaire: uid, marque }, l), [changer, uid])

  const lireGroupes = useCallback(() => relais.groupes(uid).then(setGroupes), [relais, uid])
  // Sans les groupes, on perd seulement les prénoms et le bouton de partage : l'appli marche quand même.
  useEffect(() => { lireGroupes().catch(() => {}) }, [lireGroupes])

  const lireTout = useCallback(async (forcer: boolean) => {
    const rangees = await relais.liaisons()
    const relancer = forcer || ouverture.current
    ouverture.current = false
    const aLire = rangees.filter((r) => r.etat === 'ok' || (relancer && r.etat === 'a_refaire'))
    setEssais(aLire.filter((r) => r.etat === 'a_refaire').map(cle))
    setVues((v) => rangees.map((r) => (enRoute.current[cle(r)] ? v?.find((x) => cle(x) === cle(r)) ?? r : r)))
    await Promise.all(aLire.map(async (r) => {
      const c = cle(r)
      try {
        const lu = await relais.lire(r, forcer)
        if (!enRoute.current[c]) changer(r, { ...lu, etat: 'ok' })
        setSoucis((s) => ({ ...s, [c]: undefined }))
      } catch (e) {
        if (e instanceof Erreur && e.code === 'a_refaire') changer(r, { etat: 'a_refaire' })
        else setSoucis((s) => ({ ...s, [c]: message(e) }))
      } finally {
        setEssais((x) => x.filter((y) => y !== c))
      }
    }))
  }, [changer, relais])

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

  useEffect(() => {
    const secret = sessionStorage.getItem(CLE_BOX)
    if (!secret) return
    sessionStorage.removeItem(CLE_BOX)
    // Un lien reçu ne doit pas pouvoir brancher la télécommande sur la box de quelqu'un d'autre sans qu'on le voie.
    if (!confirm('Relier la box TV affichée à l’écran ?')) return
    relais.relierBox(secret).then(
      (r) => { recevoir('box', { ...r, etat: 'ok' }); setTele({ nom: r.appareils[0].nom, proprietaire: uid }) },
      (e) => setInfo(message(e)),
    )
  }, [recevoir, relais, uid])

  const ordonner = async (l: Liaison, a: Appareil, ordre: Ordre): Promise<boolean> => {
    const m = cle(l)
    const avec = (f: (x: Appareil) => Appareil) =>
      setVues((v) => v?.map((l) => (cle(l) === m ? { ...l, appareils: l.appareils.map((x) => (x.id === a.id ? f(x) : x)) } : l)) ?? v)
    enRoute.current[m] = (enRoute.current[m] ?? 0) + 1
    avec((x) => appliquer(x, ordre))
    setInfo('')
    try {
      await relais.commander(l, a, ordre)
      return true
    } catch (e) {
      setInfo(message(e))
      avec(() => a)
      return false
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

  const miennes = ORDRE_MARQUES.map((m) => vues.find((v) => v.marque === m && v.proprietaire === uid)).filter((v): v is Liaison => !!v)
  const appareils = assembler(vues, uid)
  const actifs = appareils.filter(({ a }) => a.allume || a.cycle === 'en_cours').length
  const reliees = vues.some((l) => l.etat === 'ok' || (l.etat === 'a_refaire' && l.proprietaire === uid))
  const maBox = tele ? appareils.find(({ l, a }) => a.marque === 'box' && l.proprietaire === tele.proprietaire) : undefined
  const prenom = (id: string) => groupes.flatMap((g) => g.membres).find((m) => m.id === id)?.nom ?? 'La personne qui partage'
  const comptesProps = { relais, retour, uid, recevoir, groupes, relireGroupes: lireGroupes, liaisons: miennes }

  return (
    <div className={`nc nc-appli ${affichage === 'iphone' ? 'nc-ios' : ''}`}>
      <header className="nc-titre">
        <div>
          {affichage === 'iphone' && <p className="nc-date">{new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</p>}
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
      {vues.map((l) => essais.includes(cle(l))
        ? <p key={cle(l)} className="nc-info" role="status">Reconnexion à {MARQUES[l.marque].nom}…</p>
        : l.etat === 'a_refaire'
        ? l.proprietaire === uid
          ? <p key={cle(l)} className="nc-info nc-alerte">{MARQUES[l.marque].nom} demande une nouvelle connexion.<button className="nc-lien" onClick={() => setComptes(true)}>Relier</button></p>
          : <p key={cle(l)} className="nc-info nc-alerte">{prenom(l.proprietaire)} doit relier {MARQUES[l.marque].nom} à nouveau.</p>
        : soucis[cle(l)] && <p key={cle(l)} className="nc-info nc-alerte">{soucis[cle(l)]}</p>)}

      {!reliees ? (
        <>
          <p className="nc-accueil">Relie tes marques une seule fois. Ensuite, tout se commande d’ici.</p>
          <Comptes {...comptesProps} />
        </>
      ) : appareils.length ? (
        <div className="nc-cartes">{appareils.map(({ l, a }) => <Carte key={`${a.marque}:${a.id}`} a={a} ordonner={(o) => ordonner(l, a, o)} ouvrir={() => setTele({ nom: a.nom, proprietaire: l.proprietaire })} />)}</div>
      ) : <p className="nc-discret">Aucun appareil trouvé sur tes comptes.</p>}

      {tele && <Tele {...tele} client={client} relais={relais} sources={maBox?.a.sources ?? []} fermer={() => setTele(null)}
        garder={async (s) => !!maBox && ordonner(maBox.l, maBox.a, { quoi: 'sources', sources: s })} />}
      {comptes && <Comptes feuille {...comptesProps} fermer={() => setComptes(false)} retirer={(m) => setVues((v) => v?.filter((x) => x.marque !== m || x.proprietaire !== uid) ?? v)} />}
    </div>
  )
}
