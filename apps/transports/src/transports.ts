// Types et phrases de Nido Transports. Les données viennent de l'Edge Function transports-relais.
export type Mode = 'train' | 'rer' | 'metro' | 'tram'
export type Ligne = { id: string; code: string; mode: Mode; couleur: string; encre: string }
export type Gare = { id: string; nom: string; ville: string }
export type Trajet = { ligne: string; de: Gare; vers: Gare }
export type Reglages = { lignes: Ligne[]; trajet: Trajet | null }
export type Info = { id: string; titre: string; texte: string; niveau: 'info' | 'perturbe' | 'bloque'; travaux: boolean; debut: string | null; fin: string | null }
export type Etat = { etat: 'normal' | 'perturbe' | 'bloque'; infos: Info[]; avenir: Info[]; lu_le: string }
export type Train = { prevu: string; attendu: string; etat: 'heure' | 'retard' | 'supprime' | 'prevu'; voie: string; destination: string; arrivee: string | null }
export type Trains = { trains: Train[]; direct: boolean; lu_le: string }

export const MODES: [Mode, string][] = [['train', 'Train'], ['rer', 'RER'], ['metro', 'Métro'], ['tram', 'Tram']]

export function nomLigne(l: Ligne): string {
  if (l.mode === 'rer') return `Le RER ${l.code}`
  if (l.mode === 'tram') return `Le tram ${l.code}`
  return l.mode === 'metro' ? `Le métro ${l.code}` : `La ligne ${l.code}`
}

/** La phrase du haut. Sans lecture récente, on ne dit pas que tout va bien. */
export function verdict(l: Ligne, e: Etat | null | undefined): string {
  const n = nomLigne(l)
  if (!e) return `${n} : état inconnu`
  if (e.etat === 'normal') return `${n} marche normalement`
  return e.etat === 'bloque' ? `${n} est en vrac` : `${n} est perturbé${l.mode === 'train' ? 'e' : ''}`
}
export const COURT = { normal: 'Normal', perturbe: 'Perturbé', bloque: 'En vrac', inconnu: 'Inconnu' } as const
export const cleEtat = (e: Etat | null | undefined) => e?.etat ?? 'inconnu'

const HEURE = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: 'numeric', minute: '2-digit' })
const JOUR = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', weekday: 'long', day: 'numeric', month: 'long' })
/** « 7 h 32 » */
export const heure = (iso: string) => HEURE.format(new Date(iso)).replace(/^0(?=\d)/, '').replace(':', ' h ')
export const jour = (iso: string) => JOUR.format(new Date(iso))

/** « 12 min », « 1 h 05 », « maintenant » */
export function dans(iso: string, maintenant: number): string {
  const min = Math.floor((Date.parse(iso) - maintenant) / 60_000)
  if (min < 1) return 'maintenant'
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`
}

export const partis = (t: Train[], maintenant: number) => t.filter((x) => Date.parse(x.attendu) > maintenant - 30_000)
/** Le premier qu'on peut vraiment prendre. */
export const prochain = (t: Train[], maintenant: number) => partis(t, maintenant).find((x) => x.etat !== 'supprime')
export const retard = (t: Train) => Math.round((Date.parse(t.attendu) - Date.parse(t.prevu)) / 60_000)

/** « Paris » pour une gare parisienne, sinon le début du nom (« Presles » pour « Presles - Courcelles »). */
export const pour = (g: Gare) => (/^Paris/.test(g.ville) ? 'Paris' : g.nom.split(' - ')[0])

export const heureParis = (t: number) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', hourCycle: 'h23' }).format(t))
/** Le matin on part, l'après-midi on rentre. */
export const sensDuMoment = (t: number): 'aller' | 'retour' => {
  const h = heureParis(t)
  return h >= 3 && h < 13 ? 'aller' : 'retour'
}
export const sens = (t: Trajet, s: 'aller' | 'retour'): Trajet => (s === 'aller' ? t : { ...t, de: t.vers, vers: t.de })
