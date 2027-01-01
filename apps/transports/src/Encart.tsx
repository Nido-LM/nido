import { useServeur } from './lib/serveur'
import { etats, trains } from './donnees'
import { useMaintenant } from './horloge'
import { Detail } from './Lignes'
import { Pastille } from './Pastille'
import { cleEtat, dans, heure, heureParis, pour, prochain, type Reglages, sens, sensDuMoment, verdict } from './transports'

/**
 * « Prochain train pour Paris à 7 h 32 (12 min) » : l'encart de la tablette, à ouvrir ou à intégrer par /transports/?encart.
 * Toujours allumé : relu chaque minute aux heures de départ, toutes les 5 minutes sinon (quotas gratuits par jour).
 */
export function Encart({ reglages: { lignes, trajet } }: { reglages: Reglages }) {
  const maintenant = useMaintenant()
  const h = heureParis(maintenant)
  const periode = h >= 5 && h < 10 ? 60_000 : 5 * 60_000
  const ligne = lignes.find((l) => l.id === trajet?.ligne) ?? lignes[0]
  const t = trajet && sens(trajet, sensDuMoment(maintenant))
  const { donnees: lus, pret } = useServeur(ligne.id, () => etats([ligne]), { periode: Math.max(periode, 2 * 60_000) })
  const { donnees, pret: cherche } = useServeur(t ? `${t.ligne}:${t.de.id}` : null, () => trains(t!), { periode })
  const lu = lus?.etats[ligne.id]
  const etat = lu && maintenant - Date.parse(lu.lu_le) < 15 * 60_000 ? lu : null
  const p = prochain(donnees?.trains ?? [], maintenant)
  return (
    <main className="t-encart">
      <p className="t-encart-haut"><Pastille ligne={ligne} /><span><i className={`t-point t-p-${pret ? cleEtat(etat) : 'attente'}`} />{pret ? verdict(ligne, etat) : 'Je regarde…'}</span></p>
      {t && (p ? (
        <>
          <p>Prochain train pour {pour(t.vers)}</p>
          <p className="t-grand"><strong>{heure(p.attendu)}</strong><span>{dans(p.attendu, maintenant)}</span></p>
          <Detail t={p} />
        </>
      ) : <p>{cherche ? `Aucun train annoncé pour ${pour(t.vers)}` : 'Je cherche les trains…'}</p>)}
    </main>
  )
}
