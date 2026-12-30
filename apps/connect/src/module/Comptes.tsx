import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Erreur, type Groupe, type Liaison, MARQUES, type Marque, ORDRE_MARQUES, type Relais } from './connect'

type Props = {
  relais: Relais
  /** Adresse de la page, où Daikin renvoie la personne. */
  retour: string
  uid: string
  groupes: Groupe[]
  relireGroupes: () => Promise<void>
  /** Mes comptes à moi, pas ceux qu'on partage avec moi. */
  liaisons: Liaison[]
  recevoir: (m: Marque, l: Partial<Liaison>) => void
  feuille?: boolean
  fermer?: () => void
  retirer?: (m: Marque) => void
}

export function Comptes(p: Props) {
  const boite = useRef<HTMLDialogElement>(null)
  useEffect(() => { if (p.feuille) boite.current?.showModal() }, [p.feuille])
  const corps = <div className="nc-comptes">{ORDRE_MARQUES.map((m) => <Compte key={m} marque={m} {...p} liaison={p.liaisons.find((l) => l.marque === m)} />)}{p.liaisons.some((l) => l.etat === 'ok') && p.groupes.map((g) => <Partage key={g.id} g={g} {...p} />)}</div>
  if (!p.feuille) return corps
  return (
    <dialog ref={boite} className="nc-feuille" onClose={p.fermer} onClick={(e) => e.target === boite.current && boite.current?.close()}>
      <div className="nc-feuille-corps">
        <div className="nc-titre"><h2>Comptes reliés</h2><button className="nc-rond" aria-label="Fermer" onClick={() => boite.current?.close()}>✕</button></div>
        {corps}
      </div>
    </dialog>
  )
}

function Compte({ marque, liaison, recevoir, retirer, relais, retour }: Props & { marque: Marque; liaison?: Liaison }) {
  const [ouvert, setOuvert] = useState(false)
  const [sur, setSur] = useState(false)
  const [occupe, setOccupe] = useState(false)
  const [erreur, setErreur] = useState('')
  const [v, setV] = useState({ a: '', b: '' })
  const m = MARQUES[marque]
  const relie = liaison?.etat === 'ok'
  /** Daikin veut un nouvel accord, mais ses codes sont déjà sur le serveur : un seul geste. */
  const gardes = marque === 'daikin' && !!liaison && !relie && !ouvert

  const faire = async (f: () => Promise<void>) => {
    setOccupe(true)
    setErreur('')
    try { await f() } catch (e) { setErreur(e instanceof Erreur ? e.message : 'Ça n’a pas marché. Réessaie.') }
    setOccupe(false)
  }
  const relier = () => faire(async () => {
    if (marque === 'daikin') {
      location.assign((await (gardes ? relais.relierDaikin(retour) : relais.relierDaikin(retour, v.a, v.b))).url)
      return
    }
    const r = marque === 'lifx' ? await relais.relierLifx(v.a) : await relais.relierHon(v.a, v.b)
    setV({ a: '', b: '' })
    setOuvert(false)
    recevoir(marque, { ...r, etat: 'ok' })
  })
  const champ = (cle: 'a' | 'b', nom: string, plus: object = {}) => (
    <label>{nom}<input required value={v[cle]} onChange={(e) => setV({ ...v, [cle]: e.target.value })} autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off" {...plus} /></label>
  )

  return (
    <section className="nc-compte">
      <div className="nc-haut">
        <span className="nc-emoji">{m.emoji}</span>
        <div className="nc-mots"><h2>{m.nom}</h2><p className="nc-discret">{liaison && <i className={`nc-point ${relie ? 'nc-point-ok' : ''}`} />}{relie ? `Connecté · ${liaison.appareils.length} appareil${liaison.appareils.length > 1 ? 's' : ''}` : liaison?.etat === 'a_refaire' ? 'À relier à nouveau' : m.quoi}</p></div>
        {relie
          ? <button className={sur ? 'nc-danger' : 'nc-doux'} disabled={occupe} onClick={() => (sur ? void faire(async () => { await relais.delier(marque); retirer?.(marque) }) : setSur(true))}>{sur ? 'Confirmer' : 'Retirer'}</button>
          : !ouvert && <button className="nc-principal" disabled={occupe} onClick={() => (gardes ? void relier() : setOuvert(true))}>{gardes ? 'Reconnecter' : 'Relier'}</button>}
      </div>
      {gardes && <button className="nc-lien nc-discret" onClick={() => setOuvert(true)}>Saisir d’autres codes</button>}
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
              <li>Clique sur ton nom, « My Apps », puis « + New App ». Nom : « Nido ». « Auth strategy » : « Onecta OIDC ». « Redirect URI » : <Copier texte={retour} /></li>
              <li>Recopie ici ses deux codes (le secret n’est montré qu’une fois). Daikin te demandera ensuite d’accepter.</li>
            </Etapes>
            {champ('a', 'Client ID')}
            {champ('b', 'Client Secret', { type: 'password' })}
          </>}
          {marque === 'box' && <Etapes>
              <li>Sur la box, ouvre le navigateur internet, tape <strong>diay-ten.vercel.app/box</strong> et installe l’appli.</li>
              <li>Ouvre « Nido Box » et suis ce qui s’affiche à la télé.</li>
              <li>Scanne le code de la télé avec l’appareil photo de ton téléphone.</li>
            </Etapes>}
          {marque === 'hon' && <>
            <p className="nc-discret">Le compte de l’appli hOn. Nido lit l’état des machines, il ne les lance pas. Le fabricant n’offre pas d’accès officiel : ça peut s’arrêter de marcher un jour. Choisis un mot de passe que tu n’utilises pas ailleurs.</p>
            {champ('a', 'E-mail hOn', { type: 'email', inputMode: 'email' })}
            {champ('b', 'Mot de passe hOn', { type: 'password' })}
          </>}
          {erreur && <p className="nc-erreur" role="alert">{erreur}</p>}
          <div className="nc-gestes">
            <button type="button" className="nc-doux" onClick={() => { setOuvert(false); setErreur(''); setV({ a: '', b: '' }) }}>{marque === 'box' ? 'Fermer' : 'Annuler'}</button>
            {marque !== 'box' && <button className="nc-principal" disabled={occupe}>{occupe ? 'Connexion…' : marque === 'daikin' ? 'Continuer chez Daikin' : 'Relier'}</button>}
          </div>
        </form>
      )}
      {!ouvert && erreur && <p className="nc-erreur" role="alert">{erreur}</p>}
    </section>
  )
}

