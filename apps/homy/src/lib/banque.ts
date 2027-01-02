/**
 * Lire ce que Nido Banque partage avec le foyer. À copier tel quel dans l'appli qui lit (Homy) : aucun autre fichier à prendre.
 *
 * La référence est apps/banque/src/partage/lecteur.ts. Mode d'emploi et exemples : docs/banque/homy.md.
 *
 *   etatPartage                       faut-il demander le code, Face ID, ou rien ?
 *   ouvrirAvecCode, activerFaceId     une fois par appareil, avec le code affiché par Nido Banque
 *   ouvrirAvecFaceId                  ensuite
 *   lirePartage                       les comptes, les soldes et les opérations, déchiffrés sur l'appareil
 *   filtrer, trier, grouper           pour ranger les dépenses
 *
 * Les montants sont en CENTIMES, négatifs pour une dépense. Supabase ne garde que du chiffré : n'y recopie pas ces données en clair.
 */
import type { SupabaseClient } from '@supabase/supabase-js'

/* ---------- Ce qu'on lit ---------- */

/** Les dix premiers ont le même identifiant que les thèmes de Homy. Les suivants n'existent que dans Nido Banque. */
export const THEMES = {
  logement: 'Logement',
  energie: 'Énergie',
  abonnements: 'Abonnements',
  alimentation: 'Alimentation',
  animaux: 'Animaux',
  transport: 'Transport',
  loisirs: 'Loisirs',
  banque: 'Banque et crédits',
  epargne: 'Épargne',
  autres: 'Autres',
  achats: 'Achats',
  sante: 'Santé',
  impots: 'Impôts',
  revenus: 'Revenus',
  virements: 'Virements',
} as const
export type Theme = keyof typeof THEMES

/** « interne » : virement entre deux comptes connus. À ne compter ni comme dépense, ni comme revenu. */
export type Nature = 'depense' | 'revenu' | 'interne'
export type Rythme = 'mensuel' | 'trimestriel' | 'annuel'

/** Solde donné par la banque, en centimes, à cette date. */
export type Solde = { montant: number; date: string }

export type ComptePartage = {
  id: string
  nom: string
  /** À qui est le compte ; null pour un compte du coffre commun. */
  proprietaire: string | null
  /** Absent si la banque ou le fichier ne le donne pas. */
  solde?: Solde
  /** Premier mois partagé (AAAA-MM) ; absent si tout l'historique l'est. */
  depuis?: string
  /** false : la personne a choisi de ne pas partager les libellés. */
  libelles: boolean
}

export type OperationPartagee = {
  /** Stable d'une lecture à l'autre : on peut s'en servir pour relier une opération à une dépense de Homy. */
  id: string
  compte: string
  date: string // AAAA-MM-JJ
  montant: number
  theme: Theme
  nature: Nature
  /** Vide si le compte est partagé sans les libellés ; `detail` et `marchand` sont alors absents. */
  libelle: string
  detail?: string
  /** Nom raccourci, le même pour toutes les opérations d'un même commerçant. */
  marchand?: string
  /** La banque la présente comme un virement. */
  virement?: true
  /** Revient à intervalle régulier : loyer, abonnement, assurance… */
  rythme?: Rythme
}

export type Partage = {
  comptes: ComptePartage[]
  /** De la plus récente à la plus ancienne. */
  operations: OperationPartagee[]
  /** Dernière mise à jour par Nido Banque ; null si rien n'est partagé. */
  maj: string | null
  /** Morceaux illisibles, à signaler : les totaux peuvent être incomplets. */
  abimes: number
}

/* ---------- Format et chiffrement (le même code sert à Nido Banque pour écrire) ---------- */

export type ContenuPartage =
  | { v: 1; genre: 'compte'; compte: Omit<ComptePartage, 'proprietaire'> }
  | { v: 1; genre: 'mois'; compte: string; mois: string; operations: Omit<OperationPartagee, 'compte'>[] }

export type LignePartage = { commun_id: string; id: string; user_id: string | null; donnees: string; maj: string }

const texte = new TextEncoder()
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'

