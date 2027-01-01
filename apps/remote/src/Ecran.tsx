import { useEffect, useRef, useState } from 'react'
import { type Demande, type EtatDirect, ouvrirDirect, type Reponse } from './direct'

type Envoyer = (m: Demande | { q: 'quitter'; id: string }) => void
/** Vient de la box : chaque message n'est lu qu'une fois. */
export type Courrier = { current: ((r: Reponse) => void) | null }

type VideoIphone = HTMLVideoElement & { webkitEnterFullscreen?: () => void }

/** L'écran de la box, ici. Reste en haut de la page : la télécommande dessous continue de marcher. */
export function Ecran({ envoyer, courrier, fermer }: { envoyer: Envoyer; courrier: Courrier; fermer: () => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [etat, setEtat] = useState<EtatDirect>('ouverture')
  const [souci, setSouci] = useState('')
  const [muet, setMuet] = useState(false)
  const [essai, setEssai] = useState(0)
  const parler = useRef(envoyer)
  useEffect(() => { parler.current = envoyer })

  useEffect(() => {
    const v = video.current!
    setEtat('ouverture')
    setSouci('')
    const lire = () => v.play().then(() => setMuet(v.muted), () => {
      // Le navigateur refuse le son tant qu'on n'a pas touché la page : l'image d'abord, le son au premier toucher.
      v.muted = true
      setMuet(true)
      v.play().catch(() => {})
    })
    const d = ouvrirDirect({
      demander: (m) => parler.current(m),
      montrer: (flux) => { if (v.srcObject !== flux) v.srcObject = flux; void lire() },
      dire: (e, s) => { setEtat(e); setSouci(s ?? '') },
    })
    courrier.current = (r) => void d.repondre(r)
    const quitter = () => parler.current({ q: 'quitter', id: d.id })
    // Téléphone verrouillé ou autre appli : au retour, on reprend si la connexion n'a pas tenu.
    const retour = () => { if (!document.hidden) { if (d.vivant()) void lire(); else setEssai((n) => n + 1) } }
    document.addEventListener('visibilitychange', retour)
    addEventListener('pagehide', quitter)
    return () => {
      document.removeEventListener('visibilitychange', retour)
      removeEventListener('pagehide', quitter)
      courrier.current = null
      quitter()
      d.fermer()
      v.srcObject = null
    }
  }, [essai, courrier])

  // L'écran du téléphone ne s'éteint pas pendant qu'on regarde.
  useEffect(() => {
    if (etat !== 'lecture') return
    let garde: WakeLockSentinel | undefined
    let fini = false
    const garder = () => { if (!document.hidden) navigator.wakeLock?.request('screen').then((g) => { if (fini) void g.release(); else garde = g }, () => {}) }
    garder()
    document.addEventListener('visibilitychange', garder)
    return () => { fini = true; document.removeEventListener('visibilitychange', garder); void garde?.release() }
  }, [etat])

  const agrandir = () => {
    const v = video.current as VideoIphone
    if (document.fullscreenElement) void document.exitFullscreen()
    else if (v.requestFullscreen) void v.requestFullscreen().catch(() => v.webkitEnterFullscreen?.())
    else v.webkitEnterFullscreen?.()
  }
  const detacher = () => {
    if (document.pictureInPictureElement) void document.exitPictureInPicture()
    else void video.current!.requestPictureInPicture().catch(() => {})
  }
  return (
    <section className="r-ecran" aria-label="Écran de la box">
      <div className="r-image">
        <video ref={video} playsInline onDoubleClick={agrandir} />
        {etat === 'ouverture' && <p role="status">Connexion à l’écran de la box…</p>}
        {etat === 'coupe' && <div role="alert"><p>{souci}</p><button className="r-doux" onClick={() => setEssai((n) => n + 1)}>Réessayer</button></div>}
        {etat === 'lecture' && muet && <button className="r-doux r-son" onClick={() => { const v = video.current!; v.muted = false; setMuet(false); void v.play() }}>Activer le son</button>}
      </div>
      {etat === 'lecture' && souci && <p className="r-discret" role="status">{souci}</p>}
      <div className="r-gestes">
        <button className="r-doux" disabled={etat !== 'lecture'} onClick={agrandir}>Plein écran</button>
        {document.pictureInPictureEnabled && <button className="r-doux" disabled={etat !== 'lecture'} onClick={detacher}>Petite fenêtre</button>}
        <button className="r-doux" onClick={fermer}>Arrêter</button>
      </div>
    </section>
  )
}
