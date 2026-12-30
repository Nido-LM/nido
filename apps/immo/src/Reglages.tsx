import { useState, type FormEvent } from 'react'
import { apresEcriture } from './lib/serveur'
import { delier, regler, situer, type Recherche } from './immo'
import { Feuille } from './Feuille'
import { FormulaireCle } from './Relier'

const RAYONS = [10, 15, 20, 30, 50]
const PRIX = [100, 150, 200, 250, 300, 400, 500, 700].map((k) => k * 1000)

export function Reglages({ r, reliee, fermer, change, sujet }: { r: Recherche; reliee: boolean; fermer: () => void; change: (relire: boolean) => void; sujet: string }) {
  const [ville, setVille] = useState(r.ville)
  const [rayon, setRayon] = useState(r.rayon)
  const [prix, setPrix] = useState(r.prix_max)
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const elargit = ville.trim() !== r.ville || rayon > r.rayon || prix > r.prix_max

  async function faire(f: () => Promise<boolean>) {
    setEnvoi(true)
    setErreur(null)
    try {
      change(await apresEcriture(f, sujet))
    } catch (e) {
      setErreur((e as Error).message)
      setEnvoi(false)
    }
  }
  const enregistrer = (e: FormEvent) => {
    e.preventDefault()
    void faire(async () => {
      const lieu = ville.trim() === r.ville ? { ville: r.ville, lat: r.lat, lon: r.lon } : await situer(ville)
      return regler({ ...lieu, rayon, prix_max: prix })
    })
  }

  return (
    <Feuille titre="Ma recherche" fermer={fermer}>
      <form className="reglages" onSubmit={enregistrer}>
        <label>Autour de
          <input value={ville} onChange={(e) => setVille(e.target.value)} required maxLength={80} placeholder="Commune ou code postal" />
        </label>
        <label>Distance maximale
          <select value={rayon} onChange={(e) => setRayon(Number(e.target.value))}>{RAYONS.map((k) => <option key={k} value={k}>{k} km</option>)}</select>
        </label>
        <label>Prix maximal
          <select value={prix} onChange={(e) => setPrix(Number(e.target.value))}>{PRIX.map((p) => <option key={p} value={p}>{p.toLocaleString('fr-FR')}00A0€</option>)}</select>
        </label>
        {elargit && reliee && <p className="avis">Changer de commune ou élargir relit tout : jusqu’à 200 annonces décomptées de ton quota gratuit. Tes favoris restent.</p>}
        {erreur && <p className="erreur" role="alert">{erreur}</p>}
        <button className="principal" disabled={envoi}>{envoi ? 'Enregistrement…' : 'Enregistrer'}</button>
      </form>
      <div className="options">
        {reliee
          ? <button className="lien danger" disabled={envoi} onClick={() => void faire(async () => { await delier(); return false })}>Retirer ma clé Fluximmo</button>
          : <FormulaireCle fini={() => void faire(async () => true)} />}
      </div>
    </Feuille>
  )
}
