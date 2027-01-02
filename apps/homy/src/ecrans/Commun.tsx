import { useState } from 'react'
import { CaretDownIcon, CaretLeftIcon, CaretRightIcon, GearSixIcon, PlusIcon } from '@phosphor-icons/react'
import { arrondi, budgetMensuel, dansPortee, depenseCategorie, euros, mois as moisCourant, moisDe, resume, type Categorie } from '../lib/budget'
import { nomMois, type Ctx } from '../contexte'
import { iconeTheme, parOrdre, teinte, TEINTES, theme } from '../themes'
import { trouve } from '../lib/recherche'
import { analyse, chercherOperations, sousDe } from '../lib/suivi'
import { OU_DEPENSE, Recherche } from './ChoixCategorie'
import type { Rangee } from '../lib/commun'
import { useDetail } from './place'
import { Montant } from '../Montant'
import { Camembert } from './Annee'
import { BoutonAClasser, LignesDepenses, LigneBanque, LigneSaisie } from './Classer'
import { Case, Ligne, MAX, Trouvees } from './Suivi'

type Vue = 'entrees' | 'sorties' | 'recurrences'
const VUES: Record<Vue, string> = { entrees: 'Entrées', sorties: 'Sorties', recurrences: 'Récurrences' }
const titreMois = (m: number) => `${nomMois(m)} ${Math.floor(m / 12)}`

