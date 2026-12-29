/** Ce que l'appli demande au relais (Edge Function connect-relais), et la traduction en mots. */
import type { SupabaseClient } from '@supabase/supabase-js'

export type Marque = 'lifx' | 'daikin' | 'hon'
export type Consigne = { valeur: number; min: number; max: number; pas: number }
export type Appareil = {
  id: string
  marque: Marque
  type: 'lampe' | 'clim' | 'lavelinge' | 'sechelinge' | 'autre'
  nom: string
  enligne: boolean
  allume?: boolean
  luminosite?: number
  couleur?: { teinte: number; saturation: number; kelvin: number }
  couleurs?: boolean
  mode?: string
  modes?: string[]
  consignes?: Record<string, Consigne>
  piece?: number | null
  cycle?: 'pret' | 'en_cours' | 'pause' | 'programme' | 'termine' | 'erreur'
  phase?: string | null
  fin?: string | null
}
export type Ordre =
  | { quoi: 'allumer'; valeur: boolean }
  | { quoi: 'luminosite'; valeur: number }
  | { quoi: 'couleur'; teinte: number; saturation: number }
  | { quoi: 'blanc'; kelvin: number }
  | { quoi: 'mode'; valeur: string }
  | { quoi: 'consigne'; valeur: number }
export type Liaison = { marque: Marque; etat: 'attente' | 'ok' | 'a_refaire'; appareils: Appareil[]; lu_le: string | null }

export const MARQUES: Record<Marque, { nom: string; quoi: string; emoji: string }> = {
  lifx: { nom: 'LIFX', quoi: 'Lampes', emoji: '💡' },
  daikin: { nom: 'Daikin', quoi: 'Climatisation', emoji: '❄️' },
  hon: { nom: 'Candy (hOn)', quoi: 'Lave-linge et sèche-linge', emoji: '🧺' },
}
export const ORDRE_MARQUES: Marque[] = ['lifx', 'daikin', 'hon']
export const MODES: Record<string, { nom: string; emoji: string }> = {
  auto: { nom: 'Auto', emoji: '🔄' },
  heating: { nom: 'Chaud', emoji: '🔥' },
  cooling: { nom: 'Froid', emoji: '❄️' },
  dry: { nom: 'Sec', emoji: '💧' },
  fanOnly: { nom: 'Air', emoji: '🌀' },
}

export class Erreur extends Error {
  constructor(public code: string, message: string) {
    super(message)
  }
}

type Lecture = { appareils: Appareil[]; lu_le: string | null }

export type Relais = ReturnType<typeof creerRelais>
/** Les demandes au serveur, avec le client Supabase de l'appli qui accueille le module. */
export function creerRelais(client: SupabaseClient) {
  async function demander<T>(corps: Record<string, unknown>): Promise<T> {
    const { data, error } = await client.functions.invoke('connect-relais', { body: corps })
    if (!error) return data as T
    const reponse = (error as { context?: unknown }).context
    const lu = reponse instanceof Response ? await reponse.json().catch(() => null) : null
    throw new Erreur(lu?.code ?? 'reseau', lu?.message ?? 'Pas de connexion. Réessaie dans un instant.')
  }
  return {
    lire: (marque: Marque, force = false) => demander<Lecture>({ action: 'lire', marque, force }),
    commander: (a: Appareil, ordre: Ordre) => demander<Lecture>({ action: 'commander', marque: a.marque, appareil: a.id, ordre }),
    relierLifx: (jeton: string) => demander<Lecture>({ action: 'relier', marque: 'lifx', jeton }),
    relierHon: (email: string, motdepasse: string) => demander<Lecture>({ action: 'relier', marque: 'hon', email, motdepasse }),
    relierDaikin: (client: string, secret: string, retour: string) => demander<{ url: string }>({ action: 'relier', marque: 'daikin', client, secret, retour }),
    finirDaikin: (code: string, etat: string) => demander<Lecture>({ action: 'retour', code, etat }),
    async delier(marque: Marque): Promise<void> {
      const { error } = await client.rpc('connect_delier', { p_marque: marque })
      if (error) throw new Erreur('base', 'Impossible de retirer ce compte pour le moment.')
    },
    async liaisons(): Promise<Liaison[]> {
      const { data, error } = await client.from('connect_liaisons').select('marque, etat, appareils, lu_le')
      if (error) throw error
      return data as Liaison[]
    },
  }
}

/** Effet attendu d'une commande, affiché tout de suite (le relais fait le même calcul). */
export function appliquer(a: Appareil, o: Ordre): Appareil {
  switch (o.quoi) {
    case 'allumer': return { ...a, allume: o.valeur }
    case 'luminosite': return { ...a, allume: true, luminosite: o.valeur }
    case 'couleur': return { ...a, allume: true, couleur: { kelvin: a.couleur?.kelvin ?? 2700, teinte: o.teinte, saturation: o.saturation } }
    case 'blanc': return { ...a, allume: true, couleur: { teinte: 0, saturation: 0, kelvin: o.kelvin } }
    case 'mode': return { ...a, mode: o.valeur }
    case 'consigne': {
      const c = a.mode ? a.consignes?.[a.mode] : undefined
      return c ? { ...a, consignes: { ...a.consignes, [a.mode!]: { ...c, valeur: o.valeur } } } : a
    }
  }
}

const heure = (t: number) => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
export function duree(minutes: number): string {
  if (minutes < 60) return `${minutes} min`
  const m = minutes % 60
  return `${Math.floor(minutes / 60)} h${m ? ` ${String(m).padStart(2, '0')}` : ''}`
}

/** État d'une machine en deux lignes, avec le compte à rebours fait ici (la machine n'est lue que toutes les 5 min). */
export function motsMachine(a: Appareil, maintenant = Date.now()): { titre: string; detail: string } {
  const fin = a.fin ? Date.parse(a.fin) : null
  switch (a.cycle) {
    case 'en_cours': {
      if (fin === null) return { titre: 'En cours', detail: a.phase ?? '' }
      const reste = Math.ceil((fin - maintenant) / 60_000)
      if (reste <= 0) return { titre: 'Bientôt fini', detail: a.phase ?? '' }
      return { titre: duree(reste), detail: [a.phase, `fini vers ${heure(fin)}`].filter(Boolean).join(' · ') }
    }
    case 'termine': return { titre: 'Terminé', detail: fin ? `vers ${heure(fin)}` : '' }
    case 'pause': return { titre: 'En pause', detail: a.phase ?? '' }
    case 'programme': return { titre: 'Départ programmé', detail: '' }
    case 'erreur': return { titre: 'Un problème', detail: 'Regarde l’écran de la machine.' }
    default: return a.enligne ? { titre: 'Prête', detail: '' } : { titre: 'Éteinte', detail: '' }
  }
}

/** Couleur CSS approchée de la lampe, pour sa carte. */
export function teinteLampe(a: Appareil): string {
  const c = a.couleur
  if (c && c.saturation > 0.05) return `hsl(${Math.round(c.teinte)} ${Math.round(60 + c.saturation * 35)}% 58%)`
  return (c?.kelvin ?? 2700) < 3500 ? '#f5b84a' : (c?.kelvin ?? 0) < 5000 ? '#f3d58a' : '#a9cdf5'
}
