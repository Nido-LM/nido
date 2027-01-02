import { useState } from 'react'
import { CaretLeftIcon, MagnifyingGlassIcon, PlusIcon } from '@phosphor-icons/react'
import { nomLibre } from '../lib/rubriques'
import { trouve } from '../lib/recherche'
import { Icone, ICONES_SUIVI } from '../icones'
import { caseTeinte, couleurTeinte, TEINTES, VERTS } from '../themes'

type Sous = { id: string; nom: string; icone: string }
export type Groupe = Sous & { teinte: string; sous: Sous[] }
// `groupe` : la catégorie qui reçoit la nouvelle sous-catégorie ; absent, c'est une nouvelle catégorie.
export type Nouvelle = { nom: string; icone: string; teinte: string; groupe?: string }

export const OU_DEPENSE = 'Rechercher une catégorie ou une dépense'
export const Recherche = ({ q, chercher, quoi = 'Rechercher une catégorie' }: { q: string; chercher(q: string): void; quoi?: string }) => (
  <label className="recherche"><MagnifyingGlassIcon weight="bold" size={18} aria-hidden />
    <input type="search" aria-label={quoi} placeholder={quoi === OU_DEPENSE ? 'Catégorie, dépense ou montant' : quoi} autoComplete="off" value={q} onChange={(e) => chercher(e.target.value)} /></label>
)

// Un nom, une icône et, pour une catégorie, une couleur. `groupes` : pour une sous-catégorie, celles où la ranger.
export function Creation({ deja, sansCouleur, groupes, depart, creer, annuler, bouton, enCours = false }: {
  deja: { nom: string }[]; sansCouleur?: boolean; groupes?: Groupe[]; depart?: Partial<Nouvelle>; creer(n: Nouvelle): void; annuler(): void; bouton?: string; enCours?: boolean
}) {
  const [n, setN] = useState<Nouvelle>({ nom: '', icone: 'tag', teinte: 'achats', ...depart })
  const voisines = groupes ? groupes.find((g) => g.id === n.groupe)?.sous ?? [] : deja
  const pret = nomLibre(voisines, n.nom) && (!groupes || !!n.groupe)
  return (
    <form className="creation" onSubmit={(e) => { e.preventDefault(); if (pret && !enCours) creer({ ...n, nom: n.nom.trim() }) }}>
      <label className="champ">Nom<input autoFocus={!bouton} maxLength={40} value={n.nom} onChange={(e) => setN({ ...n, nom: e.target.value })} /></label>
      {!!n.nom.trim() && !nomLibre(voisines, n.nom) && <p className="erreur" role="alert">Ce nom existe déjà.</p>}
      {groupes ? (
        <label className="champ">Dans la catégorie
          <select value={n.groupe ?? ''} onChange={(e) => setN({ ...n, groupe: e.target.value || undefined })}>
            <option value="">Choisir</option>
            {groupes.map((g) => <option key={g.id} value={g.id}>{g.nom}</option>)}
          </select></label>
      ) : !sansCouleur && (
        <div className="champ">Couleur
          <div className="teintes">{[...new Set([...VERTS, ...TEINTES])].filter((t) => t !== 'revenus').map((t, i) => <button key={t} type="button" aria-label={`Couleur ${i + 1}`} aria-pressed={t === n.teinte} onClick={() => setN({ ...n, teinte: t })}><i style={{ background: couleurTeinte(t) }} /></button>)}</div>
        </div>
      )}
      <div className="champ">Icône
        <div className="icones">{Object.keys(ICONES_SUIVI).map((k) => <button key={k} type="button" className="pill" aria-label={k} aria-pressed={k === n.icone} onClick={() => setN({ ...n, icone: k })}><Icone nom={k} size={20} /></button>)}</div>
      </div>
      <button className="bouton" disabled={!pret || enCours}>{bouton ?? (depart ? 'Créer et ranger ici' : 'Créer')}</button>
      <button type="button" className="bouton neutre" onClick={annuler}>Annuler</button>
    </form>
  )
}

// Une catégorie dont la seule sous-catégorie porte le même nom (Salaires) se choisit d'un seul geste.
const unique = (g: Groupe) => (g.sous.length === 1 && g.sous[0].nom === g.nom ? g.sous[0] : undefined)

