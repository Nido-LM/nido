import { useState, type FormEvent } from 'react'
import { relier } from './immo'

export function FormulaireCle({ fini }: { fini: () => void }) {
  const [cle, setCle] = useState('')
  const [etat, setEtat] = useState<'pret' | 'envoi'>('pret')
  const [erreur, setErreur] = useState<string | null>(null)
  async function envoyer(e: FormEvent) {
    e.preventDefault()
    setEtat('envoi')
    setErreur(null)
    try {
      await relier(cle)
      fini()
    } catch (x) {
      setErreur((x as Error).message)
      setEtat('pret')
    }
  }
  return (
    <form className="cle" onSubmit={envoyer}>
      <label>Clé Fluximmo
        <input value={cle} onChange={(e) => setCle(e.target.value)} type="password" autoComplete="off" required placeholder="Colle ta clé ici" />
      </label>
      {erreur && <p className="erreur" role="alert">{erreur}</p>}
      <button className="principal" disabled={etat === 'envoi'}>{etat === 'envoi' ? 'Vérification…' : 'Lancer la recherche'}</button>
    </form>
  )
}

export function Relier({ fini }: { fini: () => void }) {
  return (
    <main className="appli accueil">
      <h1>Les maisons à rénover les moins chères autour de Presles</h1>
      <p>Nido lit les annonces des sites immobiliers et des agences grâce à Fluximmo, ne garde que les maisons à rénover et les range par prix.</p>
      <ol>
        <li>Crée un compte gratuit sur <a href="https://app.fluximmo.io" target="_blank" rel="noopener noreferrer">app.fluximmo.io</a>, sans carte bancaire.</li>
        <li>Dans ton espace, crée une clé d’API et copie-la.</li>
        <li>Colle-la ici.</li>
      </ol>
      <FormulaireCle fini={fini} />
      <p className="discret">600 annonces offertes le premier mois, puis 100 par mois. Ta clé est rangée dans un coffre et ne revient jamais dans ton navigateur.</p>
    </main>
  )
}
