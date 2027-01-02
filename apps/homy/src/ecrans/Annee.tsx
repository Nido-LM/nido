import { useEffect, useId, useMemo, useState, type ReactNode } from 'react'
import { CaretRightIcon } from '@phosphor-icons/react'
import { annee, anneeAPreparer, anneesConnues, arrondi, dansPortee, euros, mois as moisDe, moisDe as moisLe, partsAnnee, prevuAnnuel, vueAnnee, type Categorie, type Depense, type ParTheme, type Portee, type Reel } from '../lib/budget'
import { chargerAnnee, type Etat } from '../lib/donnees'
import { caseTheme, couleurTeinte, couleurTheme, iconePart, parOrdre, teinte, theme } from '../themes'
import { NOMS_MOIS, nomMembre, quiPaye, teinteMembre, unite, type Ecran } from '../contexte'
import { Icone } from '../icones'
import { Montant } from '../Montant'
import { OU_DEPENSE, Recherche } from './ChoixCategorie'
import { trouve } from '../lib/recherche'
import { surLivret } from '../lib/commun'
import { Simulateur } from './Simulateur'

export type Annuel = { depenses: Depense[]; reels: Reel[] }

// Les dépenses et vrais montants d'une année, relus à chaque mise à jour du budget.
// `donnees` permet à la démo locale de fournir l'année sans Supabase.
export function useAnnuel(etat: Etat, an: number, donnees?: Annuel) {
  const [lu, setLu] = useState<Annuel & { an: number } | null>(null)
  const [erreur, setErreur] = useState('')
  useEffect(() => {
    if (donnees) return
    let actif = true
    chargerAnnee(etat.foyer.id, an).then((a) => { if (actif) { setLu({ ...a, an }); setErreur('') } })
      .catch((e) => { if (actif) setErreur((e as Error).message) })
    return () => { actif = false }
  }, [etat, an, donnees])
  // La banque est ajoutée à l'affichage, pas gardée : quand l'accès se referme, ses dépenses quittent l'écran aussitôt.
  const complet = useMemo(() => (lu?.an !== an ? null : etat.banque ? etat.banque.fusion(lu) : lu), [lu, an, etat.banque])
  return { donnees: donnees ?? complet, erreur }
}

export const calculAnnee = (etat: Etat, d: Annuel, portee: Portee, an: number) =>
  annee(vueAnnee(etat.brutes, etat.budgets, an), d.depenses, d.reels, portee, an, new Date())

// `nom`, `teinte` et `icone` : pour une catégorie du suivi des comptes, qui n'est pas un thème du budget.
type Part = { theme: string; valeur: number; nom?: string; teinte?: string; icone?: string }
type Centre = { valeur: number; texte: string }

// Une part d'anneau aux coins arrondis, de `debut` à `fin` (en % du tour). Le contour arrondi, de la couleur de la part, dessine les coins :
// le tracé est donc rentré d'autant. Les bords restent parallèles, avec le même petit espace entre toutes les parts.
function tracePart(debut: number, fin: number) {
  const [dehors, dedans, espace] = [19.4, 12.4, 0.5]
  const demi = ((fin - debut) / 100) * Math.PI, milieu = ((debut + fin) / 100) * Math.PI
  const coin = Math.min(0.4, Math.max(0.1, (demi * dedans - espace / 2) / 2)) // une part très fine a des coins plus petits
  const ouverture = (rayon: number) => Math.max(0.001, demi - (coin + espace / 2) / rayon)
  const grand = (rayon: number) => (ouverture(rayon) > Math.PI / 2 ? 1 : 0)
  const point = (rayon: number, sens: number) => {
    const a = milieu + sens * ouverture(rayon)
    return `${21 + rayon * Math.sin(a)} ${21 - rayon * Math.cos(a)}`
  }
  const [R, r] = [dehors - coin, dedans + coin]
  return { d: `M${point(R, -1)}A${R} ${R} 0 ${grand(R)} 1 ${point(R, 1)}L${point(r, 1)}A${r} ${r} 0 ${grand(r)} 0 ${point(r, -1)}Z`, strokeWidth: coin * 2 }
}

