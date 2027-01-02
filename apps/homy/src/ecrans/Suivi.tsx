import { useState, type ReactNode } from 'react'
import { CaretDownIcon, CaretLeftIcon, CaretRightIcon, PlusIcon } from '@phosphor-icons/react'
import { euros, mois as moisDe, moisDe as moisLe } from '../lib/budget'
import { A_CLASSER, type Rubrique } from '../lib/rubriques'
import { analyse, chercherOperations, nomOperation, sousDe, type Banque, type Operation, type Vue } from '../lib/suivi'
import { nomMois, type Ctx } from '../contexte'
import { caseTeinte, caseTheme, TEINTES } from '../themes'
import { trouve } from '../lib/recherche'
import { Icone } from '../icones'
import { Note, Resume } from './Operation'
import { useDetail } from './place'
import { ChoixCategorie, Creation, OU_DEPENSE, Recherche, type Nouvelle } from './ChoixCategorie'
import { Camembert } from './Annee'

const VUES: Record<Vue, { nom: string; centre: string; une: string }> = {
  entrees: { nom: 'Entrées', centre: 'reçus', une: 'entrée' },
  sorties: { nom: 'Sorties', centre: 'dépensés', une: 'dépense' },
  recurrences: { nom: 'Récurrences', centre: 'récurrents', une: 'dépense' },
}
const titreMois = (m: number) => `${nomMois(m)} ${Math.floor(m / 12)}`

