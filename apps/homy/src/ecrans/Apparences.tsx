import { useState } from 'react'
import { ArrowLeftIcon, CaretRightIcon } from '@phosphor-icons/react'
import { effacerApparence, enregistrerApparence } from '../lib/donnees'
import { A_CLASSER, rubriquesAvec } from '../lib/rubriques'
import { trouve } from '../lib/recherche'
import { onglets, type Ctx } from '../contexte'
import { caseTeinte, caseTheme, iconeTheme, teinte, theme, tousThemes } from '../themes'
import { Icone } from '../icones'
import { Creation, Recherche } from './ChoixCategorie'

// `teinte` absente : une sous-catégorie, qui garde la couleur de sa catégorie (`dans`).
type Ligne = { cible: string; nom: string; icone: string; teinte?: string; dans?: { nom: string; teinte: string } }
type Section = { titre: string; lignes: Ligne[] }

// Réglages : la couleur, l'icône et le nom des catégories. Celles du commun changent pour tout le foyer, celles de son onglet pour soi seulement.
export function Apparences({ etat, moi, portee, setPortee, aller, recharger }: Ctx) {
  const [q, setQ] = useState('')
  const [choisie, setChoisie] = useState<Ligne | null>(null)
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState('')
  const commun = portee === 'commun'
  const rubriques = rubriquesAvec(commun ? [] : etat.rubriques, etat.apparences, portee)
  const deRubriques = (entree: boolean): Ligne[] => rubriques.filter((r) => !!r.entree === entree).flatMap((r) => [
    { cible: r.id, nom: r.nom, icone: r.icone, teinte: r.teinte },
    ...(entree && r.sous.length === 1 ? [] : r.sous.filter((s) => s.id !== A_CLASSER).map((s) => ({ cible: s.id, nom: s.nom, icone: s.icone, dans: r }))),
  ])
  const sections: Section[] = [
    { titre: 'Dépenses', lignes: commun ? tousThemes().map(([id, nom]) => ({ cible: id, nom, icone: iconeTheme(id), teinte: teinte(id) })) : deRubriques(false) },
    { titre: 'Entrées', lignes: deRubriques(true) },
  ]
  const toutes = sections.flatMap((s) => s.lignes)
  const changee = (l: Ligne) => etat.apparences.some((a) => a.qui === portee && a.cible === l.cible)
  const faire = async (f: () => Promise<void>) => {
    setEnCours(true); setErreur('')
    try { await f(); await recharger(); setChoisie(null) } catch (e) { setErreur(`Pas enregistré : ${(e as Error).message}`) } finally { setEnCours(false) }
  }
  // Les catégories du budget rangées dans ce thème : leur nom et leur icône se règlent avec leur montant.
  const budgets = commun && choisie ? etat.brutes.filter((c) => c.portee === 'commun' && !c.archivee && c.theme === choisie.cible) : []

  return (
    <main className="page etroite">
      <div className="ligne entete">
        <button className="retour" aria-label={choisie ? 'Retour aux catégories' : 'Retour aux réglages'} onClick={() => (choisie ? (setChoisie(null), setErreur('')) : aller({ nom: 'reglages' }))}><ArrowLeftIcon weight="bold" size={18} /></button>
        <div><h1>{choisie ? choisie.nom : 'Apparence des catégories'}</h1></div>
        <span className="vis-a-vis" />
      </div>

      {choisie ? <>
        <div className="fiche apparence">
          <Creation key={choisie.cible} deja={toutes.filter((l) => l.cible !== choisie.cible && l.dans?.nom === choisie.dans?.nom)} sansCouleur={!choisie.teinte} bouton="Enregistrer"
            depart={{ nom: choisie.nom, icone: choisie.icone, teinte: choisie.teinte ?? choisie.dans?.teinte }} enCours={enCours} annuler={() => { setChoisie(null); setErreur('') }}
            creer={(n) => faire(() => enregistrerApparence(etat.foyer.id, { qui: portee, cible: choisie.cible, nom: n.nom, icone: n.icone, teinte: choisie.teinte ? n.teinte : null }))} />
          {erreur && <p className="erreur" role="alert">{erreur}</p>}
          {changee(choisie) && <button className="bouton discret" disabled={enCours} onClick={() => faire(() => effacerApparence(etat.foyer.id, { qui: portee, cible: choisie.cible }))}>Remettre l'apparence de départ</button>}
        </div>
        {budgets.length > 0 && <>
          <h2 className="h2">Dans cette catégorie</h2>
          <div className="groupe">{budgets.map((c) => (
            <button key={c.id} className="item" onClick={() => aller({ nom: 'editer', id: c.id, portee })}>
              <span className="av" style={caseTheme(c.theme)}><Icone nom={c.icone} size={20} /></span><span className="nom">{c.nom}<br /><span className="sous">Nom, icône et montant</span></span>
              <CaretRightIcon weight="bold" size={16} className="chevron" aria-hidden />
            </button>
          ))}</div>
        </>}
      </> : <>
        <div className="pills segment egal" role="group" aria-label="Catégories affichées">
          {onglets(moi).map((o) => <button key={o.portee} className="pill" aria-pressed={portee === o.portee} onClick={() => setPortee(o.portee)}>{o.nom}</button>)}
        </div>
        <p className="sous note">{commun ? 'Ces choix changent pour tout le foyer.' : 'Ces choix ne changent que ton onglet.'}</p>
        <Recherche q={q} chercher={setQ} />
        {sections.map((s) => {
          const l = s.lignes.filter((x) => trouve(q, x.nom, x.dans?.nom ?? ''))
          return l.length > 0 && (
            <section key={s.titre} className="pile">
              <h2 className="h2">{s.titre}</h2>
              <div className="groupe">{l.map((x) => (
                <button key={x.cible} className="item" onClick={() => { setChoisie(x); window.scrollTo(0, 0) }}>
                  <span className="av" style={x.dans ? { ...caseTeinte(x.dans.teinte), marginLeft: 24 } : caseTeinte(x.teinte!)}><Icone nom={x.icone} size={20} /></span>
                  <span className="nom">{x.nom}{changee(x) && <><br /><span className="sous">Modifiée</span></>}</span>
                  <CaretRightIcon weight="bold" size={16} className="chevron" aria-hidden />
                </button>
              ))}</div>
            </section>
          )
        })}
        {!sections.some((s) => s.lignes.some((x) => trouve(q, x.nom, x.dans?.nom ?? ''))) && <p className="muted">Aucune catégorie « {q.trim()} ».</p>}
      </>}
    </main>
  )
}
