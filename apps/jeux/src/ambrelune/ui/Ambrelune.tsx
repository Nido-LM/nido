import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { Reseau } from '../../noyau/reseau'
import { useMusique } from '../../noyau/sons'
import { allure, CHEVEUX, PEAUX, TENUES } from '../allure'
import { ouvrirCoffre, type Coffre } from '../coffre'
import { NIVEAU_MAX, nouveau, stats, tenueDe, xpPour, type Heros, type Look } from '../heros'
import { Jeu, type Fenetre } from '../jeu'
import { QUETE } from '../quetes'
import { Scene } from '../rendu/scene'
import { CLASSE, CLASSES, NOM_ELT, type ClasseId } from '../sorts'
import { Combat } from './Combat'
import { ADMIN, AUTRES, Bilan, Boussole, Buts, Fenetres, MENU } from './Fenetres'
import { Dessin } from './icones'
import { Barre, IconeSort, Portrait } from './outils'
import { pleinEcran, pleinEcranPossible, useAppli } from './appli'
import { MiniCarte } from './MiniCarte'
import '../ambrelune.css'

const CLE_C = 'nido.ambrelune.calme'
const lireCalme = () => { try { const c = localStorage.getItem(CLE_C); if (c) return c === '1' } catch { /* sans stockage */ } return matchMedia('(prefers-reduced-motion: reduce)').matches }
/** Grand écran : fenêtres flottantes et interface agrandie. L'échelle suit la fenêtre, jamais la surface de jeu. */
type Ecran = { pc: boolean; k: number }
function mesurer(l: number, h: number): Ecran { return { pc: l >= 1000 && h >= 600, k: Math.max(l >= 1000 && h >= 600 ? 0.9 : 1, Math.min(1.7, Math.min(l / 1280, h / 720) * 1.12)) } }

type Props = { uid: string; client?: Parameters<typeof ouvrirCoffre>[1]; admin?: boolean; ami?: { nom: string; reseau: () => Reseau }; quitter?: () => void }
type Qualite = 'legere' | 'moyenne' | 'haute'
const CLE_Q = 'nido.ambrelune.qualite'
const lireQualite = (): Qualite => { try { const q = localStorage.getItem(CLE_Q); if (q === 'legere' || q === 'moyenne' || q === 'haute') return q } catch { /* sans stockage */ } return matchMedia('(pointer: coarse)').matches ? 'moyenne' : 'haute' }

