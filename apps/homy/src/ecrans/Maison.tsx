import { ArrowRightIcon, CaretRightIcon, LockSimpleIcon, WalletIcon } from '@phosphor-icons/react'
import { budgetMensuel, dansPortee, depenseCategorie, euros, mois as moisDe, partsDuMois, prochainsPrelevements, resume, type Categorie } from '../lib/budget'
import { nomMembre, teinteMembre, nomMois, type Ctx } from '../contexte'
import { BIENTOT, BoutonAjouter, BoutonReglages, useOrdi } from '../cadre'
import { Icone } from '../icones'
import { Montant } from '../Montant'
import { caseTheme, couleurTheme, parOrdre, theme } from '../themes'
import { calculAnnee, Camembert, useAnnuel, type Annuel } from './Annee'
import { RappelRevision } from './Revision'
import { BoutonAClasser } from './Classer'
import { surLivret } from '../lib/commun'

// `ferme` : le compte commun est partagé, mais son accès n'est pas ouvert sur cet appareil.
type Props = Ctx & { annuel?: Annuel; ferme?: boolean }

export function Maison(p: Props) {
  return useOrdi() ? <TableauDeBord {...p} /> : <AccueilTelephone {...p} />
}

const jourMois = (d: Date) => d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })
const joursRestants = (d: Date) => new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate() - d.getDate()

function Reste({ etat, aller, setPortee }: Ctx) {
  const auj = new Date()
  const r = resume(etat.categories, etat.depenses, 'commun', moisDe(auj), auj, etat.reels)
  const n = joursRestants(auj)
  return (
    <button className="tuile vedette vert" onClick={() => { setPortee('commun'); aller({ nom: 'budget' }) }}>
      <span>{r.reste < 0 ? 'Budget commun dépassé de' : 'Budget commun, il reste'}</span>
      <Montant v={r.budget ? Math.abs(r.reste) : 0} className="grand-chiffre" />
      {r.budget > 0 && <span className={`barre${r.reste < 0 ? ' depasse' : ''}`}><i style={{ width: `${Math.min(100, (r.depense / r.budget) * 100)}%` }} /></span>}
      <span className="muted">{r.budget === 0 ? 'Fixe tes budgets pour commencer' : `sur ${euros(r.budget)}, ${n === 0 ? 'dernier jour du mois' : `encore ${n} jour${n > 1 ? 's' : ''}`}`}</span>
    </button>
  )
}

// Le compte commun de la banque : à ouvrir, ou ses dépenses à classer.
function RappelBanque({ etat, aller, setPortee, mois, ferme }: Props) {
  if (!ferme) return <BoutonAClasser etat={etat} mois={mois} aller={aller} />
  return (
    <button className="tuile a-classer" onClick={() => { setPortee('commun'); aller({ nom: 'budget' }) }}>
      <span className="av"><LockSimpleIcon weight="fill" size={20} aria-hidden /></span>
      <span className="nom"><b>Compte commun fermé</b><br /><span className="sous">Ouvre-le pour compter les dépenses de la banque</span></span>
      <CaretRightIcon weight="bold" size={16} className="chevron" aria-hidden />
    </button>
  )
}

