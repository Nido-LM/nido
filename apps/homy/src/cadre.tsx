import { useSyncExternalStore, type ReactNode } from 'react'
import { BasketIcon, BroomIcon, ChefHatIcon, CouchIcon, ForkKnifeIcon, GearSixIcon, HammerIcon, HouseIcon, PlusIcon, WalletIcon, WashingMachineIcon, type Icon } from '@phosphor-icons/react'
import type { Ecran } from './contexte'

// Les rubriques de la maison qui arrivent une à une ; le budget est la première.
export const BIENTOT = [
  { nom: 'Courses', Icone: BasketIcon },
  { nom: 'Repas', Icone: ForkKnifeIcon },
  { nom: 'Recettes', Icone: ChefHatIcon },
  { nom: 'Lessives', Icone: WashingMachineIcon },
  { nom: 'Ménage', Icone: BroomIcon },
  { nom: 'Travaux', Icone: HammerIcon },
  { nom: 'Rangement', Icone: CouchIcon },
]

// Tablette et ordinateur : tableau de bord et menu à gauche. En dessous : l'appli de téléphone (même seuil que homy.css).
const large = window.matchMedia('(min-width: 720px)')
const suivre = (f: () => void) => { large.addEventListener('change', f); return () => large.removeEventListener('change', f) }
export const useOrdi = () => useSyncExternalStore(suivre, () => large.matches)

export function BoutonAjouter({ aller }: { aller(e: Ecran): void }) {
  return <button className="bouton ajouter" onClick={() => aller({ nom: 'saisie' })}><PlusIcon weight="bold" size={18} aria-hidden />Ajouter une dépense</button>
}

export function BoutonReglages({ aller }: { aller(e: Ecran): void }) {
  return <button className="retour" aria-label="Réglages" onClick={() => aller({ nom: 'reglages' })}><GearSixIcon weight="fill" size={18} /></button>
}

export function Cadre({ ecran, aller, children }: { ecran: Ecran; aller(e: Ecran): void; children: ReactNode }) {
  const ordi = useOrdi()
  const ici = ecran.nom === 'maison' ? 'maison' : ['reglages', 'groupe', 'editer', 'apparences'].includes(ecran.nom) ? 'reglages' : 'budget'
  const lien = (nom: 'maison' | 'budget' | 'reglages', titre: string, Icone: Icon) => (
    <button title={titre} aria-label={titre} aria-current={ici === nom ? 'page' : undefined} onClick={() => aller({ nom })}>
      <Icone weight="fill" size={20} aria-hidden /><span>{titre}</span>
    </button>
  )
  if (ordi) return (
    <div className="cadre">
      <nav className="menu" aria-label="Rubriques de la maison">
        <strong className="marque">Homy</strong>
        {lien('maison', 'Tableau de bord', HouseIcon)}
        {lien('budget', 'Budget', WalletIcon)}
        <small>Bientôt</small>
        {BIENTOT.map(({ nom, Icone }) => (
          <span key={nom} className="bientot" title={`${nom}, bientôt`}><Icone weight="fill" size={20} aria-hidden /><span>{nom}</span></span>
        ))}
        <span className="ressort" />
        {lien('reglages', 'Réglages', GearSixIcon)}
      </nav>
      <div className="contenu">{children}</div>
    </div>
  )
  return (
    <>
      {children}
      {!['saisie', 'revision', 'ajuster'].includes(ecran.nom) && (
        <nav className="nav" aria-label="Navigation">
          <button aria-label="Accueil de Homy" aria-current={ici === 'maison' ? 'page' : undefined} onClick={() => aller({ nom: 'maison' })}><HouseIcon weight="fill" size={22} /></button>
          <button className="plus" aria-label="Ajouter une dépense" onClick={() => aller({ nom: 'saisie' })}><PlusIcon weight="bold" size={24} /></button>
        </nav>
      )}
    </>
  )
}