// Ranger une dépense : chercher, ou toucher une catégorie puis une sous-catégorie, ou en créer une sur le moment.
export function ChoixCategorie({ groupes, actuel, choisir, creer, ignorer }: {
  groupes: Groupe[]; actuel?: string | null; choisir(sous: string): void | Promise<void>; creer?(n: Nouvelle): void | Promise<void>
  ignorer?: { choisi: boolean; choisir(): void | Promise<void> }
}) {
  const [ouvert, setOuvert] = useState(() => groupes.find((g) => !unique(g) && g.sous.some((s) => s.id === actuel))?.id)
  const [q, setQ] = useState('')
  const [creation, setCreation] = useState<'categorie' | 'sous' | null>(null)
  const [erreur, setErreur] = useState('')
  const [enCours, setEnCours] = useState(false)
  const faire = async (f: () => void | Promise<void>) => {
    setEnCours(true); setErreur('')
    try { await f(); setCreation(null); setQ('') } catch (e) { setErreur(`Pas enregistré : ${(e as Error).message}`) } finally { setEnCours(false) }
  }
  const cherche = q.trim()
  const g = cherche ? undefined : groupes.find((x) => x.id === ouvert)
  const resultats = cherche ? groupes.flatMap((x) => x.sous.filter((s) => trouve(cherche, s.nom, x.nom)).map((s) => ({ ...s, g: x }))) : []
  const pill = (x: Sous, teinte: string, clic: () => void, choisie?: boolean, dans?: string) => (
    <button key={x.id} className="pill" disabled={enCours} aria-pressed={choisie} onClick={clic}>
      <span className="av" style={caseTeinte(teinte)}><Icone nom={x.icone} size={16} /></span><span>{x.nom}{dans && dans !== x.nom && <small>{dans}</small>}</span>
    </button>
  )
  const message = erreur && <p className="erreur" role="alert">{erreur}</p>

  if (creation) return <>
    <b>{creation === 'sous' ? 'Nouvelle sous-catégorie' : 'Nouvelle catégorie'}</b>
    <Creation key={creation} deja={groupes} groupes={creation === 'sous' ? groupes : undefined} depart={{ nom: cherche.slice(0, 40), groupe: creation === 'sous' ? g?.id : undefined }}
      enCours={enCours} creer={(n) => faire(() => creer!(n))} annuler={() => { setCreation(null); setErreur('') }} />
    {message}
  </>
  return <>
    <Recherche q={q} chercher={setQ} />
    {g && <button className="voir" onClick={() => setOuvert(undefined)}><CaretLeftIcon weight="bold" size={14} aria-hidden />Toutes les catégories</button>}
    {cherche && !resultats.length && <p className="muted" role="status">Aucune catégorie « {cherche} ».{creer && ' Tu peux la créer.'}</p>}
    {g && !g.sous.length && <p className="muted">Pas encore de sous-catégorie dans {g.nom}.</p>}
    <div className="pills" role="group" aria-label={g ? `Sous-catégorie, dans ${g.nom}` : 'Catégorie'}>
      {cherche ? resultats.map((s) => pill(s, s.g.teinte, () => faire(() => choisir(s.id)), s.id === actuel, s.g.nom))
        : g ? g.sous.map((s) => pill(s, g.teinte, () => faire(() => choisir(s.id)), s.id === actuel))
        : groupes.map((x) => { const seule = unique(x); return seule ? pill(x, x.teinte, () => faire(() => choisir(seule.id)), seule.id === actuel) : pill(x, x.teinte, () => setOuvert(x.id)) })}
      {ignorer && !g && !cherche && <button className="pill sans-icone" disabled={enCours} aria-pressed={ignorer.choisi} onClick={() => faire(ignorer.choisir)}>Ne pas compter</button>}
    </div>
    {creer && <div className="pills">
      {!g && <button className="pill nouvelle" disabled={enCours} onClick={() => setCreation('categorie')}><PlusIcon weight="bold" size={14} aria-hidden />Nouvelle catégorie</button>}
      <button className="pill nouvelle" disabled={enCours} onClick={() => setCreation('sous')}><PlusIcon weight="bold" size={14} aria-hidden />Nouvelle sous-catégorie</button>
    </div>}
    {message}
  </>
}