/** Un interrupteur par groupe : ses membres voient et commandent tous mes appareils, sans jamais voir mes codes. */
function Partage({ g, uid, relais, relireGroupes }: Props & { g: Groupe }) {
  const [occupe, setOccupe] = useState(false)
  const [erreur, setErreur] = useState('')
  const autres = g.membres.filter((m) => m.id !== uid).map((m) => m.nom)
  const noms = autres.length > 1 ? `${autres.slice(0, -1).join(', ')} et ${autres.at(-1)}` : autres[0]
  const basculer = async () => {
    setOccupe(true)
    setErreur('')
    try {
      await relais.partager(uid, g)
      await relireGroupes()
    } catch (e) {
      setErreur(e instanceof Erreur ? e.message : 'Ça n’a pas marché. Réessaie.')
    }
    setOccupe(false)
  }
  return (
    <section className="nc-compte nc-partage">
      <div className="nc-haut">
        <span className="nc-emoji">👥</span>
        <div className="nc-mots"><h2>Partager avec {noms}</h2><p className="nc-discret">{g.partage ? `Tes appareils se commandent aussi depuis ${autres.length > 1 ? 'leurs comptes' : 'son compte'}` : 'Voir et commander tes appareils, sans tes codes'}</p></div>
        <button className="nc-marche" role="switch" aria-checked={!!g.partage} aria-label={`Partager avec ${noms}`} disabled={occupe} onClick={() => void basculer()}><i /></button>
      </div>
      {erreur && <p className="nc-erreur" role="alert">{erreur}</p>}
    </section>
  )
}

const Etapes = ({ children }: { children: ReactNode }) => <ol>{children}</ol>
const Lien = ({ vers, children }: { vers: string; children: ReactNode }) => <a href={vers} target="_blank" rel="noreferrer">{children}</a>
function Copier({ texte }: { texte: string }) {
  const [fait, setFait] = useState(false)
  return <button type="button" className="nc-copier" onClick={() => void navigator.clipboard.writeText(texte).then(() => setFait(true), () => {})}><code>{texte}</code> {fait ? 'Copié' : 'Copier'}</button>
}
