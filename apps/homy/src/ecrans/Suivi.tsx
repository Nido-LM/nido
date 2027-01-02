import { useState } from 'react'
import { CaretDownIcon, CaretLeftIcon, CaretRightIcon, PlusIcon } from '@phosphor-icons/react'
import { euros, mois as moisDe, moisDe as moisLe } from '../lib/budget'
import { A_CLASSER, type Rubrique } from '../lib/rubriques'
import { analyse, nomOperation, type Comptes, type Operation, type Vue } from '../lib/suivi'
import { nomMois, type Ctx } from '../contexte'
import { caseTheme, TEINTES } from '../themes'
import { trouve } from '../lib/recherche'
import { Icone } from '../icones'
import { ChoixCategorie, Creation, Recherche, type Nouvelle } from './ChoixCategorie'
import { Camembert } from './Annee'

const VUES: Record<Vue, { nom: string; centre: string; une: string }> = {
  entrees: { nom: 'Entrées', centre: 'reçus', une: 'entrée' },
  sorties: { nom: 'Sorties', centre: 'dépensés', une: 'dépense' },
  recurrences: { nom: 'Récurrences', centre: 'récurrents', une: 'dépense' },
}
const titreMois = (m: number) => `${nomMois(m)} ${Math.floor(m / 12)}`

export type Banque = { comptes: Comptes; rubriques: Rubrique[]; classer(o: Operation, sous: string, tout: boolean): Promise<void>; creer(n: Nouvelle, entree: boolean): Promise<string> } // creer rend la sous-catégorie où ranger

// Les comptes d'une personne, un mois à la fois, sur le modèle de Bankin : le camembert et les catégories,
// puis les sous-catégories de l'une d'elles, puis ses dépenses.
export function Suivi({ banque, personne, mois, setMois }: { banque: Banque; personne: string } & Pick<Ctx, 'mois' | 'setMois'>) {
  const { comptes, rubriques } = banque
  const courant = moisDe(new Date())
  const [vue, setVue] = useState<Vue>('sorties')
  const [compte, setCompte] = useState('')
  const [survole, setSurvole] = useState<string | null>(null)
  const [page, setPage] = useState<{ rubrique?: string; sous?: string }>({})
  const [q, setQ] = useState('')
  const aller = (p: typeof page) => { setPage(p); setSurvole(null); window.scrollTo(0, 0) }

  const siens = comptes.comptes.filter((c) => c.proprietaire === personne)
  const premier = comptes.operations.reduce((m, o) => Math.min(m, moisLe(o.date)), mois)
  const a = analyse(comptes, rubriques, personne, mois, vue, compte)
  const v = VUES[vue]
  const r = a.rubriques.find((x) => x.id === page.rubrique)
  const s = r?.sous.find((x) => x.id === page.sous)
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
            {(Object.keys(VUES) as Vue[]).map((x) => <button key={x} className="pill" aria-pressed={x === vue} onClick={() => { setVue(x); aller({}) }}>{VUES[x].nom}</button>)}
          </div>
        </div>
        <div className="tuile camembert-compte">
          {a.total > 0 ? <Camembert total={a.total} centre={{ valeur: a.total, texte: v.centre }} choisi={survole ?? r?.id} survoler={setSurvole} ouvrir={(id) => aller({ rubrique: id })}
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

      <div className="pile">
        {r && (
          <div className="titre-panneau">
            <button className="retour" aria-label={s ? `Revenir à ${r.nom}` : 'Revenir aux catégories'} onClick={() => aller(s ? { rubrique: r.id } : {})}><CaretLeftIcon weight="bold" size={18} /></button>
            <h2 className="h2">{(s ?? r).nom}</h2><b>{euros((s ?? r).valeur)}</b>
          </div>
        )}
        {!r && a.aClasser > 0 && (
          <button className="tuile a-classer" onClick={() => aller({ rubrique: 'divers', sous: A_CLASSER })}>
            <span className="av" style={caseTheme('autres')}><Icone nom="question" size={20} /></span>
            <span className="nom"><b>{a.aClasser} dépense{a.aClasser > 1 ? 's' : ''} à classer</b><br /><span className="sous">Choisis {a.aClasser > 1 ? 'leur' : 'sa'} catégorie</span></span>
            <CaretRightIcon weight="bold" size={16} className="chevron" aria-hidden />
          </button>
        )}
        {!r && <Recherche q={q} chercher={setQ} />}
        <div className="groupe">
          {s && r ? (s.operations.length === 0 ? <p className="muted vide">Rien en {titreMois(mois).toLowerCase()}.</p>
            : <div className="detail plein">{s.operations.map((o) => <Ligne key={o.id} o={o} sous={s.id} banque={banque} />)}</div>)
          : r ? <>
            {visibles(r.sous).map((x) => <Case key={x.id} {...x} teinte={r.teinte} note={note(x.valeur, r.valeur, x.operations.length)} ouvrir={() => aller({ rubrique: r.id, sous: x.id })} />)}
            {vue !== 'recurrences' && <Creer key={r.id} quoi="une sous-catégorie" groupe={r} deja={r.sous} creer={(n) => banque.creer({ ...n, groupe: r.id }, !!r.entree)} />}
          </> : q.trim() ? <>
            {trouvees.map((x) => <Case key={x.cle} nom={x.nom} icone={x.icone} teinte={x.teinte} valeur={x.valeur} note={x.note} ouvrir={() => aller(x.page)} />)}
            {!trouvees.length && <p className="muted vide">Aucune catégorie « {q.trim()} ».</p>}
          </> : <>
            {visibles(a.rubriques).map((x) => <Case key={x.id} {...x} note={note(x.valeur, a.total, x.nombre)} survol={survole === x.id} survoler={(on) => setSurvole(on && x.valeur > 0 ? x.id : null)} ouvrir={() => aller({ rubrique: x.id })} />)}
            {vue !== 'recurrences' && <Creer key={vue} quoi="une catégorie" deja={rubriques} creer={(n) => banque.creer(n, vue === 'entrees')} />}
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
      <span className="av" style={valeur ? caseTheme(teinte) : { color: 'var(--h-muted)' }}><Icone nom={icone} size={20} /></span>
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

// Une dépense : la toucher permet de changer sa catégorie, puis sa sous-catégorie.
function Ligne({ o, sous, banque: { rubriques, classer, creer } }: { o: Operation; sous: string; banque: Banque }) {
  const [tout, setTout] = useState(true)
  const entree = o.nature === 'revenu'
  return (
    <details>
      <summary>
        <span className="nom">{nomOperation(o)}<br /><span className="sous">{new Date(o.date + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</span></span>
        <b>{euros(Math.abs(o.montant) / 100)}</b>
        <CaretRightIcon weight="bold" size={14} className="chevron" aria-hidden />
      </summary>
      <div className="classer">
        <label><input type="checkbox" checked={tout} onChange={(e) => setTout(e.target.checked)} /> Ranger aussi les dépenses identiques et similaires, tous les mois</label>
        <ChoixCategorie groupes={rubriques.filter((x) => !!x.entree === entree).map((x) => ({ ...x, sous: x.sous.filter((s) => s.id !== A_CLASSER) }))}
          actuel={sous} choisir={(id) => classer(o, id, tout)} creer={async (n) => classer(o, await creer(n, entree), tout)} />
      </div>
    </details>
  )
}
