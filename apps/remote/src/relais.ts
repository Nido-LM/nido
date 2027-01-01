/**
 * Ce que Nido Remote demande au serveur. Les box sont rangées avec les appareils de Nido Connect (table connect_liaisons, marque
 * « box », Edge Function connect-relais, partage « connect_maison ») : celles qui y étaient déjà reliées le restent.
 */
import type { SupabaseClient } from '@supabase/supabase-js'

/** Une source de la télé avec son bouton. `chemin` : les flèches (h, b, g, d) depuis le coin en haut à gauche du menu Source. */
export type Source = { nom: string; chemin: string }
type Appareil = { id: string; nom: string; sources?: Source[] }
type Liaison = { proprietaire: string; appareils: Appareil[] }
/** `proprietaire` : la personne qui a relié la box (soi, ou quelqu'un qui la partage). */
export type Box = { id: string; nom: string; proprietaire: string; sources: Source[] }
/** Dix minutes d'accès à la box. Son secret, lui, reste sur le serveur. */
export type Seance = { canal: string; seance: string; cle: string; fin: number }
/** Un groupe Nido d'au moins deux personnes. `partage` : le partage de mes appareils avec lui, s'il existe. */
export type Groupe = { id: string; nom: string; membres: { id: string; nom: string }[]; partage: string | null }

export class Erreur extends Error {
  constructor(public code: string, message: string) {
    super(message)
  }
}
export const message = (e: unknown) => (e instanceof Erreur ? e.message : 'Quelque chose n’a pas marché. Réessaie.')

/** La même box reliée par deux personnes n'apparaît qu'une fois, la sienne d'abord. */
export function assembler(liaisons: Liaison[], uid: string): Box[] {
  const deja = new Set<string>()
  return [...liaisons].sort((x, y) => Number(y.proprietaire === uid) - Number(x.proprietaire === uid))
    .flatMap((l) => l.appareils.map((a) => ({ id: a.id, nom: a.nom, proprietaire: l.proprietaire, sources: a.sources ?? [] })))
    .filter((b) => !deja.has(b.id) && deja.add(b.id))
}

const PARTAGE = 'connect_maison'

export type Relais = ReturnType<typeof creerRelais>
export function creerRelais(client: SupabaseClient, uid: string) {
  async function demander<T>(corps: Record<string, unknown>): Promise<T> {
    const { data, error } = await client.functions.invoke('connect-relais', { body: { marque: 'box', ...corps } })
    if (!error) return data as T
    const reponse = (error as { context?: unknown }).context
    const lu = reponse instanceof Response ? await reponse.json().catch(() => null) : null
    throw new Erreur(lu?.code ?? 'reseau', lu?.message ?? 'Pas de connexion. Réessaie dans un instant.')
  }
  return {
    async boites(): Promise<Box[]> {
      const { data, error } = await client.from('connect_liaisons').select('proprietaire:user_id, appareils').eq('marque', 'box').eq('etat', 'ok')
      if (error) throw error
      return assembler(data as unknown as Liaison[], uid)
    },
    relier: (secret: string) => demander<{ appareils: Appareil[] }>({ action: 'relier', secret }),
    seance: (proprietaire: string) => demander<Seance>({ action: 'seance', proprietaire }),
    garderSources: (b: Box, sources: Source[]) =>
      demander<unknown>({ action: 'commander', proprietaire: b.proprietaire, appareil: b.id, ordre: { quoi: 'sources', sources } }),
    async retirer(): Promise<void> {
      const { error } = await client.rpc('connect_delier', { p_marque: 'box' })
      if (error) throw new Erreur('base', 'Impossible de retirer cette box pour le moment.')
    },
    async groupes(): Promise<Groupe[]> {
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
    async partager(g: Groupe): Promise<void> {
      const { error } = g.partage
        ? await client.rpc('core_revoquer_partage', { p_partage: g.partage })
        : await client.rpc('core_partager', { p_type: PARTAGE, p_id: uid, p_groupe: g.id, p_droit: 'ecriture' })
      if (error) throw new Erreur('base', 'Le partage n’a pas pu être changé. Réessaie.')
    },
  }
}
