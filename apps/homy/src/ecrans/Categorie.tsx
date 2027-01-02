import { ArrowLeftIcon, GearSixIcon } from '@phosphor-icons/react'
import { budgetMensuel, depenseCategorie, euros, moisDe } from '../lib/budget'
import { dateLongue, nomMembre, nomMois, teinteMembre, type Ctx } from '../contexte'
import { Montant } from '../Montant'
import { LigneBanque } from './Classer'

export function Categorie({ etat, mois, aller, id }: Ctx & { id: string }) {
  const c = etat.categories.find((x) => x.id === id)
  if (!c) return <p className="page muted">Cette catégorie n'existe plus.</p>
  const auj = new Date()
  const d = depenseCategorie(c, etat.depenses, mois, auj, etat.reels)
  const avant = depenseCategorie(c, etat.depenses, mois - 1, auj, etat.reels)
  const budget = c.genre === 'cagnotte' ? c.montant : budgetMensuel(c)
  const sansBudget = budget === 0
  const reste = budget - d
  const part = sansBudget ? 0 : Math.round((d / budget) * 100)
  const lignes = etat.depenses.filter((x) => x.categorie_id === c.id && moisDe(x.le) === mois)
  const quand = nomMois(mois).toLowerCase()

  return (
    <main className="page etroite">
      <div className="ligne entete">
        <button className="retour" aria-label="Retour" onClick={() => aller({ nom: 'budget' })}><ArrowLeftIcon weight="bold" size={18} /></button>
        <div><h1>{c.nom}</h1><span className="sous">{c.portee === 'commun' ? 'Budget commun' : `Perso ${nomMembre(etat, c.personne)}`}</span></div>
        <button className="retour" aria-label="Régler cette catégorie" onClick={() => aller({ nom: 'editer', id: c.id, portee: c.personne ?? 'commun' })}><GearSixIcon weight="fill" size={18} /></button>
      </div>

      <div className="vedette vert">
        <span>{sansBudget ? 'Dépensé' : reste < 0 ? 'Dépassé' : 'Il reste'} en {quand}</span>
        <Montant v={sansBudget ? d : Math.abs(reste)} className="grand-chiffre" />
        <span className="muted">{sansBudget ? 'Pas encore de budget' : `${euros(d)} dépensés sur ${euros(budget)}`}</span>
      </div>

      <div className="tuile">
        {!sansBudget && <>
          <div className="ligne"><span>Dépensé</span><b>{part} %</b></div>
          <div className={`barre${reste < 0 ? ' depasse' : ''}`}><i style={{ width: `${Math.min(100, part)}%` }} /></div>
        </>}
        <span className="sous">{nomMois(mois - 1)} : {euros(avant)}{!sansBudget && ` sur ${euros(budget)}`}</span>
      </div>

      <h2 className="h2">Dépenses</h2>
      {lignes.length === 0 ? <p className="muted">Aucune dépense en {quand}.</p> : (
        <div className="groupe">
          {lignes.map((x) => {
            const o = x.banque === 'seule' && etat.banque?.rangees.find((r) => r.id === x.id)
            if (o) return <LigneBanque key={x.id} o={o} etat={etat} />
            return <button key={x.id} className="item" onClick={() => aller({ nom: 'saisie', depense: x })}>
              <span className={`av personne c-${teinteMembre(etat, x.paye_par)}`} role="img" aria-label={`Payé par ${nomMembre(etat, x.paye_par)}`}>
                {nomMembre(etat, x.paye_par).slice(0, 1).toUpperCase()}
              </span>
              <span className="nom">{x.note || c.nom}<br /><span className="sous date">{dateLongue(x.le)}</span>{x.banque === 'saisie' && <><br /><span className="sous">Vue aussi sur le compte, comptée une fois</span></>}</span>
              <span className="droite">{euros(x.montant)}</span>
            </button>
          })}
        </div>
      )}
      <button className="bouton" onClick={() => aller({ nom: 'saisie', categorie: c.id })}>Ajouter une dépense</button>
    </main>
  )
}
