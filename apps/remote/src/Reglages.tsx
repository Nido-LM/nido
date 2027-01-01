import { useCallback, useEffect, useRef, useState } from 'react'
import { type Box, type Groupe, message, type Relais } from './relais'

/** Relier une box : tout se passe sur la télé, puis on scanne son code. */
export function Installer() {
  return (
    <section className="r-bloc">
      <h2>📺 Relier une box TV</h2>
      <p className="r-discret">Formuler et autres box Android.</p>
      <ol>
        <li>Sur la box, ouvre le navigateur internet, tape <strong>diay-ten.vercel.app/box</strong> et installe l’appli.</li>
        <li>Ouvre « Nido Box » et suis ce qui s’affiche à la télé.</li>
        <li>Scanne le code de la télé avec l’appareil photo de ton téléphone.</li>
      </ol>
    </section>
  )
}

export function Reglages({ relais, uid, mienne, fermer, retiree }: { relais: Relais; uid: string; mienne?: Box; fermer: () => void; retiree: () => Promise<void> }) {
  const boite = useRef<HTMLDialogElement>(null)
  const [groupes, setGroupes] = useState<Groupe[]>([])
  const [sur, setSur] = useState(false)
  const [occupe, setOccupe] = useState(false)
  const [erreur, setErreur] = useState('')
  const lire = useCallback(() => relais.groupes().then(setGroupes), [relais])
  useEffect(() => { boite.current?.showModal() }, [])
  useEffect(() => { lire().catch((e) => setErreur(message(e))) }, [lire])

  const faire = async (f: () => Promise<unknown>) => {
    setOccupe(true)
    setErreur('')
    try { await f() } catch (e) { setErreur(message(e)) }
    setOccupe(false)
  }
  return (
    <dialog ref={boite} className="r-feuille" aria-label="Réglages" onClose={fermer} onClick={(e) => e.target === boite.current && boite.current?.close()}>
      <div className="r-feuille-corps">
        <div className="r-titre"><h2>Réglages</h2><button className="r-rond" aria-label="Fermer" onClick={() => boite.current?.close()}>✕</button></div>
        {mienne ? (
          <section className="r-bloc r-ligne">
            <div className="r-mots"><h2>{mienne.nom}</h2><p className="r-discret">Reliée à ton compte</p></div>
            <button className={sur ? 'r-danger' : 'r-doux'} disabled={occupe} onClick={() => (sur ? void faire(async () => { await relais.retirer(); await retiree(); boite.current?.close() }) : setSur(true))}>{sur ? 'Confirmer' : 'Retirer'}</button>
          </section>
        ) : <Installer />}
        {mienne && groupes.map((g) => {
          const noms = new Intl.ListFormat('fr').format(g.membres.filter((m) => m.id !== uid).map((m) => m.nom))
          return (
            <section key={g.id} className="r-bloc r-ligne">
              <div className="r-mots"><h2>Partager avec {noms}</h2><p className="r-discret">Le même partage que Nido Connect : tes lampes, clims et machines en font partie.</p></div>
              <button className="r-marche" role="switch" aria-checked={!!g.partage} aria-label={`Partager avec ${noms}`} disabled={occupe} onClick={() => void faire(async () => { await relais.partager(g); await lire() })}><i /></button>
            </section>
          )
        })}
        {erreur && <p className="r-erreur" role="alert">{erreur}</p>}
      </div>
    </dialog>
  )
}
