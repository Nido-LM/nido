import { useState } from 'react'
import { CaretLeftIcon, CaretRightIcon, CheckIcon } from '@phosphor-icons/react'
import { Icone } from '../icones'
import { budgetMensuel, dansPortee, depenseCategorie, depensesParTheme, euros, mois as moisCourant, moisDe, partsDuMois, prelevee, resume, type Depense, type Reel } from '../lib/budget'
import { ajouterCategories, CATEGORIES_PERSO } from '../lib/donnees'
import { nomMois, quiPaye, type Ctx } from '../contexte'
import { Annees, RepartitionMois, SectionAnnee } from './Annee'
import { Montant } from '../Montant'
import { caseTheme } from '../themes'
import { SectionVersement } from './Versement'
import { SectionCagnottes } from './Cagnottes'
import { Recherche } from './ChoixCategorie'
import { trouve } from '../lib/recherche'
import { Suivi, type Banque } from './Suivi'
import { Commun } from './Commun'
import { BoutonAjouter, BoutonReglages, useOrdi } from '../cadre'

// La page du budget : onglets Commun / Léa / Max, puis l'année (camembert), le mois en détail et les cagnottes.
// `banque` : les comptes de Léa et de Max, fournis par la démo en attendant le branchement de Nido Banque. Sans eux, leurs onglets gardent les frais perso.
export function Accueil({ annuel, banque, vue = 'mois', an, ...ctx }: Ctx & { vue?: 'mois' | 'annee'; an?: number; annuel?: { depenses: Depense[]; reels: Reel[] }; banque?: Banque }) {
  const { etat, moi, portee, setPortee, mois, setMois, aller, recharger } = ctx
  const auj = new Date()
  const courant = moisCourant(auj)
  const cats = etat.categories.filter((c) => !c.archivee && dansPortee(c, portee))
  const variables = cats.filter((c) => c.genre === 'variable')
  const fixes = cats.filter((c) => c.genre === 'fixe')
  const r = resume(etat.categories, etat.depenses, portee, mois, auj, etat.reels)
  const joursRestants = new Date(auj.getFullYear(), auj.getMonth() + 1, 0).getDate() - auj.getDate()
  const [enCours, setEnCours] = useState(false)
  const ordi = useOrdi()
  const [q, setQ] = useState('')
  // Charges fixes : repliées sur téléphone, toujours ouvertes sur grand écran.
  const [Repli, TitreRepli] = ordi ? ['section', 'h2'] as const : ['details', 'summary'] as const

  const suivi = vue === 'mois' && portee !== 'commun' && banque
  const anneeVue = an ?? Math.floor(mois / 12)
  const themes = vue === 'mois' ? depensesParTheme(etat.categories, etat.depenses, portee, mois, auj, etat.reels) : []
  const repartition = themes.length > 0 && <RepartitionMois themes={themes} titre={`Dépensé en ${nomMois(mois).toLowerCase()}`} />
  // Toutes années confondues : un mois d'avant le premier budget ne doit pas proposer de recréer ses catégories.
  const aucune = !etat.brutes.some((c) => !c.archivee && dansPortee(c, portee))

  const creerPerso = async () => {
    setEnCours(true)
    try { await ajouterCategories(etat.foyer.id, CATEGORIES_PERSO, moi.user_id, 100); await recharger() } finally { setEnCours(false) }
  }

  return (
    <main className="page">
      <div className="ligne onglets">
        <div className="pills segment" role="group" aria-label="Budget affiché">
          <button className="pill" aria-pressed={portee === 'commun'} onClick={() => setPortee('commun')}>Commun</button>
          {etat.membres.map((m) => (
            <button key={m.user_id} className="pill" aria-pressed={portee === m.user_id} onClick={() => setPortee(m.user_id)}>{m.nom}</button>
          ))}
        </div>
        <BoutonReglages aller={aller} />
      </div>

      <div className="ligne vues">
        <div role="group" aria-label="Période">
          <button aria-pressed={vue === 'mois'} onClick={() => aller({ nom: 'budget' })}>{portee !== 'commun' && banque ? 'Analyse' : mois === courant ? 'Ce mois' : nomMois(mois)}</button>
          <button aria-pressed={vue === 'annee'} onClick={() => aller({ nom: 'budget', vue: 'annee' })}>L'année</button>
        </div>
        {ordi && !suivi && <BoutonAjouter aller={aller} />}
      </div>

      {suivi && <Suivi key={portee} banque={suivi} personne={portee} mois={mois} setMois={setMois} />}

      {!suivi && aucune && portee === moi.user_id && (
        <div className="fiche">
          <span>Tu n'as pas encore de frais perso.</span>
          <button className="bouton" disabled={enCours} onClick={creerPerso}>Créer mes catégories perso</button>
        </div>
      )}
      {!suivi && aucune && portee !== moi.user_id && portee !== 'commun' && <p className="muted">Pas encore de frais perso ici.</p>}

      {vue === 'mois' && !suivi && cats.length === 0 && !aucune && (
        <div className="fiche"><span>Aucun budget en {nomMois(mois).toLowerCase()} {Math.floor(mois / 12)}.</span>
          {mois !== courant && <button className="bouton" onClick={() => setMois(courant)}>Revenir à ce mois</button>}</div>
      )}

      {vue === 'annee' && !aucune && <>
        <Annees etat={etat} portee={portee} an={anneeVue} aller={aller} />
        <SectionAnnee key={`${anneeVue}-${portee}`} etat={etat} portee={portee} an={anneeVue} donnees={annuel} />
      </>}

      {vue === 'mois' && portee === 'commun' && cats.length > 0 && <>
        <Commun {...ctx} />
        <SectionVersement etat={etat} an={Math.floor(mois / 12)} donnees={annuel}
          depenses={partsDuMois(etat.categories, etat.depenses, etat.membres.map((m) => m.user_id), mois, auj, etat.reels)} />
      </>}

      {vue === 'mois' && !suivi && portee !== 'commun' && cats.length > 0 && (
        <section className="pile">
          <div className="vedette vert">
          <div className="ligne">
            <span>{r.reste < 0 ? 'Dépassé de' : 'Il reste'}, {nomMois(mois).toLowerCase()}</span>
            <span className="fleches">
              <button className="retour" aria-label="Mois précédent" onClick={() => setMois(mois - 1)}><CaretLeftIcon weight="bold" size={18} /></button>
              {mois < courant && <button className="retour" aria-label="Mois suivant" onClick={() => setMois(mois + 1)}><CaretRightIcon weight="bold" size={18} /></button>}
            </span>
          </div>
          <div className="montant-sur">
            <Montant v={Math.abs(r.reste)} className="grand-chiffre" /><span>sur {euros(r.budget)}</span>
          </div>
          <div className={`barre${r.reste < 0 ? ' depasse' : ''}`}><i style={{ width: `${r.budget ? Math.min(100, (r.depense / r.budget) * 100) : 0}%` }} /></div>
          <div className="muted">
            {r.budget === 0 ? 'Fixe tes montants dans les réglages pour suivre ce budget.'
              : `${euros(r.depense)} dépensés${mois === courant ? `, encore ${joursRestants} jour${joursRestants > 1 ? 's' : ''}` : ''}`}
          </div>
          </div>

          {repartition}

          <Recherche q={q} chercher={setQ} />
          {!cats.some((c) => c.genre !== 'cagnotte' && trouve(q, c.nom)) && <p className="muted">Aucune catégorie « {q.trim()} ».</p>}
          <div className="colonnes">
            {variables.some((c) => trouve(q, c.nom)) && (
              <section className="pile">
                <h2 className="h2">Dépenses du mois</h2>
                <div className="groupe">
                  {variables.filter((c) => trouve(q, c.nom)).map((c) => {
                    const d = depenseCategorie(c, etat.depenses, mois, auj, etat.reels)
                    const budget = budgetMensuel(c)
                    const reste = budget - d
                    return (
                      <button key={c.id} className="item suivi" onClick={() => aller({ nom: 'categorie', id: c.id })}>
                        <span className="ligne">
                          <span className="av" style={caseTheme(c.theme)}><Icone nom={c.icone} size={20} /></span>
                          <span className="nom">{c.nom}</span>
                          <span className="droite">
                            {euros(d)}{budget > 0 && <span className="muted"> / {euros(budget)}</span>}
                          </span>
                          <CaretRightIcon weight="bold" size={16} className="chevron" aria-hidden />
                        </span>
                        {budget > 0 && <span className={`barre${reste < 0 ? ' depasse' : ''}`}><i style={{ width: `${Math.min(100, (d / budget) * 100)}%` }} /></span>}
                        <small className="muted" style={reste < 0 ? { color: 'var(--h-danger)' } : undefined}>
                          {budget === 0 ? 'budget à définir' : reste >= 0 ? `reste ${euros(reste)}` : `dépassé de ${euros(-reste)}`}
                        </small>
                      </button>
                    )
                  })}
                </div>
              </section>
            )}

            {fixes.some((c) => trouve(q, c.nom)) && (
              <Repli className="repli" {...(q.trim() && !ordi && { open: true })}>
                <TitreRepli className="h2"><span>Charges fixes</span><span className="total">{euros(fixes.reduce((t, c) => t + budgetMensuel(c), 0))}{!ordi && <CaretRightIcon weight="bold" size={18} className="chevron" aria-hidden />}</span></TitreRepli>
                <div className="groupe">
                  {fixes.filter((c) => trouve(q, c.nom)).map((c) => {
                    const ok = prelevee(c, mois, auj)
                    const vrai = etat.reels.find((x) => x.categorie_id === c.id && moisDe(x.mois) === mois)
                    return (
                      <button key={c.id} className="item" onClick={() => aller({ nom: 'reels', id: c.id, an: Math.floor(mois / 12) })}>
                        <span className="av" style={caseTheme(c.theme)}><Icone nom={c.icone} size={20} /></span>
                        <span className="nom">{c.nom}<br />
                          <span className="sous">
                            {c.periodicite === 'annuel' ? 'Un douzième de la somme annuelle'
                              : c.periodicite === 'trimestriel' ? 'Un tiers de la somme des 3 mois'
                              : c.periodicite === 'semestriel' ? 'Un sixième de la somme des 6 mois'
                              : c.jour ? `${ok && c.montant > 0 ? 'Prélevé' : 'Prélèvement'} le ${c.jour}` : 'Chaque mois'}
                            {ok && c.montant > 0 && c.periodicite === 'mensuel' && <CheckIcon weight="bold" size={13} aria-hidden style={{ verticalAlign: -2, marginLeft: 4 }} />}
                            {c.parts && <><br />{quiPaye(etat, c.parts)}</>}
                          </span>
                        </span>
                        <span className={c.montant || vrai ? 'droite' : 'droite muted'}>{vrai ? euros(vrai.montant) : c.montant ? euros(budgetMensuel(c)) : 'À définir'}</span>
                        <CaretRightIcon weight="bold" size={16} className="chevron" aria-hidden />
                      </button>
                    )
                  })}
                </div>
                <p className="muted">Touche une charge pour saisir le vrai montant d'une facture.</p>
              </Repli>
            )}
          </div>
        </section>
      )}

      {vue === 'mois' && <SectionCagnottes etat={etat} portee={portee} aller={aller} />}
    </main>
  )
}