// Les comptes d'une personne, un mois à la fois, sur le modèle de Bankin : le camembert et les catégories,
// puis les sous-catégories de l'une d'elles, puis ses dépenses.
export function Suivi({ banque, personne, mois, setMois }: { banque: Banque; personne: string } & Pick<Ctx, 'mois' | 'setMois'>) {
  const { comptes, rubriques } = banque
  const courant = moisDe(new Date())
  const [vue, setVue] = useState<Vue>('sorties')
  const [compte, setCompte] = useState('')
  const [survole, setSurvole] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const detail = useDetail<{ rubrique?: string; sous?: string }>()
  const { page } = detail

  const siens = comptes.comptes.filter((c) => c.proprietaire === personne)
  const premier = comptes.operations.reduce((m, o) => Math.min(m, moisLe(o.date)), mois)
  const a = analyse(comptes, rubriques, personne, mois, vue, compte)
  const v = VUES[vue]
  const r = a.rubriques.find((x) => x.id === page.rubrique)
  // Une catégorie d'entrées n'a souvent qu'une sous-catégorie, du même nom : on voit tout de suite ses opérations.
  const s = r?.sous.find((x) => x.id === page.sous) ?? (r?.entree && r.sous.length === 1 ? r.sous[0] : undefined)
  const operations = chercherOperations(q, comptes.operations.filter((o) => o.nature !== 'interne'), banque.notes)
  const note = (valeur: number, total: number, n: number) => `${total ? Math.round((valeur / total) * 100) : 0} %, ${n} ${v.une}${n > 1 ? 's' : ''}`
  // Les récurrences ne montrent que ce qui revient ; ailleurs, les catégories vides restent visibles, en gris.
  const visibles = <T extends { valeur: number }>(l: T[]) => (vue === 'recurrences' ? l.filter((x) => x.valeur > 0) : l)

  const trouvees = a.rubriques.flatMap((x) => [
    ...(trouve(q, x.nom) ? [{ cle: x.id, nom: x.nom, icone: x.icone, teinte: x.teinte, valeur: x.valeur, note: note(x.valeur, a.total, x.nombre), page: { rubrique: x.id } as typeof page }] : []),
    ...x.sous.filter((y) => trouve(q, y.nom)).map((y) => ({ cle: y.id, nom: y.nom, icone: y.icone, teinte: x.teinte, valeur: y.valeur, note: `Dans ${x.nom}`, page: { rubrique: x.id, sous: y.id } as typeof page })),
  ])

  return (
    <section className={`annuel suivi-compte${r ? ' ouverte' : ''}`}>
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
          <div className="pills segment egal" role="group" aria-label="Opérations affichées">
            {(Object.keys(VUES) as Vue[]).map((x) => <button key={x} className="pill" aria-pressed={x === vue} onClick={() => { setVue(x); detail.fermer() }}>{VUES[x].nom}</button>)}
          </div>
        </div>
        <div className="tuile camembert-compte">
          {a.total > 0 ? <Camembert total={a.total} centre={{ valeur: a.total, texte: v.centre }} choisi={survole ?? r?.id} survoler={setSurvole} ouvrir={(id) => { detail.remplacer({ rubrique: id }); setSurvole(null) }}
            parts={a.rubriques.filter((x) => x.valeur > 0).sort((x, y) => TEINTES.indexOf(x.teinte) - TEINTES.indexOf(y.teinte)).map((x) => ({ theme: x.id, valeur: x.valeur, nom: x.nom, teinte: x.teinte, icone: x.icone }))} />
            : <p className="muted vide">Rien en {titreMois(mois).toLowerCase()}.</p>}
          {siens.length > 1 ? (
            <label className="choix-mois compte">{siens.find((c) => c.id === compte)?.nom ?? `${siens.length} comptes`}<CaretDownIcon weight="bold" size={14} aria-hidden />
              <select aria-label="Comptes affichés" value={compte} onChange={(e) => setCompte(e.target.value)}>
                <option value="">Tous les comptes</option>
                {siens.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
              </select>
            </label>
          ) : <span className="choix-mois compte">{siens[0]?.nom}</span>}
        </div>
      </div>

      <div className="pile panneau" ref={detail.panneau}>
        {r && (
          <div className="titre-panneau">
            <button className="retour" aria-label="Revenir en arrière" onClick={detail.retour}><CaretLeftIcon weight="bold" size={18} /></button>
            <h2 className="h2">{(s ?? r).nom}</h2><b>{euros((s ?? r).valeur)}</b>
          </div>
        )}
        {!r && a.aClasser > 0 && (
          <button className="tuile a-classer" onClick={() => detail.ouvrir({ rubrique: 'divers', sous: A_CLASSER })}>
            <span className="av" style={caseTheme('autres')}><Icone nom="question" size={20} /></span>
            <span className="nom"><b>{a.aClasser} dépense{a.aClasser > 1 ? 's' : ''} à classer</b><br /><span className="sous">Choisis {a.aClasser > 1 ? 'leur' : 'sa'} catégorie</span></span>
            <CaretRightIcon weight="bold" size={16} className="chevron" aria-hidden />
          </button>
        )}
        {!r && <Recherche q={q} chercher={setQ} quoi={OU_DEPENSE} />}
        <div className="groupe">
          {s && r ? (s.operations.length === 0 ? <p className="muted vide">Rien en {titreMois(mois).toLowerCase()}.</p>
            : <div className="detail plein">{s.operations.map((o) => <Ligne key={o.id} o={o} sous={s.id} banque={banque} />)}</div>)
          : r ? <>
            {visibles(r.sous).map((x) => <Case key={x.id} {...x} teinte={r.teinte} note={note(x.valeur, r.valeur, x.operations.length)} ouvrir={() => detail.ouvrir({ rubrique: r.id, sous: x.id })} />)}
            {vue !== 'recurrences' && <Creer key={r.id} quoi="une sous-catégorie" groupe={r} deja={r.sous} creer={(n) => banque.creer!({ ...n, groupe: r.id }, !!r.entree)} />}
          </> : q.trim() ? <>
            {trouvees.map((x) => <Case key={x.cle} nom={x.nom} icone={x.icone} teinte={x.teinte} valeur={x.valeur} note={x.note} ouvrir={() => detail.ouvrir(x.page)} />)}
            {operations.length > 0 && <Trouvees n={operations.length}>{operations.slice(0, MAX).map((o) => <Ligne key={o.id} o={o} sous={sousDe(o, rubriques)} banque={banque} />)}</Trouvees>}
            {!trouvees.length && !operations.length && <p className="muted vide">Aucune catégorie ni dépense « {q.trim()} ».</p>}
          </> : <>
            {visibles(a.rubriques).map((x) => <Case key={x.id} {...x} note={note(x.valeur, a.total, x.nombre)} survol={survole === x.id} survoler={(on) => setSurvole(on && x.valeur > 0 ? x.id : null)} ouvrir={() => { detail.ouvrir({ rubrique: x.id }); setSurvole(null) }} />)}
            {vue !== 'recurrences' && <Creer key={vue} quoi="une catégorie" deja={rubriques} creer={(n) => banque.creer!(n, vue === 'entrees')} />}
          </>}
        </div>
      </div>
    </section>
  )
}

// Une catégorie ou une sous-catégorie ; vide, elle passe en gris. `sur` : son budget, dans l'onglet Commun.
export function Case({ nom, icone, teinte, valeur, sur = 0, note, survol, survoler, ouvrir }: { nom: string; icone: string; teinte: string; valeur: number; sur?: number; note: string; survol?: boolean; survoler?(on: boolean): void; ouvrir(): void }) {
  return (
    <button className={`item${survol ? ' survol' : ''}${valeur ? '' : ' zero'}`} onClick={ouvrir} onMouseEnter={() => survoler?.(true)} onMouseLeave={() => survoler?.(false)}>
      <span className="av" style={valeur ? caseTeinte(teinte) : { color: 'var(--h-muted)' }}><Icone nom={icone} size={20} /></span>
      <span className="nom">{nom}<br /><span className="sous">{note}</span></span>
      <span className="droite">{euros(valeur)}{sur > 0 && <><br /><span className={`sous${valeur > sur ? ' erreur' : ''}`}>sur {euros(sur)}</span></>}</span>
      <CaretRightIcon weight="bold" size={16} className="chevron" aria-hidden />
    </button>
  )
}

// Le bouton « Créer… », qui s'ouvre sur le nom, l'icône et, pour une catégorie, la couleur.
function Creer({ quoi, groupe, deja, creer }: { quoi: string; groupe?: Rubrique; deja: { nom: string }[]; creer(n: Nouvelle): Promise<unknown> }) {
  const [ouvert, setOuvert] = useState(false)
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState('')
  const valider = async (n: Nouvelle) => {
    setEnCours(true); setErreur('')
    try { await creer(n); setOuvert(false) } catch (e) { setErreur(`Pas enregistré : ${(e as Error).message}`) } finally { setEnCours(false) }
  }
  if (!ouvert) return <div className="creer"><button className="bouton second" onClick={() => setOuvert(true)}>Créer {quoi}<PlusIcon weight="bold" size={16} aria-hidden /></button></div>
  return <><Creation deja={deja} sansCouleur={!!groupe} enCours={enCours} creer={valider} annuler={() => setOuvert(false)} />{erreur && <p className="erreur" role="alert">{erreur}</p>}</>
}

// Les dépenses et les entrées trouvées par la recherche, tous mois confondus.
export const MAX = 50
export const Trouvees = ({ n, children }: { n: number; children: ReactNode }) => (
  <div className="trouvees">
    <p className="sous">{n > MAX ? `${n} opérations, les ${MAX} plus récentes` : `${n} opération${n > 1 ? 's' : ''}`}</p>
    <div className="detail plein">{children}</div>
  </div>
)

// Une opération : la toucher permet d'ajouter une note, puis de changer sa catégorie et sa sous-catégorie.
export function Ligne({ o, sous, banque: { rubriques, notes, noter, classer, creer } }: { o: Operation; sous: string; banque: Banque }) {
  const [tout, setTout] = useState(true)
  const entree = o.nature === 'revenu'
  return (
    <details>
      <Resume nom={nomOperation(o)} le={o.date} montant={Math.abs(o.montant) / 100} note={notes[o.id]} />
      <div className="classer">
        <Note texte={notes[o.id]} noter={(t) => noter(o, t)} />
        <label><input type="checkbox" checked={tout} onChange={(e) => setTout(e.target.checked)} /> Ranger aussi les {entree ? 'entrées' : 'dépenses'} identiques et similaires, tous les mois</label>
        <ChoixCategorie groupes={rubriques.filter((x) => !!x.entree === entree).map((x) => ({ ...x, sous: x.sous.filter((s) => s.id !== A_CLASSER) }))}
          actuel={sous} choisir={(id) => classer(o, id, tout)} creer={creer && (async (n) => classer(o, await creer(n, entree), tout))} />
      </div>
    </details>
  )
}