export function Ambrelune({ uid, client, admin, ami, quitter }: Props) {
  const [coffre, setCoffre] = useState<Coffre | null>(null), [place, setPlace] = useState<number | null>(null), [cree, setCree] = useState<number | null>(null)
  const [alerte, setAlerte] = useState<string | null>(null), [, revoir] = useState(0), [qualite, setQ] = useState(lireQualite)
  useEffect(() => { document.body.classList.add('am-plein'); return () => document.body.classList.remove('am-plein') }, [])
  useEffect(() => {
    let c: Coffre | null = null, fini = false
    void ouvrirCoffre(uid, client, admin, setAlerte).then((x) => { if (fini) { x.fermer(); return } c = x; setCoffre(x) })
    return () => { fini = true; c?.fermer() }
  }, [uid, client, admin])
  const setQualite = (q: string) => { try { localStorage.setItem(CLE_Q, q) } catch { /* sans stockage */ } setQ(q as Qualite) }
  const h = place !== null ? coffre?.heros[place] : null
  const racine = useRef<HTMLDivElement>(null), [ecran, setEcran] = useState<Ecran>({ pc: false, k: 1 }), [debout, setDebout] = useState(false)
  const { tuto, fermerTuto } = useAppli(racine)
  useEffect(() => { const o = new ResizeObserver(() => { const x = racine.current!; setEcran((a) => { const n = mesurer(x.clientWidth, x.clientHeight); return n.pc === a.pc && Math.abs(n.k - a.k) < 0.005 ? a : n }) }); o.observe(racine.current!); return () => o.disconnect() }, [])
  return (
    <div ref={racine} className={`am-scene${ecran.pc ? ' pc' : ' mobile'}${debout ? ' debout' : ''}`} style={{ '--k': ecran.k } as React.CSSProperties}>
      {!coffre ? <p className="am-attente">La lune se lève…</p>
        : h ? <Partie key={`${place}${qualite}`} h={h} coffre={coffre} place={place!} qualite={qualite} setQualite={setQualite} ecran={ecran} ami={ami} quitter={() => setPlace(null)} />
          : cree !== null ? <Creation retour={() => setCree(null)} creer={(x) => { coffre.garder(cree, x); setPlace(cree); setCree(null) }} />
            : <Accueil coffre={coffre} jouer={setPlace} creer={setCree} effacer={(i) => void coffre.effacer(i).then(() => revoir((n) => n + 1), () => setAlerte('Impossible de l’effacer pour le moment.'))} quitter={quitter} />}
      {alerte && <p className="am-bandeau" role="alert">{alerte} <button type="button" onClick={() => setAlerte(null)}>OK</button></p>}
      {tuto && !debout && place === null && <aside className="am-tuto" role="dialog" aria-label="Installer Ambrelune"><p><b>Joue en plein écran</b>Dans Safari, touche <span aria-label="Partager">⎙ Partager</span>, puis « Sur l’écran d’accueil ».</p><button type="button" className="am-or" onClick={fermerTuto}>Compris</button></aside>}
      {!debout && <div className="am-tourne"><svg viewBox="0 0 120 90" width="150" aria-hidden="true"><rect x="8" y="10" width="38" height="68" rx="8" fill="#3b2952" stroke="#ffb84d" strokeWidth="4" /><path d="M54 24c18-10 36 0 40 14l8-8m-8 8-12-2" fill="none" stroke="#8fc46a" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /><rect x="52" y="46" width="62" height="34" rx="8" fill="#ffb84d" stroke="#fff3cf" strokeWidth="4" /></svg><h2>Tourne ton téléphone</h2><p>Ambrelune se joue couché, pour voir toute la carte.</p><button type="button" className="am-btn" onClick={() => setDebout(true)}>Ma rotation est bloquée : jouer quand même</button></div>}
    </div>
  )
}

function Accueil({ coffre, jouer, creer, effacer, quitter }: { coffre: Coffre; jouer: (i: number) => void; creer: (i: number) => void; effacer: (i: number) => void; quitter?: () => void }) {
  const [sur, setSur] = useState<number | null>(null)
  useMusique('balade')
  return (
    <main className="am-titre">
      {quitter && <button type="button" className="am-btn am-retour" onClick={quitter}>← Nido Jeux</button>}
      <h1>Ambrelune</h1><p>La lune s’est cassée. Les morceaux sont tombés ici.</p>
      <div className="am-persos">
        {coffre.heros.map((h, i) => h ? (
          <article key={i}><Portrait m={{ g: 'perso', a: allure(h.classe, { ...h.look, porte: tenueDe(h) }) }} cadre="pied" t={130} /><b>{h.nom}</b><small>{CLASSE[h.classe].nom}, niv. {h.niveau}</small>
            {sur === i ? <><button type="button" className="am-btn" onClick={() => { effacer(i); setSur(null) }}>Effacer pour toujours</button><button type="button" className="am-or" onClick={() => setSur(null)}>Garder</button></> : <><button type="button" className="am-or" onClick={() => jouer(i)}>Jouer</button><button type="button" className="am-lien" onClick={() => setSur(i)}>Effacer</button></>}
          </article>
        ) : <button key={i} type="button" className="am-neuf" onClick={() => creer(i)}><span>+</span>Nouveau personnage</button>)}
      </div>
    </main>
  )
}

