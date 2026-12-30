// Les maisons à rénover : lecture, filtres et tri (sans affichage).
import { supabase } from './lib/supabase'

/** Même forme que `Bien` dans supabase/functions/immo-relais/logique.ts. */
export type Bien = {
  id: string; titre: string; texte: string; prix: number; prixInitial: number | null
  surface: number | null; terrain: number | null; pieces: number | null; dpe: string | null
  travaux: 'gros' | 'renover'; ville: string; cp: string; insee: string
  lat: number | null; lon: number | null; photos: string[]; liens: { site: string; url: string }[]; parue: string | null
}
export type Avis = 'favori' | 'masque' | null
export type Fiche = Bien & { avis: Avis; km: number | null; m2: number | null; ventes: number | null; ecart: number | null; nouvelle: boolean }
export type Recherche = { ville: string; lat: number; lon: number; rayon: number; prix_max: number; lu_le: string | null; total: number | null; erreur: string | null }
export type Donnees = { reliee: boolean; recherche: Recherche | null; fiches: Fiche[] }

const rad = (d: number) => (d * Math.PI) / 180
export function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(h))
}

export type LigneBien = { bien: Bien; avis: Avis; cree_le: string }
export type LignePrix = { insee: string; mediane: number | null }

export function preparer(lignes: LigneBien[], r: Recherche, prix: LignePrix[], maintenant = Date.now()): Fiche[] {
  const medianes = new Map(prix.map((p) => [p.insee, p.mediane]))
  return lignes.map(({ bien, avis, cree_le }) => {
    const m2 = bien.surface ? Math.round(bien.prix / bien.surface) : null
    const ventes = medianes.get(bien.insee) ?? null
    return {
      ...bien, avis, m2, ventes,
      km: bien.lat !== null && bien.lon !== null ? distanceKm(r, { lat: bien.lat, lon: bien.lon }) : null,
      ecart: m2 && ventes ? m2 / ventes - 1 : null,
      nouvelle: maintenant - Date.parse(bien.parue ?? cree_le) < 3 * 86_400_000,
    }
  })
}

export const TRIS = { prix: 'Moins chères', m2: 'Prix au m²', ecart: 'Meilleures affaires', km: 'Plus proches', date: 'Plus récentes' } as const
export type Tri = keyof typeof TRIS
export type Vue = 'toutes' | 'favori' | 'masque'

/** `km` : distance maximale, null = tout. Une annonce sans position ne passe pas un filtre de distance. */
export function choisir(fiches: Fiche[], f: { vue: Vue; km: number | null; tri: Tri; prixMax: number }): Fiche[] {
  const fin = Infinity
  const cle: Record<Tri, (x: Fiche) => number> = {
    prix: (x) => x.prix, m2: (x) => x.m2 ?? fin, ecart: (x) => x.ecart ?? fin, km: (x) => x.km ?? fin,
    date: (x) => (x.parue ? -Date.parse(x.parue) : fin),
  }
  return fiches
    .filter((x) => (f.vue === 'toutes' ? x.avis !== 'masque' : x.avis === f.vue))
    // Un favori reste visible dans « Favoris », même hors des critères du moment.
    .filter((x) => f.vue !== 'toutes' || (x.prix <= f.prixMax && (f.km === null || (x.km !== null && x.km <= f.km))))
    .sort((a, b) => {
      const [x, y] = [cle[f.tri](a), cle[f.tri](b)]
      return x === y ? a.prix - b.prix : x < y ? -1 : 1
    })
}

export const distances = (rayon: number) => [5, 10, 15, 20, 30].filter((d) => d < rayon)

/* ---------- Serveur ---------- */

function sur<T>({ data, error }: { data: T; error: { message: string } | null }): T {
  if (error) throw new Error(error.message)
  return data
}

export async function lire(): Promise<Donnees> {
  const [reliee, recherche, biens, prix] = await Promise.all([
    supabase.rpc('immo_reliee').then(sur),
    supabase.from('immo_recherches').select('ville, lat, lon, rayon, prix_max, lu_le, total, erreur').maybeSingle().then(sur),
    supabase.from('immo_biens').select('bien, avis, cree_le').order('cree_le', { ascending: false }).limit(1000).then(sur),
    supabase.from('immo_prix').select('insee, mediane').limit(1000).then(sur),
  ])
  const r = recherche as Recherche | null
  return { reliee: reliee as boolean, recherche: r, fiches: r ? preparer((biens ?? []) as LigneBien[], r, (prix ?? []) as LignePrix[]) : [] }
}

export async function donnerAvis(id: string, avis: Avis) {
  sur(await supabase.from('immo_biens').update({ avis }).eq('id', id))
}
export async function regler(r: Pick<Recherche, 'ville' | 'lat' | 'lon' | 'rayon' | 'prix_max'>) {
  return sur(await supabase.rpc('immo_regler', { p_ville: r.ville, p_lat: r.lat, p_lon: r.lon, p_rayon: r.rayon, p_prix_max: r.prix_max })) as boolean
}
export async function delier() {
  sur(await supabase.rpc('immo_delier'))
}

async function relais<T>(corps: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('immo-relais', { body: corps })
  if (!error) return data as T
  const reponse = (error as { context?: Response }).context
  const detail = await reponse?.json?.().catch(() => null)
  throw new Error(detail?.message ?? 'Nido n’arrive pas à joindre la recherche. Réessaie dans un instant.')
}
export const relier = (cle: string) => relais<{ ok: true }>({ action: 'relier', cle })
export const chercher = (force: boolean) => relais<{ fait: boolean; trouvees: number }>({ action: 'chercher', force })
/** Lit les prix des ventes des communes encore inconnues, huit à la fois. */
export async function lirePrix() {
  for (let n = 0, avant = Infinity; n < 8; n++) {
    const { reste } = await relais<{ reste: number }>({ action: 'prix' })
    if (!reste || reste >= avant) return
    avant = reste
  }
}

/** Commune → position (Nominatim : une recherche à la validation seulement). */
export async function situer(texte: string): Promise<{ ville: string; lat: number; lon: number }> {
  const p = new URLSearchParams({ q: texte.trim(), format: 'jsonv2', limit: '1', countrycodes: 'fr', addressdetails: '1', 'accept-language': 'fr' })
  const r = await fetch(`https://nominatim.openstreetmap.org/search?${p}`)
  if (!r.ok) throw new Error('La recherche de commune est indisponible. Réessaie.')
  const [x] = (await r.json()) as { lat: string; lon: string; name: string; address?: Record<string, string> }[]
  if (!x) throw new Error('Commune introuvable. Essaie avec le code postal.')
  const a = x.address ?? {}
  return { ville: (a.village ?? a.town ?? a.city ?? a.municipality ?? x.name).slice(0, 80), lat: Number(x.lat), lon: Number(x.lon) }
}
