import { useEffect, useRef, useState } from 'react'
import { duJour, fabriquer } from '../jeux/enquetes/fabrique'
import { DOSSIERS } from '../jeux/enquetes/dossiers'
import { NIVEAUX } from '../jeux/enquetes/niveaux'
import { nouvelle, VERSION, type Partie } from '../jeux/enquetes/partie'
import { Portrait } from '../jeux/enquetes/Portrait'
import { CONSIGNE, demande, lireReponse, recitMaison } from '../jeux/enquetes/recit'
import { PAR_THEME } from '../jeux/enquetes/themes'
import { Boite, duree, Etoiles, VueEnquete } from '../jeux/enquetes/Vue'
import { MiniPlan } from '../jeux/enquetes/PlanSvg'
import { Regles } from '../jeux/enquetes/Regles'
import { ajouter, VIDE, type Palmares } from '../lib/huisclos'
import type { Source } from '../lib/ia'
import { alea, nouvelleGraine } from '../noyau/alea'
import { useMusique } from '../noyau/sons'
import { BoutonMusique, BoutonSon } from './BoutonsSon'

/** Huis clos : enquêtes de déduction sur un plan, seul. Les enquêtes en cours restent sur l'appareil, les étoiles suivent le compte. */
const CLE = 'nido.jeux.huisclos'
type Garde = { cours: Record<string, Partie>; niveau: number; ia: boolean; vu: boolean; /** Résultats pas encore reçus par le serveur. */ attente: [string, number][] }
const DEPART: Garde = { cours: {}, niveau: 1, ia: true, vu: false, attente: [] }
function lire(): Garde {
  try {
    const g = { ...DEPART, ...(JSON.parse(localStorage.getItem(CLE) ?? '{}') as Partial<Garde>) }
    return { ...g, niveau: NIVEAUX[g.niveau] ? g.niveau : 1, cours: Object.fromEntries(Object.entries(g.cours ?? {}).filter(([id, p]) => p?.v === VERSION && (id.includes(':') || DOSSIERS.some((d) => d.id === id)) && p.poses?.length === p.e.gens.length)), attente: Array.isArray(g.attente) ? g.attente : [] }
  } catch { return DEPART }
}
export type ServeurHuisClos = { lire: () => Promise<Palmares>; noter: (id: string, etoiles: number) => Promise<Palmares>; source: () => Promise<Source | null>; demander: (s: Source, consigne: string, texte: string) => Promise<string> }