function Creation({ creer, retour }: { creer: (h: Heros) => void; retour: () => void }) {
  const [cl, setCl] = useState<ClasseId>('cabosseur'), [nom, setNom] = useState(''), [l, setL] = useState<Look>({ corps: 0, peau: 1, coiffe: 0, cheveux: 1, tenue: 0 })
  const c = CLASSE[cl], met = (x: Partial<Look>) => setL({ ...l, ...x }), ok = nom.trim().length >= 2
  const arme = { cabosseur: 'maillet', plumette: 'arc_noisetier', sevine: 'baton_saule', tintemps: 'cloche_fele' }[cl]
  const teintes = (x: string[], k: 'peau' | 'cheveux') => <p className="am-teintes">{x.map((t, i) => <button key={t} type="button" aria-label={`Couleur ${i + 1}`} aria-pressed={l[k] === i} style={{ background: t }} onClick={() => met({ [k]: i })} />)}</p>
  return (
    <main className="am-creer">
      <nav>{CLASSES.map((x) => <button key={x.id} type="button" className={x.id === cl ? 'on' : ''} onClick={() => setCl(x.id)}><Portrait m={{ g: 'perso', a: allure(x.id, l) }} t={50} /><b>{x.nom}</b></button>)}</nav>
      <div className="am-pose"><Portrait m={{ g: 'perso', a: allure(cl, { ...l, porte: { arme } }) }} cadre="pied" t={230} /></div>
      <div className="am-choisir">
        <h2>{c.nom}</h2><p><i>{c.titre}</i></p><p>{c.desc} <small>{c.elts.map((e) => NOM_ELT[e]).join(' et ')}, {c.vie} PV</small></p>
        <p className="am-apercu">{c.sorts.slice(0, 7).map((s) => <span key={s.id} title={s.nom}><IconeSort s={s.id} t={32} /></span>)}</p>
        <p className="am-onglets"><button type="button" onClick={() => met({ corps: l.corps ? 0 : 1 })}>Silhouette</button><button type="button" onClick={() => met({ coiffe: (l.coiffe + 1) % 6 })}>Coiffure</button><button type="button" onClick={() => met({ tenue: (l.tenue + 1) % TENUES[cl].length })}>Tenue</button></p>
        {teintes(PEAUX, 'peau')}{teintes(CHEVEUX, 'cheveux')}
        <form onSubmit={(e) => { e.preventDefault(); if (ok) creer(nouveau(nom.trim(), cl, l)) }}><input value={nom} maxLength={16} placeholder="Son nom" aria-label="Nom du personnage" onChange={(e) => setNom(e.target.value)} /><button className="am-or" disabled={!ok}>Partir à l’aventure</button><button type="button" className="am-lien" onClick={retour}>Retour</button></form>
      </div>
    </main>
  )
}

