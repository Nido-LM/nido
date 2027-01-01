/** Parler à la box TV : messages chiffrés par Supabase Realtime, compris seulement par l'appli Nido Box (Chiffre.java). */
import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js'
import { Erreur, type Seance } from './relais'

export type Message =
  | { q: 'salut' }
  | { q: 'touche'; v: number }
  | { q: 'souris'; x: number; y: number }
  | { q: 'clic'; long?: boolean }
  | { q: 'defiler'; y: number }
  | { q: 'texte'; v: string }
  | { q: 'tele'; v: string }
  | { q: 'majour' }
  | { q: 'voir' }
/** « attente » : pas encore de réponse. « touches » : la box répond, mais Android ne laisse pas encore appuyer. */
export type EtatBox = 'attente' | 'absente' | 'touches' | 'prete'

/** La version de Nido Box livrée avec ce site (Veilleur.VERSION). La première à connaître la télé, et à se mettre à jour seule, est la 2 ; à montrer son écran, la 3. */
export const VERSION_BOX = 3
export type EtatTele = 'AUCUNE' | 'CHERCHE' | 'INTROUVABLE' | 'ACCORD' | 'REFUSEE' | 'ALLUMEE' | 'ETEINTE'
/** Une image de l'écran de la box. Vide si elle n'a pas pu la prendre. `puce` : elle sait compresser une vidéo sans fatiguer ; `son` : l'appli ouverte laisse copier le sien. */
export type Vue = { image?: string; ms?: number; puce?: boolean; son?: boolean; charge?: number }
/** Ce que la box dit d'elle : sa version, et la télé du salon s'il y en a une. */
export type Fiche = { version: number; tele?: EtatTele }

/** Touches d'Android. Nido Box refuse celles qui ne sont pas dans sa liste. */
export const TOUCHES = {
  marche: 26, accueil: 3, retour: 4, menu: 82, haut: 19, bas: 20, gauche: 21, droite: 22, ok: 66, effacer: 67, muet: 164,
  plusFort: 24, moinsFort: 25, chainePlus: 166, chaineMoins: 167, lecture: 85, reculer: 89, avancer: 90, guide: 172, source: 178,
} as const
export const chiffre = (n: number) => 7 + n

const SAMSUNG: Record<number, string> = {
  [TOUCHES.marche]: 'marche', [TOUCHES.accueil]: 'KEY_HOME', [TOUCHES.retour]: 'KEY_RETURN', [TOUCHES.menu]: 'KEY_MENU', [TOUCHES.source]: 'KEY_SOURCE',
  [TOUCHES.haut]: 'KEY_UP', [TOUCHES.bas]: 'KEY_DOWN', [TOUCHES.gauche]: 'KEY_LEFT', [TOUCHES.droite]: 'KEY_RIGHT', [TOUCHES.ok]: 'KEY_ENTER',
  [TOUCHES.muet]: 'KEY_MUTE', [TOUCHES.plusFort]: 'KEY_VOLUP', [TOUCHES.moinsFort]: 'KEY_VOLDOWN', [TOUCHES.chainePlus]: 'KEY_CHUP', [TOUCHES.chaineMoins]: 'KEY_CHDOWN',
}
/** La même touche, pour la télé Samsung. Rien si elle n'existe pas chez elle. */
export function pourLaTele(m: Message): Message | null {
  if (m.q !== 'touche') return null
  const v = m.v >= 7 && m.v <= 16 ? `KEY_${m.v - 7}` : SAMSUNG[m.v]
  return v ? { q: 'tele', v } : null
}

const lettres = (t: string) => Array.from(new Intl.Segmenter('fr').segment(t.normalize('NFC')), (l) => l.segment)
/** Ce qu'il faut effacer puis taper pour passer d'un texte à l'autre : la correction automatique remplace un mot entier. */
export function ecart(avant: string, apres: string): { effacer: number; texte: string } {
  const a = lettres(avant), b = lettres(apres)
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  return { effacer: a.length - i, texte: b.slice(i).join('') }
}

const octets = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
const enTexte = (o: Uint8Array) => btoa(Array.from(o, (x) => String.fromCharCode(x)).join(''))
const utf8 = new TextEncoder()

