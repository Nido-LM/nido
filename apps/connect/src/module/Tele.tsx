import { useEffect, useRef, useState, type KeyboardEvent as Clavier, type PointerEvent as Pointeur, type ReactNode } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { type EtatBox, type EtatTele, type Fiche, type Message, ouvrirBox, pourLaTele, TOUCHES as T, chiffre, ecart, VERSION_BOX } from './box'
import { type Cote, coteAu, sensDe } from './pad'
import type { Relais, Source } from './connect'
import { Sources } from './Sources'
import type { Manette } from './sources'

type Envoyer = (m: Message) => void
const ETATS: Record<EtatBox, string> = {
  attente: 'Connexion…', absente: 'La box ne répond pas', touches: 'Ouvre Nido Box sur la télé', prete: 'Connectée',
}

const ETATS_TELE: Record<EtatTele, string> = {
  AUCUNE: 'Pas encore reliée', CHERCHE: 'Recherche de la télé…', INTROUVABLE: 'Télé introuvable', ACCORD: 'En attente de ton accord',
  REFUSEE: 'Accord à donner', ALLUMEE: 'Allumée', ETEINTE: 'Éteinte',
}

/** Ces touches ne changent pas de champ sur la télé : on peut continuer à écrire. */
const SANS_BOUGER: number[] = [T.effacer, T.moinsFort, T.plusFort, T.muet]

/** Le texte du téléphone, recopié sur la télé au fil de la frappe. */
function useEcriture(envoyer: Envoyer, prete: boolean) {
  const [texte, setTexte] = useState('')
  const voulu = useRef('')
  const ecrit = useRef('')
  const minuteur = useRef<ReturnType<typeof setTimeout>>(undefined)
  const recopier = () => {
    clearTimeout(minuteur.current)
    minuteur.current = undefined
    if (!prete) return
    const e = ecart(ecrit.current, voulu.current)
    ecrit.current = voulu.current
    for (let i = 0; i < e.effacer; i++) envoyer({ q: 'touche', v: T.effacer })
    if (e.texte) envoyer({ q: 'texte', v: e.texte })
  }
  const derniere = useRef(recopier)
  useEffect(() => { derniere.current = recopier })
  // Écrit avant que la box soit prête : part dès qu'elle l'est.
  useEffect(() => { if (prete) derniere.current() }, [prete])
  useEffect(() => () => clearTimeout(minuteur.current), [])
  return {
    texte,
    changer(t: string) {
      setTexte(t)
      voulu.current = t
      // Un court délai : un mot corrigé par le clavier arrive en plusieurs changements.
      minuteur.current ??= setTimeout(() => derniere.current(), 90)
    },
    /** On change de champ ou de page : ce qui est écrit reste sur la télé, et on repart de zéro ici. */
    finir() {
      recopier()
      voulu.current = ecrit.current = ''
      setTexte('')
    },
  }
}

