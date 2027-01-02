import { useState } from 'react'
import { ArrowLeftIcon, CaretRightIcon } from '@phosphor-icons/react'
import { arrondi, budgetReel, euros, lireBudget, prevuAnnuel, vueAnnee, type Categorie } from '../lib/budget'
import { enregistrerBudgets } from '../lib/donnees'
import { trouve } from '../lib/recherche'
import { unite, type Ctx } from '../contexte'
import { Icone } from '../icones'
import { caseTheme, theme } from '../themes'
import { useAnnuel } from './Annee'
import { Faux, montrerFaux } from './Faux'
import { Recherche } from './ChoixCategorie'

const texte = (n: number) => String(n).replace('.', ',')
const lire = lireBudget

// Mettre le budget commun d'une année au niveau de ce qui a vraiment été dépensé (demande de Léa) : tout est prérempli, rien n'est enregistré sans relecture.
export function Ajuster({ etat, aller, recharger, an }: Ctx & { an: number }) {
  const { donnees, erreur: panne } = useAnnuel(etat, an)
  const [valeurs, setValeurs] = useState<Record<string, string>>({})
  const [q, setQ] = useState('')
  const [erreur, setErreur] = useState('')
  const [enCours, setEnCours] = useState(false)
  const retour = () => aller({ nom: 'budget', vue: 'annee', an })

  const cats = vueAnnee(etat.brutes, etat.budgets, an).filter((c) => !c.archivee && c.portee === 'commun' && c.genre !== 'cagnotte')
  const communes = new Set(etat.brutes.filter((c) => c.portee === 'commun' && c.genre !== 'cagnotte').map((c) => c.id))
  const reel = (c: Categorie) => (donnees ? budgetReel(c, donnees, communes, an, new Date()) : null)
  const valeur = (c: Categorie) => valeurs[c.id] ?? texte(reel(c) ?? c.montant)
  const total = (l: Categorie[]) => arrondi(l.reduce((s, c) => s + prevuAnnuel(c, an), 0))
  const apres = cats.map((c) => ({ ...c, montant: lire(valeur(c)) ?? 0 }))
  const aClasser = (etat.banque?.aClasser ?? []).filter((o) => o.date.startsWith(`${an}-`))
  const suite = cats.some((c) => !etat.budgets.some((b) => b.categorie_id === c.id && b.annee === an + 1))

  const valider = async () => {
    const faux = cats.find((c) => lire(valeur(c)) === null)
    if (faux) {
      setQ('')
      montrerFaux(faux.id)
      return setErreur(`${faux.nom} : « ${valeur(faux).trim()} » n'est pas un montant. Écris par exemple 400 ou 29,99.`)
    }
    const changees = apres.filter((c, i) => c.montant !== cats[i].montant)
    setEnCours(true); setErreur('')
    try {
      if (changees.length) await enregistrerBudgets(etat.foyer.id, changees.map((c) => ({ categorie_id: c.id, annee: an, montant: c.montant, periodicite: c.periodicite, parts: c.parts ?? null })))
      await recharger()
      retour()
    } catch (e) { setErreur(`Pas enregistré, réessaie : ${(e as Error).message}`); setEnCours(false) }
  }

  return (
    <main className="page etroite">
      <div className="ligne entete">
        <button className="retour" aria-label="Retour à l'année" onClick={retour}><ArrowLeftIcon weight="bold" size={18} /></button>
        <div><h1>Budget {an} d'après les dépenses</h1></div>
        <span className="vis-a-vis" />
      </div>
      {!etat.banque ? <p className="muted note">Ouvre d'abord le compte commun, dans Budget.</p> : !donnees ? <p className={panne ? 'erreur' : 'muted'}>{panne || "Chargement de l'année…"}</p> : <>
        <div className="tuile">
          <div className="ligne"><span>Budget actuel</span><b>{euros(total(cats))}</b></div>
          <div className="ligne"><span>Nouveau budget</span><b>{euros(total(apres))}</b></div>
          <span className="sous">Pour toute l'année {an}, soit {euros(total(apres) / 12)} par mois.</span>
        </div>
        {aClasser.length > 0 && (
          <button className="tuile a-classer" onClick={() => aller({ nom: 'classer', an })}>
            <span className="av" style={caseTheme('autres')}><Icone nom="question" size={20} /></span>
            <span className="nom"><b>{aClasser.length} dépense{aClasser.length > 1 ? 's' : ''} de {an} à classer</b><br /><span className="sous">{euros(aClasser.reduce((s, o) => s - o.montant, 0) / 100)}, pas encore comptés ici. Classe-les d'abord.</span></span>
            <CaretRightIcon weight="bold" size={16} className="chevron" aria-hidden />
          </button>
        )}
        <p className="muted note">Les montants viennent du compte commun et de vos saisies. Une catégorie sans dépense garde son budget. Corrige ce que tu veux avant d'enregistrer.
          {suite && ` Les montants de ${an + 1} que tu n'as pas encore préparés suivront.`}</p>
        <Recherche q={q} chercher={setQ} />
        <div className="groupe">
          {cats.filter((c) => trouve(q, c.nom, theme(c.theme).nom)).map((c) => {
            const r = reel(c)
            return (
              <div key={c.id} className="item">
                <span className="av" style={caseTheme(c.theme)}><Icone nom={c.icone} size={20} /></span>
                <span className="nom">{c.nom}<br /><span className="sous">{r === null ? 'Aucune dépense, budget' : 'Avant :'} {euros(c.montant)} {unite(c)}</span>
                  {r !== null && r !== c.montant && <span className="actions-ligne">
                    <button className="lien" onClick={() => setValeurs({ ...valeurs, [c.id]: texte(lire(valeur(c)) === c.montant ? r : c.montant) })}>{lire(valeur(c)) === c.montant ? `Prendre ${euros(r)}` : `Garder ${euros(c.montant)}`}</button></span>}
                </span>
                <span className="saisie-frequence">
                  <span><input id={`montant-${c.id}`} aria-invalid={lire(valeur(c)) === null} className="montant-ligne" inputMode="decimal" placeholder="0" value={valeur(c)} aria-label={`${c.nom}, ${an}, en euros ${unite(c)}`}
                    onChange={(e) => { setValeurs({ ...valeurs, [c.id]: e.target.value }); setErreur('') }} /> €</span>
                  <Faux si={lire(valeur(c)) === null} />
                  <span className="sous">{unite(c)}</span>
                </span>
              </div>
            )
          })}
        </div>
        {erreur && <p className="erreur" role="alert">{erreur}</p>}
        <button className="bouton" disabled={enCours} onClick={valider}>Enregistrer le budget {an}</button>
      </>}
    </main>
  )
}
