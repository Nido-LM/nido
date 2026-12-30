import { useEffect, useRef, useState, type PointerEvent as Pointeur, type ReactNode } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { type EtatBox, type Message, ouvrirBox, TOUCHES as T, chiffre } from './box'
import type { Relais } from './connect'

type Envoyer = (m: Message) => void
const ETATS: Record<EtatBox, string> = {
  attente: 'Connexion…', absente: 'La box ne répond pas', touches: 'Ouvre Nido Box sur la télé', prete: 'Connectée',
}

/** La télécommande de la box, en plein écran sur téléphone : touches ou souris, et de quoi écrire dans les deux. */
export function Tele({ nom, client, relais, proprietaire, fermer }: { nom: string; client: SupabaseClient; relais: Relais; proprietaire: string; fermer: () => void }) {
  const boite = useRef<HTMLDialogElement>(null)
  const lien = useRef<ReturnType<typeof ouvrirBox>>(undefined)
  const [etat, setEtat] = useState<EtatBox>('attente')
  const [souci, setSouci] = useState('')
  const [mode, setMode] = useState<'touches' | 'souris'>('touches')
  useEffect(() => { boite.current?.showModal() }, [])
  useEffect(() => {
    const l = ouvrirBox(client, () => relais.seance(proprietaire), (e, s) => { setEtat(e); setSouci(s ?? '') })
    lien.current = l
    return () => l.fermer()
  }, [client, relais, proprietaire])
  const envoyer: Envoyer = (m) => lien.current?.envoyer(m)

  return (
    <dialog ref={boite} className="nc-feuille nc-tele" onClose={fermer} onClick={(e) => e.target === boite.current && boite.current?.close()}>
      <div className="nc-feuille-corps">
        <div className="nc-titre">
          <Touche code={T.marche} nom="Allumer ou éteindre" envoyer={envoyer} classe="nc-rond nc-veille">⏻</Touche>
          <div className="nc-mots"><h2>{nom}</h2><p className="nc-discret" role="status"><i className="nc-voyant" data-etat={etat} />{souci || ETATS[etat]}</p></div>
          <button className="nc-rond" aria-label="Fermer" onClick={() => boite.current?.close()}>✕</button>
        </div>
        <div className="nc-modes" role="radiogroup" aria-label="Mode">
          <button role="radio" aria-checked={mode === 'touches'} onClick={() => setMode('touches')}>Télécommande</button>
          <button role="radio" aria-checked={mode === 'souris'} onClick={() => setMode('souris')}>Souris</button>
        </div>
        {mode === 'touches' ? <Touches envoyer={envoyer} /> : <Souris envoyer={envoyer} />}
        <Ecrire envoyer={envoyer} />
      </div>
    </dialog>
  )
}

/** Part dès qu'on pose le doigt. Avec `repete`, continue tant qu'on reste appuyé. */
function Touche({ code, nom, envoyer, repete, classe = '', children }: { code: number; nom: string; envoyer: Envoyer; repete?: boolean; classe?: string; children: ReactNode }) {
  const minuteur = useRef<ReturnType<typeof setTimeout>>(undefined)
  const lacher = () => clearTimeout(minuteur.current)
  useEffect(() => lacher, [])
  const appuyer = () => envoyer({ q: 'touche', v: code })
  const encore = () => { appuyer(); minuteur.current = setTimeout(encore, 140) }
  return (
    <button className={`nc-touche ${classe}`} aria-label={nom} onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => { if (e.button) return; navigator.vibrate?.(8); appuyer(); if (repete) minuteur.current = setTimeout(encore, 420) }}
      onPointerUp={lacher} onPointerCancel={lacher} onPointerLeave={lacher}
      onClick={(e) => { if (e.detail === 0) appuyer() }}>{children}</button>
  )
}

function Touches({ envoyer }: { envoyer: Envoyer }) {
  const [chiffres, setChiffres] = useState(false)
  const t = (code: number, nom: string, signe: ReactNode, plus: { repete?: boolean; classe?: string } = {}) =>
    <Touche code={code} nom={nom} envoyer={envoyer} {...plus}>{signe}</Touche>
  return (
    <>
      <div className="nc-croix">
        {t(T.haut, 'Haut', '▲', { repete: true, classe: 'nc-h' })}
        {t(T.gauche, 'Gauche', '◀︎', { repete: true, classe: 'nc-g' })}
        {t(T.ok, 'OK', 'OK', { classe: 'nc-ok' })}
        {t(T.droite, 'Droite', '▶︎', { repete: true, classe: 'nc-d' })}
        {t(T.bas, 'Bas', '▼', { repete: true, classe: 'nc-b' })}
      </div>
      <Navigation envoyer={envoyer} />
      <div className="nc-trio">
        {t(T.moinsFort, 'Moins fort', '🔉', { repete: true })}{t(T.muet, 'Couper le son', '🔇')}{t(T.plusFort, 'Plus fort', '🔊', { repete: true })}
        {t(T.reculer, 'Reculer', '⏪︎')}{t(T.lecture, 'Lecture ou pause', '⏯︎')}{t(T.avancer, 'Avancer', '⏩︎')}
        {t(T.chaineMoins, 'Chaîne précédente', 'CH −', { repete: true })}
        <button className="nc-touche" aria-expanded={chiffres} aria-label="Chiffres" onClick={() => setChiffres(!chiffres)}>123</button>
        {t(T.chainePlus, 'Chaîne suivante', 'CH +', { repete: true })}
        {chiffres && [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <Touche key={n} code={chiffre(n)} nom={String(n)} envoyer={envoyer}>{n}</Touche>)}
        {chiffres && <>{t(T.guide, 'Guide des programmes', 'Guide')}{t(chiffre(0), '0', '0')}<span /></>}
      </div>
    </>
  )
}

