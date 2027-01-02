import type { Categorie, Depense, Periodicite, Portee } from './lib/budget'
import type { Etat, Membre } from './lib/donnees'

export type Ecran =
  | { nom: 'maison' }
  | { nom: 'budget'; vue?: 'mois' | 'annee'; an?: number }
  | { nom: 'categorie'; id: string }
  | { nom: 'saisie'; categorie?: string; depense?: Depense }
  | { nom: 'classer' }
  | { nom: 'reels'; id: string; an: number }
  | { nom: 'revision'; an: number }
  | { nom: 'reglages' }
  | { nom: 'groupe' }
  | { nom: 'editer'; id?: string; portee: Portee }

// Ce que chaque écran reçoit de App.
export type Ctx = {
  etat: Etat
  moi: Membre
  portee: Portee
  setPortee(p: Portee): void
  mois: number
  setMois(m: number): void
  aller(e: Ecran): void
  recharger(): Promise<void>
}

// Lilas pour qui a créé le foyer (Léa), vert pour la deuxième personne (Max) : l'ordre du groupe Nido peut varier, pas ça.
const TEINTES = ['sauge', 'peche', 'glacier']
export const teinteMembre = (etat: Etat, id: string | null) => {
  if (id === etat.foyer.user_id) return 'lilas'
  const i = etat.membres.filter((m) => m.user_id !== etat.foyer.user_id).findIndex((m) => m.user_id === id)
  return i < 0 ? 'rose' : TEINTES[i % TEINTES.length]
}
export const nomMembre = (etat: Etat, id: string | null) => etat.membres.find((m) => m.user_id === id)?.nom ?? '?'

// Les budgets du foyer : le commun, puis les frais perso de chacun.
export const sections = (etat: Etat): { portee: Portee; titre: string }[] =>
  [{ portee: 'commun', titre: 'Commun' }, ...etat.membres.map((m) => ({ portee: m.user_id, titre: `Perso ${m.nom}` }))]

export const UNITES: Record<Periodicite, string> = { mensuel: 'par mois', trimestriel: 'tous les 3 mois', semestriel: 'tous les 6 mois', annuel: 'par an' }
export const unite = (c: Pick<Categorie, 'genre' | 'periodicite'>) =>
  c.genre === 'cagnotte' ? 'd’objectif' : UNITES[c.periodicite]

// « Moitié-moitié », « Léa paye tout » ou « Léa 60 %, Max 40 % ».
export function quiPaye(etat: Etat, parts: Categorie['parts']) {
  if (!parts) return etat.membres.length === 2 ? 'Moitié-moitié' : 'À parts égales'
  const l = Object.entries(parts).filter(([, p]) => p > 0)
  return l.length === 1 ? `${nomMembre(etat, l[0][0])} paye tout`
    : l.map(([id, p]) => `${nomMembre(etat, id)} ${String(p).replace('.', ',')} %`).join(', ')
}

export const NOMS_MOIS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre']
export const nomMois = (m: number) => NOMS_MOIS[m % 12]
export const dateLongue = (le: string) => new Date(le + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
export type { Membre }
