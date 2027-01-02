import { useState, type ReactNode } from 'react'
import { CaretDownIcon, CaretLeftIcon, CaretRightIcon, PlusIcon } from '@phosphor-icons/react'
import { euros, mois as moisDe, moisDe as moisLe } from '../lib/budget'
import { A_CLASSER, ajouterRubrique, ajouterSous, nomLibre, type Rubrique } from '../lib/rubriques'
import { analyse, nomOperation, type Comptes, type Operation, type Vue } from '../lib/suivi'
import { nomMois, type Ctx } from '../contexte'
import { caseTheme, couleurTheme, TEINTES } from '../themes'
import { Icone, ICONES_SUIVI } from '../icones'
import { Camembert } from './Annee'

const VUES: Record<Vue, { nom: string; centre: string; une: string }> = {
  entrees: { nom: 'Entrées', centre: 'reçus', une: 'entrée' },
  sorties: { nom: 'Sorties', centre: 'dépensés', une: 'dépense' },
  recurrences: { nom: 'Récurrences', centre: 'récurrents', une: 'dépense' },
}
const titreMois = (m: number) => `${nomMois(m)} ${Math.floor(m / 12)}`

export type Banque = { comptes: Comptes; classer(ids: string[], sous: string): void; rubriques: Rubrique[]; changerRubriques(l: Rubrique[]): void }

