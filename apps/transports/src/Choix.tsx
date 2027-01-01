import { useEffect, useState } from 'react'
import { apresEcriture } from './lib/serveur'
import { catalogue, ecrireReglages, garesDe, message } from './donnees'
import { Pastille } from './Pastille'
import { type Gare, type Ligne, MODES, nomLigne, type Reglages } from './transports'

const MAX = 8

/** Demandé une fois : les lignes, puis le train qu'on prend. */
export function Choix({ uid, avant, fini, annuler }: { uid: string; avant: Reglages | null; fini: () => void; annuler?: () => void }) {
  const [toutes, setToutes] = useState<Ligne[] | null>(null)
  const [choisies, setChoisies] = useState<Ligne[]>(avant?.lignes ?? [])
  const [etape, setEtape] = useState<'lignes' | 'trajet'>('lignes')
  const [erreur, setErreur] = useState('')
  const [essai, setEssai] = useState(0)
  useEffect(() => {
    let la = true
    setErreur('')
    catalogue().then((l) => la && setToutes(l), (e) => la && setErreur(message(e)))
    return () => { la = false }
  }, [essai])

  if (etape === 'trajet') return <ChoixTrajet uid={uid} lignes={choisies} avant={avant} retour={() => setEtape('lignes')} fini={fini} />
  const prise = (l: Ligne) => choisies.some((x) => x.id === l.id)
  return (
    <>
      <header className="t-titre"><h1>Tes lignes</h1>{annuler && <button className="t-doux" onClick={annuler}>Annuler</button>}</header>
      <p className="t-discret">Touche celles que tu prends. On ne te le redemandera pas.</p>
      {erreur && <p className="t-erreur" role="alert">{erreur} <button className="t-lien" onClick={() => setEssai(essai + 1)}>Réessayer</button></p>}
      {!toutes && !erreur && <p className="t-discret">Chargement des lignes…</p>}
      {toutes && MODES.map(([mode, nom]) => (
        <section key={mode} className="t-carte">
          <h2>{nom}</h2>
          <div className="t-grille">
            {toutes.filter((l) => l.mode === mode).map((l) => (
              <button key={l.id} className="t-case" aria-pressed={prise(l)} aria-label={nomLigne(l)} disabled={!prise(l) && choisies.length >= MAX}
                onClick={() => setChoisies(prise(l) ? choisies.filter((x) => x.id !== l.id) : [...choisies, l])}><Pastille ligne={l} /></button>
            ))}
          </div>
        </section>
      ))}
      {toutes && <div className="t-pied"><button className="t-principal" disabled={!choisies.length} onClick={() => setEtape('trajet')}>{choisies.length ? 'Continuer' : 'Choisis au moins une ligne'}</button></div>}
    </>
  )
}

const RANG = { train: 0, rer: 1, tram: 2, metro: 3 }

function ChoixTrajet({ uid, lignes, avant, retour, fini }: { uid: string; lignes: Ligne[]; avant: Reglages | null; retour: () => void; fini: () => void }) {
  const ancien = avant?.trajet && lignes.some((l) => l.id === avant.trajet!.ligne) ? avant.trajet : null
  const [ligne, setLigne] = useState(ancien?.ligne ?? [...lignes].sort((a, b) => RANG[a.mode] - RANG[b.mode])[0].id)
  const [gares, setGares] = useState<Gare[] | null>(null)
  const [de, setDe] = useState(ancien?.de.id ?? '')
  const [vers, setVers] = useState(ancien?.vers.id ?? '')
  const [erreur, setErreur] = useState('')
  const [envoi, setEnvoi] = useState(false)
  useEffect(() => {
    let la = true
    setGares(null)
    setErreur('')
    garesDe(ligne).then((g) => la && setGares(g), (e) => la && setErreur(message(e)))
    return () => { la = false }
  }, [ligne])

  const gare = (id: string) => gares?.find((g) => g.id === id)
  const enregistrer = async (avecTrajet: boolean) => {
    const a = gare(de), b = gare(vers)
    setEnvoi(true)
    setErreur('')
    try {
      await apresEcriture(ecrireReglages(uid, { lignes, trajet: avecTrajet && a && b ? { ligne, de: a, vers: b } : null }), 'transports')
      fini()
    } catch {
      setErreur('Pas enregistré. Vérifie ta connexion et réessaie.')
      setEnvoi(false)
    }
  }
  const liste = (valeur: string, mettre: (x: string) => void, nom: string) => (
    <label>{nom}
      <select value={gare(valeur) ? valeur : ''} disabled={!gares} onChange={(e) => mettre(e.target.value)}>
        <option value="" disabled>{gares ? 'Choisir une gare' : 'Chargement…'}</option>
        {gares?.map((g) => <option key={g.id} value={g.id}>{g.nom}{g.ville && !g.nom.includes(g.ville) ? ` (${g.ville})` : ''}</option>)}
      </select>
    </label>
  )
  const pret = !!gare(de) && !!gare(vers) && de !== vers
  return (
    <>
      <header className="t-titre"><h1>Ton trajet</h1><button className="t-doux" onClick={retour}>Retour</button></header>
      <p className="t-discret">Pour t’annoncer ton prochain train, le matin à l’aller et l’après-midi au retour.</p>
      <section className="t-carte t-formulaire">
        {lignes.length > 1 && (
          <div className="t-grille" role="radiogroup" aria-label="Ligne du trajet">
            {lignes.map((l) => <button key={l.id} role="radio" className="t-case" aria-checked={l.id === ligne} aria-label={nomLigne(l)} onClick={() => setLigne(l.id)}><Pastille ligne={l} /></button>)}
          </div>
        )}
        {liste(de, setDe, 'Je pars de')}
        {liste(vers, setVers, 'Je vais à')}
        {de && de === vers && <p className="t-erreur">Choisis deux gares différentes.</p>}
      </section>
      {erreur && <p className="t-erreur" role="alert">{erreur}</p>}
      <div className="t-pied">
        <button className="t-principal" disabled={!pret || envoi} onClick={() => void enregistrer(true)}>{envoi ? 'Enregistrement…' : 'Terminer'}</button>
        <button className="t-lien" disabled={envoi} onClick={() => void enregistrer(false)}>Sans trajet, seulement l’état des lignes</button>
      </div>
    </>
  )
}
