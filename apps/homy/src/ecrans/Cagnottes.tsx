import { dansPortee, euros, type Portee } from '../lib/budget'
import type { Etat } from '../lib/donnees'
import { Icone } from '../icones'
import { caseTheme } from '../themes'
import type { Ecran } from '../contexte'
import { surLivret } from '../lib/commun'

// Épargne et projets : chaque versement (saisi comme une dépense) remplit la cagnotte vers son objectif.
export function SectionCagnottes({ etat, portee, aller }: { etat: Etat; portee: Portee; aller(e: Ecran): void }) {
  const toutes = etat.categories.filter((c) => c.genre === 'cagnotte' && !c.archivee && dansPortee(c, portee))
  if (toutes.length === 0) return null
  const livret = portee === 'commun' ? etat.banque?.livret : undefined
  const ensemble = toutes.filter(surLivret)
  const l = livret ? toutes.filter((c) => !surLivret(c)) : toutes
  const objectif = ensemble.reduce((s, c) => s + c.montant, 0)
  return (
    <section className="pile">
      <h2 className="h2">Cagnottes</h2>
      {!livret && portee === 'commun' && etat.banque && ensemble.length > 0 && <p className="sous note">Partage ton livret Bourso+ avec Homy dans Nido Banque, et son vrai solde s'affichera ici.</p>}
      <div className="grille-cartes">
        {livret && ensemble.length > 0 && (
          // Un seul compte pour les vacances et le fonds d'urgence : le vrai solde, face à la somme des objectifs.
          <div className="carte">
            <span className="av" style={caseTheme('epargne')}><Icone nom="pig-money" size={20} /></span>
            <span className="nom">{livret.nom}</span>
            <span className="montant">{livret.solde ? euros(livret.solde.montant / 100) : 'Solde inconnu'}{objectif > 0 && <small> / {euros(objectif)}</small>}</span>
            {livret.solde && objectif > 0 && <span className="barre"><i style={{ width: `${Math.max(0, Math.min(100, livret.solde.montant / objectif))}%` }} /></span>}
            {ensemble.map((c) => <span key={c.id} className="ligne sous"><span>{c.nom}</span><span>{c.montant > 0 ? `objectif ${euros(c.montant)}` : 'pas d’objectif'}</span></span>)}
          </div>
        )}
        {l.map((c) => {
          const verse = etat.cagnottes[c.id] ?? 0
          return (
            <button key={c.id} className="carte" onClick={() => aller({ nom: 'saisie', categorie: c.id })}>
              <span className="av" style={caseTheme(c.theme)}><Icone nom={c.icone} size={20} /></span>
              <span className="nom">{c.nom}</span>
              <span className="montant">{euros(verse)}{c.montant > 0 && <small> / {euros(c.montant)}</small>}</span>
              {c.montant > 0 && <span className="barre"><i style={{ width: `${Math.min(100, (verse / c.montant) * 100)}%` }} /></span>}
              <span className="sous">Ajouter un versement</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