function normaliser(saisie: string): string | null {
  const s = saisie.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1')
  return s.length === 32 && [...s].every((c) => ALPHABET.includes(c)) ? s : null
}

export async function cleDuCode(code: string): Promise<CryptoKey> {
  const c = normaliser(code)
  if (!c) throw new Error('Il manque des caractères : le code en compte 32.')
  const base = await crypto.subtle.importKey('raw', texte.encode(c), 'HKDF', false, ['deriveKey'])
  // Non exportable : même un script de la page ne peut pas ressortir la clé, seulement s'en servir sur place.
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(), info: texte.encode('nido-banque/v1/partage') },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}

type Place = Pick<LignePartage, 'commun_id' | 'user_id' | 'id'>
/** Lie chaque morceau à sa place et à son propriétaire : le serveur ne peut pas attribuer un compte à quelqu'un d'autre. */
const lien = (l: Place) => texte.encode(`nido-banque/v1/partage/${l.commun_id}/${l.user_id ?? 'commun'}/${l.id}`)

export async function fermerPartage(cle: CryptoKey, place: Place, c: ContenuPartage): Promise<string> {
  const json = texte.encode(JSON.stringify(c))
  const clair = new Uint8Array(Math.ceil((json.length + 4) / 4096) * 4096) // la taille ne trahit pas le nombre d'opérations
  new DataView(clair.buffer).setUint32(0, json.length)
  clair.set(json, 4)
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ferme = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: lien(place) }, cle, clair))
  let s = ''
  for (const bloc of [iv, ferme]) for (let i = 0; i < bloc.length; i += 8192) s += String.fromCharCode(...bloc.subarray(i, i + 8192))
  return btoa(s)
}

export async function ouvrirPartage(cle: CryptoKey, l: Place & { donnees: string }): Promise<ContenuPartage> {
  const tout = Uint8Array.from(atob(l.donnees), (c) => c.charCodeAt(0))
  const clair = new Uint8Array(await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: tout.subarray(0, 12), additionalData: lien(l) }, cle, tout.subarray(12)))
  return JSON.parse(new TextDecoder().decode(clair.subarray(4, 4 + new DataView(clair.buffer).getUint32(0)))) as ContenuPartage
}

/* ---------- Ouvrir : le code une fois par appareil, puis Face ID ---------- */

/** La clé n'existe ouverte qu'en mémoire : elle disparaît à la fermeture de la page, ou après un moment sans activité. */
let ouverte: { qui: string; commun: string; cle: CryptoKey; code: string } | null = null
const abonnes = new Set<() => void>()
/** Fermeture automatique, en millisecondes : sans activité, et page cachée. */
let delais = { inactif: 5 * 60_000, cache: 2 * 60_000 }
/** Pour une appli qui demande elle-même Face ID à l'ouverture. `inactif: Infinity` : jamais tant que la page est affichée. */
export function reglerFermeture(d: Partial<typeof delais>): void {
  delais = { ...delais, ...d }
}
let activite = 0
let cachee = 0
let minuterie: ReturnType<typeof setInterval> | undefined

/** Ce que l'appareil retient, dans le navigateur : le code, chiffré par un secret que seule sa clé d'accès peut rendre. */
type Reliure = { credential: string; moyen: 'prf' | 'blob'; sel: string; iv: string; code: string }
const reliures = {
  nom: (qui: string) => `nido-banque-partage.${qui}`,
  lire(qui: string): Reliure | null {
    const s = localStorage.getItem(this.nom(qui))
    return s ? JSON.parse(s) as Reliure : null
  },
}

async function moi(client: SupabaseClient): Promise<string> {
  const id = (await client.auth.getSession()).data.session?.user.id
  if (!id) throw new Error('Connecte-toi d’abord à Nido.')
  return id
}

/** « a_relier » : demander le code. « ferme » : proposer Face ID. « ouvert » : lirePartage répond. */
export async function etatPartage(client: SupabaseClient): Promise<'a_relier' | 'ferme' | 'ouvert'> {
  const qui = await moi(client)
  if (ouverte?.qui === qui) return 'ouvert'
  return reliures.lire(qui) ? 'ferme' : 'a_relier'
}

