import { useEffect, useState } from 'react'
import { ArrowLeftIcon, CalendarCheckIcon, CaretRightIcon, HouseIcon, MoonIcon, PaletteIcon, PencilSimpleIcon, UsersIcon } from '@phosphor-icons/react'
import { anneeAPreparer, arrondi, budgetMensuel, dansPortee, debut, euros, finCategorie, lignesModifiees, lireMontant, pourAnnee, type Categorie, type Genre, type Periodicite, type Portee } from '../lib/budget'
import { annuelComplet, enregistrerBudgets, enregistrerCategorie, mesGroupes, partager, renommerFoyer, type Groupe } from '../lib/donnees'
import { Icone, ICONES_SUIVI } from '../icones'
import { onglets, quiPaye, teinteMembre, UNITES, unite, type Ctx } from '../contexte'
import { caseTheme, couleurTheme, theme, tousThemes } from '../themes'
import { Recherche } from './ChoixCategorie'
import { trouve } from '../lib/recherche'
import { choisirClarte, clarte, type Clarte } from '../lib/clarte'

const CLARTES: [Clarte, string][] = [['auto', 'Auto'], ['clair', 'Clair'], ['sombre', 'Sombre']]
const GENRES: Record<Genre, string> = { variable: 'Budget du mois', fixe: 'Charge fixe', cagnotte: 'Cagnotte' }
const TITRES: Record<Genre, string> = { variable: 'Budgets du mois', fixe: 'Charges fixes', cagnotte: 'Cagnottes' }
const FREQUENCES: Record<Periodicite, string> = {
  mensuel: 'Chaque mois', trimestriel: 'Tous les 3 mois (compté 1/3 par mois)', semestriel: 'Tous les 6 mois (compté 1/6 par mois)',
  annuel: 'Une fois par an (compté 1/12 par mois)',
}

// Un frais ajouté ou supprimé en préparant l'année suivante.
const dates = (c: Categorie) => (debut(c) > new Date().getFullYear() ? `, à partir de ${debut(c)}`
  : !c.archivee && c.archivee_le ? `, jusqu'à fin ${c.archivee_le.slice(0, 4)}` : '')

