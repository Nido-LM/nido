import { useEffect, useState, type ReactNode } from 'react'
import { IconChevronRight } from '@tabler/icons-react'
import { annee, anneeAPreparer, anneesConnues, arrondi, dansPortee, euros, mois as moisDe, moisDe as moisLe, partsAnnee, prevuAnnuel, vueAnnee, type Categorie, type Depense, type ParTheme, type Portee, type Reel } from '../lib/budget'
import { chargerAnnee, type Etat } from '../lib/donnees'
import { theme } from '../themes'
import { NOMS_MOIS, nomMembre, quiPaye, unite, type Ecran } from '../contexte'
import { Icone } from '../icones'
import { Montant } from '../Montant'

// Nuances de vert, de la plus foncée (plus grosse part) à la plus claire.
export const vert = (i: number) => `var(--vert-${(i % 7) + 1})`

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
  return { donnees: donnees ?? (lu?.an === an ? lu : null), erreur }
}

export const calculAnnee = (etat: Etat, d: Annuel, portee: Portee, an: number) =>
  annee(vueAnnee(etat.brutes, etat.budgets, an, new Date().getFullYear()), d.depenses, d.reels, portee, an, new Date())

type Part = { theme: string; valeur: number }
type Centre = { valeur: number; texte: string }

// Camembert : une part par thème. Au centre, le thème survolé ou touché, sinon `centre`.
export function Camembert({ parts, total, centre, choisi = null, survoler = () => {} }: { parts: Part[]; total: number; centre: Centre; choisi?: string | null; survoler?(t: string | null): void }) {
  let debut = 0
  const p = parts.find((x) => x.theme === choisi)
  return (
    <svg viewBox="0 0 42 42" className="camembert" onMouseLeave={() => survoler(null)} role="img" aria-label={`Répartition de ${euros(total)} par thème`}>
      {parts.map((p, i) => {
        const part = (p.valeur / total) * 100
        // Un petit espace entre les parts ; circonférence de 100 grâce au rayon 15,915.
        const trait = Math.max(part - 0.6, 0.1)
        const el = (
          <circle key={p.theme} cx="21" cy="21" r="15.915" fill="none" className={`part${p.theme === choisi ? ' choisie' : ''}`}
            stroke={vert(i)} strokeWidth="7" strokeDasharray={`${trait} ${100 - trait}`} strokeDashoffset={25 - debut}
            onMouseEnter={() => survoler(p.theme)} onClick={() => survoler(p.theme === choisi ? null : p.theme)} />
        )
        debut += part
        return el
      })}
      <text x="21" y="20.5" textAnchor="middle" className="camembert-total">{euros(p ? p.valeur : centre.valeur)}</text>
      <text x="21" y="25" textAnchor="middle" className="camembert-sous">{p ? theme(p.theme).nom : centre.texte}</text>
    </svg>
  )
}

type Detail = { c: Categorie; valeur: number; sous?: string }