type Cle = { seance: string; cle: CryptoKey }
export const ouvrirCle = async (s: Pick<Seance, 'seance' | 'cle'>): Promise<Cle> =>
  ({ seance: s.seance, cle: await crypto.subtle.importKey('raw', octets(s.cle), 'AES-GCM', false, ['encrypt', 'decrypt']) })
export async function chiffrer({ seance, cle }: Cle, clair: object): Promise<{ s: string; d: string }> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: utf8.encode(seance) }, cle, utf8.encode(JSON.stringify(clair))))
  const tout = new Uint8Array(12 + c.length)
  tout.set(iv)
  tout.set(c, 12)
  return { s: seance, d: enTexte(tout) }
}
export async function dechiffrer({ seance, cle }: Cle, d: string): Promise<Record<string, unknown>> {
  const o = octets(d)
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: o.slice(0, 12), additionalData: utf8.encode(seance) }, cle, o.slice(12))))
}

/** Une télécommande ouverte. Se reconnecte et renouvelle sa séance toute seule, jusqu'à `fermer`. */
export function ouvrirBox(client: SupabaseClient, demander: () => Promise<Seance>, dire: (e: EtatBox, souci?: string, fiche?: Fiche) => void, montrer: (v: Vue) => void = () => {}) {
  let canal: RealtimeChannel | null = null
  let cle: Cle | null = null
  let fin = 0
  let n = 0
  let joint = false
  let fini = false
  let muets = 0
  let file: Promise<unknown> = Promise.resolve()
  let enCours: Promise<void> | null = null

  const envoyer = (m: Message) => {
    // L'un après l'autre : la box refuse un numéro plus petit que le précédent.
    file = file.then(async () => {
      if (fini || !canal || !cle || !joint) return
      const p = await chiffrer(cle, { ...m, n: ++n })
      await canal.send({ type: 'broadcast', event: 'o', payload: p })
    }).catch(() => {})
  }
  const saluer = () => {
    muets++
    if (muets > 2) dire('absente')
    envoyer({ q: 'salut' })
  }

  const ouvrir = () => (enCours ??= (async () => {
    try {
      const s = await demander()
      const neuve = await ouvrirCle(s)
      if (fini) return
      cle = neuve
      fin = s.fin
      n = 0
      if (canal?.topic !== `realtime:${s.canal}`) {
        if (canal) void client.removeChannel(canal)
        joint = false
        canal = client.channel(s.canal, { config: { broadcast: { self: false, ack: false } } })
          .on('broadcast', { event: 'r' }, async ({ payload }) => {
            if (!cle || payload?.s !== cle.seance) return
            const r = await dechiffrer(cle, String(payload.d)).catch(() => null)
            if (!r || fini) return
            muets = 0
            if (r.vue) { montrer(r.vue as Vue); return }
            dire(r.touches === 'PRET' ? 'prete' : 'touches', undefined, { version: Number(r.version) || 1, tele: (r.tele as { etat?: EtatTele } | undefined)?.etat })
          })
          .subscribe((etat) => {
            joint = etat === 'SUBSCRIBED'
            if (joint) saluer()
          })
      } else saluer()
    } catch (e) {
      if (!fini) dire('absente', e instanceof Erreur ? e.message : undefined)
    } finally {
      enCours = null
    }
  })())

  const battre = () => {
    if (fini || document.hidden) return
    if (Date.now() > fin - 60_000) void ouvrir()
    else if (joint) saluer()
  }
  // Tant que la box n'a pas répondu, on insiste ; ensuite, un signe de temps en temps suffit.
  let tour = 0
  const minuteur = setInterval(() => { if (muets > 0 || ++tour % 7 === 0) battre() }, 3000)
  const reveil = () => { if (!document.hidden) battre() }
  document.addEventListener('visibilitychange', reveil)
  void ouvrir()

  return {
    envoyer,
    fermer() {
      fini = true
      clearInterval(minuteur)
      document.removeEventListener('visibilitychange', reveil)
      if (canal) void client.removeChannel(canal)
    },
  }
}
