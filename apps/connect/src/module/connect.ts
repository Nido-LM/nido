/** Ce que l'appli demande au relais (Edge Function connect-relais), et la traduction en mots. */
import type { SupabaseClient } from '@supabase/supabase-js'

export type Marque = 'lifx' | 'daikin' | 'hon' | 'box'
export type Consigne = { valeur: number; min: number; max: number; pas: number }
export type Appareil = {
  id: string
  marque: Marque
  type: 'lampe' | 'clim' | 'lavelinge' | 'sechelinge' | 'tele' | 'autre'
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
  sources?: Source[]
}
/** Une source de la télé avec son bouton. `chemin` : les flèches (h, b, g, d) depuis le coin en haut à gauche du menu Source. */
export type Source = { nom: string; chemin: string }
export type Ordre =
  | { quoi: 'allumer'; valeur: boolean }
  | { quoi: 'luminosite'; valeur: number }
  | { quoi: 'couleur'; teinte: number; saturation: number }
  | { quoi: 'blanc'; kelvin: number }
  | { quoi: 'mode'; valeur: string }
  | { quoi: 'consigne'; valeur: number }
  | { quoi: 'sources'; sources: Source[] }
/** `proprietaire` : la personne qui a relié ce compte (soi, ou quelqu'un qui partage ses appareils). */
export type Liaison = { proprietaire: string; marque: Marque; etat: 'attente' | 'ok' | 'a_refaire'; appareils: Appareil[]; lu_le: string | null }

/** Dix minutes d'accès à la box TV. Son secret, lui, reste sur le serveur. */
export type Seance = { canal: string; seance: string; cle: string; fin: number }

/** Un groupe Nido d'au moins deux personnes. `partage` : le partage de mes appareils avec lui, s'il existe. */
export type Groupe = { id: string; nom: string; membres: { id: string; nom: string }[]; partage: string | null }

export const MARQUES: Record<Marque, { nom: string; quoi: string; emoji: string }> = {
  lifx: { nom: 'LIFX', quoi: 'Lampes', emoji: '💡' },
  daikin: { nom: 'Daikin', quoi: 'Climatisation', emoji: '❄️' },
  hon: { nom: 'Candy (hOn)', quoi: 'Lave-linge et sèche-linge', emoji: '🧺' },
  box: { nom: 'Box TV', quoi: 'Formuler et autres box Android', emoji: '📺' },
}
export const ORDRE_MARQUES: Marque[] = ['lifx', 'daikin', 'hon', 'box']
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

/** Type de partage Nido (core_partages) : tous les appareils d'une personne, y compris ceux ajoutés plus tard. */
const PARTAGE = 'connect_maison'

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
    /** Un accès refusé (`a_refaire`) est essayé à nouveau avec ce que le serveur a gardé. */
    lire: (l: Liaison, force = false) => demander<Lecture>({ action: 'lire', marque: l.marque, proprietaire: l.proprietaire, force, relancer: l.etat === 'a_refaire' }),
    commander: (l: Liaison, a: Appareil, ordre: Ordre) => demander<Lecture>({ action: 'commander', marque: l.marque, proprietaire: l.proprietaire, appareil: a.id, ordre }),
    relierLifx: (jeton: string) => demander<Lecture>({ action: 'relier', marque: 'lifx', jeton }),
    relierHon: (email: string, motdepasse: string) => demander<Lecture>({ action: 'relier', marque: 'hon', email, motdepasse }),
    /** Sans codes : ceux que le serveur a déjà. */
    relierDaikin: (retour: string, client?: string, secret?: string) => demander<{ url: string }>({ action: 'relier', marque: 'daikin', client, secret, retour }),
    relierBox: (secret: string) => demander<Lecture>({ action: 'relier', marque: 'box', secret }),
    seance: (proprietaire: string) => demander<Seance>({ action: 'seance', marque: 'box', proprietaire }),
    finirDaikin: (code: string, etat: string) => demander<Lecture>({ action: 'retour', code, etat }),
    async delier(marque: Marque): Promise<void> {
      const { error } = await client.rpc('connect_delier', { p_marque: marque })
      if (error) throw new Erreur('base', 'Impossible de retirer ce compte pour le moment.')
    },
    async liaisons(): Promise<Liaison[]> {
      const { data, error } = await client.from('connect_liaisons').select('proprietaire:user_id, marque, etat, appareils, lu_le')
      if (error) throw error
      return data as unknown as Liaison[]
    },
    async groupes(uid: string): Promise<Groupe[]> {
      const [g, p] = await Promise.all([
        client.from('core_groupes').select('id, nom').order('nom'),
        client.from('core_partages').select('id, groupe_id').eq('ressource_type', PARTAGE).eq('proprietaire', uid),
      ])
      if (g.error || p.error) throw g.error ?? p.error
      const tous = await Promise.all(g.data.map(async ({ id, nom }) => {
        const m = await client.rpc('core_membres_du_groupe', { p_groupe: id })
        const membres = ((m.data ?? []) as { user_id: string; nom: string }[]).map((x) => ({ id: x.user_id, nom: x.nom }))
        return { id, nom, membres, partage: p.data.find((x) => x.groupe_id === id)?.id ?? null } as Groupe
      }))
      return tous.filter((x) => x.membres.length > 1)
    },
    async partager(uid: string, g: Groupe): Promise<void> {
      const { error } = g.partage
        ? await client.rpc('core_revoquer_partage', { p_partage: g.partage })
        : await client.rpc('core_partager', { p_type: PARTAGE, p_id: uid, p_groupe: g.id, p_droit: 'ecriture' })
      if (error) throw new Erreur('base', 'Le partage n’a pas pu être changé. Réessaie.')
    },
  }
}

/** Tous les appareils à montrer. Le même compte relié par deux personnes ne donne qu'une carte, la sienne d'abord. */
export function assembler(vues: Liaison[], uid: string): { l: Liaison; a: Appareil }[] {
  const deja = new Set<string>()
  return ORDRE_MARQUES.flatMap((m) => vues.filter((v) => v.marque === m && v.etat === 'ok').sort((x, y) => Number(y.proprietaire === uid) - Number(x.proprietaire === uid)))
    .flatMap((l) => l.appareils.map((a) => ({ l, a })))
    .filter(({ a }) => !deja.has(`${a.marque}:${a.id}`) && deja.add(`${a.marque}:${a.id}`))
}

/** Effet attendu d'une commande, affiché tout de suite (le relais fait le même calcul). */
export function appliquer(a: Appareil, o: Ordre): Appareil {
  switch (o.quoi) {
    case 'allumer': return { ...a, allume: o.valeur }
    case 'luminosite': return { ...a, allume: true, luminosite: o.valeur }
    case 'couleur': return { ...a, allume: true, couleur: { kelvin: a.couleur?.kelvin ?? 2700, teinte: o.teinte, saturation: o.saturation } }
    case 'blanc': return { ...a, allume: true, couleur: { teinte: 0, saturation: 0, kelvin: o.kelvin } }
    case 'mode': return { ...a, mode: o.valeur }
    case 'sources': return { ...a, sources: o.sources }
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