export function HuisClos({ serveur, quitter }: { serveur: ServeurHuisClos; quitter: () => void }) {
  const [garde, setGarde] = useState(lire)
  const [bilan, setBilan] = useState<Palmares>(VIDE)
  const [source, setSource] = useState<Source | null>(null)
  const [ouverte, setOuverte] = useState<Partie | null>(null)
  const [prepare, setPrepare] = useState(false)
  const [ecrit, setEcrit] = useState<string | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [regles, setRegles] = useState(false)
  useMusique('douce')
  const courant = useRef(garde)
  const ranger = (f: (g: Garde) => Garde) => {
    courant.current = f(courant.current)
    setGarde(courant.current)
    try { localStorage.setItem(CLE, JSON.stringify(courant.current)) } catch { /* stockage plein ou interdit : on joue quand même */ }
  }
  const s = useRef(serveur)
  s.current = serveur
  // Les résultats obtenus sans réseau partent dès que possible, puis on affiche ce que dit le serveur.
  const synchroniser = async () => {
    try {
      let p = await s.current.lire()
      while (courant.current.attente.length) {
        const [id, k] = courant.current.attente[0]
        p = await s.current.noter(id, k)
        ranger((g) => ({ ...g, attente: g.attente.slice(1) }))
      }
      setBilan(p)
    } catch { setBilan((b) => courant.current.attente.reduce((x, [id, k]) => ajouter(x, id, k), b)) }
  }
  const envoi = useRef<Promise<void>>(Promise.resolve())
  const envoyer = () => { envoi.current = envoi.current.then(synchroniser) }
  useEffect(() => {
    envoyer()
    s.current.source().then(setSource, () => {})
    const revenir = () => { if (!document.hidden) envoyer() }
    document.addEventListener('visibilitychange', revenir)
    return () => document.removeEventListener('visibilitychange', revenir)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const sauver = (p: Partie) => ranger((g) => {
    const cours = { ...g.cours, [p.id]: { ...p, maj: Date.now() } }
    if (p.etoiles !== null) delete cours[p.id]
    // Dix enquêtes en cours au plus, les plus récentes.
    return { ...g, cours: Object.fromEntries(Object.entries(cours).sort((a, b) => b[1].maj - a[1].maj).slice(0, 10)) }
  })
  const ouvrir = (p: Partie) => { setErreur(null); setOuverte(p); if (!courant.current.vu) { setRegles(true); ranger((g) => ({ ...g, vu: true })) } }
  const dossier = (i: number) => { const d = DOSSIERS[i]; ouvrir(garde.cours[d.id] ?? nouvelle(d.id, d.e, d.recit)) }
  const tirage = useRef(0)
  const lancer = async (id: string, graine: number, niveau: number) => {
    const deja = courant.current.cours[id]
    if (deja) return ouvrir(deja)
    const n = ++tirage.current
    setPrepare(true)
    setErreur(null)
    try {
      const e = await fabriquer(graine, niveau)
      if (n !== tirage.current) return
      const secours = recitMaison(e, alea(graine + 1))
      const p = nouvelle(id, e, secours)
      ouvrir(p)
      if (source && courant.current.ia) {
        // On joue tout de suite ; l'histoire arrive quelques secondes plus tard.
        setEcrit(source.nom)
        s.current.demander(source, CONSIGNE, demande(e)).then((t) => lireReponse(t, e, secours), () => null).then((recit) => {
          if (n === tirage.current) setEcrit(null)
          if (!recit) return
          setOuverte((o) => (o?.id === id ? { ...o, recit } : o))
          if (courant.current.cours[id]) ranger((g) => ({ ...g, cours: { ...g.cours, [id]: { ...g.cours[id], recit } } }))
        })
      }
    } catch (x) { setErreur((x as Error).message) } finally { if (n === tirage.current) setPrepare(false) }
  }
  const libre = (niveau: number) => { const g = nouvelleGraine(); void lancer(`libre:${g}`, g, niveau) }
  const fermer = () => { setOuverte(null); setEcrit(null); envoyer() }

  if (ouverte) {
    const i = DOSSIERS.findIndex((d) => d.id === ouverte.id)
    const suivante = ouverte.id.startsWith('libre:') ? { nom: 'Une autre enquête', go: () => { setOuverte(null); libre(ouverte.e.niveau) } }
      : i >= 0 && DOSSIERS[i + 1] ? { nom: 'Dossier suivant', go: () => dossier(i + 1) } : undefined
    return (
      <>
        <VueEnquete key={ouverte.id} depart={ouverte} sauver={sauver} quitter={fermer} suivante={suivante} ecrit={ecrit}
          fini={(p) => { ranger((g) => ({ ...g, attente: [...g.attente, [p.id, p.etoiles!]] })); envoyer() }} reglages={<div className="rang"><BoutonSon /><BoutonMusique /></div>} />
        {regles && <Boite titre="Comment jouer" fermer={() => setRegles(false)}><Regles /></Boite>}
      </>
    )
  }
  const jour = duJour(), enCours = Object.values(garde.cours).filter((p) => p.id.startsWith('libre:')).sort((a, b) => b.maj - a.maj)
  const total = DOSSIERS.reduce((t, d) => t + (bilan.d[d.id] ?? 0), 0)
  const N = NIVEAUX[garde.niveau]
  return (
    <main className="salon hc-accueil">
      <header className="salon-tete">
        <button className="btn doux petit" onClick={quitter}>‹ Jeux</button>
        <strong className="salon-jeu">🕵️ Huis clos</strong>
        <span className="pousse" /><button className="btn doux petit" onClick={() => setRegles(true)}>Règles</button><BoutonSon />
      </header>
      <section className="hc-affiche">
        <div className="hc-galerie" aria-hidden="true">{['Delphine', 'Marcel', 'Violette', 'Zacharie', 'Mona'].map((g) => <span key={g}><Portrait nom={g} /></span>)}</div>
        <h1>Qui était seul avec la victime ?</h1>
        <p>Un plan, des suspects, un indice chacun. Une seule personne par ligne et par colonne, et une seule explication possible.</p>
      </section>
      {erreur && <p className="erreur" role="alert">{erreur}</p>}

      <section className="carte hc-jour">
        <span className="avatar">📅</span>
        <p><strong>L’enquête du jour</strong><small>{NIVEAUX[jour.niveau].nom}. La même pour tout le monde{garde.cours[jour.id] ? `, commencée (${duree(garde.cours[jour.id].temps)})` : ''}</small></p>
        {bilan.j[jour.id.slice(5)] ? <Etoiles n={bilan.j[jour.id.slice(5)]} /> : null}
        <button className="btn" disabled={prepare} onClick={() => void lancer(jour.id, jour.graine, jour.niveau)}>{garde.cours[jour.id] ? 'Continuer' : bilan.j[jour.id.slice(5)] ? 'Rejouer' : 'Enquêter'}</button>
      </section>

      <section className="carte hc-neuve">
        <h2>Une enquête toute neuve</h2>
        <p className="doux-texte">Nouveau plan, nouveaux suspects, nouveaux indices à chaque fois.</p>
        <div className="hc-niveaux" role="radiogroup" aria-label="Difficulté">
          {NIVEAUX.map((x, k) => <button key={x.nom} role="radio" aria-checked={garde.niveau === k} className={garde.niveau === k ? 'on' : ''} onClick={() => ranger((g) => ({ ...g, niveau: k }))}><span aria-hidden="true">{x.emoji}</span><strong>{x.nom}</strong></button>)}
        </div>
        <p className="aide">{N.note}</p>
        <button className="btn grand" disabled={prepare} onClick={() => libre(garde.niveau)}>{prepare ? 'On relève les empreintes…' : 'Ouvrir une nouvelle enquête'}</button>
        {source ? (
          <label className="hc-ia"><input type="checkbox" checked={garde.ia} onChange={(x) => ranger((g) => ({ ...g, ia: x.target.checked }))} /><span>Histoire écrite par {source.nom}<small>Le titre, les métiers et l’aveu. La grille, elle, est toujours vérifiée par le jeu.</small></span></label>
        ) : <p className="hc-ia"><small>Avec une clé Gemini dans <a href="/#ia-cles">les réglages IA de Nido</a>, l’IA écrit une histoire différente à chaque fois.</small></p>}
        {enCours.length > 0 && <ul className="gens">{enCours.map((p) => (
          <li key={p.id}><span className="avatar">{PAR_THEME[p.e.plan.theme]?.emoji}</span><span className="nom">{p.recit.titre}<small>{NIVEAUX[p.e.niveau].nom}, {duree(p.temps)}</small></span>
            <button className="btn doux petit" onClick={() => ouvrir(p)}>Continuer</button></li>
        ))}</ul>}
      </section>

      <section className="hc-dossiers">
        <h2 className="titre-jeux">Les dossiers <small>★ {total} / {DOSSIERS.length * 3}</small></h2>
        {NIVEAUX.map((x, k) => (
          <div key={x.nom}>
            <h3>{x.emoji} {x.nom}</h3>
            <div className="hc-liste">
              {DOSSIERS.map((d, i) => d.e.niveau === k && (
                <button key={d.id} className="hc-dossier" onClick={() => dossier(i)}>
                  <MiniPlan plan={d.e.plan} /><span><strong>{i + 1}. {d.recit.titre}</strong><small>{PAR_THEME[d.e.plan.theme].emoji} {PAR_THEME[d.e.plan.theme].nom}{garde.cours[d.id] ? ' · en cours' : ''}</small></span><Etoiles n={bilan.d[d.id] ?? 0} />
                </button>
              ))}
            </div>
          </div>
        ))}
      </section>
      {regles && <Boite titre="Comment jouer" fermer={() => setRegles(false)}><Regles /></Boite>}
    </main>
  )
}
