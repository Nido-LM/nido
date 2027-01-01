import { useEffect, useRef, useState } from 'react'
import { type EtatDirect, type Lecture, ouvrirDirect, type Reponse } from './direct'
import { type Message, TOUCHES as T } from './box'

type Envoyer = (m: Message) => void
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
  const [lecture, setLecture] = useState<Recu>()
  const id = useRef('')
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
    id.current = d.id
    courrier.current = (r) => { if (r.id === d.id && r.lecture) setLecture({ ...r.lecture, recu: Date.now() }); else void d.repondre(r) }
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
    const cadre = v.parentElement!
    // Le cadre entier, pour garder nos commandes. L'iPhone ne sait agrandir que la vidéo seule.
    if (document.fullscreenElement) void document.exitFullscreen()
    else if (document.fullscreenEnabled) void cadre.requestFullscreen().catch(() => {})
    else v.webkitEnterFullscreen?.()
  }
  const detacher = () => {
    if (document.pictureInPictureElement) void document.exitPictureInPicture()
    else void video.current!.requestPictureInPicture().catch(() => {})
  }
  return (
    <section className="r-ecran" aria-label="Écran de la box">
      <div className="r-image">
        <video ref={video} playsInline />
        {etat === 'ouverture' && <p role="status">Connexion à l’écran de la box…</p>}
        {etat === 'coupe' && <div role="alert"><p>{souci}</p><button className="r-doux" onClick={() => setEssai((n) => n + 1)}>Réessayer</button></div>}
        {etat === 'lecture' && <Commandes lecture={lecture} envoyer={envoyer} id={id} agrandir={agrandir} />}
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

type Recu = Lecture & { recu: number }
const heure = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000)), h = Math.floor(s / 3600), deux = (n: number) => String(n).padStart(2, '0')
  return h ? `${h}:${deux(Math.floor(s / 60) % 60)}:${deux(s % 60)}` : `${Math.floor(s / 60)}:${deux(s % 60)}`
}

/** Un toucher sur l'image les montre, puis elles s'effacent. Sans nouvelles de l'appli de la box, il reste les touches de la télécommande. */
function Commandes({ lecture, envoyer, id, agrandir }: { lecture?: Recu; envoyer: Envoyer; id: { current: string }; agrandir: () => void }) {
  const [vues, setVues] = useState(false)
  const [glisse, setGlisse] = useState<number>()
  const [touche, setTouche] = useState(0)
  const [, battre] = useState(0)
  const parler = useRef(envoyer)
  useEffect(() => { parler.current = envoyer })
  useEffect(() => {
    if (!vues) return
    const demander = () => parler.current({ q: 'lecture', id: id.current })
    demander()
    const nouvelles = setInterval(demander, 5000)
    const horloge = setInterval(() => battre((n) => n + 1), 500)
    return () => { clearInterval(nouvelles); clearInterval(horloge) }
  }, [vues, id])
  const tenue = glisse !== undefined
  useEffect(() => {
    if (!vues || tenue) return
    const t = setTimeout(() => setVues(false), 4000)
    return () => clearTimeout(t)
  }, [vues, tenue, touche])

  const sait = lecture?.joue !== undefined
  const duree = lecture?.duree ?? 0
  const ici = glisse ?? Math.min(duree || Infinity, (lecture?.ou ?? 0) + (lecture?.joue ? Date.now() - lecture.recu : 0))
  const aller = (ms: number) => envoyer({ q: 'lecture', id: id.current, v: 'aller', ms: Math.round(Math.max(0, duree ? Math.min(ms, duree) : ms)) })
  const sauter = (s: number) => { if (sait && lecture?.glisse) aller(ici + s * 1000); else envoyer({ q: 'touche', v: s < 0 ? T.reculer : T.avancer }) }
  const lacher = () => { if (glisse !== undefined) { aller(glisse); setGlisse(undefined) } }
  return (
    <div className="r-commandes" data-vues={vues || undefined} onPointerDown={() => setTouche((n) => n + 1)}>
      <button className="r-voile" aria-label={vues ? 'Cacher les commandes' : 'Montrer les commandes'} onClick={() => setVues(!vues)} onDoubleClick={agrandir} />
      {vues && <>
        <div className="r-centre">
          <button aria-label="Reculer" onClick={() => sauter(-10)}>{lecture?.glisse ? '−10 s' : '⏪︎'}</button>
          <button className="r-jouer" aria-label={sait ? (lecture?.joue ? 'Pause' : 'Lecture') : 'Lecture ou pause'} onClick={() => envoyer({ q: 'lecture', id: id.current, v: lecture?.joue === false ? 'jouer' : 'pause' })}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={!sait ? 'M3 5v14l9-7zM14 5h3v14h-3zM19 5h3v14h-3z' : lecture?.joue ? 'M6 5h4v14H6zM14 5h4v14h-4z' : 'M7 4v16l13-8z'} /></svg>
          </button>
          <button aria-label="Avancer" onClick={() => sauter(10)}>{lecture?.glisse ? '+10 s' : '⏩︎'}</button>
        </div>
        {duree > 0 && (
          <div className="r-barre">
            <span>{heure(ici)}</span>
            <input type="range" min={0} max={duree} step={1000} value={ici} disabled={!lecture?.glisse} aria-label="Position dans le programme" aria-valuetext={heure(ici)}
              onChange={(e) => setGlisse(+e.target.value)} onPointerUp={lacher} onKeyUp={lacher} onBlur={lacher} />
            <span>{heure(duree)}</span>
          </div>
        )}
      </>}
    </div>
  )
}