/** Face ID est-il déjà en place sur cet appareil ? */
export async function appareilRelie(client: SupabaseClient): Promise<boolean> {
  return !!reliures.lire(await moi(client))
}

/** Appelée quand le partage se referme (bouton ou inactivité) : il faut alors effacer les données de l'écran. */
export function surFermeture(f: () => void): () => void {
  abonnes.add(f)
  return () => void abonnes.delete(f)
}

/** Oublie la clé et tout ce qui a été déchiffré. */
export function fermerAcces(): void {
  ouverte = null
  memoire.clear()
  clearInterval(minuterie)
  for (const f of abonnes) f()
}

function surveiller() {
  activite = Date.now()
  cachee = 0
  clearInterval(minuterie)
  minuterie = setInterval(verifier, 15_000)
}
function verifier() {
  const t = Date.now()
  if (ouverte && (t - activite > delais.inactif || (cachee && t - cachee > delais.cache))) fermerAcces()
}
if (typeof document !== 'undefined') {
  for (const e of ['pointerdown', 'keydown']) document.addEventListener(e, () => { verifier(); activite = Date.now() }, true)
  document.addEventListener('visibilitychange', () => {
    verifier() // un téléphone arrête les minuteries en arrière-plan : on vérifie au retour
    cachee = document.hidden ? Date.now() : 0
  })
}

/** Ouvre avec le code affiché dans Nido Banque (Réglages, « Partager avec Homy »). Proposer ensuite activerFaceId. */
export async function ouvrirAvecCode(client: SupabaseClient, code: string): Promise<void> {
  const [qui, cle] = [await moi(client), await cleDuCode(code)]
  const { data, error } = await client.from('banque_partages').select('commun_id, id, user_id, donnees').limit(20)
  if (error) throw new Error(error.message)
  if (!data.length) throw new Error('Rien n’est partagé pour l’instant. Choisis d’abord un compte à partager dans Nido Banque.')
  for (const l of data as LignePartage[]) {
    const bon = await ouvrirPartage(cle, l).then(() => true, () => false)
    if (!bon) continue
    ouverte = { qui, commun: l.commun_id, cle, code }
    surveiller()
    return
  }
  throw new Error('Ce code n’ouvre pas le partage de ton foyer. Vérifie-le dans Nido Banque.')
}

type Extensions = {
  prf?: { enabled?: boolean; results?: { first?: BufferSource } }
  largeBlob?: { supported?: boolean; written?: boolean; blob?: ArrayBuffer }
}
const octets = (b: BufferSource) => (b instanceof ArrayBuffer ? new Uint8Array(b) : new Uint8Array((b as Uint8Array).slice().buffer as ArrayBuffer))
const versB64 = (o: Uint8Array) => btoa(String.fromCharCode(...o))
const deB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

/** Une seule demande à la fois : toucher le bouton remplace une demande automatique restée sans réponse. */
let demande: AbortController | undefined
async function demander(credential: string, extensions: object): Promise<Extensions> {
  demande?.abort()
  demande = new AbortController()
  const r = (await navigator.credentials.get({
    signal: demande.signal,
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)), userVerification: 'required',
      allowCredentials: [{ type: 'public-key', id: deB64(credential) }], extensions: extensions as AuthenticationExtensionsClientInputs,
    },
  })) as PublicKeyCredential | null
  return (r?.getClientExtensionResults() ?? {}) as Extensions
}

const cleLocale = async (secret: Uint8Array<ArrayBuffer>) => crypto.subtle.deriveKey(
  { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(), info: texte.encode('nido-banque/v1/appareil') },
  await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveKey']),
  { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])

const SANS_FACE_ID = 'Cet appareil ne sait pas protéger la clé avec Face ID. Le code reste nécessaire à chaque ouverture.'
const annulee = (e: unknown): Error => {
  const nom = (e as DOMException)?.name
  return nom === 'NotAllowedError' || nom === 'AbortError' ? new Error('Demande annulée ou expirée. Réessaie.') : e as Error
}

