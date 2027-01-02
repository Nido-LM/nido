import { useMemo, useState } from 'react'
import { SUJET } from '../Banque'
import { classer, type OperationClassee } from '../coeur/classer'
import { choisirTheme, toutesLesOperations, type Donnees, type Session } from '../coeur/depot'
import type { Relais } from '../coeur/relais'
import { apresEcriture } from '../lib/serveur'
import { THEMES, type Theme } from '../partage/lecteur'
import { Actualiser } from './Banques'
import { Erreur, euros, jourCourt, jourLong, nomMois, useAction } from './commun'

const simple = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const MAX_RECHERCHE = 200

export function Operations({ session, donnees, relais, onImporter, onConnecter }: {
  session: Session; donnees: Donnees; relais?: Relais; onImporter: () => void; onConnecter?: () => void
}) {
  const [compte, setCompte] = useState('')
  const [choisi, setChoisi] = useState<string | null>(null)
  const [recherche, setRecherche] = useState('')

  const [ouverte, setOuverte] = useState<string | null>(null)

  const classees = useMemo(
    () => classer(toutesLesOperations(donnees), donnees.regles?.contenu.regles).sort((a, b) => b.date.localeCompare(a.date)), [donnees])
  const toutes = useMemo(() => classees.filter((o) => !compte || o.compte === compte), [classees, compte])
  const mois = useMemo(() => [...new Set(toutes.map((o) => o.date.slice(0, 7)))], [toutes])
  const courant = choisi && mois.includes(choisi) ? choisi : mois[0]
  const noms = Object.fromEntries(donnees.comptes.map((c) => [c.id, c.nom]))

  if (!donnees.mois.length) {
    return (
      <section className="bq-vide">
        {relais && <Actualiser session={session} donnees={donnees} relais={relais} />}
        <h2>Ton coffre est prêt</h2>
        <p>{relais ? 'Connecte ta banque, ou importe un fichier, pour voir tes opérations ici.' : 'Importe un premier fichier de ta banque pour voir tes opérations ici.'}</p>
        {relais && <button type="button" className="bq-bouton" onClick={onConnecter}>Connecter ma banque</button>}
        <button type="button" className={relais ? 'bq-lien' : 'bq-bouton'} onClick={onImporter}>Importer un fichier</button>
      </section>
    )
  }

  const q = simple(recherche.trim())
  const trouvees = q ? toutes.filter((o) => simple(`${o.libelle} ${o.detail ?? ''} ${o.categorie ?? ''} ${THEMES[o.theme]}`).includes(q)) : toutes.filter((o) => o.date.startsWith(courant))
  const visibles = q ? trouvees.slice(0, MAX_RECHERCHE) : trouvees
  const somme = (f: (n: number) => boolean) => trouvees.reduce((t, o) => (f(o.montant) ? t + o.montant : t), 0)
  const parTheme = new Map<Theme, number>()
  for (const o of trouvees) if (o.nature === 'depense') parTheme.set(o.theme, (parTheme.get(o.theme) ?? 0) - o.montant)
  const affiches = donnees.comptes.filter((c) => !compte || c.id === compte)
  const connus = affiches.flatMap((c) => c.solde ?? [])
  const jours = [...new Set(visibles.map((o) => o.date))]
  const i = mois.indexOf(courant)

  return (
    <section>
      <dl className="bq-soldes">
        {affiches.length > 1 && connus.length === affiches.length && (
          <div className="total"><dt>Solde total</dt><dd>{euros(connus.reduce((t, s) => t + s.montant, 0))}</dd></div>
        )}
        {affiches.map((c) => (
          <div key={c.id}>
            <dt>{c.nom}<small>{c.solde ? `Solde au ${jourCourt(c.solde.date)}` : 'Solde pas encore connu'}</small></dt>
            <dd>{c.solde ? euros(c.solde.montant) : '—'}</dd>
          </div>
        ))}
      </dl>
      {relais && <Actualiser session={session} donnees={donnees} relais={relais} />}
      {donnees.comptes.length > 1 && (
        <div className="bq-puces" role="group" aria-label="Compte">
          {[{ id: '', nom: 'Tous' }, ...donnees.comptes].map((c) => (
            <button key={c.id} type="button" aria-pressed={compte === c.id} onClick={() => setCompte(c.id)}>{c.nom}</button>
          ))}
        </div>
      )}
      <label className="bq-champ">
        <span className="bq-invisible">Chercher une opération</span>
        <input type="search" placeholder="Chercher dans tout l’historique" value={recherche} onChange={(e) => setRecherche(e.target.value)} autoComplete="off" />
      </label>
      {!q && courant && (
        <div className="bq-mois">
          <button type="button" aria-label="Mois précédent" disabled={i >= mois.length - 1} onClick={() => setChoisi(mois[i + 1])}>‹</button>
          <h2>{nomMois(courant)}</h2>
          <button type="button" aria-label="Mois suivant" disabled={i <= 0} onClick={() => setChoisi(mois[i - 1])}>›</button>
        </div>
      )}
      <dl className="bq-totaux">
        <div><dt>Reçu</dt><dd className="plus">{euros(somme((n) => n > 0))}</dd></div>
        <div><dt>Dépensé</dt><dd>{euros(-somme((n) => n < 0))}</dd></div>
        <div><dt>Différence</dt><dd>{euros(somme(() => true), true)}</dd></div>
      </dl>
      {q && <p className="bq-note">{trouvees.length} résultat{trouvees.length > 1 ? 's' : ''}{trouvees.length > MAX_RECHERCHE ? `, les ${MAX_RECHERCHE} plus récents sont affichés` : ''}</p>}
      {parTheme.size > 0 && (
        <details className="bq-aide">
          <summary>Dépenses par catégorie</summary>
          <ul className="bq-liste">
            {[...parTheme].sort((a, b) => b[1] - a[1]).map(([t, n]) => <li key={t}><span>{THEMES[t]}</span><span>{euros(n)}</span></li>)}
          </ul>
        </details>
      )}
      {jours.map((j) => (
        <div key={j}>
          <h3 className="bq-jour">{jourLong(j)}{q ? ` ${j.slice(0, 4)}` : ''}</h3>
          <ul className="bq-liste">
            {visibles.filter((o) => o.date === j).map((o) => (
              <li key={o.id} className={ouverte === o.id ? 'ouverte' : undefined}>
                <button type="button" className="bq-operation" aria-expanded={ouverte === o.id} onClick={() => setOuverte(ouverte === o.id ? null : o.id)}>
                  <span>
                    <b>{o.libelle}</b>
                    <small>{[THEMES[o.theme], !compte && donnees.comptes.length > 1 && noms[o.compte]].filter(Boolean).join(' · ')}</small>
                  </span>
                  <span className={o.montant > 0 ? 'plus' : ''}>{euros(o.montant, true)}</span>
                </button>
                {ouverte === o.id && <Detail session={session} operation={o} />}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}

function Detail({ session, operation: o }: { session: Session; operation: OperationClassee }) {
  const { occupe, erreur, lancer } = useAction()
  return (
    <div className="bq-detail">
      {o.detail && <p>{o.detail}</p>}
      {o.categorie && <p className="bq-note">Catégorie donnée par la banque : {o.categorie}</p>}
      {o.nature === 'interne' ? <p className="bq-note">Virement entre deux de tes comptes : il ne compte pas dans les dépenses par catégorie.</p> : (
        <label className="bq-champ"><span>Catégorie</span>
          <select value={o.theme} disabled={occupe}
            onChange={(e) => { const t = e.target.value as Theme; void lancer(() => apresEcriture(() => choisirTheme(session, o.marchand, t), SUJET)) }}>
            {Object.entries(THEMES).map(([id, nom]) => <option key={id} value={id}>{nom}</option>)}
          </select>
          <small>Vaut pour toutes les opérations « {o.marchand} ».</small></label>
      )}
      {erreur && <Erreur texte={erreur} />}
    </div>
  )
}
