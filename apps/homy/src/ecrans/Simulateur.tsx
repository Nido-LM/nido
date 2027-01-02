import { useState } from 'react'
import { CaretRightIcon } from '@phosphor-icons/react'
import { arrondi, euros, lireMontant, partsAnnee, partsSelonSalaires, type ParTheme } from '../lib/budget'
import type { Etat } from '../lib/donnees'
import { nomMembre, teinteMembre } from '../contexte'

// Un partage selon les salaires plutôt qu'à parts égales. Un simple essai : rien n'est enregistré, les salaires ne quittent pas cet écran.
export function Simulateur({ etat, themes }: { etat: Etat; themes: ParTheme[] }) {
  const ids = etat.membres.map((m) => m.user_id)
  const [salaires, setSalaires] = useState<Record<string, string>>({})
  const lus = Object.fromEntries(ids.map((id) => [id, lireMontant(salaires[id] ?? '')]))
  const pret = ids.every((id) => lus[id])
  const total = ids.reduce((s, id) => s + (lus[id] ?? 0), 0)
  const actuel = partsAnnee(themes, ids)
  return (
    <details className="repli">
      <summary className="h2"><span>Pourcentage différent ?</span><CaretRightIcon weight="bold" size={18} className="chevron" aria-hidden /></summary>
      <div className="fiche">
        <div className="parts">
          {ids.map((id) => (
            <label key={id} className="champ">Salaire net de {nomMembre(etat, id)} (€ par mois)
              <input inputMode="decimal" autoComplete="off" placeholder="0" value={salaires[id] ?? ''} onChange={(e) => setSalaires({ ...salaires, [id]: e.target.value })} /></label>
          ))}
        </div>
        <span className="sous">Juste pour voir : rien n'est enregistré ni partagé.</span>
      </div>
      {pret && (
        <div className="groupe" aria-live="polite">
          {partsSelonSalaires(themes, lus as Record<string, number>).map((p, i) => {
            const ecart = arrondi((p.prevu - actuel[i].prevu) / 12)
            return (
              <div key={p.id} className="item">
                <span className={`av personne c-${teinteMembre(etat, p.id)}`}>{nomMembre(etat, p.id).slice(0, 1).toUpperCase()}</span>
                <span className="nom">{nomMembre(etat, p.id)}<br /><span className="sous">{String(Math.round((lus[p.id]! / total) * 1000) / 10).replace('.', ',')} % des salaires, {ecart === 0 ? 'comme aujourd’hui' : `${euros(Math.abs(ecart))} de ${ecart > 0 ? 'plus' : 'moins'} qu'aujourd'hui`}</span></span>
                <span className="droite">{euros(p.prevu / 12)}<br /><span className="sous">par mois</span></span>
              </div>
            )
          })}
        </div>
      )}
      {pret && <p className="muted note">Hors cagnottes. Ce que l'un de vous paye déjà seul, ou avec une répartition choisie, ne change pas.</p>}
    </details>
  )
}
