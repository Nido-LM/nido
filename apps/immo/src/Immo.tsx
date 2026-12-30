import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { apresEcriture, useServeur } from './lib/serveur'
import { chercher, choisir, distances, donnerAvis, lire, lirePrix, TRIS, type Avis, type Tri, type Vue } from './immo'
import { Carte } from './Carte'
import { Relier } from './Relier'
import { Reglages } from './Reglages'

const SUJET = 'immo'
const VUES: [Vue, string][] = [['toutes', 'À découvrir'], ['favori', 'Favoris'], ['masque', 'Masquées']]

const quand = (iso: string) => {
  const d = new Date(iso)
  const heure = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  return d.toDateString() === new Date().toDateString() ? `aujourd’hui à ${heure}` : `le ${d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })} à ${heure}`
}

export function Immo({ uid }: { uid: string }) {
  const { donnees, pret, erreur, remplacer } = useServeur(`immo:${uid}`, lire, { sujets: [SUJET] })
  const [vue, setVue] = useState<Vue>('toutes')
  const [km, setKm] = useState<number | null>(null)
  const [tri, setTri] = useState<Tri>('prix')
  const [ouvert, setOuvert] = useState(false)
  const [cherche, setCherche] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const occupe = useRef(false)
  const lancer = useCallback(async (force: boolean) => {
    if (occupe.current) return
    occupe.current = true
    setCherche(true)
    setMessage(null)
    try {
      const r = await apresEcriture(() => chercher(force), SUJET)
      if (force) setMessage(!r.fait ? 'Recherche déjà faite il y a moins de 10 minutes.' : r.trouvees ? `${r.trouvees} maison${r.trouvees > 1 ? 's' : ''} lue${r.trouvees > 1 ? 's' : ''}.` : 'Rien de nouveau pour l’instant.')
    } catch (e) {
      setMessage((e as Error).message)
    } finally {
      occupe.current = false
      setCherche(false)
    }
    // Les prix des ventes sont un plus : sans eux, la liste marche quand même.
    await lirePrix().then(() => apresEcriture(Promise.resolve(), SUJET)).catch(() => undefined)
  }, [])

  // À l'ouverture : le serveur ne cherche que si la dernière lecture date de plus de 20 heures.
  const reliee = donnees?.reliee ?? false
  useEffect(() => { if (reliee) void lancer(false) }, [reliee, lancer])

  const r = donnees?.recherche ?? null
  const fiches = donnees?.fiches
  const liste = useMemo(() => (fiches && r ? choisir(fiches, { vue, km, tri, prixMax: r.prix_max }) : []), [fiches, r, vue, km, tri])

  if (!donnees) return <p className="attente">{pret && erreur ? 'Nido n’arrive pas à lire tes annonces. Nouvel essai dans un instant.' : 'Chargement…'}</p>
  if (!r || (!donnees.reliee && !donnees.fiches.length)) return <Relier fini={() => apresEcriture(Promise.resolve(), SUJET)} />

  const noter = (id: string, avis: Avis) => {
    remplacer((d) => d && { ...d, fiches: d.fiches.map((f) => (f.id === id ? { ...f, avis } : f)) })
    apresEcriture(() => donnerAvis(id, avis), SUJET).catch(() => setMessage('Ce choix n’a pas été enregistré. Réessaie.'))
  }

  return (
    <main className="appli">
      <header className="tete">
        <div className="titre">
          <div>
            <h1>Maisons à rénover</h1>
            <p className="discret">Autour de {r.ville}, {r.rayon} km, jusqu’à {r.prix_max.toLocaleString('fr-FR')}00A0€</p>
          </div>
          <button className="rond" onClick={() => setOuvert(true)} aria-label="Réglages">⚙</button>
        </div>
        <div className="onglets" role="group" aria-label="Quelles maisons">
          {VUES.map(([v, nom]) => <button key={v} aria-pressed={vue === v} onClick={() => setVue(v)}>{nom}</button>)}
        </div>
        {vue === 'toutes' && (
          <div className="filtres" role="group" aria-label={`Distance depuis ${r.ville}`}>
            {[...distances(r.rayon), null].map((d) => (
              <button key={d ?? 'tout'} aria-pressed={km === d} onClick={() => setKm(d)}>{d ? `${d} km` : `${r.rayon} km`}</button>
            ))}
          </div>
        )}
        <div className="barre">
          <p role="status">{cherche ? 'Recherche en cours…' : `${liste.length} maison${liste.length > 1 ? 's' : ''}`}</p>
          <label>
            <span className="cache">Trier par</span>
            <select value={tri} onChange={(e) => setTri(e.target.value as Tri)}>
              {Object.entries(TRIS).map(([k, nom]) => <option key={k} value={k}>{nom}</option>)}
            </select>
          </label>
        </div>
      </header>

      {!donnees.reliee && <p className="avis">La recherche est arrêtée : la clé Fluximmo a été retirée. <button className="lien" onClick={() => setOuvert(true)}>La remettre</button></p>}
      {(message ?? r.erreur) && <p className="avis" role="status">{message ?? r.erreur}</p>}

      {liste.length ? (
        <ul className="cartes">{liste.map((f) => <Carte key={f.id} f={f} noter={noter} />)}</ul>
      ) : !cherche && (
        <div className="vide">
          {vue === 'favori' ? <p>Touche ☆ sur une maison pour la retrouver ici.</p>
            : vue === 'masque' ? <p>Aucune maison masquée.</p>
            : <><p>Aucune maison à rénover avec ces critères.</p><button className="doux" onClick={() => setOuvert(true)}>Élargir la recherche</button></>}
        </div>
      )}

      <footer className="pied discret">
        {donnees.reliee && <button className="doux" disabled={cherche} onClick={() => void lancer(true)}>Chercher les nouvelles</button>}
        {r.lu_le && <p>Dernière recherche {quand(r.lu_le)}.{r.total && r.total > donnees.fiches.length ? ` ${r.total} maisons correspondent : seules les moins chères sont lues, pour rester gratuit.` : ''}</p>}
        <p>Annonces : Fluximmo. Prix des ventes : DVF géolocalisées (DGFiP, Etalab), maisons vendues dans la commune sur trois ans au plus, tous états confondus.</p>
      </footer>

      {ouvert && <Reglages r={r} reliee={donnees.reliee} fermer={() => setOuvert(false)} change={(relire) => { setOuvert(false); setKm(null); if (relire) void lancer(false) }} sujet={SUJET} />}
    </main>
  )
}
