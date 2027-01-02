import { useState } from 'react'
import { ArrowLeftIcon, CaretRightIcon } from '@phosphor-icons/react'
import { euros, moisDe, type Categorie, type Depense } from '../lib/budget'
import { memes, type Rangee } from '../lib/commun'
import type { Etat } from '../lib/donnees'
import { nomOperation } from '../lib/suivi'
import { nomMembre, nomMois, type Ctx, type Ecran } from '../contexte'
import { Icone } from '../icones'
import { caseTheme } from '../themes'

const duMois = (l: Rangee[], mois: number) => l.filter((o) => moisDe(o.date) === mois)
const total = (l: Rangee[]) => euros(l.reduce((t, o) => t - o.montant, 0) / 100)

// « 3 dépenses à classer » : elles ne sont pas encore dans le budget.
export function BoutonAClasser({ etat, mois, aller }: { etat: Etat; mois: number; aller(e: Ecran): void }) {
  const l = duMois(etat.banque?.aClasser ?? [], mois)
  if (!l.length) return null
  return (
    <button className="tuile a-classer" onClick={() => aller({ nom: 'classer' })}>
      <span className="av" style={caseTheme('autres')}><Icone nom="question" size={20} /></span>
      <span className="nom"><b>{l.length} dépense{l.length > 1 ? 's' : ''} à classer</b><br /><span className="sous">{total(l)}, pas encore comptés dans le budget</span></span>
      <CaretRightIcon weight="bold" size={16} className="chevron" aria-hidden />
    </button>
  )
}

// Les dépenses du mois que Homy n'a pas su ranger, puis celles qu'on a choisi de ne pas compter.
export function Classer({ etat, mois, aller }: Ctx) {
  const aClasser = duMois(etat.banque?.aClasser ?? [], mois)
  const ignorees = duMois(etat.banque?.rangees.filter((o) => o.etat === 'ignoree') ?? [], mois)
  const quand = nomMois(mois).toLowerCase()
  return (
    <main className="page etroite">
      <div className="ligne entete">
        <button className="retour" aria-label="Retour" onClick={() => aller({ nom: 'budget' })}><ArrowLeftIcon weight="bold" size={18} /></button>
        <div><h1>À classer</h1><span className="sous">Compte commun, {quand}</span></div>
        <span className="vis-a-vis" />
      </div>
      {!etat.banque ? <p className="muted note">L'accès au compte s'est refermé. Retourne au budget pour l'ouvrir.</p> : <>
        {aClasser.length === 0 ? <p className="muted vide">Tout est classé en {quand}.</p> : <>
          <p className="muted note">Touche une dépense, puis sa catégorie. Homy s'en sert pour les prochaines du même commerçant.</p>
          <div className="groupe"><div className="detail plein">{aClasser.map((o) => <LigneBanque key={o.id} o={o} etat={etat} />)}</div></div>
        </>}
        {ignorees.length > 0 && <>
          <h2 className="h2">Pas comptées</h2>
          <div className="groupe"><div className="detail plein">{ignorees.map((o) => <LigneBanque key={o.id} o={o} etat={etat} />)}</div></div>
        </>}
        <button className="bouton second" onClick={() => aller({ nom: 'editer', portee: 'commun' })}>Créer une catégorie</button>
      </>}
    </main>
  )
}

// Une dépense lue sur le compte : elle ne se modifie pas, mais on choisit sa catégorie.
export function LigneBanque({ o, etat }: { o: Rangee; etat: Etat }) {
  const banque = etat.banque!
  const autres = memes(o, banque.rangees).length
  const [tout, setTout] = useState(true)
  const [erreur, setErreur] = useState('')
  const [enCours, setEnCours] = useState(false)
  const cats = etat.categories.filter((c) => c.portee === 'commun' && c.genre !== 'cagnotte' && !c.archivee)
  const choisir = async (id: string | null) => {
    setEnCours(true); setErreur('')
    try { await banque.classer(o, id, tout) } catch (e) { setErreur(`Pas enregistré : ${(e as Error).message}`) } finally { setEnCours(false) }
  }
  return (
    <details>
      <Resume nom={nomOperation(o)} le={o.date} montant={-o.montant / 100} />
      <div className="classer">
        {o.marchand && <label><input type="checkbox" checked={tout} onChange={(e) => setTout(e.target.checked)} /> Toujours ranger « {o.marchand} » ici{autres > 0 && ` (${autres} autre${autres > 1 ? 's' : ''})`}</label>}
        <div className="pills" role="group" aria-label="Catégorie">
          {cats.map((c) => (
            <button key={c.id} className="pill" disabled={enCours} aria-pressed={c.id === o.categorie} onClick={() => choisir(c.id)}>
              <span className="av" style={caseTheme(c.theme)}><Icone nom={c.icone} size={16} /></span>{c.nom}
            </button>
          ))}
          <button className="pill sans-icone" disabled={enCours} aria-pressed={o.etat === 'ignoree'} onClick={() => choisir(null)}>Ne pas compter</button>
        </div>
        {erreur && <p className="erreur" role="alert">{erreur}</p>}
      </div>
    </details>
  )
}

// La ligne d'une dépense, la même que dans les comptes de Léa et de Max.
const Resume = ({ nom, le, montant }: { nom: string; le: string; montant: number }) => (
  <summary>
    <span className="nom">{nom}<br /><span className="sous">{new Date(le + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</span></span>
    <b>{euros(montant)}</b>
    <CaretRightIcon weight="bold" size={14} className="chevron" aria-hidden />
  </summary>
)

// Les dépenses d'une catégorie : lues sur le compte (on change leur catégorie) ou saisies à la main (on les modifie).
export function LignesDepenses({ l, c, etat, aller }: { l: Depense[]; c: Categorie; etat: Etat; aller(e: Ecran): void }) {
  if (!l.length) return <p className="muted vide">Aucune dépense ce mois-là.</p>
  return (
    <div className="detail plein">
      {l.map((d) => {
        const o = d.banque === 'seule' && etat.banque?.rangees.find((r) => r.id === d.id)
        if (o) return <LigneBanque key={d.id} o={o} etat={etat} />
        return (
          <details key={d.id}>
            <Resume nom={d.note || c.nom} le={d.le} montant={d.montant} />
            <div className="classer">
              <span className="muted">Saisie à la main, payée par {nomMembre(etat, d.paye_par)}.{d.banque === 'saisie' && ' Vue aussi sur le compte : comptée une seule fois.'}</span>
              <div className="pills"><button className="pill sans-icone" onClick={() => aller({ nom: 'saisie', depense: d })}>Modifier</button></div>
            </div>
          </details>
        )
      })}
    </div>
  )
}