// Le budget commun du mois, présenté comme les comptes de Léa et de Max (Suivi.tsx) : le camembert et les thèmes,
// puis les catégories de l'un d'eux, puis leurs dépenses. Les récurrences : les charges fixes et ce que la banque voit revenir. Un thème qui n'a qu'une catégorie s'ouvre directement dessus.
export function Commun({ etat, mois, setMois, aller }: Ctx) {
  const auj = new Date()
  const courant = moisCourant(auj)
  const [vue, setVue] = useState<Vue>('sorties')
  const [survole, setSurvole] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const detail = useDetail<{ theme?: string; cat?: string }>()
  const { page } = detail

  const r = resume(etat.categories, etat.depenses, 'commun', mois, auj, etat.reels)
  const reste = new Date(auj.getFullYear(), auj.getMonth() + 1, 0).getDate() - auj.getDate()
  const rythmees = new Set(etat.banque?.rangees.filter((o) => o.rythme).map((o) => o.id))
  const lignes = etat.categories.filter((c) => !c.archivee && c.genre !== 'cagnotte' && dansPortee(c, 'commun')).map((c) => {
    const reviennent = vue === 'recurrences' && c.genre === 'variable' // d'une catégorie variable, seulement ce que la banque voit revenir
    const depenses = etat.depenses.filter((d) => d.categorie_id === c.id && moisDe(d.le) === mois && (!reviennent || rythmees.has(d.id)))
    return {
      c, depenses, valeur: reviennent ? arrondi(depenses.reduce((t, d) => t + d.montant, 0)) : depenseCategorie(c, etat.depenses, mois, auj, etat.reels), budget: reviennent ? 0 : budgetMensuel(c),
      preleves: c.genre === 'fixe' ? etat.banque?.rangees.filter((o) => o.categorie === c.id && moisDe(o.date) === mois) ?? [] : [],
    }
  }).filter((x) => vue !== 'recurrences' || x.valeur > 0 || x.budget > 0)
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
  const pageTheme = (id: string) => { const l = themes.find((x) => x.theme === id)?.lignes; return { theme: id, cat: l?.length === 1 ? l[0].c.id : undefined } }
  const ouvrirTheme = (id: string) => { detail.ouvrir(pageTheme(id)); setSurvole(null) }

  // Ce qui entre : rangé comme dans l'onglet perso (salaires, virements reçus…).
  const banque = etat.banque?.entrees
  const e = banque && vue === 'entrees' ? analyse(banque.comptes, banque.rubriques, null, mois, 'entrees') : null
  const entree = e?.rubriques.find((x) => x.id === page.theme)
  const noteEntree = (x: { valeur: number; nombre: number }) => `${e?.total ? Math.round((x.valeur / e.total) * 100) : 0} %, ${x.nombre} entrée${x.nombre > 1 ? 's' : ''}`
  const parts = e ? e.rubriques.filter((x) => x.valeur > 0).sort((x, y) => TEINTES.indexOf(x.teinte) - TEINTES.indexOf(y.teinte)).map((x) => ({ theme: x.id, valeur: x.valeur, nom: x.nom, icone: x.icone, teinte: x.teinte }))
    : vue === 'entrees' ? [] : parOrdre(themes.filter((x) => x.valeur > 0)).map(({ theme, valeur, nom, icone }) => ({ theme, valeur, nom, icone }))
  const affiche = vue === 'entrees' ? e?.total ?? 0 : total

  const t = vue === 'entrees' ? undefined : themes.find((x) => x.theme === page.theme)
  const s = t?.lignes.find((x) => x.c.id === page.cat)
  // Un thème qui n'a qu'une catégorie du même nom n'apparaît qu'une fois.
  const trouvees = themes.flatMap((x) => [
    ...(trouve(q, x.nom) ? [{ cle: x.theme, nom: x.nom, icone: x.icone, teinte: teinte(x.theme), valeur: x.valeur, budget: x.budget, note: note(x.lignes, total), ouvrir: () => ouvrirTheme(x.theme) }] : []),
    ...x.lignes.filter((y) => trouve(q, y.c.nom) && !(x.lignes.length === 1 && y.c.nom === x.nom)).map((y) => ({ cle: y.c.id, nom: y.c.nom, icone: y.c.icone, teinte: teinte(x.theme), valeur: y.valeur, budget: y.budget,
      note: `Dans ${x.nom}`, ouvrir: () => detail.ouvrir({ theme: x.theme, cat: y.c.id }) })),
  ])
  // La recherche trouve aussi les opérations, tous mois confondus : celles du compte, puis celles saisies à la main.
  const saisies = !q.trim() ? [] : etat.depenses.filter((d) => d.banque !== 'seule' && etat.brutes.some((c) => c.id === d.categorie_id && c.portee === 'commun') && trouve(q, d.note ?? '', d.montant.toFixed(2).replace('.', ',')))
  const lues = chercherOperations(q, [...(etat.banque?.rangees ?? []), ...(banque?.comptes.operations ?? [])], etat.notes)
  const nTrouvees = lues.length + saisies.length
  const premier = Math.min(mois, courant - 11, ...(etat.banque?.rangees ?? []).map((o) => moisDe(o.date)))

  return (
    <section className={`annuel suivi-compte${t || entree ? ' ouverte' : ''}`}>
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
          {vue !== 'sorties' ? <>
            <span>{vue === 'entrees' ? 'Reçu' : 'Récurrent'}</span>
            <Montant v={affiche} className="grand-chiffre" />
            <div className="muted">{vue === 'entrees' ? 'Sur les comptes communs' : 'Charges fixes et dépenses qui reviennent'}</div>
          </> : <>
          <span>{r.reste < 0 ? 'Dépassé de' : 'Il reste'}</span>
          <div className="montant-sur"><Montant v={Math.abs(r.reste)} className="grand-chiffre" /><span>sur {euros(r.budget)}</span></div>
          <div className={`barre${r.reste < 0 ? ' depasse' : ''}`}><i style={{ width: `${r.budget ? Math.min(100, (r.depense / r.budget) * 100) : 0}%` }} /></div>
          <div className="muted">{r.budget === 0 ? 'Fixe tes montants dans les réglages pour suivre ce budget.'
            : `${euros(r.depense)} dépensés${mois === courant ? `, encore ${reste} jour${reste > 1 ? 's' : ''}` : ''}`}</div>
          </>}
          <div className="pills segment egal" role="group" aria-label="Opérations affichées">
            {(Object.keys(VUES) as Vue[]).map((x) => <button key={x} className="pill" aria-pressed={x === vue} onClick={() => { setVue(x); detail.fermer() }}>{VUES[x]}</button>)}
          </div>
        </div>
        <div className="tuile camembert-compte">
          {affiche > 0 ? <Camembert total={affiche} centre={{ valeur: affiche, texte: { entrees: 'reçus', sorties: 'dépensés', recurrences: 'récurrents' }[vue] }} choisi={survole ?? page.theme} survoler={setSurvole}
            ouvrir={(id) => { detail.remplacer(pageTheme(id)); setSurvole(null) }} parts={parts} />
            : vue === 'entrees' && !banque ? <p className="muted vide">Ouvre le compte commun pour voir ce qui entre.</p> : <p className="muted vide">Rien en {titreMois(mois).toLowerCase()}.</p>}
          {etat.banque?.comptes.map((c) => <span key={c.id} className="choix-mois compte">{c.nom}{c.solde && <b>{euros(c.solde.montant / 100)}</b>}</span>)}
        </div>
      </div>

      <div className="pile panneau" ref={detail.panneau}>
        {(t || entree) && (
          <div className="titre-panneau">
            <button className="retour" aria-label="Revenir en arrière" onClick={detail.retour}><CaretLeftIcon weight="bold" size={18} /></button>
            <h2 className="h2">{entree?.nom ?? s?.c.nom ?? t?.nom}</h2><b>{euros((entree ?? s ?? t)!.valeur)}</b>
          </div>
        )}
        {!t && vue !== 'entrees' && <BoutonAClasser etat={etat} mois={mois} aller={aller} />}
        {!t && !entree && <Recherche q={q} chercher={setQ} quoi={OU_DEPENSE} />}
        {s && <Budget {...s} />}
        <div className="groupe">
          {entree && banque ? (entree.nombre ? <div className="detail plein">{entree.sous.flatMap((x) => x.operations.map((o) => <Ligne key={o.id} o={o} sous={x.id} banque={banque} />))}</div>
            : <p className="muted vide">Rien en {titreMois(mois).toLowerCase()}.</p>)
          : s ? <>
            {s.c.genre === 'variable' ? <LignesDepenses l={s.depenses} c={s.c} etat={etat} aller={aller} />
              : s.preleves.length > 0 ? <div className="detail plein">{s.preleves.map((o) => <LigneBanque key={o.id} o={o} etat={etat} />)}</div>
              : <p className="muted vide">{s.valeur > 0 ? 'Montant estimé, aucun prélèvement lu sur le compte.' : `Rien en ${titreMois(mois).toLowerCase()}.`}</p>}
            <div className="creer"><button className="bouton second" onClick={() => aller(s.c.genre === 'variable' ? { nom: 'saisie', categorie: s.c.id } : { nom: 'reels', id: s.c.id, an: Math.floor(mois / 12) })}>
              {s.c.genre === 'variable' ? <>Ajouter une dépense<PlusIcon weight="bold" size={16} aria-hidden /></> : 'Voir les vrais montants de l’année'}</button></div>
          </> : t ? [...t.lignes].sort((a, b) => ordre({ valeur: a.valeur, nom: a.c.nom }, { valeur: b.valeur, nom: b.c.nom })).map((x) => (
            <Case key={x.c.id} nom={x.c.nom} icone={x.c.icone} teinte={teinte(t.theme)} valeur={x.valeur} sur={x.budget} note={note([x], t.valeur)} ouvrir={() => detail.ouvrir({ theme: t.theme, cat: x.c.id })} />
          )) : q.trim() ? <>
            {trouvees.map((x) => <Case key={x.cle} nom={x.nom} icone={x.icone} teinte={x.teinte} valeur={x.valeur} sur={x.budget} note={x.note} ouvrir={x.ouvrir} />)}
            {nTrouvees > 0 && <Trouvees n={nTrouvees}>
              {lues.slice(0, MAX).map((o) => o.nature === 'depense' ? <LigneBanque key={o.id} o={o as Rangee} etat={etat} /> : <Ligne key={o.id} o={o} sous={sousDe(o, banque!.rubriques)} banque={banque!} />)}
              {saisies.map((d) => { const c = etat.brutes.find((x) => x.id === d.categorie_id)!; return <LigneSaisie key={d.id} d={d} c={c} etat={etat} aller={aller} /> })}
            </Trouvees>}
            {!trouvees.length && !nTrouvees && <p className="muted vide">Aucune catégorie ni dépense « {q.trim()} ».</p>}
          </> : vue === 'entrees' ? (e ? e.rubriques.map((x) => (
            <Case key={x.id} nom={x.nom} icone={x.icone} teinte={x.teinte} valeur={x.valeur} note={noteEntree(x)} survol={survole === x.id}
              survoler={(on) => setSurvole(on && x.valeur > 0 ? x.id : null)} ouvrir={() => { detail.ouvrir({ theme: x.id }); setSurvole(null) }} />
          )) : <p className="muted vide">Ouvre le compte commun pour voir ce qui entre.</p>) : themes.map((x) => (
            <Case key={x.theme} nom={x.nom} icone={x.icone} teinte={teinte(x.theme)} valeur={x.valeur} sur={x.budget} note={note(x.lignes, total)} survol={survole === x.theme}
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
