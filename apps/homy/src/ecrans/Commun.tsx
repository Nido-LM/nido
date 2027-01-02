import { useState } from 'react'
import { CaretDownIcon, CaretLeftIcon, CaretRightIcon, GearSixIcon, PlusIcon } from '@phosphor-icons/react'
import { arrondi, budgetMensuel, dansPortee, depenseCategorie, euros, mois as moisCourant, moisDe, resume, type Categorie } from '../lib/budget'
import { nomMois, type Ctx } from '../contexte'
import { iconeTheme, parOrdre, theme } from '../themes'
import { trouve } from '../lib/recherche'
import { Recherche } from './ChoixCategorie'
import { Montant } from '../Montant'
import { Camembert } from './Annee'
import { BoutonAClasser, LignesDepenses, LigneBanque } from './Classer'
import { Case } from './Suivi'

type Vue = 'tout' | 'variable' | 'fixe'
const VUES: Record<Vue, string> = { tout: 'Tout', variable: 'Dépenses', fixe: 'Charges' }
const titreMois = (m: number) => `${nomMois(m)} ${Math.floor(m / 12)}`

// Le budget commun du mois, présenté comme les comptes de Léa et de Max (Suivi.tsx) : le camembert et les thèmes,
// puis les catégories de l'un d'eux, puis leurs dépenses. Un thème qui n'a qu'une catégorie s'ouvre directement dessus.
export function Commun({ etat, mois, setMois, aller }: Ctx) {
  const auj = new Date()
  const courant = moisCourant(auj)
  const [vue, setVue] = useState<Vue>('tout')
  const [survole, setSurvole] = useState<string | null>(null)
  const [page, setPage] = useState<{ theme?: string; cat?: string }>({})
  const [q, setQ] = useState('')
  const ouvrir = (p: typeof page) => { setPage(p); setSurvole(null); window.scrollTo(0, 0) }

  const r = resume(etat.categories, etat.depenses, 'commun', mois, auj, etat.reels)
  const reste = new Date(auj.getFullYear(), auj.getMonth() + 1, 0).getDate() - auj.getDate()
  const lignes = etat.categories.filter((c) => !c.archivee && c.genre !== 'cagnotte' && dansPortee(c, 'commun') && (vue === 'tout' || c.genre === vue)).map((c) => ({
    c, valeur: depenseCategorie(c, etat.depenses, mois, auj, etat.reels), budget: budgetMensuel(c),
    depenses: etat.depenses.filter((d) => d.categorie_id === c.id && moisDe(d.le) === mois),
    preleves: c.genre === 'fixe' ? etat.banque?.rangees.filter((o) => o.categorie === c.id && moisDe(o.date) === mois) ?? [] : [],
  }))
  type Ligne = (typeof lignes)[number]
  const somme = (l: Ligne[], quoi: 'valeur' | 'budget') => arrondi(l.reduce((t, x) => t + x[quoi], 0))
  const total = somme(lignes, 'valeur')
  const nombre = (l: Ligne[]) => l.reduce((t, x) => t + (x.c.genre === 'fixe' ? Number(x.valeur > 0) : x.depenses.length), 0)
  const note = (l: Ligne[], sur: number) => { const n = nombre(l); return `${sur ? Math.round((somme(l, 'valeur') / sur) * 100) : 0} %, ${n} dépense${n > 1 ? 's' : ''}` }
  const ordre = (a: { valeur: number; nom: string }, b: { valeur: number; nom: string }) => b.valeur - a.valeur || a.nom.localeCompare(b.nom, 'fr')
  const themes = [...new Set(lignes.map((x) => x.c.theme))].map((id) => {
    const l = lignes.filter((x) => x.c.theme === id)
    return { theme: id, nom: theme(id).nom, icone: iconeTheme(id), lignes: l, valeur: somme(l, 'valeur'), budget: somme(l, 'budget') }
  }).sort(ordre)
  const ouvrirTheme = (id: string) => { const t = themes.find((x) => x.theme === id)!; ouvrir({ theme: id, cat: t.lignes.length === 1 ? t.lignes[0].c.id : undefined }) }

  const t = themes.find((x) => x.theme === page.theme)
  const s = t?.lignes.find((x) => x.c.id === page.cat)
  // Un thème qui n'a qu'une catégorie du même nom n'apparaît qu'une fois.
  const trouvees = themes.flatMap((x) => [
    ...(trouve(q, x.nom) ? [{ cle: x.theme, nom: x.nom, icone: x.icone, teinte: x.theme, valeur: x.valeur, budget: x.budget, note: note(x.lignes, total), ouvrir: () => ouvrirTheme(x.theme) }] : []),
    ...x.lignes.filter((y) => trouve(q, y.c.nom) && !(x.lignes.length === 1 && y.c.nom === x.nom)).map((y) => ({ cle: y.c.id, nom: y.c.nom, icone: y.c.icone, teinte: x.theme, valeur: y.valeur, budget: y.budget,
      note: `Dans ${x.nom}`, ouvrir: () => ouvrir({ theme: x.theme, cat: y.c.id }) })),
  ])
  const retour = () => ouvrir(s && t!.lignes.length > 1 ? { theme: t!.theme } : {})
  const premier = Math.min(mois, courant - 11, ...(etat.banque?.rangees ?? []).map((o) => moisDe(o.date)))

  return (
    <section className={`annuel suivi-compte${t ? ' ouverte' : ''}`}>
      <div className="pile">
        <div className="vedette vert">
          <div className="ligne">
            <button className="retour" aria-label="Mois précédent" onClick={() => setMois(mois - 1)}><CaretLeftIcon weight="bold" size={18} /></button>
            <label className="choix-mois">{titreMois(mois)}<CaretDownIcon weight="bold" size={16} aria-hidden />
              <select aria-label="Mois affiché" value={mois} onChange={(e) => setMois(Number(e.target.value))}>
                {Array.from({ length: courant - premier + 1 }, (_, i) => courant - i).map((m) => <option key={m} value={m}>{titreMois(m)}</option>)}
              </select>
            </label>
            <button className="retour" aria-label="Mois suivant" disabled={mois >= courant} onClick={() => setMois(mois + 1)}><CaretRightIcon weight="bold" size={18} /></button>
          </div>
          <span>{r.reste < 0 ? 'Dépassé de' : 'Il reste'}</span>
          <div className="montant-sur"><Montant v={Math.abs(r.reste)} className="grand-chiffre" /><span>sur {euros(r.budget)}</span></div>
          <div className={`barre${r.reste < 0 ? ' depasse' : ''}`}><i style={{ width: `${r.budget ? Math.min(100, (r.depense / r.budget) * 100) : 0}%` }} /></div>
          <div className="muted">{r.budget === 0 ? 'Fixe tes montants dans les réglages pour suivre ce budget.'
            : `${euros(r.depense)} dépensés${mois === courant ? `, encore ${reste} jour${reste > 1 ? 's' : ''}` : ''}`}</div>
          <div className="pills segment egal" role="group" aria-label="Dépenses affichées">
            {(Object.keys(VUES) as Vue[]).map((x) => <button key={x} className="pill" aria-pressed={x === vue} onClick={() => { setVue(x); ouvrir({}) }}>{VUES[x]}</button>)}
          </div>
        </div>
        <div className="tuile camembert-compte">
          {total > 0 ? <Camembert total={total} centre={{ valeur: total, texte: 'dépensés' }} choisi={survole ?? t?.theme} survoler={setSurvole} ouvrir={ouvrirTheme}
            parts={parOrdre(themes.filter((x) => x.valeur > 0)).map(({ theme, valeur, nom, icone }) => ({ theme, valeur, nom, icone }))} />
            : <p className="muted vide">Rien en {titreMois(mois).toLowerCase()}.</p>}
          {etat.banque?.comptes.map((c) => <span key={c.id} className="choix-mois compte">{c.nom}{c.solde && <b>{euros(c.solde.montant / 100)}</b>}</span>)}
        </div>
      </div>

      <div className="pile">
        {t && (
          <div className="titre-panneau">
            <button className="retour" aria-label={s && t.lignes.length > 1 ? `Revenir à ${t.nom}` : 'Revenir aux catégories'} onClick={retour}><CaretLeftIcon weight="bold" size={18} /></button>
            <h2 className="h2">{s ? s.c.nom : t.nom}</h2><b>{euros((s ?? t).valeur)}</b>
          </div>
        )}
        {!t && <BoutonAClasser etat={etat} mois={mois} aller={aller} />}
        {!t && <Recherche q={q} chercher={setQ} />}
        {s && <Budget {...s} />}
        <div className="groupe">
          {s ? <>
            {s.c.genre === 'variable' ? <LignesDepenses l={s.depenses} c={s.c} etat={etat} aller={aller} />
              : s.preleves.length > 0 ? <div className="detail plein">{s.preleves.map((o) => <LigneBanque key={o.id} o={o} etat={etat} />)}</div>
              : <p className="muted vide">{s.valeur > 0 ? 'Montant estimé, aucun prélèvement lu sur le compte.' : `Rien en ${titreMois(mois).toLowerCase()}.`}</p>}
            <div className="creer"><button className="bouton second" onClick={() => aller(s.c.genre === 'variable' ? { nom: 'saisie', categorie: s.c.id } : { nom: 'reels', id: s.c.id, an: Math.floor(mois / 12) })}>
              {s.c.genre === 'variable' ? <>Ajouter une dépense<PlusIcon weight="bold" size={16} aria-hidden /></> : 'Voir les vrais montants de l’année'}</button></div>
          </> : t ? [...t.lignes].sort((a, b) => ordre({ valeur: a.valeur, nom: a.c.nom }, { valeur: b.valeur, nom: b.c.nom })).map((x) => (
            <Case key={x.c.id} nom={x.c.nom} icone={x.c.icone} teinte={t.theme} valeur={x.valeur} sur={x.budget} note={note([x], t.valeur)} ouvrir={() => ouvrir({ theme: t.theme, cat: x.c.id })} />
          )) : q.trim() ? <>
            {trouvees.map((x) => <Case key={x.cle} nom={x.nom} icone={x.icone} teinte={x.teinte} valeur={x.valeur} sur={x.budget} note={x.note} ouvrir={x.ouvrir} />)}
            {!trouvees.length && <p className="muted vide">Aucune catégorie « {q.trim()} ».</p>}
          </> : themes.map((x) => (
            <Case key={x.theme} nom={x.nom} icone={x.icone} teinte={x.theme} valeur={x.valeur} sur={x.budget} note={note(x.lignes, total)} survol={survole === x.theme}
              survoler={(on) => setSurvole(on && x.valeur > 0 ? x.theme : null)} ouvrir={() => ouvrirTheme(x.theme)} />
          ))}
        </div>
        {s && <button className="bouton neutre regler" onClick={() => aller({ nom: 'editer', id: s.c.id, portee: 'commun' })}><GearSixIcon weight="fill" size={16} aria-hidden />Régler cette catégorie</button>}
      </div>
    </section>
  )
}

// Où en est le budget d'une catégorie.
function Budget({ c, valeur, budget }: { c: Categorie; valeur: number; budget: number }) {
  if (budget === 0) return null
  const reste = budget - valeur
  return (
    <div className="tuile">
      <div className="ligne"><span>{reste < 0 ? `Dépassé de ${euros(-reste)}` : `Reste ${euros(reste)}`}</span><span className="muted">sur {euros(budget)}{c.periodicite !== 'mensuel' && ' par mois'}</span></div>
      <div className={`barre${reste < 0 ? ' depasse' : ''}`}><i style={{ width: `${Math.min(100, (valeur / budget) * 100)}%` }} /></div>
    </div>
  )
}