/**
 * Retient l'accès sur cet appareil, derrière Face ID, Touch ID ou Windows Hello. À appeler depuis un bouton, partage ouvert.
 * Échoue si l'appareil ne sait pas le faire : il n'y a pas de repli moins sûr, on redonne alors le code à chaque ouverture.
 */
export async function activerFaceId(client: SupabaseClient): Promise<void> {
  const qui = await moi(client)
  const acces = ouverte
  if (acces?.qui !== qui) throw new Error('Ouvre d’abord le partage avec le code.')
  const sel = crypto.getRandomValues(new Uint8Array(32))
  const prf = { prf: { eval: { first: sel } } }
  try {
    const r = (await navigator.credentials.create({
      publicKey: {
        rp: { name: 'Nido', id: location.hostname },
        user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'Comptes du foyer', displayName: 'Comptes du foyer' },
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'required' },
        extensions: { ...prf, largeBlob: { support: 'preferred' } } as AuthenticationExtensionsClientInputs,
      },
    })) as PublicKeyCredential | null
    if (!r) throw new Error(SANS_FACE_ID)
    const credential = versB64(new Uint8Array(r.rawId))
    const ext = r.getClientExtensionResults() as Extensions
    let moyen: Reliure['moyen'] = 'prf'
    // Certains navigateurs ne donnent le secret qu'à l'usage suivant : on redemande une fois.
    let brut = ext.prf?.results?.first
    if (!brut && (ext.prf?.enabled || !ext.largeBlob?.supported)) brut = (await demander(credential, prf)).prf?.results?.first
    let secret = brut && octets(brut)
    if (!secret && ext.largeBlob?.supported) {
      // iPadOS et iOS 17 : pas de secret dérivé, mais la clé d'accès peut en garder un.
      moyen = 'blob'
      const neuf = crypto.getRandomValues(new Uint8Array(32))
      if ((await demander(credential, { largeBlob: { write: neuf } })).largeBlob?.written) secret = neuf
    }
    if (!secret) throw new Error(SANS_FACE_ID)
    const iv = crypto.getRandomValues(new Uint8Array(12))
    const code = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await cleLocale(secret), texte.encode(acces.code)))
    localStorage.setItem(reliures.nom(qui), JSON.stringify(
      { credential, moyen, sel: versB64(sel), iv: versB64(iv), code: versB64(code) } satisfies Reliure))
  } catch (e) {
    throw annulee(e)
  }
}

/** Ouvre avec Face ID. À appeler depuis un bouton, quand etatPartage répond « ferme ». */
export async function ouvrirAvecFaceId(client: SupabaseClient): Promise<void> {
  const r = reliures.lire(await moi(client))
  if (!r) throw new Error('Cet appareil n’est pas encore relié : saisis le code.')
  let code: string
  try {
    const ext = await demander(r.credential, r.moyen === 'prf' ? { prf: { eval: { first: deB64(r.sel) } } } : { largeBlob: { read: true } })
    const secret = r.moyen === 'prf' ? ext.prf?.results?.first : ext.largeBlob?.blob
    if (!secret) throw new Error('Face ID n’a pas rendu la clé. Saisis le code.')
    const clair = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deB64(r.iv) }, await cleLocale(octets(secret)), deB64(r.code))
      .catch(() => { throw new Error('Cette clé d’accès n’est plus la bonne. Saisis le code.') })
    code = new TextDecoder().decode(clair)
  } catch (e) {
    throw annulee(e)
  }
  await ouvrirAvecCode(client, code)
}

/** Oublie cet appareil : il faudra redonner le code. Le partage continue pour les autres. */
export async function oublierAppareil(client: SupabaseClient): Promise<void> {
  localStorage.removeItem(reliures.nom(await moi(client)))
  fermerAcces()
}

/* ---------- Lecture ---------- */

/** Morceaux déjà déchiffrés, pour ne retélécharger que ce qui a changé. En mémoire seulement : rien n'est écrit en clair. */
const memoire = new Map<string, { maj: string; contenu: ContenuPartage | null }>()
const PAGE = 500
const PAQUET = 40

