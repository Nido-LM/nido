import { useState } from 'react'
import { SUJET } from '../Banque'
import { aSuivre, deplacer } from '../coeur/banques'
import { renommerCompte, supprimerCompte, type Donnees, type Session } from '../coeur/depot'
import { apresEcriture } from '../lib/serveur'
import { Erreur, euros, jourCourt, useAction } from './commun'

/** Les comptes d'un coffre : les renommer, les supprimer. */
export function Comptes({ session, donnees }: { session: Session; donnees: Donnees }) {
  const [aConfirmer, setAConfirmer] = useState<string | null>(null)
  const [nom, setNom] = useState<{ id: string; texte: string } | null>(null)
  const { occupe, erreur, lancer } = useAction()
  return (
    <>
      <h2>Comptes</h2>
      <ul className="bq-liste">
        {donnees.comptes.map((c) => nom?.id === c.id ? (
          <li key={c.id}>
            <form className="bq-renommer" onSubmit={(e) => {
              e.preventDefault()
              void lancer(async () => { await apresEcriture(() => renommerCompte(session, c.id, nom.texte), SUJET); setNom(null) })
            }}>
              <label className="bq-champ"><span>Nom du compte</span>
                <input autoFocus value={nom.texte} onChange={(e) => setNom({ id: c.id, texte: e.target.value })} maxLength={40} required /></label>
              <button className="bq-bouton" disabled={occupe}>Enregistrer</button>
              <button type="button" className="bq-lien" disabled={occupe} onClick={() => setNom(null)}>Annuler</button>
            </form>
          </li>
        ) : (
          <li key={c.id}>
            <span><b>{c.nom}</b>{c.solde && <small>{euros(c.solde.montant)} au {jourCourt(c.solde.date)}</small>}</span>
            {aConfirmer !== c.id && <button type="button" className="bq-lien" disabled={occupe} aria-label={`Renommer ${c.nom}`}
              onClick={() => { setAConfirmer(null); setNom({ id: c.id, texte: c.nom }) }}>Renommer</button>}
            <button type="button" className="bq-lien danger" disabled={occupe} onClick={() => aConfirmer === c.id
              ? void lancer(async () => { try { await apresEcriture(() => supprimerCompte(session, c.id), SUJET) } finally { setAConfirmer(null) } })
              : setAConfirmer(c.id)}>{aConfirmer === c.id ? 'Confirmer : tout supprimer' : 'Supprimer'}</button>
          </li>
        ))}
      </ul>
      {!donnees.comptes.length && <p className="bq-note">Aucun compte pour l’instant.</p>}
      {erreur && <Erreur texte={erreur} />}
    </>
  )
}

/** Dans les réglages personnels, quand on a un coffre commun : qui voit quel compte. */
export function Acces({ session, donnees }: { session: Session; donnees: Donnees }) {
  const [aConfirmer, setAConfirmer] = useState<string | null>(null)
  const { occupe, erreur, lancer } = useAction()
  const fin = (id: string) => donnees.liens.flatMap((l) => l.contenu.lien.comptes).find((c) => c.compte === id)?.fin
  const lignes = [
    ...donnees.comptes.map((c) => ({ id: c.id, nom: c.nom, fin: fin(c.id), commun: false })),
    ...donnees.liens.flatMap((l) => aSuivre(donnees, l.contenu.lien).filter((c) => c.commun)
      .map((c) => ({ id: c.compte!, nom: `${l.contenu.lien.banque} ${c.nom}`, fin: c.fin, commun: true }))),
  ]
  if (!lignes.length) return null
  return (
    <>
      <h2>Qui voit quel compte</h2>
      <p>Choisis compte par compte. Donner accès déplace le compte dans le coffre commun, avec son historique et son solde. Les autres restent visibles par toi seulement.</p>
      <ul className="bq-liste">
        {lignes.map((l) => (
          <li key={l.id}>
            <span><b>{l.nom}</b><small>{l.fin ? `Finit par ${l.fin} · ` : ''}{l.commun ? 'Coffre commun' : 'Toi seulement'}</small></span>
            <button type="button" className="bq-lien" disabled={occupe} aria-label={`${l.commun ? 'Reprendre' : 'Donner accès'} : ${l.nom}`} onClick={() => aConfirmer === l.id
              ? void lancer(async () => { try { await apresEcriture(() => deplacer(session, l.id, l.commun ? 'perso' : 'commun'), SUJET) } finally { setAConfirmer(null) } })
              : setAConfirmer(l.id)}>{aConfirmer === l.id ? (occupe ? 'Déplacement…' : 'Confirmer') : l.commun ? 'Reprendre' : 'Donner accès'}</button>
          </li>
        ))}
      </ul>
      {erreur && <Erreur texte={erreur} />}
    </>
  )
}