// Téléphone : le quotidien d'abord, puis les rubriques en raccourcis.
function AccueilTelephone(ctx: Props) {
  const { etat, moi, aller } = ctx
  const auj = new Date()
  const suite = prochainsPrelevements(etat.brutes, etat.budgets, auj).slice(0, 3)
  return (
    <main className="page">
      <div className="ligne">
        <div><div className="muted date">{auj.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
        <h1 className="titre">Bonjour {moi.nom}</h1></div>
        <BoutonReglages aller={aller} />
      </div>
      <Reste {...ctx} />
      <RappelBanque {...ctx} />
      <RappelRevision etat={etat} moi={ctx.moi} aller={aller} />
      {suite.length > 0 && (
        <section className="pile">
          <h2 className="h2">Prochains prélèvements</h2>
          <div className="groupe">{suite.map(({ c, le }) => <Prelevement key={c.id} c={c} le={le} aller={aller} />)}</div>
        </section>
      )}
      <section className="pile">
        <h2 className="h2">La maison</h2>
        <div className="raccourcis">
          <button onClick={() => aller({ nom: 'budget' })}><span className="vert"><WalletIcon weight="fill" size={24} aria-hidden /></span>Budget</button>
          {BIENTOT.map(({ nom, Icone }) => (
            <div key={nom} aria-label={`${nom}, bientôt`}><span><Icone weight="fill" size={24} aria-hidden /></span>{nom}</div>
          ))}
        </div>
        <p className="sous note">Les rubriques grisées arrivent bientôt.</p>
      </section>
    </main>
  )
}

function Prelevement({ c, le, aller }: { c: Categorie; le: Date; aller: Ctx['aller'] }) {
  return (
    <button className="item" onClick={() => aller({ nom: 'reels', id: c.id, an: le.getFullYear() })}>
      <span className="av" style={caseTheme(c.theme)}><Icone nom={c.icone} size={20} /></span>
      <span className="nom">{c.nom}<br /><span className="sous">{jourMois(le)}</span></span>
      <span className="droite">{euros(budgetMensuel(c))}</span>
    </button>
  )
}

// Tablette et ordinateur : toute la maison d'un coup d'œil, une tuile par sujet.
function TableauDeBord({ annuel, ...ctx }: Props) {
  const { etat, aller, setPortee } = ctx
  const auj = new Date()
  const m = moisDe(auj)
  const { donnees } = useAnnuel(etat, auj.getFullYear(), annuel)
  const cats = etat.categories.filter((c) => !c.archivee && dansPortee(c, 'commun'))
  const variables = cats.filter((c) => c.genre === 'variable')
  const livret = etat.banque?.livret
  const toutes = cats.filter((c) => c.genre === 'cagnotte')
  const cagnottes = toutes.filter((c) => !(livret && surLivret(c)))
  const objectif = toutes.filter(surLivret).reduce((s, c) => s + c.montant, 0)
  const suite = prochainsPrelevements(etat.brutes, etat.budgets, auj).slice(0, 4)
  const parts = etat.membres.length > 1 ? partsDuMois(etat.categories, etat.depenses, etat.membres.map((x) => x.user_id), m, auj, etat.reels) : []
  const a = donnees && calculAnnee(etat, donnees, 'commun', auj.getFullYear())
  const themes = a ? parOrdre(a.themes.filter((t) => t.prevu > 0)) : []

  return (
    <main className="page">
      <div className="ligne">
        <h1 className="titre">{etat.foyer.nom}, {nomMois(m).toLowerCase()}</h1>
        <div className="ligne"><BoutonAjouter aller={aller} /><BoutonReglages aller={aller} /></div>
      </div>
      <RappelBanque {...ctx} />
      <RappelRevision etat={etat} moi={ctx.moi} aller={aller} />
      <div className="tableau">
        <Reste {...ctx} />
        {parts.map((p) => (
          <button key={p.id} className="tuile" onClick={() => { setPortee('commun'); aller({ nom: 'budget' }) }}>
            <span className="ligne membres"><span className="muted">Part de {nomMembre(etat, p.id)}</span><span className={`av personne c-${teinteMembre(etat, p.id)}`} aria-hidden>{nomMembre(etat, p.id).slice(0, 1).toUpperCase()}</span></span>
            <Montant v={p.budget} className="moyen-chiffre" />
            <span className="muted">{euros(p.depense)} déjà dépensés</span>
          </button>
        ))}

        <section className="tuile large">
          <h2>Dépenses du mois</h2>
          <div className="suivis">
            {variables.map((c) => {
              const d = depenseCategorie(c, etat.depenses, m, auj, etat.reels)
              const b = budgetMensuel(c)
              return (
                <button key={c.id} onClick={() => aller({ nom: 'categorie', id: c.id })}>
                  <span className="ligne"><span>{c.nom}</span><span className="chiffres"><b>{euros(d)}</b>{b > 0 && ` / ${euros(b)}`}</span></span>
                  <span className={`barre${b > 0 && d > b ? ' depasse' : ''}`}><i style={{ width: `${b ? Math.min(100, (d / b) * 100) : 0}%` }} /></span>
                </button>
              )
            })}
          </div>
        </section>

        <section className="tuile">
          <h2>Prochains prélèvements</h2>
          {suite.length === 0 && <p className="muted">Indique le jour de prélèvement de tes charges dans les réglages pour les voir ici.</p>}
          <div className="lignes">
            {suite.map(({ c, le }) => (
              <button key={c.id} onClick={() => aller({ nom: 'reels', id: c.id, an: le.getFullYear() })}>
                <span>{c.nom}<br /><span className="sous">{jourMois(le)}</span></span><b>{euros(budgetMensuel(c))}</b>
              </button>
            ))}
          </div>
        </section>

        <section className="tuile large">
          <div className="ligne"><h2>L'année {auj.getFullYear()}</h2>
            <button className="voir" onClick={() => { setPortee('commun'); aller({ nom: 'budget', vue: 'annee' }) }}>Voir le détail <ArrowRightIcon weight="bold" size={16} aria-hidden /></button></div>
          {!a ? <p className="muted">Chargement de l'année…</p> : a.prevu === 0 ? <p className="muted">Fixe les montants de tes catégories pour voir la répartition.</p> : (
            <div className="repartition-annee">
              <Camembert parts={themes.map((t) => ({ theme: t.theme, valeur: t.prevu }))} total={a.prevu} centre={{ valeur: a.lisse, texte: 'par mois' }} />
              <div className="lignes">
                {themes.map((t) => (
                  <div key={t.theme}><span><i className="point" style={{ background: couleurTheme(t.theme) }} />{theme(t.theme).nom}</span><b>{euros(t.prevu)}</b></div>
                ))}
              </div>
            </div>
          )}
        </section>

        {toutes.length > 0 && (
          <section className="tuile">
            <h2>Cagnottes</h2>
            <div className="suivis seul">
              {livret && toutes.some(surLivret) && (
                <button onClick={() => { setPortee('commun'); aller({ nom: 'budget' }) }}>
                  <span className="ligne"><span>{toutes.filter(surLivret).map((c) => c.nom).join(' et ')}</span><CaretRightIcon weight="bold" size={16} className="chevron" aria-hidden /></span>
                  <span className="chiffres"><b>{livret.solde ? euros(livret.solde.montant / 100) : 'Solde inconnu'}</b>{objectif > 0 && ` / ${euros(objectif)}`}</span>
                  {livret.solde && objectif > 0 && <span className="barre"><i style={{ width: `${Math.max(0, Math.min(100, livret.solde.montant / objectif))}%` }} /></span>}
                </button>
              )}
              {cagnottes.map((c) => {
                const v = etat.cagnottes[c.id] ?? 0
                return (
                  <button key={c.id} onClick={() => aller({ nom: 'saisie', categorie: c.id })} aria-label={`${c.nom} : ${euros(v)}, ajouter un versement`}>
                    <span className="ligne"><span>{c.nom}</span><CaretRightIcon weight="bold" size={16} className="chevron" aria-hidden /></span>
                    <span className="chiffres"><b>{euros(v)}</b>{c.montant > 0 && ` / ${euros(c.montant)}`}</span>
                    <span className="barre"><i style={{ width: `${c.montant ? Math.min(100, (v / c.montant) * 100) : 0}%` }} /></span>
                  </button>
                )
              })}
            </div>
          </section>
        )}
      </div>
    </main>
  )
}