/** Tout ce que le foyer partage, ou null si l'accès n'est pas ouvert (voir etatPartage). */
export async function lirePartage(client: SupabaseClient): Promise<Partage | null> {
  const qui = await moi(client)
  const acces = ouverte
  if (acces?.qui !== qui) return null
  const cleMemoire = (l: Pick<LignePartage, 'id'>) => `${qui}/${acces.commun}/${l.id}`

  const lignes: Omit<LignePartage, 'donnees'>[] = []
  for (let debut = 0; ; debut += PAGE) {
    const { data, error } = await client.from('banque_partages').select('commun_id, id, user_id, maj')
      .eq('commun_id', acces.commun).order('id').range(debut, debut + PAGE - 1)
    if (error) throw new Error(error.message)
    lignes.push(...(data as LignePartage[]))
    if (data.length < PAGE) break
  }
  const presentes = new Set(lignes.map(cleMemoire))
  for (const k of memoire.keys()) if (!presentes.has(k)) memoire.delete(k)

  const aLire = lignes.filter((l) => memoire.get(cleMemoire(l))?.maj !== l.maj)
  for (let i = 0; i < aLire.length; i += PAQUET) {
    const { data, error } = await client.from('banque_partages').select('commun_id, id, user_id, donnees, maj')
      .eq('commun_id', acces.commun).in('id', aLire.slice(i, i + PAQUET).map((l) => l.id))
    if (error) throw new Error(error.message)
    await Promise.all((data as LignePartage[]).map(async (l) => {
      memoire.set(cleMemoire(l), { maj: l.maj, contenu: await ouvrirPartage(acces.cle, l).catch(() => null) })
    }))
  }
  if (ouverte !== acces) { // refermé pendant la lecture
    memoire.clear()
    return null
  }
  return assembler(lignes.flatMap((l) => {
    const m = memoire.get(cleMemoire(l)) // absent : retiré entre les deux lectures
    return m ? [{ proprietaire: l.user_id, maj: m.maj, contenu: m.contenu }] : []
  }))
}

export function assembler(l: { proprietaire: string | null; maj: string; contenu: ContenuPartage | null }[]): Partage {
  const comptes: ComptePartage[] = []
  const operations: OperationPartagee[] = []
  let abimes = 0
  for (const { proprietaire, contenu: c } of l) {
    if (!c || c.v !== 1) abimes++
    else if (c.genre === 'compte') comptes.push({ ...c.compte, proprietaire })
    else for (const o of c.operations) operations.push({ ...o, compte: c.compte })
  }
  comptes.sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
  // Un virement de mon compte vers le compte commun ne se reconnaît qu'ici, où les deux côtés sont réunis.
  const internes = virementsInternes(operations)
  return {
    comptes,
    operations: trier(operations.map((o) => (internes.has(o.id) ? { ...o, nature: 'interne' as const, theme: 'virements' as const } : o))),
    maj: l.reduce<string | null>((m, x) => (!m || x.maj > m ? x.maj : m), null),
    abimes,
  }
}

const ECART = 4 * 86_400_000

/** Les virements dont on voit les deux côtés : même montant, sens contraire, deux comptes différents, à quatre jours près. */
export function virementsInternes(ops: Pick<OperationPartagee, 'id' | 'compte' | 'date' | 'montant' | 'virement'>[]): Set<string> {
  const recus = new Map<number, typeof ops>()
  const pairs = new Set<string>()
  const virements = ops.filter((o) => o.virement).sort((a, b) => a.date.localeCompare(b.date))
  for (const o of virements) if (o.montant > 0) recus.set(o.montant, [...(recus.get(o.montant) ?? []), o])
  for (const o of virements) {
    if (o.montant >= 0) continue
    const ecart = (x: { date: string }) => Math.abs(Date.parse(x.date) - Date.parse(o.date))
    const autre = (recus.get(-o.montant) ?? [])
      .filter((x) => x.compte !== o.compte && !pairs.has(x.id) && ecart(x) <= ECART)
      .sort((a, b) => ecart(a) - ecart(b))[0]
    if (autre) pairs.add(o.id).add(autre.id)
  }
  return pairs
}