function Partie({ h, coffre, place, qualite, setQualite, ecran, ami, quitter }: { h: Heros; ecran: Ecran; coffre: Coffre; place: number; qualite: Qualite; setQualite: (q: string) => void; ami?: Props['ami']; quitter: () => void }) {
  const toile = useRef<HTMLCanvasElement>(null), [j, setJ] = useState<Jeu | null>(null), [panne, setPanne] = useState(false), [lent, setLent] = useState(false), [calme, setC] = useState(lireCalme)
  const setCalme = (c: boolean) => { try { localStorage.setItem(CLE_C, c ? '1' : '0') } catch { /* sans stockage */ } setC(c) }
  useEffect(() => { if (j?.scene) j.scene.calme = calme }, [j, calme])
  useEffect(() => {
    const x = new Jeu(h, (y) => coffre.garder(place, y))
    try {
      const s = new Scene(toile.current!, qualite)
      s.auRalenti = () => setLent(true)
      x.brancher(s)
      if (import.meta.env.DEV) (window as unknown as { jeu: Jeu }).jeu = x
    } catch (e) { console.error(e); setPanne(true); return }
    if (ami) x.relier(ami.reseau(), ami.nom)
    setJ(x)
    return () => { setJ(null); x.detruire() }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <canvas ref={toile} className="am-toile" />
      {panne && <p className="am-attente">La 3D n’est pas disponible sur cet appareil.</p>}
      {j && <div className={`am-ui${calme ? ' calme' : ''}`}><Interface j={j} ecran={ecran} o={{ calme, setCalme, admin: coffre.admin, porteFermee: coffre.porteFermee, enLigne: coffre.enLigne, qualite, setQualite, quitter }} /></div>}
      {lent && qualite !== 'legere' && !j?.combat && <p className="am-bandeau">L’image a l’air de saccader. <button type="button" onClick={() => setQualite(qualite === 'haute' ? 'moyenne' : 'legere')}>Alléger</button><button type="button" onClick={() => setLent(false)}>Non</button></p>}
    </>
  )
}

/** I, C, M comme demandé, et la première lettre pour le reste. */
const RACCOURCIS: Record<string, Fenetre> = { i: 'sac', c: 'perso', m: 'carte', s: 'sorts', q: 'quetes' }
const touche = (id: Fenetre) => Object.keys(RACCOURCIS).find((k) => RACCOURCIS[k] === id)?.toUpperCase()

function Interface({ j, o, ecran }: { j: Jeu; ecran: Ecran; o: Parameters<typeof Fenetres>[0]['o'] }) {
  useSyncExternalStore(j.abonner, j.version)
  const h = j.h, enCombat = !!j.combat
  useMusique(enCombat ? 'duel' : j.carte.salle ? 'terrier' : 'balade')
  useEffect(() => { if (j.scene) { const k = ecran.k; j.scene.marges = enCombat ? { h: 80 * k, b: 62 * k, g: 0, d: 0 } : ecran.pc ? { h: 0, b: 78 * k, g: 0, d: 0 } : { h: 0, b: 0, g: 0, d: 92 }; j.scene.viser(true) } }, [j, enCombat, ecran])
  const ouvert = !!(j.fenetre || j.dialogue || j.boutique || j.atelier || j.voyage)
  const [plus, setPlus] = useState(false), [cote, setCote] = useState<Fenetre | null>(null), [deplie, setDeplie] = useState(false)
  const fermer = () => { j.fenetre = null; j.dialogue = null; j.groupe = null; j.boutique = null; j.atelier = null; j.voyage = false; j.grille = false; j.dire() }
  const ouvrir = (id: Fenetre) => {
    const la = j.fenetre, deux = ecran.pc && la && la !== id
    if (cote === id) { setCote(null); return }
    fermer(); setPlus(false)
    // Sur grand écran, la fenêtre déjà ouverte se range à gauche et la nouvelle s'ouvre à droite.
    if (deux) setCote(la)
    if (la !== id) { j.fenetre = id; j.dire() }
  }
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest('input, textarea') || j.combat) return
      if (e.key === 'Escape') { if (plus) setPlus(false); else if (!j.renoncer()) setCote(null); return }
      const d = j.dialogue
      if (d?.ligne && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); j.avancer(); return }
      if (d?.choix && d.choix.choix[Number(e.key) - 1]) { j.repondre(Number(e.key) - 1); return }
      const id = RACCOURCIS[e.key.toLowerCase()]
      if (id) { e.preventDefault(); ouvrir(id) }
    }
    addEventListener('keydown', f)
    return () => removeEventListener('keydown', f)
  })
  const suivies = Object.keys(h.quetes).map((q) => QUETE[q]).sort((a, b) => Number(b.id === h.guide) - Number(a.id === h.guide) || Number(!!b.principale) - Number(!!a.principale)).slice(0, 1)
  return (
    <>
      {enCombat ? !j.bilan && <Combat j={j} /> : (
        <>
          <button type="button" className="am-moi" aria-label="Personnage" onClick={() => ouvrir('perso')}>
            <Portrait m={{ g: 'perso', a: allure(h.classe, { ...h.look, porte: tenueDe(h) }) }} t={58} /><em>{h.niveau}</em>{h.points > 0 && <i />}
            <span><Barre v={h.pv} max={stats(h).vie!} c="#e2574c" /><Barre v={h.xp} max={h.niveau >= NIVEAU_MAX ? 1 : xpPour(h.niveau)} c="#e8a23a" texte="" /></span>
          </button>
          {(ecran.pc ? !cote : !ouvert) && suivies.length > 0 && <aside className={`am-suivi${ecran.pc || deplie ? '' : ' plie'}`}>{suivies.map((q) => <div key={q.id}><Boussole j={j} q={q} /><button type="button" className="am-deplier" aria-expanded={ecran.pc || deplie} onClick={() => setDeplie(!deplie)}><b>{q.nom}</b></button><Buts j={j} q={q} />{h.guide === q.id && j.boussole && <p>{j.boussole.route || j.boussole.texte}</p>}</div>)}</aside>}
          <p className="am-lieu">{j.carte.nom}</p>
          {ecran.pc && <MiniCarte j={j} />}
          <nav className="am-menu">
            {(ecran.pc ? [['perso', 'Personnage'] as [Fenetre, string], ...MENU, ...AUTRES.filter(([id]) => id !== 'perso'), ...(o.admin ? [ADMIN] : [])] : MENU).map(([id, n]) => <button key={id} type="button" className={j.fenetre === id || cote === id ? 'on' : ''} title={touche(id) ? `${n} (${touche(id)})` : n} onClick={() => ouvrir(id)}><Dessin d={id} t={ecran.pc ? 34 : 40} /><span>{n}</span>{ecran.pc && touche(id) && <kbd>{touche(id)}</kbd>}{id === 'perso' && h.points > 0 && <i />}{id === 'sorts' && h.pointsSort > 0 && <i />}</button>)}
            {ecran.pc ? pleinEcranPossible() && <button type="button" title="Plein écran" onClick={() => void pleinEcran()}><Dessin d="plein" t={34} /><span>Écran</span></button> : <button type="button" className={plus ? 'on' : ''} aria-expanded={plus} onClick={() => { fermer(); setPlus(!plus) }}><Dessin d="plus" t={36} /><span>Plus</span></button>}
          </nav>
          {plus && !ecran.pc && <nav className="am-plus">{[...AUTRES, ...(o.admin ? [ADMIN] : [])].map(([id, n]) => <button key={id} type="button" onClick={() => ouvrir(id)}><Dessin d={id} t={46} /><span>{n}</span></button>)}{pleinEcranPossible() && <button type="button" onClick={() => { setPlus(false); void pleinEcran() }}><Dessin d="plein" t={46} /><span>Plein écran</span></button>}</nav>}
          {j.carte.salle && <button type="button" className="am-btn am-sortir" onClick={() => void j.quitterTerrier()}>Quitter le Terrier</button>}
          {j.amiCombat && <p className="am-bandeau">Ton compagnon entre en combat. <button type="button" onClick={() => j.rejoindre()}>Rejoindre</button></p>}
          {j.invitTerrier && <p className="am-bandeau">Ton compagnon entre dans le Terrier. <button type="button" onClick={() => void j.suivreTerrier()}>Le suivre</button><button type="button" onClick={() => { j.invitTerrier = false; j.dire() }}>Non</button></p>}
          {ecran.pc && cote && <Fenetres j={j} o={o} cote={{ id: cote, fermer: () => setCote(null) }} />}
          <Fenetres j={j} o={o} />
        </>
      )}
      <div className="am-annonces" aria-live="polite">{j.annonces.map((a) => <p key={a.id} className={a.ton}>{a.x}</p>)}</div>
      {j.bilan && <Bilan j={j} />}
    </>
  )
}