// Camembert : une part par thème. Au centre, le thème survolé ou touché, sinon `centre`.
export function Camembert({ parts, total, centre, choisi = null, survoler = () => {}, ouvrir = () => {} }: { parts: Part[]; total: number; centre: Centre; choisi?: string | null; survoler?(t: string | null): void; ouvrir?(t: string): void }) {
  let debut = 0
  const p = parts.find((x) => x.theme === choisi)
  return (
    <svg viewBox="0 0 42 42" className="camembert" onMouseLeave={() => survoler(null)} role="img" aria-label={`Répartition de ${euros(total)} par thème`}>
      {parts.map((p) => {
        const part = (p.valeur / total) * 100
        const angle = ((debut + part / 2) / 50) * Math.PI
        const ton = p.teinte ?? teinte(p.theme)
        const couleur = couleurTeinte(ton)
        const el = (
          <g key={p.theme} className={`part${p.theme === choisi ? ' choisie' : ''}`} stroke={couleur} onMouseEnter={() => survoler(p.theme)} onClick={() => { survoler(p.theme); ouvrir(p.theme) }}>{part > 99.9
            ? <circle cx="21" cy="21" r="15.9" fill="none" strokeWidth="7" />
            : <path {...tracePart(debut, debut + part)} fill={couleur} strokeLinejoin="round" />}
            {p.icone && part > 5 && <g stroke="none" style={{ color: iconePart(ton), pointerEvents: 'none' }}
              transform={`translate(${21 + 15.915 * Math.sin(angle) - 1.6} ${21 - 15.915 * Math.cos(angle) - 1.6})`}><Icone nom={p.icone} size={3.2} /></g>}
          </g>
        )
        debut += part
        return el
      })}
      <text x="21" y="20.5" textAnchor="middle" className="camembert-total">{euros(p ? p.valeur : centre.valeur)}</text>
      <text x="21" y="25" textAnchor="middle" className="camembert-sous">{p ? p.nom ?? theme(p.theme).nom : centre.texte}</text>
    </svg>
  )
}

type Detail = { c: Categorie; valeur: number; sous?: string; depenses?: Depense[]; trouvee?: boolean } // trouvee : par une de ses dépenses, qu'on montre tout de suite