export function Reglages({ etat, moi, portee, setPortee, aller, recharger }: Ctx) {
  const proprio = etat.foyer.user_id === moi.user_id
  const [nom, setNom] = useState(etat.foyer.nom)
  const [groupes, setGroupes] = useState<Groupe[]>([])
  const [groupe, setGroupe] = useState('')
  const [message, setMessage] = useState('')
  const [q, setQ] = useState('')
  const [mode, setMode] = useState(clarte)

  useEffect(() => { if (proprio) mesGroupes().then((l) => { setGroupes(l); setGroupe(l[0]?.id ?? '') }).catch(() => {}) }, [proprio])

  const agir = async (f: () => Promise<void>, ok: string) => {
    try { await f(); await recharger(); setMessage(ok) } catch (e) { setMessage((e as Error).message) }
  }
  const an = anneeAPreparer(new Date())
  const partageNom = groupes.find((g) => g.id === etat.partageGroupe)?.nom

  // Chaque catégorie avec les montants de l'année en cours (ou de sa première année si elle est à venir).
  const annee = new Date().getFullYear()
  const cats = etat.brutes.map((c) => pourAnnee([c], etat.budgets, Math.max(annee, debut(c)))[0]).filter((c) => dansPortee(c, portee))
  const vues = cats.filter((c) => trouve(q, c.nom, theme(c.theme).nom))
  const archivees = vues.filter((c) => c.archivee)
  const quand = (c: Categorie) => {
    const qui = portee === 'commun' && c.genre !== 'cagnotte' && etat.membres.length > 1 && (c.parts || c.genre === 'variable') ? quiPaye(etat, c.parts) : ''
    const rythme = c.genre === 'cagnotte' ? 'Objectif' : c.periodicite !== 'mensuel' ? FREQUENCES[c.periodicite].split(' (')[0]
      : c.genre === 'variable' ? (qui ? '' : 'Chaque mois')
      : c.jour ? `Le ${c.jour === 1 ? '1er' : c.jour} du mois` : 'Chaque mois'
    return [rythme, qui].filter(Boolean).join(', ') + dates(c)
  }
  const liste = (l: Categorie[]) => (
    <div className="groupe">
      {l.map((c) => (
        <button key={c.id} className="item" onClick={() => aller({ nom: 'editer', id: c.id, portee })}>
          <span className="av" style={c.archivee ? { color: 'var(--h-muted)' } : caseTheme(c.theme)}><Icone nom={c.icone} size={20} /></span>
          <span className="nom">{c.nom}<br /><span className="sous">{quand(c)}</span></span>
          {c.montant ? <span className="droite">{euros(c.montant)}</span> : <span className="droite sous">à définir</span>}
          <CaretRightIcon weight="bold" size={16} className="chevron" aria-hidden />
        </button>
      ))}
    </div>
  )

  return (
    <main className="page etroite">
      <div className="ligne entete">
        <button className="retour" aria-label="Retour au budget" onClick={() => aller({ nom: 'budget' })}><ArrowLeftIcon weight="bold" size={18} /></button>
        <div><h1>Réglages</h1></div>
        <span className="vis-a-vis" />
      </div>

      <div className="groupe">
        <label className="item">
          <span className="rond"><HouseIcon weight="fill" size={20} aria-hidden /></span>
          <span className="nom"><span className="sous">Nom du foyer</span><br />
            {proprio ? <input className="nom-foyer" value={nom} maxLength={60} onChange={(e) => setNom(e.target.value)}
              onBlur={() => nom.trim() && nom !== etat.foyer.nom && agir(() => renommerFoyer(etat.foyer.id, nom.trim()), 'Nom enregistré')} /> : etat.foyer.nom}</span>
          {proprio && <PencilSimpleIcon weight="fill" size={16} className="chevron" aria-hidden />}
        </label>
        <button className="item" onClick={() => aller({ nom: 'groupe' })}>
          <span className="rond"><UsersIcon weight="fill" size={20} aria-hidden /></span>
          <span className="nom">Mon groupe<br /><span className="sous">Membres et invitations</span></span>
          <span className="membres" aria-hidden>
            {etat.membres.map((m) => <span key={m.user_id} className={`av personne c-${teinteMembre(etat, m.user_id)}`}>{m.nom.slice(0, 1).toUpperCase()}</span>)}
          </span>
          <CaretRightIcon weight="bold" size={16} className="chevron" aria-hidden />
        </button>
        <div className="item clarte">
          <span className="rond"><MoonIcon weight="fill" size={20} aria-hidden /></span>
          <span className="nom">Clair ou sombre<br /><span className="sous">{mode === 'auto' ? 'Comme le reste de Nido' : 'Pour Homy, sur cet appareil'}</span></span>
          <div className="pills segment" role="group" aria-label="Clair ou sombre">
            {CLARTES.map(([v, nom]) => <button key={v} className="pill" aria-pressed={mode === v} onClick={() => { choisirClarte(v); setMode(v) }}>{nom}</button>)}
          </div>
        </div>
        <button className="item" onClick={() => aller({ nom: 'apparences' })}>
          <span className="rond"><PaletteIcon weight="fill" size={20} aria-hidden /></span>
          <span className="nom">Apparence des catégories<br /><span className="sous">Couleurs, icônes et noms</span></span>
          <CaretRightIcon weight="bold" size={16} className="chevron" aria-hidden />
        </button>
        <button className="item" onClick={() => aller({ nom: 'revision', an })}>
          <span className="rond"><CalendarCheckIcon weight="fill" size={20} aria-hidden /></span>
          <span className="nom">Budgets de {an}<br /><span className="sous">Tous les montants d'un coup</span></span>
          <CaretRightIcon weight="bold" size={16} className="chevron" aria-hidden />
        </button>
      </div>
      {message && <p className="sous note" role="status">{message}</p>}
      {!proprio ? <p className="sous note">Ce foyer est partagé avec toi.</p>
        : etat.partageGroupe ? (
          <p className="sous note">Partagé avec {partageNom ? `le groupe « ${partageNom} »` : 'ton groupe'} : tout le monde voit et modifie le budget.
            Pour arrêter, va dans Nido › Réglages › Confidentialité.</p>
        ) : groupes.length ? (
          <div className="fiche">
            <span>Partage le foyer avec un groupe Nido : ses membres verront et modifieront tout le budget.</span>
            <select className="pill" value={groupe} onChange={(e) => setGroupe(e.target.value)} aria-label="Groupe">
              {groupes.map((g) => <option key={g.id} value={g.id}>{g.nom}</option>)}
            </select>
            <button className="bouton" onClick={() => agir(() => partager(etat.foyer.id, groupe), 'Foyer partagé')}>Partager le foyer</button>
          </div>
        ) : <p className="sous note">Pour partager le budget, crée d'abord un groupe dans <b>Mon groupe</b> et invite-y l'autre personne.</p>}

      <div className="pills segment egal" role="group" aria-label="Catégories affichées">
        {onglets(moi).map((o) => <button key={o.portee} className="pill" aria-pressed={portee === o.portee} onClick={() => setPortee(o.portee)}>{o.nom}</button>)}
      </div>

      <Recherche q={q} chercher={setQ} />
      {(Object.keys(TITRES) as Genre[]).map((g) => {
        const l = vues.filter((c) => c.genre === g && !c.archivee)
        if (!l.length) return null
        const total = arrondi(l.filter((c) => debut(c) <= annee).reduce((t, c) => t + budgetMensuel(c), 0))
        return (
          <section key={g} className="pile">
            <h2 className="h2 ligne">{TITRES[g]}{total > 0 && <span className="muted">{euros(total)} par mois</span>}</h2>
            {liste(l)}
          </section>
        )
      })}
      {vues.length === archivees.length && <p className="muted">{q.trim() ? `Aucune catégorie « ${q.trim()} ».` : "Aucune catégorie ici pour l'instant."}</p>}
      {archivees.length > 0 && (
        <details className="repli" {...(q.trim() && { open: true })}>
          <summary className="h2"><span>Supprimées ({archivees.length})</span><CaretRightIcon weight="bold" size={16} className="chevron" aria-hidden /></summary>
          {liste(archivees)}
        </details>
      )}
      <button className="bouton" onClick={() => aller({ nom: 'editer', portee })}>Ajouter une catégorie</button>
    </main>
  )
}

