import { useEffect, useRef, useState, type ReactNode } from 'react'
import { delier, Erreur, type Liaison, MARQUES, type Marque, ORDRE_MARQUES, relierDaikin, relierHon, relierLifx, RETOUR_DAIKIN } from '../lib/maison'

type Props = {
  liaisons: Liaison[]
  recevoir: (m: Marque, l: Partial<Liaison>) => void
  feuille?: boolean
  fermer?: () => void
  retirer?: (m: Marque) => void
}

export function Comptes(p: Props) {
  const boite = useRef<HTMLDialogElement>(null)
  useEffect(() => { if (p.feuille) boite.current?.showModal() }, [p.feuille])
  const corps = <div className="comptes">{ORDRE_MARQUES.map((m) => <Compte key={m} marque={m} {...p} liaison={p.liaisons.find((l) => l.marque === m)} />)}</div>
  if (!p.feuille) return corps
  return (
    <dialog ref={boite} className="feuille" onClose={p.fermer} onClick={(e) => e.target === boite.current && boite.current?.close()}>
      <div className="feuille-corps">
        <div className="titre"><h2>Comptes reliés</h2><button className="rond" aria-label="Fermer" onClick={() => boite.current?.close()}>✕</button></div>
        {corps}
      </div>
    </dialog>
  )
}

function Compte({ marque, liaison, recevoir, retirer }: Props & { marque: Marque; liaison?: Liaison }) {
  const [ouvert, setOuvert] = useState(false)
  const [sur, setSur] = useState(false)
  const [occupe, setOccupe] = useState(false)
  const [erreur, setErreur] = useState('')
  const [v, setV] = useState({ a: '', b: '' })
  const m = MARQUES[marque]
  const relie = liaison?.etat === 'ok'

  const faire = async (f: () => Promise<void>) => {
    setOccupe(true)
    setErreur('')
    try { await f() } catch (e) { setErreur(e instanceof Erreur ? e.message : 'Ça n’a pas marché. Réessaie.') }
    setOccupe(false)
  }
  const relier = () => faire(async () => {
    if (marque === 'daikin') {
      location.assign((await relierDaikin(v.a, v.b)).url)
      return
    }
    const r = marque === 'lifx' ? await relierLifx(v.a) : await relierHon(v.a, v.b)
    setV({ a: '', b: '' })
    setOuvert(false)
    recevoir(marque, { ...r, etat: 'ok' })
  })
  const champ = (cle: 'a' | 'b', nom: string, plus: object = {}) => (
    <label>{nom}<input required value={v[cle]} onChange={(e) => setV({ ...v, [cle]: e.target.value })} autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off" {...plus} /></label>
  )

  return (
    <section className="compte">
      <div className="haut">
        <span className="emoji">{m.emoji}</span>
        <div className="mots"><h2>{m.nom}</h2><p className="discret">{relie ? `${liaison.appareils.length} appareil${liaison.appareils.length > 1 ? 's' : ''}` : liaison?.etat === 'a_refaire' ? 'À relier à nouveau' : m.quoi}</p></div>
        {relie
          ? <button className={sur ? 'danger' : 'doux'} disabled={occupe} onClick={() => (sur ? void faire(async () => { await delier(marque); retirer?.(marque) }) : setSur(true))}>{sur ? 'Confirmer' : 'Retirer'}</button>
          : !ouvert && <button className="principal" onClick={() => setOuvert(true)}>Relier</button>}
      </div>
      {!relie && ouvert && (
        <form onSubmit={(e) => { e.preventDefault(); void relier() }}>
          {marque === 'lifx' && <>
            <Etapes>
              <li>Ouvre <Lien vers="https://cloud.lifx.com/settings">les réglages LIFX</Lien> et connecte-toi avec le compte de l’appli.</li>
              <li>Touche « Generate New Token », écris « Nido », puis valide.</li>
              <li>Copie le code affiché (il n’est montré qu’une fois) et colle-le ici.</li>
            </Etapes>
            {champ('a', 'Code LIFX', { type: 'password' })}
          </>}
          {marque === 'daikin' && <>
            <Etapes>
              <li>Ouvre <Lien vers="https://developer.cloud.daikineurope.com">le site développeur de Daikin</Lien> avec le même e-mail et la même façon de te connecter que dans l’appli Onecta.</li>
              <li>Dans « My Apps », crée une application nommée « Nido », avec cette adresse de retour (« Redirect URI ») : <Copier texte={RETOUR_DAIKIN} /></li>
              <li>Recopie ici ses deux codes (le secret n’est montré qu’une fois). Daikin te demandera ensuite d’accepter.</li>
            </Etapes>
            {champ('a', 'Client ID')}
            {champ('b', 'Client Secret', { type: 'password' })}
          </>}
          {marque === 'hon' && <>
            <p className="discret">Le compte de l’appli hOn. Nido lit l’état des machines, il ne les lance pas. Le fabricant n’offre pas d’accès officiel : ça peut s’arrêter de marcher un jour. Choisis un mot de passe que tu n’utilises pas ailleurs.</p>
            {champ('a', 'E-mail hOn', { type: 'email', inputMode: 'email' })}
            {champ('b', 'Mot de passe hOn', { type: 'password' })}
          </>}
          {erreur && <p className="erreur" role="alert">{erreur}</p>}
          <div className="gestes">
            <button type="button" className="doux" onClick={() => { setOuvert(false); setErreur(''); setV({ a: '', b: '' }) }}>Annuler</button>
            <button className="principal" disabled={occupe}>{occupe ? 'Connexion…' : marque === 'daikin' ? 'Continuer chez Daikin' : 'Relier'}</button>
          </div>
        </form>
      )}
      {relie && erreur && <p className="erreur" role="alert">{erreur}</p>}
    </section>
  )
}

const Etapes = ({ children }: { children: ReactNode }) => <ol>{children}</ol>
const Lien = ({ vers, children }: { vers: string; children: ReactNode }) => <a href={vers} target="_blank" rel="noreferrer">{children}</a>
function Copier({ texte }: { texte: string }) {
  const [fait, setFait] = useState(false)
  return <button type="button" className="copier" onClick={() => void navigator.clipboard.writeText(texte).then(() => setFait(true), () => {})}><code>{texte}</code> {fait ? 'Copié' : 'Copier'}</button>
}