// Une ligne qui se déplie sur ses dépenses ; repliée, elle en donne déjà les noms.
function Depliable({ pastille, nom, sous, valeur, note, detail, ...survol }: {
  pastille: ReactNode; nom: string; sous?: ReactNode; valeur: number; note: string; detail: Detail[]
  className?: string; onMouseEnter?(): void; onMouseLeave?(): void
}) {
  const [ouvert, setOuvert] = useState(false)
  const noms = detail.slice(0, 3).map((d) => d.c.nom).join(', ') + (detail.length > 3 ? ` et ${detail.length - 3} autre${detail.length > 4 ? 's' : ''}` : '')
  return (
    <div className="theme">
      <button {...survol} className={`item ${survol.className ?? ''}`} aria-expanded={ouvert} onClick={() => setOuvert(!ouvert)}>
        {pastille}
        <span className="nom">{nom}
          {!ouvert && noms !== nom && <><br /><span className="sous">{noms}</span></>}
          {sous && <><br /><span className="sous">{sous}</span></>}
        </span>
        <span className="droite">{euros(valeur)}<br /><span className="sous">{note}</span></span>
        <IconChevronRight size={16} className="chevron" aria-hidden />
      </button>
      {ouvert && (
        <div className="detail">
          {detail.map((d) => (
            <div key={d.c.id}>
              <Icone nom={d.c.icone} size={15} />
              <span className="nom">{d.c.nom}{d.sous && <><br /><span className="sous">{d.sous}</span></>}</span>
              <b>{euros(d.valeur)}</b>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// Le camembert et ses thèmes, pour l'année (prévu) comme pour un mois (dépensé).
export function Repartition({ titre, parts, total, centre }: { titre: string; total: number; centre: Centre
  parts: (Part & { sous?: ReactNode; detail: Detail[] })[] }) {
  const [choisi, setChoisi] = useState<string | null>(null)
  return (
    <div className="annuel">
      <div className="vedette pale">
        <span className="etiquette-vedette">{titre}</span>
        <Montant v={total} className="grand-chiffre" />
        <Camembert parts={parts} total={total} centre={centre} choisi={choisi} survoler={setChoisi} />
      </div>
      <div className="liste groupe">
        {parts.map((t, i) => (
          <Depliable key={t.theme} className={choisi === t.theme ? 'survol' : ''} onMouseEnter={() => setChoisi(t.theme)} onMouseLeave={() => setChoisi(null)}
            pastille={<span className="av pastille" style={{ background: vert(i) }} />} nom={theme(t.theme).nom} sous={t.sous}
            valeur={t.valeur} note={`${Math.round((t.valeur / total) * 100)} %`} detail={t.detail} />
        ))}
      </div>
    </div>
  )
}

export const RepartitionMois = ({ themes, titre }: { themes: ParTheme[]; titre: string }) => {
  const total = arrondi(themes.reduce((s, t) => s + t.reel, 0))
  return <Repartition titre={titre} total={total} centre={{ valeur: total, texte: 'au total' }}
    parts={themes.map((t) => ({ theme: t.theme, valeur: t.reel, detail: t.lignes.map((l) => ({ c: l.c, valeur: l.reel })).sort((a, b) => b.valeur - a.valeur) }))} />
}

const ecartAvec = (n: number, an: number) => (n === 0 ? `Comme en ${an}` : `${euros(Math.abs(n))} de ${n > 0 ? 'plus' : 'moins'} qu'en ${an}`)

// Toutes les années côte à côte, avec leur total : on compare d'un coup d'œil, on touche pour ouvrir.
export function Annees({ etat, portee, an, aller }: { etat: Etat; portee: Portee; an: number; aller(e: Ecran): void }) {
  const courante = new Date().getFullYear()
  const annees = anneesConnues(etat.brutes, etat.budgets, courante)
  const total = (a: number) => arrondi(vueAnnee(etat.brutes, etat.budgets, a, courante)
    .filter((c) => !c.archivee && dansPortee(c, portee)).reduce((s, c) => s + prevuAnnuel(c), 0))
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
export function SectionAnnee({ etat, portee, an, donnees }: { etat: Etat; portee: Portee; an: number; donnees?: Annuel }) {
  const auj = new Date()
  const { donnees: annuel, erreur } = useAnnuel(etat, an, donnees)

  if (erreur && !annuel) return <p className="erreur">{erreur}</p>
  if (!annuel) return <p className="muted">Chargement de l'année…</p>
  const aVenir = an > auj.getFullYear()
  const a = calculAnnee(etat, annuel, portee, an)
  const avant = calculAnnee(etat, { depenses: [], reels: [] }, portee, an - 1)
  const themes = a.themes.filter((t) => t.prevu > 0)
  const max = Math.max(a.lisse, ...a.mensuel.map((x) => x.reel), 1)
  const ecart = a.reelADate - a.prevuADate
  const membres = portee === 'commun' && etat.membres.length > 1 ? partsAnnee(themes, etat.membres.map((m) => m.user_id)) : []
  const cagnottes = vueAnnee(etat.brutes, etat.budgets, an, auj.getFullYear()).filter((c) => !c.archivee && c.genre === 'cagnotte' && dansPortee(c, portee))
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
                  sous: [`${euros(l.c.montant)} ${unite(l.c)}`, depenses(l.reel), l.c.parts && quiPaye(etat, l.c.parts)].filter(Boolean).join(', ') })) }
            })} />
        </>
      )}

      {membres.length > 0 && a.prevu > 0 && (
        <div>
          <h2 className="h2 espace">Qui paye quoi en {an}</h2>
          <div className="liste groupe">
            {membres.map((p) => (
              <Depliable key={p.id} pastille={<span className="av">{nomMembre(etat, p.id).slice(0, 1).toUpperCase()}</span>} nom={nomMembre(etat, p.id)}
                sous={depenses(p.reel)} valeur={p.prevu} note={`${euros(p.prevu / 12)} / mois`}
                detail={p.lignes.map((l) => ({ c: l.c, valeur: l.prevu, sous: l.part === 1 ? 'Paye tout' : `${String(arrondi(l.part * 100)).replace('.', ',')} % de la dépense` }))} />
            ))}
          </div>
        </div>
      )}

      {a.prevu > 0 && !aVenir && (
        <>
          <div className="vide bilan">
            <div className="ligne"><span className="muted">Lissé sur l'année</span><span>{euros(a.lisse)} / mois</span></div>
            <div className="ligne"><span className="muted">Réel à ce jour</span><span>{euros(a.reelADate)}</span></div>
            <div className="ligne"><span className="muted">Prévu à ce jour</span><span>{euros(a.prevuADate)}</span></div>
            <div className="ligne" style={{ color: ecart > 0 ? 'var(--h-danger)' : undefined }}>
              <span>{ecart > 0 ? 'Au-dessus du prévu' : 'Sous le prévu'}</span><span>{euros(Math.abs(ecart))}</span>
            </div>
          </div>
          <div className="graphe" role="img" aria-label={`Réel par mois comparé au prévu lissé de ${euros(a.lisse)}`}>
            <span className="ligne-lisse" style={{ bottom: `calc(20px + ${(a.lisse / max) * 140}px)` }} />
            {a.mensuel.map((x) => (
              <div key={x.m} className="colonne" title={`${NOMS_MOIS[x.m % 12]} : ${x.futur ? 'à venir' : euros(x.reel)}`}>
                <span className={x.futur ? 'baton futur' : `baton${x.reel > a.lisse ? ' depasse' : ''}`}
                  style={{ height: `${((x.futur ? a.lisse : x.reel) / max) * 100}%` }} />
                <small className={x.m === moisDe(auj) ? 'courant' : undefined}>{NOMS_MOIS[x.m % 12].slice(0, 1)}</small>
              </div>
            ))}
          </div>
          <div className="muted" style={{ fontSize: 13 }}>Barres : réel de chaque mois. Pointillés : prévu lissé ({euros(a.lisse)}).</div>
        </>
      )}

      {cagnottes.length > 0 && !aVenir && (
        <div>
          <h2 className="h2 espace">Versé dans les cagnottes en {an}</h2>
          <div className="liste groupe">
            {cagnottes.map((c) => (
              <div key={c.id} className="item">
                <span className="av"><Icone nom={c.icone} size={15} /></span>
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