function Navigation({ envoyer }: { envoyer: Envoyer }) {
  return (
    <div className="nc-trio">
      <Touche code={T.retour} nom="Retour" envoyer={envoyer}>↩︎ Retour</Touche>
      <Touche code={T.accueil} nom="Accueil" envoyer={envoyer}>Accueil</Touche>
      <Touche code={T.menu} nom="Menu" envoyer={envoyer}>☰ Menu</Touche>
    </div>
  )
}

/** Pavé tactile : un doigt déplace la flèche, un appui bref clique, un appui long fait un clic long, deux doigts défilent. */
function Souris({ envoyer }: { envoyer: Envoyer }) {
  const doigts = useRef(new Map<number, { x: number; y: number }>())
  const geste = useRef({ dx: 0, dy: 0, defile: 0, chemin: 0, debut: 0, deux: false, fait: false })
  const vidange = useRef<ReturnType<typeof setTimeout>>(undefined)
  const long = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => { clearTimeout(vidange.current); clearTimeout(long.current) }, [])

  // Au plus vingt envois par seconde : les petits déplacements sont additionnés.
  const vider = () => {
    clearTimeout(vidange.current)
    vidange.current = undefined
    const g = geste.current
    if (g.dx || g.dy) envoyer({ q: 'souris', x: Math.round(g.dx * 10) / 10, y: Math.round(g.dy * 10) / 10 })
    if (Math.abs(g.defile) >= 0.2) { envoyer({ q: 'defiler', y: Math.round(g.defile * 10) / 10 }); g.defile = 0 }
    g.dx = g.dy = 0
  }
  const bientot = () => { vidange.current ??= setTimeout(vider, 50) }

  const poser = (e: Pointeur<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    doigts.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const g = geste.current
    clearTimeout(long.current)
    if (doigts.current.size > 1) { g.deux = true; return }
    Object.assign(g, { chemin: 0, debut: Date.now(), deux: false, fait: false })
    long.current = setTimeout(() => { g.fait = true; navigator.vibrate?.(20); envoyer({ q: 'clic', long: true }) }, 600)
  }
  const glisser = (e: Pointeur<HTMLDivElement>) => {
    const avant = doigts.current.get(e.pointerId)
    if (!avant) return
    const dx = e.clientX - avant.x, dy = e.clientY - avant.y
    doigts.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const g = geste.current
    g.chemin += Math.hypot(dx, dy)
    if (g.chemin > 8) clearTimeout(long.current)
    if (g.deux) g.defile += dy / 60
    else {
      const vite = Math.min(3, 1.4 + Math.hypot(dx, dy) / 8)
      g.dx += dx * vite
      g.dy += dy * vite
    }
    bientot()
  }
  const lever = (e: Pointeur<HTMLDivElement>) => {
    if (!doigts.current.delete(e.pointerId)) return
    clearTimeout(long.current)
    const g = geste.current
    if (doigts.current.size) return
    if (e.type === 'pointerup' && !g.fait && !g.deux && g.chemin <= 8 && Date.now() - g.debut < 600) { g.dx = g.dy = 0; envoyer({ q: 'clic' }) } else vider()
  }
  return (
    <>
      <div className="nc-pave" role="application" aria-label="Pavé tactile" onPointerDown={poser} onPointerMove={glisser} onPointerUp={lever} onPointerCancel={lever}
        onContextMenu={(e) => e.preventDefault()} onWheel={(e) => { geste.current.defile -= e.deltaY / 100; bientot() }}>
        <p className="nc-discret">Glisse pour bouger, touche pour cliquer.<br />Deux doigts pour défiler.</p>
      </div>
      <Navigation envoyer={envoyer} />
    </>
  )
}

function Ecrire({ envoyer }: { envoyer: Envoyer }) {
  const [texte, setTexte] = useState('')
  return (
    <form className="nc-ecrire" onSubmit={(e) => { e.preventDefault(); if (texte) envoyer({ q: 'texte', v: texte }); setTexte('') }}>
      <input value={texte} maxLength={500} placeholder="Écrire sur la télé" aria-label="Écrire sur la télé" autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} enterKeyHint="send"
        onChange={(e) => setTexte(e.target.value)} />
      {texte
        ? <button className="nc-principal">Envoyer</button>
        : <><Touche code={T.effacer} nom="Effacer une lettre" envoyer={envoyer} repete>⌫</Touche><Touche code={T.ok} nom="Valider" envoyer={envoyer}>⏎</Touche></>}
    </form>
  )
}
