import { useEffect, useState } from 'react'
import { IconArrowLeft, IconChevronRight, IconHistory } from '@tabler/icons-react'
import { anneesConnues, arrondi, euros, historique, type Categorie, type Depense, type Portee, type Reel } from '../lib/budget'
import { chargerAnnee } from '../lib/donnees'
import { Icone } from '../icones'
import { Montant } from '../Montant'
import { quiPaye, unite, type Ctx, type Ecran } from '../contexte'

type Annuel = { depenses: Depense[]; reels: Reel[] }

export function LienHistorique({ aller }: { aller(e: Ecran): void }) {
  return (
    <button className="item" onClick={() => aller({ nom: 'historique' })}>
      <span className="rond"><IconHistory size={16} /></span>
      <span className="nom">Historique des budgets<br /><span className="sous">Prévu et dépensé, année par année</span></span>
      <IconChevronRight size={18} className="chevron" aria-hidden />
    </button>
  )
}

// Les budgets de chaque année tels qu'ils étaient, avec ce qui a été dépensé. En lecture seule.
export function Historique({ etat, portee, setPortee, aller, donnees }: Ctx & { donnees?: Annuel }) {
  const auj = new Date()
  const courante = auj.getFullYear()
  const annees = anneesConnues(etat.brutes, etat.budgets, courante)
  const [an, setAn] = useState(annees.includes(courante - 1) ? courante - 1 : courante)
  const [lu, setLu] = useState<{ an: number } & Annuel | null>(null)
  const [erreur, setErreur] = useState('')

  useEffect(() => {
    if (donnees) return
    let actif = true
    setErreur('')
    chargerAnnee(etat.foyer.id, an).then((a) => actif && setLu({ an, ...a })).catch((e) => actif && setErreur((e as Error).message))
    return () => { actif = false }
  }, [etat, an, donnees])

  const annuel = donnees ?? (lu?.an === an ? lu : null)
  const aVenir = an > courante
  const h = annuel && historique(etat.brutes, etat.budgets, annuel.depenses, annuel.reels, portee, an, auj)
  const evolution = h && h.avant !== null ? arrondi(h.prevu - h.avant) : null

  const ligne = (c: Categorie, prevu: number, reel: number) => (
    <div key={c.id} className="item">
      <span className="av"><Icone nom={c.icone} size={15} /></span>
      <span className="nom">{c.nom}{c.archivee && ' (archivée)'}<br />
        <span className="sous">{c.montant ? `${euros(c.montant)} ${unite(c)}` : 'Pas de montant'}{c.parts && <><br />{quiPaye(etat, c.parts)}</>}</span>
      </span>
      <span className="droite">
        {c.genre === 'cagnotte' ? <>{euros(reel)}<br /><span className="sous">versés</span></>
          : <>{euros(prevu)}<br />{!aVenir && <span className="sous" style={prevu > 0 && reel > prevu ? { color: 'var(--h-danger)' } : undefined}>{euros(reel)} dépensés</span>}</>}
      </span>
    </div>
  )

  return (
    <main className="page etroite">
      <div className="ligne">
        <button className="retour" aria-label="Retour au budget" onClick={() => aller({ nom: 'budget' })}><IconArrowLeft size={18} /></button>
        <span className="muted">Budget</span>
        <span style={{ width: 40 }} />
      </div>
      <h1 className="titre">Historique</h1>
      <div className="pills segment" role="group" aria-label="Budget affiché">
        {[{ user_id: 'commun' as Portee, nom: 'Commun' }, ...etat.membres].map((m) => (
          <button key={m.user_id} className="pill" aria-pressed={portee === m.user_id} onClick={() => setPortee(m.user_id)}>{m.nom}</button>
        ))}
      </div>
      <div className="pills" role="group" aria-label="Année">
        {annees.map((a) => <button key={a} className="pill" aria-pressed={a === an} onClick={() => setAn(a)}>{a}</button>)}
      </div>

      {erreur && <p className="erreur" role="alert">{erreur}</p>}
      {!h && !erreur && <p className="muted">Chargement de {an}…</p>}
      {h && h.lignes.length === 0 && <p className="muted">Aucun budget en {an}.</p>}
      {h && h.lignes.length > 0 && (
        <>
          <div className="vedette pale">
            <span className="etiquette-vedette">{aVenir ? `Préparé pour ${an}` : `Prévu en ${an}`}</span>
            <Montant v={h.prevu} className="grand-chiffre" />
            <div className="muted">
              {!aVenir && <>{euros(h.reel)} dépensés{an === courante && ' à ce jour'}</>}
              {evolution !== null && <>{!aVenir && <br />}{evolution === 0 ? `Même budget qu'en ${an - 1}` : `${euros(Math.abs(evolution))} de ${evolution > 0 ? 'plus' : 'moins'} qu'en ${an - 1}`}</>}
            </div>
          </div>
          <div className="liste groupe">{h.lignes.map((l) => ligne(l.c, l.prevu, l.reel))}</div>
          <p className="muted" style={{ fontSize: 13 }}>Les charges fixes sans vraie facture sont comptées à leur montant prévu. Les cagnottes ne sont pas dans le total.</p>
        </>
      )}
    </main>
  )
}
