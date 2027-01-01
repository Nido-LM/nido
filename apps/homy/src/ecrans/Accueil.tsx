import { useState } from 'react'
import { CaretLeftIcon, CaretRightIcon, CheckIcon, GearSixIcon } from '@phosphor-icons/react'
import { Icone } from '../icones'
import { budgetMensuel, dansPortee, depenseCategorie, depensesParTheme, euros, mois as moisCourant, moisDe, partsDuMois, prelevee, resume, type Depense, type Reel } from '../lib/budget'
import { ajouterCategories, CATEGORIES_PERSO } from '../lib/donnees'
import { nomMembre, nomMois, quiPaye, teinteMembre, type Ctx } from '../contexte'
import { Annees, RepartitionMois, SectionAnnee } from './Annee'
import { Montant } from '../Montant'
import { SectionCagnottes } from './Cagnottes'
import { BoutonAjouter, useOrdi } from '../cadre'

// La page du budget : onglets Commun / Léa / Max, puis l'année (camembert), le mois en détail et les cagnottes.
export function Accueil({ annuel, vue = 'mois', an, ...ctx }: Ctx & { vue?: 'mois' | 'annee'; an?: number; annuel?: { depenses: Depense[]; reels: Reel[] } }) {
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
  // Charges fixes : repliées sur téléphone, toujours ouvertes sur grand écran.
  const [Repli, TitreRepli] = ordi ? ['section', 'h2'] as const : ['details', 'summary'] as const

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
        <button className="retour" aria-label="Réglages du budget" onClick={() => aller({ nom: 'reglages' })}><GearSixIcon weight="fill" size={18} /></button>
      </div>

      <div className="ligne vues">
        <div role="group" aria-label="Période">
          <button aria-pressed={vue === 'mois'} onClick={() => aller({ nom: 'budget' })}>{mois === courant ? 'Ce mois' : nomMois(mois)}</button>
          <button aria-pressed={vue === 'annee'} onClick={() => aller({ nom: 'budget', vue: 'annee' })}>L'année</button>
        </div>
        {ordi && <BoutonAjouter aller={aller} />}
      </div>

      {aucune && portee === moi.user_id && (
        <div className="vide">
          <span>Tu n'as pas encore de frais perso.</span>
          <button className="bouton" disabled={enCours} onClick={creerPerso}>Créer mes catégories perso</button>
        </div>
      )}
      {aucune && portee !== moi.user_id && portee !== 'commun' && <p className="muted">Pas encore de frais perso ici.</p>}

      {vue === 'mois' && cats.length === 0 && !aucune && (
        <div className="vide"><span>Aucun budget en {nomMois(mois).toLowerCase()} {Math.floor(mois / 12)}.</span>
          {mois !== courant && <button className="bouton" onClick={() => setMois(courant)}>Revenir à ce mois</button>}</div>
      )}

      {vue === 'annee' && !aucune && <>
        <Annees etat={etat} portee={portee} an={anneeVue} aller={aller} />
        <SectionAnnee key={`${anneeVue}-${portee}`} etat={etat} portee={portee} an={anneeVue} donnees={annuel} />
      </>}

      {vue === 'mois' && cats.length > 0 && (
        <section className="pile">
          <div className="vedette vert">
          <div className="ligne">
            <span className="etiquette-vedette">{r.reste < 0 ? 'Dépassé de' : 'Il reste'}, {nomMois(mois).toLowerCase()}</span>
            <span style={{ display: 'flex', gap: 4 }}>
              <button className="retour" aria-label="Mois précédent" onClick={() => setMois(mois - 1)}><CaretLeftIcon weight="bold" size={18} /></button>
              {mois < courant && <button className="retour" aria-label="Mois suivant" onClick={() => setMois(mois + 1)}><CaretRightIcon weight="bold" size={18} /></button>}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
            <Montant v={Math.abs(r.reste)} className="grand-chiffre" /><span className="sur">sur {euros(r.budget)}</span>
          </div>
          <div className={`barre${r.reste < 0 ? ' depasse' : ''}`}><i style={{ width: `${r.budget ? Math.min(100, (r.depense / r.budget) * 100) : 0}%` }} /></div>
          <div className="muted">
            {r.budget === 0 ? 'Fixe tes montants dans les réglages pour suivre ce budget.'
              : `${euros(r.depense)} dépensés${mois === courant ? `, encore ${joursRestants} jour${joursRestants > 1 ? 's' : ''}` : ''}`}
          </div>
          </div>

          {ordi && repartition}

          <div className="colonnes">
            {variables.length > 0 && (
              <section>
                <h2 className="h2">Dépenses du mois</h2>
                <div className="liste groupe">
                  {variables.map((c) => {
                    const d = depenseCategorie(c, etat.depenses, mois, auj, etat.reels)
                    const reste = c.montant - d
                    return (
                      <button key={c.id} className="item suivi" onClick={() => aller({ nom: 'categorie', id: c.id })}>
                        <span className="ligne">
                          <span className={`av c-${c.couleur}`}><Icone nom={c.icone} size={20} /></span>
                          <span className="nom">{c.nom}</span>
                          <span className="droite muted">
                            <span style={{ color: 'var(--h-ink)' }}>{euros(d)}</span>{c.montant > 0 && ` / ${euros(c.montant)}`}
                          </span>
                          <CaretRightIcon weight="bold" size={16} className="chevron" aria-hidden />
                        </span>
                        {c.montant > 0 && <span className={`barre c-${c.couleur}${reste < 0 ? ' depasse' : ''}`}><i style={{ width: `${Math.min(100, (d / c.montant) * 100)}%` }} /></span>}
                        <small className="muted" style={reste < 0 ? { color: 'var(--h-danger)' } : undefined}>
                          {c.montant === 0 ? 'budget à définir' : reste >= 0 ? `reste ${euros(reste)}` : `dépassé de ${euros(-reste)}`}
                        </small>
                      </button>
                    )
                  })}
                </div>
              </section>
            )}

            {fixes.length > 0 && (
              <Repli className="repli">
                <TitreRepli className="h2"><span>Charges fixes</span><span className="total">{euros(fixes.reduce((t, c) => t + budgetMensuel(c), 0))}{!ordi && <CaretRightIcon weight="bold" size={18} className="chevron" aria-hidden />}</span></TitreRepli>
                <div className="liste groupe">
                  {fixes.map((c) => {
                    const ok = prelevee(c, mois, auj)
                    const vrai = etat.reels.find((x) => x.categorie_id === c.id && moisDe(x.mois) === mois)
                    return (
                      <button key={c.id} className="item" onClick={() => aller({ nom: 'reels', id: c.id, an: Math.floor(mois / 12) })}>
                        <span className={`av c-${c.couleur}`}><Icone nom={c.icone} size={20} /></span>
                        <span className="nom">{c.nom}<br />
                          <span className="sous">
                            {c.periodicite === 'annuel' ? 'Un douzième de la somme annuelle'
                              : c.periodicite === 'trimestriel' ? 'Un tiers de la somme des 3 mois'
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
                <p className="muted" style={{ fontSize: 13 }}>Touche une charge pour saisir le vrai montant d'une facture.</p>
              </Repli>
            )}
          </div>

          {!ordi && repartition}

          {portee === 'commun' && etat.membres.length > 1 && r.budget > 0 && (
            <section>
              <h2 className="h2">Qui paye quoi</h2>
              <div className="liste groupe">
                {partsDuMois(etat.categories, etat.depenses, etat.membres.map((m) => m.user_id), mois, auj, etat.reels).map((p) => (
                  <div key={p.id} className="item">
                    <span className={`av personne c-${teinteMembre(etat, p.id)}`}>{nomMembre(etat, p.id).slice(0, 1).toUpperCase()}</span>
                    <span className="nom">{nomMembre(etat, p.id)}<br /><span className="sous">{euros(p.depense)} déjà dépensés</span></span>
                    <span className="droite">{euros(p.budget)}<br /><span className="sous">sur le mois</span></span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </section>
      )}

      {vue === 'mois' && <SectionCagnottes etat={etat} portee={portee} aller={aller} />}
    </main>
  )
}