export function EditerCategorie({ etat, aller, recharger, id, pour }: Ctx & { id?: string; pour: Portee }) {
  // On modifie toujours l'année en cours, même si on regardait un mois d'une année passée (ou la première année d'un frais à venir).
  const an = Math.max(new Date().getFullYear(), ...etat.brutes.filter((x) => x.id === id).map(debut))
  const c = pourAnnee(etat.brutes, etat.budgets, an).find((x) => x.id === id)
  const [f, setF] = useState<Partial<Categorie>>(c ?? {
    nom: '', genre: 'variable', montant: 0, periodicite: 'mensuel', jour: null, couleur: 'peche', icone: 'circle', theme: 'autres',
    portee: pour === 'commun' ? 'commun' : 'perso', personne: pour === 'commun' ? null : pour, archivee: false,
    ordre: etat.categories.length,
  })
  const [montant, setMontant] = useState(c?.montant ? String(c.montant).replace('.', ',') : '')
  const [erreur, setErreur] = useState('')
  const [qTheme, setQTheme] = useState('')
  // Part de chacun en texte pendant la saisie ; null = à parts égales.
  const [parts, setParts] = useState<Record<string, string> | null>(
    c?.parts ? Object.fromEntries(etat.membres.map((m) => [m.user_id, String(c.parts?.[m.user_id] ?? 0).replace('.', ',')])) : null)
  const [libre, setLibre] = useState(() => !!c?.parts && Object.values(c.parts).every((p) => p < 100))
  const toutPour = (qui: string) => Object.fromEntries(etat.membres.map((m) => [m.user_id, m.user_id === qui ? '100' : '0']))
  const partage = f.portee === 'commun' && f.genre !== 'cagnotte' && etat.membres.length > 1
  const suivante = etat.budgets.find((b) => b.categorie_id === c?.id && b.annee > an)
  const passe = c?.cree_le && Number(c.cree_le.slice(0, 4)) < an
  const maj = (o: Partial<Categorie>) => { setF({ ...f, ...o }); setErreur('') }

  const etiquette = f.genre === 'cagnotte' ? 'Objectif' : `${f.genre === 'fixe' ? 'Montant' : 'Budget'} ${UNITES[f.periodicite ?? 'mensuel']}`

  const valider = async (archivee = f.archivee) => {
    if (!f.nom?.trim()) return setErreur('Donne un nom à la catégorie.')
    const n = montant.trim() === '' ? 0 : lireMontant(montant)
    if (n === null) return setErreur('Montant invalide, par exemple 400 ou 29,99.')
    if (f.genre === 'fixe' && f.periodicite === 'mensuel' && f.jour != null && (f.jour < 1 || f.jour > 31)) return setErreur('Le jour va de 1 à 31.')
    const pourcents = partage && parts
      ? Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, Number(v.trim().replace(',', '.'))])) : null
    if (pourcents && (Object.values(pourcents).some((p) => !(p >= 0)) || arrondi(Object.values(pourcents).reduce((s, p) => s + p, 0)) !== 100))
      return setErreur('Le total des parts doit faire 100 %.')
    const { nom, portee, personne, genre, periodicite, jour, couleur, icone, theme, ordre } = f
    const conditions = { montant: n, periodicite: periodicite!, parts: pourcents }
    try {
      await enregistrerCategorie({ id: c?.id, foyer_id: etat.foyer.id, nom: nom.trim(), portee, personne, genre,
        ...(!c && conditions), // ensuite, le budget vit dans homy_budgets, année par année
        jour: genre === 'fixe' && periodicite === 'mensuel' ? jour : null, couleur, icone, theme, ordre, archivee,
        archivee_le: !archivee ? (c?.archivee ? null : c?.archivee_le ?? null) : c?.archivee ? c.archivee_le : new Date().toLocaleDateString('sv') })
      if (c) await enregistrerBudgets(etat.foyer.id, lignesModifiees(etat.budgets, c, an, { ...conditions, genre: genre! }))
      await recharger()
      aller({ nom: 'reglages' })
    } catch (e) { setErreur((e as Error).message) }
  }

  // Rien n'est effacé : la catégorie s'arrête, et les années d'avant la gardent.
  const supprimer = async () => {
    if (!c) return
    try {
      const { depenses, reels } = await annuelComplet(etat, an)
      const utilisee = [...depenses, ...reels].some((x) => x.categorie_id === c.id)
      await enregistrerCategorie({ id: c.id, foyer_id: etat.foyer.id, archivee: an <= new Date().getFullYear(), archivee_le: finCategorie(c, an, utilisee, new Date()) })
      await recharger()
      aller({ nom: 'reglages' })
    } catch (e) { setErreur((e as Error).message) }
  }

  return (
    <main className="page etroite">
      <div className="ligne entete">
        <button className="retour" aria-label="Retour" onClick={() => aller({ nom: 'reglages' })}><ArrowLeftIcon weight="bold" size={18} /></button>
        <div><h1>{f.nom || 'Nouvelle catégorie'}</h1></div>
        <span className="vis-a-vis" />
      </div>

      <div className="fiche">
      <label className="champ">Nom<input maxLength={40} value={f.nom ?? ''} onChange={(e) => maj({ nom: e.target.value })} /></label>
      <div className="champ">Type
        <div className="pills">
          {(Object.keys(GENRES) as Genre[]).map((g) => (
            <button key={g} className="pill" aria-pressed={f.genre === g} onClick={() => maj({ genre: g })}>{GENRES[g]}</button>
          ))}
        </div>
      </div>
      {f.genre !== 'cagnotte' && (
        <div className="champ">Fréquence
          <div className="pills">
            {(Object.keys(FREQUENCES) as Periodicite[]).map((p) => (
              <button key={p} className="pill" aria-pressed={f.periodicite === p} onClick={() => maj({ periodicite: p })}>{FREQUENCES[p]}</button>
            ))}
          </div>
        </div>
      )}
      <label className="champ">{etiquette} (€)
        <input inputMode="decimal" placeholder="0" value={montant} onChange={(e) => { setMontant(e.target.value); setErreur('') }} />
      </label>
      {f.genre === 'fixe' && f.periodicite === 'mensuel' && (
        <label className="champ">Jour du prélèvement
          <input type="number" min={1} max={31} value={f.jour ?? ''} onChange={(e) => maj({ jour: e.target.value ? Number(e.target.value) : null })} />
        </label>
      )}
      {passe && <p className="muted">Le changement vaut à partir de {an}. Les années d'avant restent dans l'historique.</p>}
      {suivante && c && <p className="muted">{suivante.annee} est déjà préparé : {euros(suivante.montant)} {unite(c)}. Pour le changer, passe par « Budgets de {suivante.annee} » dans les réglages.</p>}
      </div>
      {partage && (
        <div className="fiche champ">Qui paye
          <div className="pills" role="group" aria-label="Qui paye">
            <button className="pill" aria-pressed={!parts} onClick={() => { setParts(null); setLibre(false); setErreur('') }}>{quiPaye(etat, null)}</button>
            {etat.membres.map((m) => (
              <button key={m.user_id} className="pill" aria-pressed={!libre && parts?.[m.user_id] === '100'}
                onClick={() => { setParts(toutPour(m.user_id)); setLibre(false); setErreur('') }}>{m.nom} paye tout</button>
            ))}
            <button className="pill" aria-pressed={libre} onClick={() => {
              setLibre(true)
              setParts(parts ?? Object.fromEntries(etat.membres.map((m) => [m.user_id, String(arrondi(100 / etat.membres.length)).replace('.', ',')])))
              setErreur('')
            }}>Autre répartition</button>
          </div>
          {libre && parts && (
            <div className="parts">
              {etat.membres.map((m) => (
                <label key={m.user_id} className="champ">{m.nom} (%)
                  <input inputMode="decimal" value={parts[m.user_id]} onChange={(e) => {
                    const v = e.target.value
                    const n = Number(v.replace(',', '.'))
                    const autre = etat.membres.find((x) => x.user_id !== m.user_id)!
                    // À deux, l'autre part se complète toute seule.
                    const complete = etat.membres.length === 2 && v.trim() !== '' && n >= 0 && n <= 100
                    setParts({ ...parts, [m.user_id]: v, ...(complete && { [autre.user_id]: String(arrondi(100 - n)).replace('.', ',') }) })
                    setErreur('')
                  }} />
                </label>
              ))}
            </div>
          )}
        </div>
      )}
      <div className="fiche champ">Thème, dans le camembert de l'année
        <Recherche q={qTheme} chercher={setQTheme} />
        <div className="pills">
          {tousThemes().filter(([, nom]) => trouve(qTheme, nom)).map(([k, nom]) => (
            <button key={k} className="pill" aria-pressed={f.theme === k} onClick={() => maj({ theme: k })}><i className="point" style={{ background: couleurTheme(k) }} />{nom}</button>
          ))}
        </div>
      </div>
      <div className="fiche champ">Icône
        <div className="icones">
          {Object.keys(ICONES_SUIVI).map((k) => (
            <button key={k} className="pill" aria-pressed={f.icone === k} aria-label={k} onClick={() => maj({ icone: k })}>
              <Icone nom={k} size={20} />
            </button>
          ))}
        </div>
      </div>

      {erreur && <p className="erreur" role="alert">{erreur}</p>}
      <button className="bouton" onClick={() => valider()}>Enregistrer</button>
      {c && (f.archivee ? <button className="bouton second" onClick={() => valider(false)}>Remettre cette catégorie</button> : <>
        <button className="bouton discret" onClick={supprimer}>Supprimer de {an}</button>
        <p className="muted note">{debut(c) < an && `Elle reste dans ${an - 1} et les années d'avant, `}{debut(c) < an ? `et dans les mois de ${an} où elle a servi.` : `Elle reste dans les mois où elle a servi.`} Tu pourras la remettre depuis les réglages.</p>
      </>)}
    </main>
  )
}