/** La télécommande de la box, en plein écran sur téléphone : l'essentiel d'abord, le reste derrière « Plus d'options ». */
export function Tele({ nom, client, relais, proprietaire, sources, garder, fermer }: {
  nom: string; client: SupabaseClient; relais: Relais; proprietaire: string; sources: Source[]; garder: (s: Source[]) => Promise<boolean>; fermer: () => void
}) {
  const boite = useRef<HTMLDialogElement>(null)
  const lien = useRef<ReturnType<typeof ouvrirBox>>(undefined)
  const [etat, setEtat] = useState<EtatBox>('attente')
  const [souci, setSouci] = useState('')
  const [mode, setMode] = useState<'touches' | 'souris' | 'tele'>('touches')
  const [fiche, setFiche] = useState<Fiche>()
  const dehors = useRef(false)
  useEffect(() => {
    const b = boite.current!
    b.showModal()
    // La page derrière ne bouge plus : ni au doigt, ni à la molette.
    const page = document.documentElement, avant = page.style.cssText
    const barre = window.innerWidth - page.clientWidth
    page.style.overflow = 'hidden'
    if (barre) page.style.paddingRight = `${barre}px`
    const retenir = (e: TouchEvent) => {
      const f = (e.target as Element).closest('.nc-feuille-corps')
      if (e.cancelable && (!f || f.scrollHeight <= f.clientHeight)) e.preventDefault()
    }
    b.addEventListener('touchmove', retenir, { passive: false })
    return () => { page.style.cssText = avant; b.removeEventListener('touchmove', retenir) }
  }, [])
  useEffect(() => {
    const l = ouvrirBox(client, () => relais.seance(proprietaire), (e, s, f) => { setEtat(e); setSouci(s ?? ''); if (f) setFiche(f) })
    lien.current = l
    return () => l.fermer()
  }, [client, relais, proprietaire])
  const [options, setOptions] = useState(false)
  const direct: Envoyer = (m) => lien.current?.envoyer(m)
  const ecriture = useEcriture(direct, etat === 'prete')
  const tele = mode === 'tele'
  const etatTele = useRef<EtatTele>(undefined)
  etatTele.current = fiche?.tele
  const ouverte = useRef(true)
  useEffect(() => { ouverte.current = true; return () => { ouverte.current = false } }, [])
  const manette: Manette = {
    appuyer: (v) => { const t = pourLaTele({ q: 'touche', v }); if (t) direct(t) },
    etat: () => etatTele.current,
    regarder: () => direct({ q: 'salut' }),
    dormir: (ms) => new Promise((oui, non) => setTimeout(() => (ouverte.current ? oui() : non(new Error(''))), ms)),
  }
  // La télé ne passe pas par les touches d'Android : il suffit que la box réponde.
  const teleReliee = fiche?.tele === 'ALLUMEE' || fiche?.tele === 'ETEINTE'
  const jointe = etat === 'prete' || etat === 'touches'
  const envoyer: Envoyer = (m) => {
    if (tele) {
      const t = pourLaTele(m)
      if (t) direct(t)
      return
    }
    if (m.q === 'clic' || (m.q === 'touche' && !SANS_BOUGER.includes(m.v))) ecriture.finir()
    direct(m)
  }

  const base = (
    <div className="nc-quatre">
      <Touche code={T.retour} nom="Retour" envoyer={envoyer}>Retour</Touche>
      <Touche code={T.accueil} nom="Accueil" envoyer={envoyer}>Accueil</Touche>
      <Touche code={T.moinsFort} nom="Moins fort" envoyer={envoyer} repete>Vol −</Touche>
      <Touche code={T.plusFort} nom="Plus fort" envoyer={envoyer} repete>Vol +</Touche>
    </div>
  )

  return (
    <dialog ref={boite} className="nc-feuille nc-tele" aria-label={nom} onClose={fermer}
      onPointerDown={(e) => { dehors.current = e.target === boite.current }}
      onClick={(e) => { if (dehors.current && e.target === boite.current) boite.current.close() }}>
      <div className="nc-feuille-corps">
        <div className="nc-titre">
          <Touche code={T.marche} nom="Allumer ou éteindre" envoyer={envoyer} classe="nc-rond nc-veille">⏻</Touche>
          <div className="nc-mots"><h2>{tele ? 'Télé' : nom}</h2><p className="nc-discret" role="status">{tele && jointe
            ? <><i className="nc-voyant" data-etat={fiche?.tele === 'ALLUMEE' ? 'prete' : undefined} />{ETATS_TELE[fiche?.tele ?? 'AUCUNE']}</>
            : <><i className="nc-voyant" data-etat={etat} />{souci || ETATS[etat]}</>}</p></div>
          <button className="nc-rond" aria-label="Fermer" onClick={() => boite.current?.close()}>✕</button>
        </div>
        <div className="nc-modes" role="radiogroup" aria-label="Mode">
          <button role="radio" aria-checked={mode === 'touches'} onClick={() => setMode('touches')}>Box</button>
          <button role="radio" aria-checked={mode === 'souris'} onClick={() => setMode('souris')}>Souris</button>
          <button role="radio" aria-checked={tele} onClick={() => { ecriture.finir(); setMode('tele') }}>Télé</button>
        </div>
        {fiche && fiche.version >= 2 && fiche.version < VERSION_BOX && <MiseAJour envoyer={direct} />}
        {tele && !teleReliee ? <RelierTele fiche={fiche} jointe={jointe} envoyer={direct} /> : <>
        {tele ? <Sources sources={sources} garder={garder} manette={manette} pad={(appuyer) => <Pad envoyer={(m) => { if (m.q === 'touche') appuyer(m.v) }} />}>
          <Pad envoyer={envoyer} />{base}
        </Sources> : <>{mode === 'souris' ? <Souris envoyer={envoyer} /> : <Pad envoyer={envoyer} />}{base}</>}
        <label className="nc-plus">Plus d’options
          <button className="nc-marche" role="switch" aria-checked={options} onClick={() => setOptions(!options)}><i /></button>
        </label>
        {options && <Options envoyer={envoyer} tele={tele} />}
        {tele ? <i className="nc-pied" /> : <form className="nc-ecrire" onSubmit={(e) => { e.preventDefault(); envoyer({ q: 'touche', v: T.ok }) }}>
          <input value={ecriture.texte} maxLength={500} placeholder="Écrire sur la télé" aria-label="Écrire sur la télé" autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} enterKeyHint="go"
            onChange={(e) => ecriture.changer(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Backspace' && !ecriture.texte) direct({ q: 'touche', v: T.effacer }) }} />
          <button className="nc-touche" aria-label="Valider">⏎</button>
        </form>}
        </>}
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

const FLECHES: Record<Cote, { code: number; signe: string; zone: string }> = {
  haut: { code: T.haut, signe: '▲', zone: '0,0 100,0 84,24 16,24' },
  droite: { code: T.droite, signe: '▶︎', zone: '100,0 100,100 84,76 84,24' },
  bas: { code: T.bas, signe: '▼', zone: '0,100 100,100 84,76 16,76' },
  gauche: { code: T.gauche, signe: '◀︎', zone: '0,0 0,100 16,76 16,24' },
}
const COTES = Object.keys(FLECHES) as Cote[]
const AU_CLAVIER: Record<string, Cote | 'ok'> = { ArrowUp: 'haut', ArrowDown: 'bas', ArrowLeft: 'gauche', ArrowRight: 'droite', Enter: 'ok' }

/** Le pad : un bord fait sa flèche (et la répète si on reste appuyé), le milieu valide, un balayage fait la flèche de son sens. */
function Pad({ envoyer }: { envoyer: Envoyer }) {
  const [vu, setVu] = useState<Cote | 'ok' | null>(null)
  const geste = useRef<{ id: number; x: number; y: number; ou: Cote | 'ok'; fait: boolean } | null>(null)
  const repete = useRef<ReturnType<typeof setTimeout>>(undefined)
  const eteindre = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => { clearTimeout(repete.current); clearTimeout(eteindre.current) }, [])

  const faire = (ou: Cote | 'ok') => {
    navigator.vibrate?.(8)
    envoyer({ q: 'touche', v: ou === 'ok' ? T.ok : FLECHES[ou].code })
    setVu(ou)
    clearTimeout(eteindre.current)
    eteindre.current = setTimeout(() => setVu(null), 180)
  }
  const poser = (e: Pointeur<HTMLDivElement>) => {
    if (e.button || geste.current) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const r = e.currentTarget.getBoundingClientRect()
    const ou = coteAu((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height)
    const g = { id: e.pointerId, x: e.clientX, y: e.clientY, ou, fait: false }
    geste.current = g
    if (ou === 'ok') return
    const encore = () => { g.fait = true; faire(ou); repete.current = setTimeout(encore, 140) }
    repete.current = setTimeout(encore, 420)
  }
  const glisser = (e: Pointeur<HTMLDivElement>) => {
    const g = geste.current
    if (!g || g.id !== e.pointerId || g.fait) return
    const sens = sensDe(e.clientX - g.x, e.clientY - g.y)
    if (!sens) return
    clearTimeout(repete.current)
    g.fait = true
    faire(sens)
  }
  const lever = (e: Pointeur<HTMLDivElement>) => {
    const g = geste.current
    if (!g || g.id !== e.pointerId) return
    clearTimeout(repete.current)
    geste.current = null
    if (e.type === 'pointerup' && !g.fait) faire(g.ou)
  }
  const clavier = (e: Clavier) => {
    const ou = AU_CLAVIER[e.key]
    if (ou) { e.preventDefault(); faire(ou) }
  }
  return (
    <div className="nc-pad" role="application" tabIndex={0} aria-label="Flèches et OK : touche un bord, le milieu, ou balaye" onPointerDown={poser} onPointerMove={glisser}
      onPointerUp={lever} onPointerCancel={lever} onKeyDown={clavier} onContextMenu={(e) => e.preventDefault()}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {COTES.map((c) => <polygon key={c} points={FLECHES[c].zone} data-vu={vu === c || undefined} />)}
        <rect x="16" y="24" width="68" height="52" data-vu={vu === 'ok' || undefined} />
      </svg>
      {COTES.map((c) => <i key={c} data-cote={c}>{FLECHES[c].signe}</i>)}
      <b>OK</b>
    </div>
  )
}

/** Nido Box sait se remplacer toute seule : Android vérifie que le fichier vient bien de nous. */
function MiseAJour({ envoyer }: { envoyer: Envoyer }) {
  const [partie, setPartie] = useState(false)
  return (
    <button className="nc-doux" disabled={partie} onClick={() => { envoyer({ q: 'majour' }); setPartie(true) }}>
      {partie ? 'Mise à jour de la box en cours…' : 'Mettre à jour la box'}
    </button>
  )
}

/** La première fois : trouver la télé, puis lui faire accepter Nido. */
function RelierTele({ fiche, jointe, envoyer }: { fiche?: Fiche; jointe: boolean; envoyer: Envoyer }) {
  if (!fiche || !jointe) return <p className="nc-relier nc-discret">La box doit être allumée : c’est elle qui parle à la télé.</p>
  if (fiche.version < 2) {
    return (
      <div className="nc-relier">
        <p>Il faut d’abord mettre à jour Nido Box. Sur la Formuler, ouvre le navigateur à cette adresse, puis installe :</p>
        <b>diay-ten.vercel.app/box</b>
        <p className="nc-discret">C’est la dernière fois à la main : ensuite, un bouton suffira ici.</p>
      </div>
    )
  }
  const e = fiche.tele ?? 'AUCUNE'
  if (e === 'CHERCHE') return <p className="nc-relier">Je cherche la télé sur ton Wi-Fi…</p>
  if (e === 'ACCORD') return <div className="nc-relier"><p>Sur la télé, choisis <b>Autoriser</b> avec sa télécommande.</p><p className="nc-discret">La question reste affichée quelques secondes.</p></div>
  return (
    <div className="nc-relier">
      <p>{e === 'INTROUVABLE' ? 'Aucune télé Samsung trouvée. Vérifie qu’elle est allumée et sur le même Wi-Fi que la box.'
        : e === 'REFUSEE' ? 'La télé n’a pas donné son accord. Réessaie, et choisis « Autoriser » sur son écran.'
          : 'Allume ta télé Samsung et garde sa télécommande à portée de main.'}</p>
      <button className="nc-principal" onClick={() => envoyer({ q: 'tele', v: 'relier' })}>{e === 'AUCUNE' ? 'Relier la télé' : 'Réessayer'}</button>
      {e === 'REFUSEE' && <p className="nc-discret">Si rien ne s’affiche : sur la télé, Paramètres, Connexion, Gestionnaire de connexion des périphériques, et autorise « Nido ».</p>}
    </div>
  )
}

/** Les touches moins courantes. */
function Options({ envoyer, tele }: { envoyer: Envoyer; tele: boolean }) {
  const t = (code: number, nom: string, signe: ReactNode, repete = false) =>
    <Touche key={code} code={code} nom={nom} envoyer={envoyer} repete={repete}>{signe}</Touche>
  return (
    <div className="nc-trio">
      {t(T.menu, 'Menu', '☰ Menu')}{tele ? t(T.source, 'Source', 'Source') : t(T.guide, 'Guide des programmes', 'Guide')}{t(T.muet, 'Couper le son', '🔇')}
      {!tele && <>{t(T.reculer, 'Reculer', '⏪︎')}{t(T.lecture, 'Lecture ou pause', '⏯︎')}{t(T.avancer, 'Avancer', '⏩︎')}</>}
      {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => t(chiffre(n), String(n), n))}
      {t(T.chaineMoins, 'Chaîne précédente', 'CH −', true)}{t(chiffre(0), '0', '0')}{t(T.chainePlus, 'Chaîne suivante', 'CH +', true)}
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
    </>
  )
}