// Les comptes d'une personne, un mois à la fois, sur le modèle de Bankin : le camembert et les catégories,
// puis les sous-catégories de l'une d'elles, puis ses dépenses.
export function Suivi({ banque, personne, mois, setMois }: { banque: Banque; personne: string } & Pick<Ctx, 'mois' | 'setMois'>) {
  const { comptes, rubriques, changerRubriques } = banque
  const courant = moisDe(new Date())
  const [vue, setVue] = useState<Vue>('sorties')
  const [compte, setCompte] = useState('')
  const [survole, setSurvole] = useState<string | null>(null)
  const [page, setPage] = useState<{ rubrique?: string; sous?: string }>({})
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
        <div className="groupe">
          {s && r ? (s.operations.length === 0 ? <p className="muted vide">Rien en {titreMois(mois).toLowerCase()}.</p>
            : <div className="detail plein">{s.operations.map((o) => <Ligne key={o.id} o={o} sous={s.id} banque={banque} />)}</div>)
          : r ? <>
            {visibles(r.sous).map((x) => <Case key={x.id} {...x} teinte={r.teinte} note={note(x.valeur, r.valeur, x.operations.length)} ouvrir={() => aller({ rubrique: r.id, sous: x.id })} />)}
            {vue !== 'recurrences' && <Creer key={r.id} quoi="une sous-catégorie" deja={r.sous} creer={(n) => changerRubriques(ajouterSous(rubriques, r.id, n))} />}
          </> : <>
            {visibles(a.rubriques).map((x) => <Case key={x.id} {...x} note={note(x.valeur, a.total, x.nombre)} survol={survole === x.id} survoler={(on) => setSurvole(on && x.valeur > 0 ? x.id : null)} ouvrir={() => aller({ rubrique: x.id })} />)}
            {vue !== 'recurrences' && <Creer key={vue} quoi="une catégorie" teintes deja={rubriques} creer={(n) => changerRubriques(ajouterRubrique(rubriques, { ...n, ...(vue === 'entrees' && { entree: true }) }))} />}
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

// Le bouton « Créer… », puis un nom, une icône et, pour une catégorie, une couleur.
function Creer({ quoi, teintes = false, deja, creer }: { quoi: string; teintes?: boolean; deja: { nom: string }[]; creer(n: { nom: string; icone: string; teinte: string }): void }) {
  const [ouvert, setOuvert] = useState(false)
  const [n, setN] = useState({ nom: '', icone: 'tag', teinte: 'achats' })
  if (!ouvert) return <div className="creer"><button className="bouton second" onClick={() => setOuvert(true)}>Créer {quoi}<PlusIcon weight="bold" size={16} aria-hidden /></button></div>
  const pris = !!n.nom.trim() && !nomLibre(deja, n.nom)
  return (
    <form className="creation" onSubmit={(e) => { e.preventDefault(); if (!nomLibre(deja, n.nom)) return; creer(n); setN({ ...n, nom: '' }); setOuvert(false) }}>
      <label className="champ">Nom<input autoFocus maxLength={40} value={n.nom} onChange={(e) => setN({ ...n, nom: e.target.value })} /></label>
      {pris && <p className="erreur" role="alert">Ce nom existe déjà.</p>}
      {teintes && <div className="champ">Couleur
        <div className="teintes">{TEINTES.filter((t) => t !== 'revenus').map((t, i) => <button key={t} type="button" aria-label={`Couleur ${i + 1}`} aria-pressed={t === n.teinte} onClick={() => setN({ ...n, teinte: t })}><i style={{ background: couleurTheme(t) }} /></button>)}</div>
      </div>}
      <div className="champ">Icône
        <div className="icones">{Object.keys(ICONES_SUIVI).map((k) => <button key={k} type="button" className="pill" aria-label={k} aria-pressed={k === n.icone} onClick={() => setN({ ...n, icone: k })}><Icone nom={k} size={20} /></button>)}</div>
      </div>
      <button className="bouton" disabled={!nomLibre(deja, n.nom)}>Créer</button>
      <button type="button" className="bouton neutre" onClick={() => setOuvert(false)}>Annuler</button>
    </form>
  )
}

// Une dépense : la toucher permet de changer sa catégorie, puis sa sous-catégorie.
function Ligne({ o, sous, banque: { comptes, rubriques, classer } }: { o: Operation; sous: string; banque: Banque }) {
  const memes = o.marchand ? comptes.operations.filter((x) => x.marchand === o.marchand && x.compte === o.compte && x.nature === o.nature) : [o]
  const [tout, setTout] = useState(true)
  const [choix, setChoix] = useState(sous === A_CLASSER ? undefined : rubriques.find((r) => r.sous.some((s) => s.id === sous))?.id)
  const r = rubriques.find((x) => x.id === choix)
  const pill = (x: { id: string; nom: string; icone: string }, teinte: string, clic: () => void, choisie?: boolean): ReactNode => (
    <button key={x.id} className="pill" aria-pressed={choisie} onClick={clic}><span className="av" style={caseTheme(teinte)}><Icone nom={x.icone} size={16} /></span>{x.nom}</button>
  )
  return (
    <details>
      <summary>
        <span className="nom">{nomOperation(o)}<br /><span className="sous">{new Date(o.date + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</span></span>
        <b>{euros(Math.abs(o.montant) / 100)}</b>
        <CaretRightIcon weight="bold" size={14} className="chevron" aria-hidden />
      </summary>
      <div className="classer">
        {memes.length > 1 && <label><input type="checkbox" checked={tout} onChange={(e) => setTout(e.target.checked)} /> Classer aussi les autres « {o.marchand} » ({memes.length - 1})</label>}
        {r && <button className="voir" onClick={() => setChoix(undefined)}><CaretLeftIcon weight="bold" size={14} aria-hidden />Toutes les catégories</button>}
        <div className="pills" role="group" aria-label={r ? `Sous-catégorie, dans ${r.nom}` : 'Catégorie'}>
          {r ? r.sous.filter((s) => s.id !== A_CLASSER).map((s) => pill(s, r.teinte, () => classer(tout ? memes.map((x) => x.id) : [o.id], s.id), s.id === sous))
            : rubriques.filter((x) => !!x.entree === (o.nature === 'revenu')).map((x) => pill(x, x.teinte, () => setChoix(x.id)))}
        </div>
      </div>
    </details>
  )
}
