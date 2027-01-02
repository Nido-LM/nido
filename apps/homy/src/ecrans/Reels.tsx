import { useEffect, useState } from 'react'
import { ArrowLeftIcon } from '@phosphor-icons/react'
import { budgetMensuel, debut, debutMois, euros, lireMontant, moisDe, type Reel } from '../lib/budget'
import { chargerAnnee, enregistrerReel } from '../lib/donnees'
import { NOMS_MOIS, unite, type Ctx } from '../contexte'
import { LigneBanque } from './Classer'

// Les 12 mois d'une charge fixe : un champ par mois, vide = on garde l'estimation.
export function Reels({ etat, aller, recharger, id, an, donnees }: Ctx & { id: string; an: number; donnees?: Reel[] }) {
  const c = etat.categories.find((x) => x.id === id)
  const [reels, setReels] = useState<Reel[] | null>(donnees ?? null)
  const [valeurs, setValeurs] = useState<Record<number, string>>({})
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (donnees) return
    chargerAnnee(etat.foyer.id, an).then((a) => setReels(a.reels.filter((r) => r.categorie_id === id))).catch((e) => setMessage((e as Error).message))
  }, [etat, an, id, donnees]) // relu à chaque mise à jour du budget : on affiche toujours la valeur du serveur

  if (!c) return <p className="page muted">Cette catégorie n'existe plus.</p>
  // L'année d'avant reste accessible : ses factures montrent les mois chers (voir `versement`).
  const courante = new Date().getFullYear()
  const anneesSaisie = [courante - 1, courante].filter((x) => debut(c) <= x)
  const estime = `${euros(c.montant)} ${unite(c)}`

  // Ce que la banque a prélevé cette année-là : montré en gris dans les mois sans saisie, et détaillé dessous.
  const prelevements = etat.banque?.rangees.filter((o) => o.categorie === id && o.date.startsWith(`${an}-`)) ?? []
  const enBanque = (m: number) => etat.banque?.fusion({ depenses: [], reels: reels ?? [] }).reels.find((r) => r.banque && r.categorie_id === id && moisDe(r.mois) === m)?.montant

  const enregistrer = async (m: number) => {
    const brut = (valeurs[m] ?? '').trim()
    const n = brut === '' ? null : brut === '0' ? 0 : lireMontant(brut)
    if (brut !== '' && n === null) return setMessage(`${NOMS_MOIS[m % 12]} : montant invalide, par exemple 92,40.`)
    try {
      await enregistrerReel(etat.foyer.id, c.id, m, n)
      setReels((l) => [...(l ?? []).filter((r) => moisDe(r.mois) !== m), ...(n === null ? [] : [{ categorie_id: c.id, mois: debutMois(m), montant: n }])])
      setMessage(`${NOMS_MOIS[m % 12]} enregistré`)
      await recharger()
    } catch (e) { setMessage((e as Error).message) }
  }

  return (
    <main className="page etroite">
      <div className="ligne entete">
        <button className="retour" aria-label="Retour" onClick={() => aller({ nom: 'budget' })}><ArrowLeftIcon weight="bold" size={18} /></button>
        <div><h1>{c.nom}</h1><span className="sous">Vrais montants de {an}</span></div>
        <span className="vis-a-vis" />
      </div>
      {anneesSaisie.length > 1 && (
        <div className="pills segment egal" role="group" aria-label="Année des factures">
          {anneesSaisie.map((x) => <button key={x} className="pill" aria-pressed={x === an} onClick={() => aller({ nom: 'reels', id, an: x })}>{x}</button>)}
        </div>
      )}
      {c.periodicite === 'mensuel' && an < courante && <p className="muted note">Les factures de {an} servent à calculer ton fonds d'urgence de {an + 1} : il met de côté ce qui dépasse la plus petite.</p>}
      <p className="muted note">
        Estimation : {estime}. Laisse vide pour garder l'estimation.
        {c.periodicite === 'trimestriel' && ' Saisis chaque facture dans son mois : elle compte pour tout son trimestre (janvier à mars, etc.).'}
        {c.periodicite === 'semestriel' && ' Saisis chaque facture dans son mois : elle compte pour tout son semestre (janvier à juin, juillet à décembre).'}
        {c.periodicite === 'annuel' && ' Dès qu’un vrai montant est saisi, seuls les vrais montants comptent pour l’année.'}
      </p>
      {!reels && <p className="muted">Chargement…</p>}
      {reels && (
        <div className="groupe sans-icone">
          {Array.from({ length: 12 }, (_, i) => an * 12 + i).map((m) => {
            const r = reels.find((x) => moisDe(x.mois) === m)
            const lu = r ? undefined : enBanque(m)
            return (
              <label key={m} className="item">
                <span className="nom">{NOMS_MOIS[m % 12]}{lu !== undefined && <><br /><span className="sous">Lu sur le compte</span></>}</span>
                <input className="montant-ligne" inputMode="decimal" aria-label={`Vrai montant de ${NOMS_MOIS[m % 12]}`}
                  placeholder={lu !== undefined ? lu.toFixed(2).replace('.', ',') : c.periodicite !== 'mensuel' ? '—' : String(budgetMensuel(c)).replace('.', ',')}
                  value={valeurs[m] ?? (r ? String(r.montant).replace('.', ',') : '')}
                  onChange={(e) => setValeurs({ ...valeurs, [m]: e.target.value })}
                  onBlur={() => valeurs[m] !== undefined && enregistrer(m)} />
                <span className="muted">€</span>
              </label>
            )
          })}
        </div>
      )}
      {prelevements.length > 0 && <>
        <h2 className="h2">Prélèvements lus sur le compte</h2>
        <div className="groupe"><div className="detail plein">{prelevements.map((o) => <LigneBanque key={o.id} o={o} etat={etat} />)}</div></div>
      </>}
      {message && <p className="muted" role="status">{message}</p>}
      <button className="bouton second"
        onClick={() => aller({ nom: 'editer', id: c.id, portee: c.personne ?? 'commun' })}>Modifier la charge</button>
    </main>
  )
}
