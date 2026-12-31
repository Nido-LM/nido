import type { SupabaseClient } from '@supabase/supabase-js'
import { CARTE } from './monde'
import type { Heros } from './heros'
import { CLASSE } from './sorts'

/**
 * Où dorment les personnages. L'appareil garde toujours une copie ; le serveur, quand il est là, a le dernier mot :
 * il n'accepte qu'une suite directe de ce qu'il a (`base`), donc deux appareils ne peuvent pas s'écraser.
 */
export const PLACES = 3
type Rangee = { h: Heros | null; base: string | null; envoyee?: string }
export type Coffre = { heros: (Heros | null)[]; admin: boolean; /** Compte admin, mais la porte de Nido n'est pas ouverte sur cet appareil. */ porteFermee: boolean; enLigne: boolean; garder(place: number, h: Heros): void; effacer(place: number): Promise<void>; fermer(): void }

const valide = (h: unknown): h is Heros => { const x = h as Heros | null; return !!x && x.format === 1 && !!CLASSE[x.classe] && !!CARTE[x.carte] && typeof x.niveau === 'number' && Array.isArray(x.pieces) }
const vide = (): Rangee[] => Array.from({ length: PLACES }, () => ({ h: null, base: null }))

export async function ouvrirCoffre(uid: string, client?: SupabaseClient, admin = false, refus: (x: string) => void = () => {}): Promise<Coffre> {
  const cle = `nido.ambrelune.${uid}`
  let l = vide()
  try { const x = JSON.parse(localStorage.getItem(cle) ?? 'null') as Rangee[] | null; if (Array.isArray(x)) l = vide().map((v, i) => (valide(x[i]?.h) ? x[i] : v)) } catch { /* pas de stockage : la partie vit le temps de la page */ }
  const ici = () => { try { localStorage.setItem(cle, JSON.stringify(l)) } catch { /* idem */ } }
  let enLigne = false, porteFermee = false, prevenu = false
  if (client) {
    const [a, b] = await Promise.all([client.rpc('ambre_lire'), client.rpc('portail_admin_statut')])
    admin = !b.error && !!(b.data as { ok?: boolean })?.ok
    porteFermee = !b.error && !admin && !!(b.data as { membre?: boolean })?.membre
    if (!a.error) {
      enLigne = true
      const la = a.data as { place: number; etat: Heros; version: string }[]
      l = l.map((r, i) => {
        const s = la.find((x) => x.place === i)
        if (!s) return r.base ? { h: null, base: null } : r // effacé ailleurs, ou jamais envoyé
        if (r.h && (s.version === r.base || s.version === r.envoyee)) return { h: r.h, base: s.version }
        return { h: valide(s.etat) ? s.etat : null, base: s.version }
      })
      ici()
    }
  }
  const minuteurs: (ReturnType<typeof setTimeout> | undefined)[] = [], files: Promise<void>[] = l.map(() => Promise.resolve())
  const bloquees = new Set<number>()
  const envoyer = (i: number) => {
    clearTimeout(minuteurs[i]); minuteurs[i] = undefined
    files[i] = files[i].then(async () => {
      const r = l[i]
      if (!client || !enLigne || !r.h || bloquees.has(i)) return
      const version = crypto.randomUUID(), avant = r.envoyee
      r.envoyee = version; ici()
      const { data, error } = await client.rpc('ambre_garder', { p_place: i, p_etat: r.h, p_bases: [r.base, avant].filter(Boolean), p_version: version })
      if (error) { if (/admins/.test(error.message ?? '') && !prevenu) { prevenu = true; refus('Modification admin pas encore enregistrée : ouvre Nido avec ta double vérification, puis reviens.') } r.envoyee = avant; return } // la copie locale reste, on réessaie au prochain changement
      if (data === false) { bloquees.add(i); refus('Ce personnage a continué sur un autre appareil. Rouvre le jeu pour le retrouver.'); return }
      r.base = version; r.envoyee = undefined; ici()
    }).catch(() => {})
  }
  const tout = () => minuteurs.forEach((m, i) => m && envoyer(i))
  const cacher = () => { if (document.hidden) tout() }
  document.addEventListener('visibilitychange', cacher)
  return {
    get heros() { return l.map((r) => r.h) }, admin, porteFermee, enLigne,
    garder(i, h) { l[i].h = h; ici(); minuteurs[i] ??= setTimeout(() => envoyer(i), 4000) },
    async effacer(i) {
      clearTimeout(minuteurs[i]); minuteurs[i] = undefined
      await files[i]
      if (client && enLigne) { const { error } = await client.rpc('ambre_effacer', { p_place: i }); if (error) throw error }
      l[i] = { h: null, base: null }; ici()
    },
    fermer() { tout(); document.removeEventListener('visibilitychange', cacher) },
  }
}