// Une ligne qui se déplie sur ses dépenses ; repliée, elle en donne déjà les noms.
function Depliable({ pastille, nom, sous, valeur, note, detail, id, ouvert, basculer, ...survol }: {
  pastille: ReactNode; nom: string; sous?: ReactNode; valeur: number; note: string; detail: Detail[]
  id?: string; ouvert: boolean; basculer(): void
  className?: string; onMouseEnter?(): void; onMouseLeave?(): void
}) {
  const noms = detail.slice(0, 3).map((d) => d.c.nom).join(', ') + (detail.length > 3 ? ` et ${detail.length - 3} autre${detail.length > 4 ? 's' : ''}` : '')
  return (
    <div className="theme" id={id}>
      <button {...survol} className={`item ${survol.className ?? ''}`} aria-expanded={ouvert} onClick={basculer}>
        {pastille}
        <span className="nom">{nom}
          {!ouvert && noms !== nom && <><br /><span className="sous">{noms}</span></>}
          {sous && <><br /><span className="sous">{sous}</span></>}
        </span>
        <span className="droite">{euros(valeur)}<br /><span className="sous">{note}</span></span>
        <CaretRightIcon weight="bold" size={16} className="chevron" aria-hidden />
      </button>
      {ouvert && (
        <div className="detail">
          {detail.map((d) => {
            const ligne = <>
              <span className="av" style={caseTheme(d.c.theme)}><Icone nom={d.c.icone} size={16} /></span>
              <span className="nom">{d.c.nom}{d.sous && <><br /><span className="sous">{d.sous}</span></>}</span>
              <b>{euros(d.valeur)}</b>
            </>
            if (!d.depenses) return <div key={d.c.id}>{ligne}</div>
            return (
              <details key={`${d.c.id}${d.trouvee ? '-trouvee' : ''}`} open={d.trouvee}>
                <summary>{ligne}<CaretRightIcon weight="bold" size={14} className="chevron" aria-hidden /></summary>
                {d.depenses.length === 0 ? <p className="sous">Rien de saisi pour l'instant. Chaque dépense ajoutée dans « {d.c.nom} » s'affichera ici.</p> : (
                  <ul>
                    {d.depenses.map((x) => (
                      <li key={x.id}><span className="sous">{new Date(x.le + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</span>
                        <span className="nom">{x.note || 'Sans note'}</span><span>{euros(x.montant)}</span></li>
                    ))}
                  </ul>
                )}
              </details>
            )
          })}
        </div>
      )}
    </div>
  )
}

// Le camembert et ses thèmes, pour l'année (prévu) comme pour un mois (dépensé).
export function Repartition({ titre, parts, total, centre }: { titre: string; total: number; centre: Centre
  parts: (Part & { sous?: ReactNode; detail: Detail[] })[] }) {
  const [choisi, setChoisi] = useState<string | null>(null)
  const [ouvert, setOuvert] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const cherche = q.trim()
  const vus = parts.flatMap((t) => {
    if (trouve(q, theme(t.theme).nom)) return [t]
    const detail = t.detail.flatMap((d) => {
      if (trouve(q, d.c.nom)) return [d]
      const depenses = d.depenses?.filter((x) => trouve(q, x.note ?? '', x.montant.toFixed(2).replace('.', ',')))
      return depenses?.length ? [{ ...d, depenses, trouvee: true }] : []
    })
    return detail.length ? [{ ...t, detail }] : []
  })
  const prefixe = useId()
  useEffect(() => { if (ouvert) document.getElementById(prefixe + ouvert)?.scrollIntoView({ block: 'nearest' }) }, [ouvert, prefixe])
  return (
    <div className="annuel">
      <div className="vedette">
        <span>{titre}</span>
        <Montant v={total} className="grand-chiffre" />
        <Camembert parts={parts} total={total} centre={centre} choisi={choisi} survoler={setChoisi} ouvrir={setOuvert} />
      </div>
      <div className="pile">
      <Recherche q={q} chercher={setQ} quoi={OU_DEPENSE} />
      {!vus.length && <p className="muted">Aucune catégorie ni dépense « {cherche} ».</p>}
      <div className="groupe">
        {vus.map((t) => (
          <Depliable key={t.theme} id={prefixe + t.theme} ouvert={!!cherche || ouvert === t.theme} basculer={() => setOuvert(ouvert === t.theme ? null : t.theme)} className={choisi === t.theme ? 'survol' : ''} onMouseEnter={() => setChoisi(t.theme)} onMouseLeave={() => setChoisi(null)}
            pastille={<span className="av pastille" style={{ background: couleurTheme(t.theme) }} />} nom={theme(t.theme).nom} sous={t.sous}
            valeur={t.valeur} note={`${Math.round((t.valeur / total) * 100)} %`} detail={t.detail} />
        ))}
      </div>
      </div>
    </div>
  )
}

export const RepartitionMois = ({ themes, titre }: { themes: ParTheme[]; titre: string }) => {
  const total = arrondi(themes.reduce((s, t) => s + t.reel, 0))
  return <Repartition titre={titre} total={total} centre={{ valeur: total, texte: 'au total' }}
    parts={parOrdre(themes).map((t) => ({ theme: t.theme, valeur: t.reel, detail: t.lignes.map((l) => ({ c: l.c, valeur: l.reel })).sort((a, b) => b.valeur - a.valeur) }))} />
}

const ecartAvec = (n: number, an: number) => (n === 0 ? `Comme en ${an}` : `${euros(Math.abs(n))} de ${n > 0 ? 'plus' : 'moins'} qu'en ${an}`)

// Toutes les années côte à côte, avec leur total : on compare d'un coup d'œil, on touche pour ouvrir.
export function Annees({ etat, portee, an, aller }: { etat: Etat; portee: Portee; an: number; aller(e: Ecran): void }) {
  const courante = new Date().getFullYear()
  const annees = anneesConnues(etat.brutes, etat.budgets, courante)
  const total = (a: number) => arrondi(vueAnnee(etat.brutes, etat.budgets, a)
    .filter((c) => !c.archivee && dansPortee(c, portee)).reduce((s, c) => s + prevuAnnuel(c, a), 0))
  const suivante = anneeAPreparer(new Date())
  return (
    <div className="annees" role="group" aria-label="Année">
      {!annees.includes(suivante) && (
        <button onClick={() => aller({ nom: 'revision', an: suivante })}><b>{suivante}</b><span>À préparer</span></button>
      )}
      {annees.map((a) => (
        <button key={a} aria-pressed={a === an} onClick={() => aller({ nom: 'budget', vue: 'annee', an: a })}><b>{a}</b><span>{euros(total(a))}</span></button>
      ))}
    </div>
  )
}

// Le budget d'une année : répartition par thème, comparaison avec l'année d'avant, qui paye quoi, réel mois par mois.
export function SectionAnnee({ etat, portee, an, donnees, aller }: { etat: Etat; portee: Portee; an: number; donnees?: Annuel; aller(e: Ecran): void }) {
  const auj = new Date()
  const { donnees: annuel, erreur } = useAnnuel(etat, an, donnees)
  const [membre, setMembre] = useState<string | null>(null)

  if (erreur && !annuel) return <p className="erreur">{erreur}</p>
  if (!annuel) return <p className="muted">Chargement de l'année…</p>
  const aVenir = an > auj.getFullYear()
  const a = calculAnnee(etat, annuel, portee, an)
  const avant = calculAnnee(etat, { depenses: [], reels: [] }, portee, an - 1)
  const themes = parOrdre(a.themes.filter((t) => t.prevu > 0))
  const max = Math.max(a.lisse, ...a.mensuel.map((x) => x.reel), 1)
  const membres = portee === 'commun' && etat.membres.length > 1 ? partsAnnee(themes, etat.membres.map((m) => m.user_id)) : []
  const cagnottes = vueAnnee(etat.brutes, etat.budgets, an).filter((c) => !c.archivee && c.genre === 'cagnotte' && dansPortee(c, portee))
  const livret = portee === 'commun' ? etat.banque?.livret : undefined
  const mis = (livret?.mouvements ?? []).filter((o) => Math.floor(moisLe(o.date) / 12) === an).reduce((s, o) => s + o.montant, 0) / 100
  const depenses = (n: number) => (aVenir ? '' : `${euros(n)} dépensés`)

  return (
    <section className="pile">
      {a.prevu === 0 ? (
        <>
        <h2 className="h2">Ce qu'on prévoit en {an}</h2>
        <p className="muted">{an < auj.getFullYear() ? `Aucun budget en ${an}.` : "Fixe les montants de tes catégories pour voir la répartition de l'année."}</p>
        </>
      ) : (
        <>
          {avant.prevu > 0 && <p className="comparaison">{ecartAvec(arrondi(a.prevu - avant.prevu), an - 1)}{a.prevu !== avant.prevu && <span className="muted"> ({euros(avant.prevu)} en {an - 1})</span>}</p>}
          <Repartition titre={aVenir ? `Estimé pour ${an}` : `Prévu en ${an}`} total={a.prevu} centre={{ valeur: a.lisse, texte: 'par mois' }}
            parts={themes.map((t) => {
              const n = avant.prevu > 0 ? arrondi(t.prevu - (avant.themes.find((x) => x.theme === t.theme)?.prevu ?? 0)) : 0
              return { theme: t.theme, valeur: t.prevu,
                sous: [depenses(t.reel), n !== 0 && ecartAvec(n, an - 1)].filter(Boolean).join(', '),
                detail: t.lignes.filter((l) => l.prevu > 0 || l.reel > 0).sort((x, y) => y.prevu - x.prevu).map((l) => ({ c: l.c, valeur: l.prevu,
                  ...(l.c.genre === 'variable' && !aVenir && { depenses: annuel.depenses.filter((d) => d.categorie_id === l.c.id && Math.floor(moisLe(d.le) / 12) === an).sort((x, y) => y.le.localeCompare(x.le)) }),
                  sous: [`${euros(l.c.montant)} ${unite(l.c)}`, l.c.archivee_le && Math.floor(moisLe(l.c.archivee_le) / 12) === an && moisLe(l.c.archivee_le) % 12 < 11 && `supprimée, comptée jusqu'en ${NOMS_MOIS[moisLe(l.c.archivee_le) % 12].toLowerCase()}`, depenses(l.reel), l.c.parts && quiPaye(etat, l.c.parts)].filter(Boolean).join(', ') })) }
            })} />
        </>
      )}

      {portee === 'commun' && etat.banque && !aVenir && a.themes.some((t) => t.reel > 0) && (
        <div className="fiche">
          <span>Le budget {an} peut reprendre ce qui a vraiment été dépensé sur le compte commun. Tu vérifies avant d'enregistrer.</span>
          <button className="bouton" onClick={() => aller({ nom: 'ajuster', an })}>Mettre à jour le budget {an}</button>
        </div>
      )}

      {membres.length > 0 && a.prevu > 0 && (
        <div className="pile">
          <h2 className="h2">Qui paye quoi en {an}</h2>
          <div className="groupe">
            {membres.map((p) => (
              <Depliable key={p.id} ouvert={membre === p.id} basculer={() => setMembre(membre === p.id ? null : p.id)} pastille={<span className={`av personne c-${teinteMembre(etat, p.id)}`}>{nomMembre(etat, p.id).slice(0, 1).toUpperCase()}</span>} nom={nomMembre(etat, p.id)}
                sous={depenses(p.reel)} valeur={p.prevu} note={`${euros(p.prevu / 12)} / mois`}
                detail={p.lignes.map((l) => ({ c: l.c, valeur: l.prevu, sous: l.part === 1 ? 'Paye tout' : `${String(arrondi(l.part * 100)).replace('.', ',')} % de la dépense` }))} />
            ))}
          </div>
          <Simulateur etat={etat} themes={themes} />
        </div>
      )}

      {a.prevu > 0 && !aVenir && (
        <>
          <h2 className="h2 ligne"><span>Budget par mois</span><b>{euros(a.lisse)}</b></h2>
          <div className="graphe" role="img" aria-label={`Dépensé chaque mois, comparé au budget de ${euros(a.lisse)}`}>
            <span className="ligne-lisse" style={{ bottom: `calc(20px + ${(a.lisse / max) * 140}px)` }} />
            {a.mensuel.map((x) => (
              <div key={x.m} className="colonne" title={`${NOMS_MOIS[x.m % 12]} : ${x.futur ? 'à venir' : euros(x.reel)}`}>
                <span className={x.futur ? 'baton futur' : `baton${x.reel > a.lisse ? ' depasse' : ''}`}
                  style={{ height: `${((x.futur ? a.lisse : x.reel) / max) * 100}%` }} />
                <small className={x.m === moisDe(auj) ? 'courant' : undefined}>{NOMS_MOIS[x.m % 12].slice(0, 1)}</small>
              </div>
            ))}
          </div>
          <div className="muted note">Barres : ce que vous avez dépensé chaque mois. Pointillés : le budget.</div>
        </>
      )}

      {cagnottes.length > 0 && !aVenir && (
        <div className="pile">
          <h2 className="h2">Versé dans les cagnottes en {an}</h2>
          <div className="groupe">
            {livret && cagnottes.some(surLivret) && (
              <div className="item">
                <span className="av" style={caseTheme('epargne')}><Icone nom="pig-money" size={20} /></span>
                <span className="nom">{livret.nom}<br /><span className="sous">{cagnottes.filter(surLivret).map((c) => c.nom).join(' et ')}</span></span>
                <span className="droite">{mis < 0 ? '−' : ''}{euros(Math.abs(mis))}</span>
              </div>
            )}
            {cagnottes.filter((c) => !(livret && surLivret(c))).map((c) => (
              <div key={c.id} className="item">
                <span className="av" style={caseTheme(c.theme)}><Icone nom={c.icone} size={20} /></span>
                <span className="nom">{c.nom}{c.montant > 0 && <><br /><span className="sous">Objectif {euros(c.montant)}</span></>}</span>
                <span className="droite">{euros(annuel.depenses.filter((d) => d.categorie_id === c.id && Math.floor(moisLe(d.le) / 12) === an).reduce((s, d) => s + d.montant, 0))}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
