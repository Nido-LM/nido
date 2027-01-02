import { useState } from 'react'
import { CaretRightIcon } from '@phosphor-icons/react'
import { euros } from '../lib/budget'

// La ligne repliée d'une dépense ou d'une entrée, la même dans tous les onglets, avec sa note.
export function Resume({ nom, le, montant, note }: { nom: string; le: string; montant: number; note?: string | null }) {
  const autreAnnee = Number(le.slice(0, 4)) !== new Date().getFullYear()
  return (
    <summary>
      <span className="nom">{nom}<br /><span className="sous">{new Date(le + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', ...(autreAnnee && { year: 'numeric' }) })}</span>
        {note && <><br /><span className="sous note-operation">{note}</span></>}</span>
      <b>{euros(montant)}</b>
      <CaretRightIcon weight="bold" size={14} className="chevron" aria-hidden />
    </summary>
  )
}

// La note d'une dépense lue sur un compte. Vider le champ et enregistrer l'efface.
export function Note({ texte = '', noter }: { texte?: string; noter(texte: string): Promise<void> }) {
  const [t, setT] = useState(texte)
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState('')
  const change = t.trim() !== texte
  const valider = async () => {
    setEnCours(true); setErreur('')
    try { await noter(t.trim()) } catch (e) { setErreur(`Pas enregistré : ${(e as Error).message}`) } finally { setEnCours(false) }
  }
  return (
    <form className="champ note-saisie" onSubmit={(e) => { e.preventDefault(); if (change) valider() }}>
      <label className="champ">Note<input maxLength={300} placeholder="Ajouter une note" autoComplete="off" value={t} onChange={(e) => setT(e.target.value)} /></label>
      {change && <button className="bouton" disabled={enCours}>Enregistrer la note</button>}
      {erreur && <p className="erreur" role="alert">{erreur}</p>}
    </form>
  )
}
