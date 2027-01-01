import { type ReactNode, useEffect, useRef, useState } from 'react'
import type { Source } from './connect'
import { TOUCHES as T } from './box'
import { allerA, type Manette, ouvrirMenu, SENS } from './sources'

type Props = {
  sources: Source[]
  /** Faux si Nido n'a pas pu les garder. */
  garder: (s: Source[]) => Promise<boolean>
  manette: Manette
  /** Le pad de la télécommande, branché sur `appuyer`. */
  pad: (appuyer: (code: number) => void) => ReactNode
  /** Quand on règle un bouton, il prend la place du reste de la télécommande. */
  children: ReactNode
}

/** Les boutons « PS5 », « Box »… : un appui, et la télé change de source. */
export function Sources({ sources, garder, manette, pad, children }: Props) {
  /** Le bouton qu'on règle : son rang, ou la fin de la liste pour un nouveau. */
  const [regle, setRegle] = useState<number | null>(null)
  const [modifier, setModifier] = useState(false)
  const [route, setRoute] = useState<string | null>(null)
  const [souci, setSouci] = useState('')

  const aller = async (s: Source) => {
    setSouci('')
    setRoute(s.nom)
    try {
      await allerA(manette, s.chemin)
    } catch (e) {
      setSouci((e as Error).message)
    }
    setRoute(null)
  }
  if (regle !== null) {
    return <Regler source={sources[regle]} manette={manette} pad={pad} fermer={() => { setRegle(null); setModifier(false) }}
      garder={(s) => garder(s ? [...sources.slice(0, regle), s, ...sources.slice(regle + 1)] : sources.filter((_, i) => i !== regle))} />
  }
  return (
    <>
      {children}
      <div className="nc-sources">
        {sources.map((s, i) => (
          <button key={i} className="nc-touche" disabled={route !== null} aria-label={modifier ? `Modifier ${s.nom}` : `Mettre ${s.nom}`}
            onClick={() => (modifier ? setRegle(i) : void aller(s))}>{modifier && '✎ '}{s.nom}</button>
        ))}
        {!modifier && sources.length < 12 && <button className="nc-touche nc-ajout" disabled={route !== null} onClick={() => setRegle(sources.length)}>＋ Source</button>}
      </div>
      {(route || souci) && <p className="nc-discret" role="status">{route ? `La télé passe sur ${route}…` : souci}</p>}
      {sources.length > 0 && !route && <button className="nc-lien nc-modifier" onClick={() => setModifier(!modifier)}>{modifier ? 'Terminé' : 'Modifier les sources'}</button>}
    </>
  )
}

function Regler({ source, garder, manette, pad, fermer }: { source?: Source; garder: (s: Source | null) => Promise<boolean>; manette: Manette; pad: Props['pad']; fermer: () => void }) {
  const [nom, setNom] = useState(source?.nom ?? '')
  const [etape, setEtape] = useState<'nom' | 'menu' | 'montrer' | 'garde'>('nom')
  const [souci, setSouci] = useState('')
  const chemin = useRef('')
  const la = useRef(true)
  useEffect(() => { la.current = true; return () => { la.current = false } }, [])
  const propre = nom.trim()

  const finir = async (s: Source | null) => {
    setSouci('')
    setEtape('garde')
    if (await garder(s)) fermer()
    else { setEtape('nom'); setSouci('Nido n’a pas pu le garder. Réessaie.') }
  }
  const montrer = async () => {
    setSouci('')
    setEtape('menu')
    chemin.current = ''
    try {
      await ouvrirMenu(manette)
      if (la.current) setEtape('montrer')
    } catch (e) {
      setSouci((e as Error).message)
      setEtape('nom')
    }
  }
  const appuyer = (code: number) => {
    const c = SENS[code]
    if (!c && code !== T.ok) return
    if (c && chemin.current.length >= 40) return
    manette.appuyer(code)
    if (c) chemin.current += c
    else void finir({ nom: propre, chemin: chemin.current })
  }

  if (etape === 'menu' || etape === 'garde') return <p className="nc-relier">{etape === 'menu' ? 'J’ouvre le menu Source sur la télé…' : 'Un instant…'}</p>
  if (etape === 'montrer') {
    return (
      <>
        <p className="nc-montrer" role="status">Regarde la télé : va sur <b>{propre}</b> avec le pad, puis touche <b>OK</b>.</p>
        {pad(appuyer)}
        <div className="nc-gestes nc-fin"><button className="nc-doux" onClick={fermer}>Annuler</button><button className="nc-doux" onClick={() => void montrer()}>Recommencer</button></div>
      </>
    )
  }
  return (
    <form className="nc-regler" onSubmit={(e) => { e.preventDefault(); if (propre) void (source ? finir({ ...source, nom: propre }) : montrer()) }}>
      <label>Nom du bouton<input value={nom} maxLength={20} placeholder="PS5" autoComplete="off" autoCorrect="off" enterKeyHint="done" onChange={(e) => setNom(e.target.value)} /></label>
      {!source && <p className="nc-discret">Ensuite, tu me montres une fois où elle est sur la télé.</p>}
      {souci && <p className="nc-erreur" role="alert">{souci}</p>}
      <button className="nc-principal" disabled={!propre}>{source ? 'Garder ce nom' : 'Continuer'}</button>
      {source && <button type="button" className="nc-doux" disabled={!propre} onClick={() => void montrer()}>Montrer à nouveau la source</button>}
      {source && <button type="button" className="nc-doux nc-erreur" onClick={() => void finir(null)}>Supprimer</button>}
      <button type="button" className="nc-lien" onClick={fermer}>Annuler</button>
    </form>
  )
}
