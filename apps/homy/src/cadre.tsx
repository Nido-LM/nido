import { useSyncExternalStore, type ReactNode } from 'react'
import { IconBasket, IconBook2, IconBucketDroplet, IconHammer, IconHome, IconLayoutDashboard, IconPlus, IconSettings, IconSofa, IconToolsKitchen2, IconWallet, IconWashMachine } from '@tabler/icons-react'
import type { Ecran } from './contexte'

// Les rubriques de la maison qui arrivent une à une ; le budget est la première.
export const BIENTOT = [
  { nom: 'Courses', Icone: IconBasket },
  { nom: 'Repas', Icone: IconToolsKitchen2 },
  { nom: 'Recettes', Icone: IconBook2 },
  { nom: 'Lessives', Icone: IconWashMachine },
  { nom: 'Ménage', Icone: IconBucketDroplet },
  { nom: 'Travaux', Icone: IconHammer },
  { nom: 'Rangement', Icone: IconSofa },
]

// Tablette et ordinateur : tableau de bord et menu à gauche. En dessous : l'appli de téléphone (même seuil que homy.css).
const large = window.matchMedia('(min-width: 720px)')
const suivre = (f: () => void) => { large.addEventListener('change', f); return () => large.removeEventListener('change', f) }
export const useOrdi = () => useSyncExternalStore(suivre, () => large.matches)

export function BoutonAjouter({ aller }: { aller(e: Ecran): void }) {
  return <button className="bouton ajouter" onClick={() => aller({ nom: 'saisie' })}><IconPlus size={18} aria-hidden />Ajouter une dépense</button>
}

export function Cadre({ ecran, aller, children }: { ecran: Ecran; aller(e: Ecran): void; children: ReactNode }) {
  const ordi = useOrdi()
  const ici = ecran.nom === 'maison' ? 'maison' : ['reglages', 'groupe', 'editer'].includes(ecran.nom) ? 'reglages' : 'budget'
  const lien = (nom: 'maison' | 'budget' | 'reglages', titre: string, Icone: typeof IconHome) => (
    <button title={titre} aria-label={titre} aria-current={ici === nom ? 'page' : undefined} onClick={() => aller({ nom })}>
      <Icone size={20} stroke={1.7} aria-hidden /><span>{titre}</span>
    </button>
  )
  if (ordi) return (
    <div className="cadre">
      <nav className="menu" aria-label="Rubriques de la maison">
        <strong className="marque">Homy</strong>
        {lien('maison', 'Tableau de bord', IconLayoutDashboard)}
        {lien('budget', 'Budget', IconWallet)}
        <small>Bientôt</small>
        {BIENTOT.map(({ nom, Icone }) => (
          <span key={nom} className="bientot" title={`${nom}, bientôt`}><Icone size={20} stroke={1.7} aria-hidden /><span>{nom}</span></span>
        ))}
        <span className="ressort" />
        {lien('reglages', 'Réglages', IconSettings)}
      </nav>
      <div className="contenu">{children}</div>
    </div>
  )
  return (
    <>
      {children}
      {!['saisie', 'revision'].includes(ecran.nom) && (
        <nav className="nav" aria-label="Navigation">
          <button aria-label="Accueil de Homy" aria-current={ici === 'maison' ? 'page' : undefined} onClick={() => aller({ nom: 'maison' })}><IconHome size={22} stroke={1.6} /></button>
          <button className="plus" aria-label="Ajouter une dépense" onClick={() => aller({ nom: 'saisie' })}><IconPlus size={24} stroke={2} /></button>
        </nav>
      )}
    </>
  )
}
