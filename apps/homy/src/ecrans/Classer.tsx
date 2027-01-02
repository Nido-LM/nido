import { useState } from 'react'
import { ArrowLeftIcon, CaretRightIcon } from '@phosphor-icons/react'
import { euros, moisDe, type Categorie, type Depense } from '../lib/budget'
import type { Rangee } from '../lib/commun'
import type { Etat } from '../lib/donnees'
import { nomOperation } from '../lib/suivi'
import { nomMembre, nomMois, type Ctx, type Ecran } from '../contexte'
import { Icone } from '../icones'
import { caseTheme, estPerso, iconeTheme, teinte, tousThemes } from '../themes'
import { ChoixCategorie } from './ChoixCategorie'
import { Note, Resume } from './Operation'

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

// Les dépenses du mois (ou de toute l'année `an`) que Homy n'a pas su ranger, puis celles qu'on a choisi de ne pas compter.
export function Classer({ etat, mois, aller, an }: Ctx & { an?: number }) {
  const garder = (l: Rangee[]) => (an ? l.filter((o) => o.date.startsWith(`${an}-`)) : duMois(l, mois))
  const aClasser = garder(etat.banque?.aClasser ?? [])
  const ignorees = garder(etat.banque?.rangees.filter((o) => o.etat === 'ignoree') ?? [])
  const quand = an ? `${an}` : nomMois(mois).toLowerCase()
  return (
    <main className="page etroite">
      <div className="ligne entete">
        <button className="retour" aria-label="Retour" onClick={() => aller(an ? { nom: 'ajuster', an } : { nom: 'budget' })}><ArrowLeftIcon weight="bold" size={18} /></button>
        <div><h1>À classer</h1><span className="sous">Compte commun, {quand}</span></div>
        <span className="vis-a-vis" />
      </div>
      {!etat.banque ? <p className="muted note">L'accès au compte s'est refermé. Retourne au budget pour l'ouvrir.</p> : <>
        {aClasser.length === 0 ? <p className="muted vide">Tout est classé en {quand}.</p> : <>
          <p className="muted note">Touche une dépense, puis cherche, choisis ou crée sa catégorie. Les dépenses identiques ou similaires suivront toutes seules, les mois suivants aussi.</p>
          <div className="groupe"><div className="detail plein">{aClasser.map((o) => <LigneBanque key={o.id} o={o} etat={etat} />)}</div></div>
        </>}
        {ignorees.length > 0 && <>
          <h2 className="h2">Pas comptées</h2>
          <div className="groupe"><div className="detail plein">{ignorees.map((o) => <LigneBanque key={o.id} o={o} etat={etat} />)}</div></div>
        </>}
      </>}
    </main>
  )
}

// Une dépense lue sur le compte : elle ne se modifie pas, mais on choisit sa catégorie.
export function LigneBanque({ o, etat }: { o: Rangee; etat: Etat }) {
  const banque = etat.banque!
  const [tout, setTout] = useState(true)
  const cats = etat.categories.filter((c) => c.portee === 'commun' && c.genre !== 'cagnotte' && !c.archivee)
  // Une catégorie créée par le foyer puis vidée ne se propose plus.
  const groupes = tousThemes().map(([id, nom]) => ({ id, nom, icone: iconeTheme(id), teinte: teinte(id), sous: cats.filter((c) => c.theme === id) })).filter((g) => g.sous.length > 0 || !estPerso(g.id))
  return (
    <details>
      <Resume nom={nomOperation(o)} le={o.date} montant={-o.montant / 100} note={etat.notes[o.id]} />
      <div className="classer">
        <Note texte={etat.notes[o.id]} noter={(t) => banque.noter(o, t)} />
        <label><input type="checkbox" checked={tout} onChange={(e) => setTout(e.target.checked)} /> Ranger aussi les dépenses identiques et similaires, tous les mois</label>
        <ChoixCategorie groupes={groupes} actuel={o.categorie} choisir={(id) => banque.classer(o, id, tout)} creer={(n) => banque.creer(o, n, tout)}
          ignorer={{ choisi: o.etat === 'ignoree', choisir: () => banque.classer(o, null, tout) }} />
      </div>
    </details>
  )
}

// Les dépenses d'une catégorie : lues sur le compte (on change leur catégorie) ou saisies à la main (on les modifie).
export function LignesDepenses({ l, c, etat, aller }: { l: Depense[]; c: Categorie; etat: Etat; aller(e: Ecran): void }) {
  if (!l.length) return <p className="muted vide">Aucune dépense ce mois-là.</p>
  return (
    <div className="detail plein">
      {l.map((d) => {
        const o = d.banque === 'seule' && etat.banque?.rangees.find((r) => r.id === d.id)
        if (o) return <LigneBanque key={d.id} o={o} etat={etat} />
        return <LigneSaisie key={d.id} d={d} c={c} etat={etat} aller={aller} />
      })}
    </div>
  )
}

// Une dépense saisie à la main : sa note se change avec elle.
export const LigneSaisie = ({ d, c, etat, aller }: { d: Depense; c: Categorie; etat: Etat; aller(e: Ecran): void }) => (
  <details>
    <Resume nom={d.note || c.nom} le={d.le} montant={d.montant} />
    <div className="classer">
      <span className="muted">Saisie à la main, payée par {nomMembre(etat, d.paye_par)}.{d.banque === 'saisie' && ' Vue aussi sur le compte : comptée une seule fois.'}</span>
      <div className="pills"><button className="pill sans-icone" onClick={() => aller({ nom: 'saisie', depense: d })}>Modifier</button></div>
    </div>
  </details>
)