/* ---------- Ranger les dépenses ---------- */

export type Filtre = {
  comptes?: string[]
  /** Comptes de ces personnes (`null` : comptes du coffre commun). */
  proprietaires?: (string | null)[]
  themes?: Theme[]
  natures?: Nature[]
  rythmes?: Rythme[]
  /** Jours compris, AAAA-MM-JJ. Pour un mois entier : du « 2027-01-01 » au « 2027-01-31 ». */
  du?: string
  au?: string
  /** En centimes, sans le signe. */
  min?: number
  max?: number
  /** Cherche dans le libellé, le détail et le marchand, sans tenir compte des accents. */
  texte?: string
}

const simple = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export function filtrer(p: Partage, f: Filtre): OperationPartagee[] {
  const qui = new Map(p.comptes.map((c) => [c.id, c.proprietaire]))
  const q = f.texte ? simple(f.texte.trim()) : ''
  return p.operations.filter((o) =>
    (!f.comptes || f.comptes.includes(o.compte))
    && (!f.proprietaires || (qui.has(o.compte) && f.proprietaires.includes(qui.get(o.compte)!)))
    && (!f.themes || f.themes.includes(o.theme))
    && (!f.natures || f.natures.includes(o.nature))
    && (!f.rythmes || (!!o.rythme && f.rythmes.includes(o.rythme)))
    && (!f.du || o.date >= f.du) && (!f.au || o.date <= f.au)
    && (f.min === undefined || Math.abs(o.montant) >= f.min) && (f.max === undefined || Math.abs(o.montant) <= f.max)
    && (!q || simple(`${o.libelle} ${o.detail ?? ''} ${o.marchand ?? ''}`).includes(q)))
}

/** « montant » : les plus grosses dépenses d'abord. Ne modifie pas la liste reçue. */
export function trier(ops: OperationPartagee[], par: 'date' | 'montant' | 'libelle' = 'date'): OperationPartagee[] {
  const recent = (a: OperationPartagee, b: OperationPartagee) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id)
  return [...ops].sort((a, b) =>
    (par === 'montant' ? a.montant - b.montant : par === 'libelle' ? a.libelle.localeCompare(b.libelle, 'fr') : 0) || recent(a, b))
}

export type Groupe = { cle: string; total: number; nombre: number; operations: OperationPartagee[] }

/** Totaux par thème, mois, compte ou marchand, du plus dépensé au plus reçu (les mois, dans l'ordre). */
export function grouper(ops: OperationPartagee[], par: 'theme' | 'mois' | 'compte' | 'marchand'): Groupe[] {
  const g = new Map<string, Groupe>()
  for (const o of ops) {
    const cle = par === 'mois' ? o.date.slice(0, 7) : par === 'marchand' ? (o.marchand ?? 'Autres') : o[par]
    const x = g.get(cle) ?? { cle, total: 0, nombre: 0, operations: [] }
    x.total += o.montant
    x.nombre++
    x.operations.push(o)
    g.set(cle, x)
  }
  return [...g.values()].sort((a, b) => (par === 'mois' ? a.cle.localeCompare(b.cle) : a.total - b.total || a.cle.localeCompare(b.cle)))
}

/** Les charges qui reviennent, avec leur dernier montant : de quoi préremplir les charges fixes et les vrais montants. */
export function chargesRegulieres(p: Partage): { marchand: string; compte: string; theme: Theme; rythme: Rythme; montant: number; derniere: string; jour: number }[] {
  const vues = new Set<string>()
  return p.operations.flatMap((o) => { // de la plus récente à la plus ancienne
    const cle = `${o.compte}/${o.marchand}`
    if (!o.rythme || !o.marchand || o.nature !== 'depense' || vues.has(cle)) return []
    vues.add(cle)
    return [{ marchand: o.marchand, compte: o.compte, theme: o.theme, rythme: o.rythme, montant: -o.montant, derniere: o.date, jour: Number(o.date.slice(8)) }]
  })
}

/** 1234 → 12.34. Homy compte en euros, Nido Banque en centimes. */
export const enEuros = (centimes: number) => centimes / 100
