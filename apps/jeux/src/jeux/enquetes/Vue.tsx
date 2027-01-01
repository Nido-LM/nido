import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { jouer } from '../../noyau/sons'
import { lettre } from './gens'
import { indicesDe } from './logique'
import { phrase, piece, type Indice } from './indices'
import { geo, occupable } from './plan'
import { accuser, aide, chocs, complet, croiser, fermees, noter, placer, type Aide, type Outil, type Partie, type Verdict } from './partie'
import { Etiquettes, PlanSvg } from './PlanSvg'
import { Portrait } from './Portrait'
import { Gras, Pion, Regles } from './Regles'
import './enquetes.css'

export const duree = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
export const Etoiles = ({ n }: { n: number }) => <span className="hc-etoiles" role="img" aria-label={`${n} étoile${n > 1 ? 's' : ''} sur 3`}>{[1, 2, 3].map((k) => <i key={k} className={k <= n ? 'on' : ''}>★</i>)}</span>

const FONDS = ['#c9b6ec', '#a9d4c4', '#f5c79a', '#a8c8ee', '#f2b3bd', '#dbd38d', '#b9c0e8', '#c6dca0', '#e6b7dc']
const Ic = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>
const OUTILS: { id: Outil; nom: string; d: string }[] = [
  { id: 'placer', nom: 'Placer', d: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4.5 20c.5-4 3.5-6 7.5-6s7 2 7.5 6' },
  { id: 'noter', nom: 'Noter', d: 'M4 20l1-4.5L16 4.5l3.5 3.5L8.5 19zM14 6.5l3.5 3.5' },
  { id: 'croix', nom: 'Croix', d: 'M6 6l12 12M18 6L6 18' },
]

export function VueEnquete({ depart, sauver, quitter, fini, suivante, reglages, ecrit }: {
  depart: Partie; sauver: (p: Partie) => void; quitter: () => void; fini: (p: Partie) => void
  /** Bouton de l'écran de fin. */ suivante?: { nom: string; go: () => void }; reglages: ReactNode
  /** Une IA écrit l'histoire en ce moment. */ ecrit?: string | null
}) {
  const [p, setP] = useState(depart)
  const [avant, setAvant] = useState<Partie[]>([])
  const [qui, setQui] = useState<number | null>(null)
  const [outil, setOutil] = useState<Outil>('placer')
  const [indice, setIndice] = useState<{ a: NonNullable<Aide>; pas: number } | null>(null)
  const [boite, setBoite] = useState<'accuser' | 'regles' | 'menu' | null>(null)
  const [verdict, setVerdict] = useState<Verdict | null>(null)
  const { e } = p, { n } = e.plan
  const courant = useRef(p)
  courant.current = p

  // Le récit peut arriver après le début de l'enquête.
  useEffect(() => { setP((x) => (x.recit === depart.recit ? x : { ...x, recit: depart.recit })) }, [depart.recit])
  useEffect(() => { document.body.classList.add('hc-plein'); return () => document.body.classList.remove('hc-plein') }, [])
  const garder = useRef(sauver)
  garder.current = sauver
  useEffect(() => {
    const i = setInterval(() => { if (!document.hidden && courant.current.etoiles === null) setP((x) => ({ ...x, temps: x.temps + 1 })) }, 1000)
    const range = () => garder.current(courant.current)
    addEventListener('pagehide', range)
    document.addEventListener('visibilitychange', range)
    return () => { clearInterval(i); removeEventListener('pagehide', range); document.removeEventListener('visibilitychange', range); range() }
  }, [])

  const changer = useCallback((f: (x: Partie) => Partie, memoire = true) => {
    const x = courant.current, y = f(x)
    if (y === x) return false
    if (memoire) setAvant((l) => [...l.slice(-60), x])
    courant.current = y
    setP(y)
    garder.current(y)
    return true
  }, [])
  const annuler = () => {
    const x = avant.at(-1)
    if (!x) return
    setAvant(avant.slice(0, -1))
    changer((y) => ({ ...y, poses: x.poses, notes: x.notes, croix: x.croix }), false)
    jouer('clic')
  }

  /* ---------- Toucher le plan ---------- */
  const svg = useRef<SVGSVGElement>(null)
  const trait = useRef<{ oui: boolean; vues: Set<number> } | null>(null)
  const caseDe = (ev: React.PointerEvent) => {
    const b = svg.current!.getBoundingClientRect()
    const x = Math.floor(((ev.clientX - b.left) / b.width) * n), y = Math.floor(((ev.clientY - b.top) / b.height) * n)
    return x < 0 || y < 0 || x >= n || y >= n ? -1 : y * n + x
  }
  const toucher = (c: number) => {
    setIndice(null)
    const la = p.poses.indexOf(c)
    if (la >= 0 && la !== qui) { setQui(la); jouer('clic'); montrer(document.getElementById(`hc-${la}`)); return }
    if (qui === null) { if (geo(e.plan).libres.includes(c)) dire('Choisis d’abord un suspect, plus bas.'); return }
    if (outil === 'placer') { if (changer((x) => placer(x, qui, c))) jouer(la === qui ? 'clic' : 'poser') }
    else if (changer((x) => noter(x, qui, c))) jouer('clic')
  }
  const debut = (ev: React.PointerEvent) => {
    const c = caseDe(ev)
    if (c < 0 || p.etoiles !== null) return
    if (outil !== 'croix') return
    svg.current!.setPointerCapture(ev.pointerId)
    const oui = !p.croix.includes(c)
    trait.current = { oui, vues: new Set([c]) }
    if (changer((x) => croiser(x, c, oui))) jouer('clic')
  }
  const glisse = (ev: React.PointerEvent) => {
    const t = trait.current, c = t ? caseDe(ev) : -1
    if (!t || c < 0 || t.vues.has(c)) return
    t.vues.add(c)
    if (changer((x) => croiser(x, c, t.oui))) jouer('clic')
  }
  const [mot, setMot] = useState<string | null>(null)
  const minuteur = useRef<ReturnType<typeof setTimeout>>(undefined)
  const dire = (t: string) => { setMot(t); clearTimeout(minuteur.current); minuteur.current = setTimeout(() => setMot(null), 2600) }

  /* ---------- Aide et accusation ---------- */
  const aider = () => {
    if (indice && indice.a.t === 'suite' && indice.pas < 2) { setIndice({ ...indice, pas: indice.pas + 1 }); jouer('mot'); return }
    const a = aide(p)
    if (!a) return dire('Tout le monde est bien placé. Il ne reste qu’à accuser.')
    changer((x) => ({ ...x, aides: x.aides + 1 }), false)
    setIndice({ a, pas: 0 })
    setQui(a.q)
    setOutil('placer')
    jouer('mot')
  }
  const juger = (q: number) => {
    const r = accuser(p, q)
    changer(() => r.p, false)
    setVerdict(r.v)
    setBoite(null)
    jouer(r.v.t === 'gagne' ? 'gagne' : 'faux')
    if (r.v.t === 'gagne') fini(r.p)
  }

  // Le texte à lire vient sous les yeux : le coup de pouce, le verdict, ou la fiche de la personne touchée sur le plan.
  const message = useRef<HTMLDivElement>(null)
  const montrer = (x: Element | null | undefined) => x?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  useEffect(() => { if (indice || (verdict && verdict.t !== 'gagne')) montrer(message.current) }, [indice, verdict])

  const fermes = fermees(p), rouges = new Set(chocs(p))
  const faux = verdict?.t === 'indices' ? new Set(verdict.faux.map((i) => i.q)) : null
  const lies = indice?.a.t === 'suite' ? new Set(indice.a.indices.map((i) => i.q)) : null
  const pret = complet(p)
  return (
    <div className="hc-scene" style={{ '--n': n } as React.CSSProperties}>
      <header className="hc-tete">
        <button className="hc-rond" aria-label="Retour aux dossiers" onClick={quitter}><Ic d="M15 5l-7 7 7 7" /></button>
        <div><h1>{p.recit.titre}</h1><p>{duree(p.temps)}{ecrit && <span className="hc-ecrit"> · {ecrit} écrit l’histoire…</span>}</p></div>
        <button className="hc-rond" aria-label="Menu" onClick={() => setBoite('menu')}><Ic d="M5 7h14M5 12h14M5 17h14" /></button>
      </header>
      <div className="hc-corps">
        <section className="hc-gauche">
          <div className="hc-cadre">
            <svg ref={svg} className={`hc-plan ${outil}`} viewBox={`-10 -10 ${n * 100 + 20} ${n * 100 + 20}`} role="img" aria-label={`Plan : ${e.plan.pieces.map((_, z) => piece(e.plan, z).nom).join(', ')}`}
              onPointerDown={debut} onPointerMove={glisse} onPointerUp={() => { trait.current = null }} onPointerCancel={() => { trait.current = null }}
              onClick={(ev) => { if (outil !== 'croix' && p.etoiles === null) { const c = caseDe(ev as unknown as React.PointerEvent); if (c >= 0) toucher(c) } }}>
              <PlanSvg plan={e.plan} />
              {e.plan.zones.map((z, c) => {
                if (z < 0) return null
                const x = (c % n) * 100, y = ((c / n) | 0) * 100, q = p.poses.indexOf(c)
                if (q >= 0) return <Pion key={c} nom={e.gens[q]} x={x} y={y} etat={`${q === qui ? ' on' : ''}${rouges.has(q) ? ' choc' : ''}${q === e.victime ? ' victime' : ''}`} />
                if (!occupable(e.plan.meubles[c])) return null
                const notes = p.notes[c]
                return (
                  <g key={c} transform={`translate(${x} ${y})`}>
                    {p.croix.includes(c) ? <path className="hc-croix" d="M28 28L72 72M72 28L28 72" /> : fermes.has(c) ? <path className="hc-croix auto" d="M36 36L64 64M64 36L36 64" /> : null}
                    {notes && <><rect className="hc-fond-note" x="5" y="5" width="90" height={notes.length > 3 ? 78 : 42} rx="9" />{notes.slice(0, 6).map((k, i) => <text key={k} className={`hc-note${k === qui ? ' on' : ''}`} x={20 + (i % 3) * 30} y={38 + Math.floor(i / 3) * 37}>{lettre(e.gens[k])}</text>)}</>}
                  </g>
                )
              })}
              {indice?.a.t === 'suite' && indice.pas === 1 && e.plan.zones.map((z, c) => { const a = indice.a as Extract<Aide, { t: 'suite' }>; return z === e.plan.zones[a.case] ? <rect key={c} className="hc-halo" x={(c % n) * 100} y={((c / n) | 0) * 100} width="100" height="100" /> : null })}
              {indice?.a.t === 'suite' && indice.pas === 2 && <rect className="hc-cible" x={(indice.a.case % n) * 100 + 5} y={((indice.a.case / n) | 0) * 100 + 5} width="90" height="90" rx="20" />}
              <Etiquettes plan={e.plan} />
            </svg>
          </div>
          <div className="hc-barre">
            <div className="hc-outils" role="radiogroup" aria-label="Outil">
              {OUTILS.map((o) => <button key={o.id} role="radio" aria-checked={outil === o.id} className={outil === o.id ? 'on' : ''} onClick={() => { setOutil(o.id); jouer('clic') }}><Ic d={o.d} />{o.nom}</button>)}
            </div>
            <button className="hc-rond" aria-label="Annuler" disabled={!avant.length || p.etoiles !== null} onClick={annuler}><Ic d="M8 5L4 9l4 4M4 9h10a5.5 5.5 0 010 11h-3" /></button>
            <button className="hc-rond aide" aria-label="Un coup de pouce" disabled={p.etoiles !== null} onClick={aider}>💡</button>
          </div>
          {mot && <p className="hc-mot" role="status">{mot}</p>}
        </section>

        <section className="hc-droite" aria-label="Suspects et indices">
          <div ref={message} className="hc-message">
          {indice && (
            <div className="hc-aide" role="status">
              <button className="hc-fermer" aria-label="Fermer" onClick={() => setIndice(null)}>×</button>
              {indice.a.t === 'erreur' ? <p><b>{e.gens[indice.a.q]}</b> n’est pas au bon endroit.</p> : (
                <>
                  <p>{indice.pas === 0 ? <>Tu peux trouver où était <b>{e.gens[indice.a.q]}</b>. Relis ces indices, et regarde les lignes et colonnes déjà prises :</>
                    : indice.pas === 1 ? <><b>{e.gens[indice.a.q]}</b> était <b>{piece(e.plan, e.plan.zones[indice.a.case]).dans}</b>.</> : <><b>{e.gens[indice.a.q]}</b> était sur la case entourée.</>}</p>
                  {indice.pas === 0 && <ul>{indice.a.indices.map((i, k) => <li key={k}><b>{e.gens[i.q]}</b> : <Gras t={phrase(e, i)} /></li>)}</ul>}
                  {indice.pas < 2 && <button className="hc-lien" onClick={aider}>{indice.pas === 0 ? 'Dans quelle zone ?' : 'Quelle case ?'}</button>}
                </>
              )}
            </div>
          )}
          {verdict && verdict.t !== 'gagne' && (
            <div className="hc-aide rate" role="alert">
              <button className="hc-fermer" aria-label="Fermer" onClick={() => setVerdict(null)}>×</button>
              <p>{verdict.t === 'chocs' ? 'Deux personnes partagent une ligne ou une colonne : elles sont en rouge sur le plan.'
                : verdict.t === 'innocent' ? <>Le plan est juste, mais cette personne n’était pas seule avec <b>{e.gens[e.victime]}</b>. Regarde bien sa zone.</>
                  : verdict.faux.length === 1 ? 'Ça ne colle pas : un indice est contredit. Il est marqué en rouge.' : `Ça ne colle pas : ${verdict.faux.length} indices sont contredits. Ils sont marqués en rouge.`}</p>
            </div>
          )}
          </div>
          <p className="hc-accroche">{p.recit.accroche}</p>
          <ul className={`hc-gens${pret ? ' tous' : ''}`}>
            {e.gens.map((g, q) => {
              const l = indicesDe(e, q)
              return (
                <li key={g}>
                  <button id={`hc-${q}`} aria-pressed={qui === q} className={`hc-fiche${qui === q ? ' on' : ''}${p.poses[q] !== null ? ' place' : ''}${q === e.victime ? ' victime' : ''}${faux?.has(q) ? ' faux' : ''}${lies?.has(q) && indice?.pas === 0 ? ' lie' : ''}`}
                    onClick={() => { setQui(qui === q ? null : q); if (outil === 'croix') setOutil('placer'); jouer('clic') }}>
                    <span className="hc-photo" style={{ background: FONDS[q % FONDS.length] }}><Portrait nom={g} /><i>{lettre(g)}</i></span>
                    <span className="hc-nom"><strong>{g}</strong><small>{p.recit.metiers[q]}</small></span>
                    <span className="hc-indices">{l.map((i: Indice, k) => <span key={k}><Gras t={phrase(e, i)} /> </span>)}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      </div>
      {p.etoiles === null && pret && <div className="hc-accuser"><button className="btn" onClick={() => { setVerdict(null); setBoite('accuser') }}>J’accuse…</button></div>}
      {p.etoiles !== null && !verdict && <div className="hc-accuser"><button className="btn" onClick={() => setVerdict({ t: 'gagne', etoiles: p.etoiles! })}>Affaire classée : relire l’aveu</button></div>}

      {boite === 'accuser' && (
        <Boite titre={`Qui était seul avec ${e.gens[e.victime]} ?`} fermer={() => setBoite(null)}>
          <div className="hc-choix">{e.gens.map((g, q) => q !== e.victime && <button key={g} onClick={() => juger(q)}><Portrait nom={g} /><strong>{g}</strong></button>)}</div>
        </Boite>
      )}
      {boite === 'regles' && <Boite titre="Comment jouer" fermer={() => setBoite(null)}><Regles /></Boite>}
      {boite === 'menu' && (
        <Boite titre={p.recit.titre} fermer={() => setBoite(null)}>
          <div className="hc-menu">
            <button className="btn doux" onClick={() => setBoite('regles')}>Comment jouer</button>
            <button className="btn doux" disabled={p.etoiles !== null} onClick={() => { changer((x) => ({ ...x, poses: x.poses.map(() => null), notes: {}, croix: [] })); setVerdict(null); setIndice(null); setBoite(null) }}>Effacer la grille</button>
            {reglages}
            <button className="btn" onClick={quitter}>Quitter, la partie est gardée</button>
          </div>
        </Boite>
      )}
      {verdict?.t === 'gagne' && (
        <Boite titre="Affaire classée" fermer={() => setVerdict(null)}>
          <div className="hc-fin">
            {e.gens.map((g, q) => q !== e.victime && e.plan.zones[e.solution[q]] === e.plan.zones[e.solution[e.victime]] && (
              <div key={g} className="hc-coupable"><Portrait nom={g} /><i>COUPABLE</i><strong>{g}</strong></div>
            ))}
            <Etoiles n={verdict.etoiles} />
            <p>{p.recit.aveu}</p>
            <small>{duree(p.temps)}{p.aides ? ` · ${p.aides} coup${p.aides > 1 ? 's' : ''} de pouce` : ' · sans aide'}{p.fautes ? ` · ${p.fautes} fausse${p.fautes > 1 ? 's' : ''} accusation${p.fautes > 1 ? 's' : ''}` : ''}</small>
            {suivante && <button className="btn" onClick={suivante.go}>{suivante.nom}</button>}
            <button className="btn doux" onClick={quitter}>Retour aux dossiers</button>
          </div>
        </Boite>
      )}
    </div>
  )
}

export function Boite({ titre, fermer, children }: { titre: string; fermer: () => void; children: ReactNode }) {
  const d = useRef<HTMLDialogElement>(null)
  useEffect(() => { d.current?.showModal() }, [])
  return (
    <dialog ref={d} className="hc-boite" aria-label={titre} onClose={fermer} onClick={(ev) => { if (ev.target === d.current) d.current.close() }}>
      <div><header><h2>{titre}</h2><button className="hc-rond" aria-label="Fermer" onClick={() => d.current?.close()}><Ic d="M6 6l12 12M18 6L6 18" /></button></header>{children}</div>
    </dialog>
  )
}
