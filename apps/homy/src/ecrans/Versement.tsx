import { euros, versement } from '../lib/budget'
import type { Etat } from '../lib/donnees'
import { nomMembre, teinteMembre } from '../contexte'
import { Montant } from '../Montant'
import { couleurTheme } from '../themes'
import { useAnnuel, type Annuel } from './Annee'

// Le virement du mois vers le compte commun, toujours le même : combien chacun verse, ce qu'il a déjà dépensé, puis où va l'argent.
export function SectionVersement({ etat, an, donnees, depenses }: { etat: Etat; an: number; donnees?: Annuel; depenses: { id: string; depense: number }[] }) {
  const { donnees: avant, erreur } = useAnnuel(etat, an - 1, donnees)
  if (erreur) return <p className="erreur" role="alert">{erreur}</p>
  if (!avant) return <p className="muted">Chargement…</p>
  const v = versement(etat.categories, avant.reels, etat.membres.map((m) => m.user_id), an)
  if (v.total === 0) return null
  const destinations = [
    { id: 'compte', nom: 'Dépenses et factures', montant: v.courant, couleur: couleurTheme('alimentation') },
    { id: 'fonds', nom: "Fonds d'urgence", montant: v.fonds, couleur: couleurTheme('epargne') },
    ...v.cagnottes.map(({ c, montant }) => ({ id: c.id, nom: c.nom, montant, couleur: couleurTheme(c.theme) })),
  ].filter((d) => d.montant > 0)
  return (
    <section className="pile">
      <h2 className="h2 ligne">À verser chaque mois<span className="muted">{euros(v.total)}</span></h2>
      <div className="tuile versement">
        <div className="virements">
          {v.parts.filter((p) => p.montant > 0).map((p) => (
            <div key={p.id} className={`c-${teinteMembre(etat, p.id)}`} style={{ flexGrow: p.montant }}>
              <span>{nomMembre(etat, p.id)} verse</span>
              <Montant v={p.montant} />
              {etat.membres.length > 1 && <span className="sous">{euros(depenses.find((d) => d.id === p.id)?.depense ?? 0)} dépensés</span>}
            </div>
          ))}
        </div>
        <div className="empile" aria-hidden>{destinations.map((d) => <i key={d.id} style={{ flexGrow: d.montant, background: d.couleur }} />)}</div>
        <ul className="destinations">
          {destinations.map((d) => (
            <li key={d.id}><i className="point" style={{ background: d.couleur }} />
              <span className="nom">{d.nom}</span><b>{euros(d.montant)}</b></li>
          ))}
        </ul>
      </div>
    </section>
  )
}
