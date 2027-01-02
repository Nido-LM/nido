import { useState } from 'react'
import { PlusIcon, XIcon } from '@phosphor-icons/react'
import { dansPortee, lireMontant, type Depense, type Portee } from '../lib/budget'
import { ajouterCategories, enregistrerDepense, supprimerDepense } from '../lib/donnees'
import { type Ctx } from '../contexte'
import { theme, tousThemes } from '../themes'
import { Recherche } from './ChoixCategorie'
import { trouve } from '../lib/recherche'

const aujourdhui = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function Saisie({ etat, moi, portee: porteeAccueil, aller, recharger, categorie, depense }: Ctx & { categorie?: string; depense?: Depense }) {
  const depart = etat.categories.find((c) => c.id === (depense?.categorie_id ?? categorie))
  const [portee, setPortee] = useState<Portee>(depart ? (depart.personne ?? 'commun') : porteeAccueil)
  const [montant, setMontant] = useState(depense ? String(depense.montant).replace('.', ',') : '')
  const [cat, setCat] = useState(depart?.id ?? '')
  const [payePar, setPayePar] = useState(depense?.paye_par ?? moi.user_id)
  const [le, setLe] = useState(depense?.le ?? aujourdhui())
  const [note, setNote] = useState(depense?.note ?? '')
  const [nouvelle, setNouvelle] = useState<{ nom: string; theme: string } | null>(null) // catégorie à créer avec la dépense
  const [q, setQ] = useState('')
  const [erreur, setErreur] = useState('')
  const [enCours, setEnCours] = useState(false)

  // Les charges fixes se comptent toutes seules : on ne saisit que les dépenses variables et les versements en cagnotte.
  // Une catégorie supprimée ne se choisit plus, sauf pour corriger une de ses dépenses.
  const supprimee = (id: string) => etat.brutes.some((c) => c.id === id && c.archivee)
  const choix = etat.categories.filter((c) => c.genre !== 'fixe' && dansPortee(c, portee) && (c.id === depense?.categorie_id || (!c.archivee && !supprimee(c.id))))
  const retour = () => aller(depense || categorie ? { nom: 'categorie', id: depart!.id } : { nom: 'budget' })

  const valider = async () => {
    const n = lireMontant(montant)
    if (n === null) return setErreur('Indique un montant, par exemple 42,50.')
    if (nouvelle && !nouvelle.nom.trim()) return setErreur('Donne un nom à la nouvelle catégorie.')
    if (!nouvelle && !choix.some((c) => c.id === cat)) return setErreur('Choisis une catégorie.')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(le)) return setErreur('Choisis une date.')
    setEnCours(true)
    try {
      let id = cat
      if (nouvelle) {
        id = crypto.randomUUID()
        await ajouterCategories(etat.foyer.id, [{ id, nom: nouvelle.nom.trim(), genre: 'variable', montant: 0, periodicite: 'mensuel', jour: null,
          icone: 'circle', theme: nouvelle.theme, couleur: theme(nouvelle.theme).couleur, portee: portee === 'commun' ? 'commun' : 'perso', personne: portee === 'commun' ? null : portee,
          ...(le < `${new Date().getFullYear()}` && { cree_le: `${le.slice(0, 4)}-01-01T12:00:00Z` }) }], null, Math.max(0, ...etat.brutes.map((c) => c.ordre)) + 1)
        // Elle existe : si la dépense échoue ensuite, un nouvel essai ne la crée pas deux fois.
        setCat(id); setNouvelle(null)
        await recharger()
      }
      await enregistrerDepense({
        id: depense?.id, foyer_id: etat.foyer.id, categorie_id: id, montant: n, le,
        paye_par: portee === 'commun' ? payePar : portee, note: note.trim() || null,
      })
      await recharger()
      aller(depense ? { nom: 'categorie', id } : { nom: 'budget' })
    } catch (e) {
      setErreur(`Pas enregistré : ${(e as Error).message}`)
      setEnCours(false)
    }
  }

  const supprimer = async () => {
    if (!depense || !confirm('Supprimer cette dépense ?')) return
    setEnCours(true)
    try { await supprimerDepense(depense.id); await recharger(); aller({ nom: 'categorie', id: depense.categorie_id }) }
    catch (e) { setErreur((e as Error).message); setEnCours(false) }
  }

  return (
    <main className="page etroite">
      <div className="ligne entete">
        <span className="vis-a-vis" />
        <div><h1>{depense ? 'Modifier la dépense' : 'Nouvelle dépense'}</h1></div>
        <button className="retour" aria-label="Fermer" onClick={retour}><XIcon weight="bold" size={18} /></button>
      </div>

      <label>
        <span className="invisible">Montant en euros</span>
        <input className="saisie-montant" inputMode="decimal" placeholder="0 €" autoFocus value={montant}
          onChange={(e) => { setMontant(e.target.value); setErreur('') }} />
      </label>

      <div className="pills centre" role="group" aria-label="Budget">
        <button className="pill" aria-pressed={portee === 'commun'} onClick={() => { setPortee('commun'); setCat('') }}>Commun</button>
        {etat.membres.map((m) => (
          <button key={m.user_id} className="pill" aria-pressed={portee === m.user_id} onClick={() => { setPortee(m.user_id); setCat('') }}>
            Perso {m.nom}
          </button>
        ))}
      </div>

      <div className="champ">Catégorie
        <Recherche q={q} chercher={setQ} />
        <div className="pills" role="group" aria-label="Catégorie">
          {choix.filter((c) => trouve(q, c.nom, theme(c.theme).nom)).map((c) => (
            <button key={c.id} className="pill" aria-pressed={!nouvelle && cat === c.id} onClick={() => { setCat(c.id); setNouvelle(null); setErreur('') }}>
              {c.nom}
            </button>
          ))}
          <button className="pill" aria-pressed={!!nouvelle} onClick={() => { setNouvelle(nouvelle ?? { nom: q.trim().slice(0, 40), theme: 'autres' }); setErreur('') }}>
            <PlusIcon weight="bold" size={14} aria-hidden /> Nouvelle catégorie
          </button>
        </div>
      </div>
      {nouvelle && (
        <div className="fiche">
          <label className="champ">Nom de la catégorie<input autoFocus maxLength={40} placeholder="Par exemple Cadeaux" value={nouvelle.nom}
            onChange={(e) => { setNouvelle({ ...nouvelle, nom: e.target.value }); setErreur('') }} /></label>
          <label className="champ">Thème
            <select value={nouvelle.theme} onChange={(e) => setNouvelle({ ...nouvelle, theme: e.target.value })}>
              {tousThemes().map(([k, nom]) => <option key={k} value={k}>{nom}</option>)}</select></label>
        </div>
      )}

      {portee === 'commun' && (
        <div className="champ">Payé par
          <div className="pills" role="group" aria-label="Payé par">
            {etat.membres.map((m) => (
              <button key={m.user_id} className="pill" aria-pressed={payePar === m.user_id} onClick={() => setPayePar(m.user_id)}>{m.nom}</button>
            ))}
          </div>
        </div>
      )}

      <label className="champ">Date<input type="date" value={le} onChange={(e) => setLe(e.target.value)} /></label>
      <label className="champ">Note (facultatif)<input maxLength={120} placeholder="Carrefour" value={note} onChange={(e) => setNote(e.target.value)} /></label>

      {erreur && <p className="erreur" role="alert">{erreur}</p>}
      <button className="bouton" disabled={enCours} onClick={valider}>{depense ? 'Enregistrer' : 'Ajouter'}</button>
      {depense && <button className="bouton discret" disabled={enCours} onClick={supprimer}>Supprimer</button>}
    </main>
  )
}
