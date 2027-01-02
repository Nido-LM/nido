// Le compte commun de la banque dans l'onglet Commun : chaque dépense est rangée toute seule dans une catégorie du budget,
// puis comptée avec ce qui est saisi à la main, jamais deux fois. Sans accès réseau (testé par commun.test.ts).
import { arrondi, debutMois, moisDe, type Categorie, type Depense, type Reel } from './budget.ts'
import { nomOperation, type Comptes, type Operation } from './suivi.ts'

// Un choix fait à la main. `categorie_id` vide : ne pas compter. `seule` : ne vaut pas pour les autres dépenses du même commerçant.
export type Choix = { operation: string; categorie_id: string | null; seule: boolean }
export type Rangee = Operation & { categorie: string | null; etat: 'rangee' | 'a_classer' | 'ignoree' }
export type Annuel = { depenses: Depense[]; reels: Reel[] }

const simple = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

// Le libellé de la banque (à gauche) désigne une catégorie par son nom (à droite), quel que soit le thème trouvé par Nido Banque.
const INDICES: [RegExp, RegExp][] = [
  [/\b(veolia|suez|saur|eau de|eaux de|service des eaux)\b/, /\beaux?\b/],
  [/\b(edf|engie|total ?energies|ekwateur|enedis|eni|octopus|vattenfall|mint energie|ilek|alpiq|electricite)\b/, /electricite|energie/],
  [/\b(grdf|engie|gaz)\b/, /\bgaz\b/],
  [/\b(free|orange|sfr|bouygues|bbox|sosh|red by|livebox|freebox|fibre)\b/, /internet|\bbox\b|fibre/],
  [/\b(netflix|disney|canal|molotov|iptv|prime video|paramount|crunchyroll)\b/, /\btv\b|iptv|streaming|video/],
  [/\b(maif|macif|maaf|matmut|axa|allianz|groupama|gmf|generali|pacifica|luko|lovys|leocare|assurances?)\b/, /assurance/],
  [/\b(dgfip|impots?|tresor public|finances publiques|taxe)\b/, /taxe|impot/],
  [/\b(echeance|prets?|credit immo\w*|emprunt)\b/, /credit|\bpret|emprunt/],
  [/\b(loyer|foncia|nexity|syndic|copropriete)\b/, /loyer|copropriete|charges/],
  [/\b(frais bancaires?|cotisation|commission|agios|frais)\b/, /frais banc|banque/],
  [/\b(litieres?)\b/, /litiere/],
  [/\b(croquettes?|patee)\b/, /nourriture|croquette/],
  [/\b(veterinaires?|clinique vet\w*)\b/, /veto|veterinaire/],
  [/\b(carrefour|leclerc|auchan|lidl|aldi|intermarche|monoprix|franprix|casino|super u|hyper u|u express|picard|biocoop|naturalia|grand frais|boulangerie|boucherie|primeur|supermarche|marche)\b/, /course|aliment|supermarche|epicerie/],
  [/\b(restaurants?|resto|brasserie|bar|cafe|pizz\w*|mcdo\w*|burger\w*|kfc|uber ?eats|deliveroo|cinemas?|ugc|pathe)\b/, /sortie|resto|restaurant/],
  [/\b(esso|shell|avia|station|carburants?|total access)\b/, /essence|carburant/],
]
// Mots trop vagues pour reconnaître une catégorie par son nom.
const VAGUES = new Set(['frais', 'les', 'des', 'pour', 'chat', 'chien', 'compte', 'autres', 'divers', 'assurance', 'taxe', 'credit', 'nourriture', 'commun', 'commune', 'mois', 'boursorama', 'boursobank', 'banque'])
// Les thèmes de Nido Banque que le budget n'a pas : connus, mais sans catégorie à eux.
const SANS_THEME = new Set(['achats', 'sante', 'impots'])

const proche = (c: Categorie, o: Operation, ecart: number) => c.montant > 0 && Math.abs(-o.montant / 100 - c.montant) <= c.montant * ecart
const seule = (l: Categorie[]) => (l.length === 1 ? l[0].id : null)
// Entre plusieurs catégories possibles : une seule, sinon la seule charge fixe dont le montant correspond, sinon on demande.
const departager = (l: Categorie[], o: Operation) => seule(l) ?? seule(l.filter((c) => c.genre === 'fixe' && proche(c, o, 0.15)))

/** La catégorie la plus probable, ou null : dans le doute, mieux vaut demander que se tromper. */
export function deviner(o: Operation, cats: Categorie[]): string | null {
  const texte = ` ${simple(`${o.marchand ?? ''} ${o.libelle}`).replace(/[^a-z0-9]+/g, ' ')} `
  // 1. Le nom de la catégorie est dans le libellé : Spotify, Amazon Prime.
  const nommees = cats.filter((c) => {
    const mots = simple(c.nom).split(/[^a-z0-9]+/).filter((m) => m.length > 2 && !VAGUES.has(m))
    return mots.length > 0 && mots.every((m) => texte.includes(` ${m} `))
  })
  if (nommees.length) return departager(nommees, o)
  // 2. Un commerçant connu désigne un genre de catégorie.
  const indiquees = cats.filter((c) => INDICES.some(([libelle, nom]) => libelle.test(texte) && nom.test(simple(c.nom))))
  if (indiquees.length) return departager(indiquees, o)
  // 3. Le thème trouvé par Nido Banque. Une charge fixe se reconnaît aussi à son montant.
  if (o.theme === 'virements' || o.theme === 'epargne') return null
  const variables = cats.filter((c) => c.genre === 'variable')
  if (SANS_THEME.has(o.theme)) return seule(variables.filter((c) => c.theme === 'autres'))
  if (o.theme === 'autres') return null
  const fixe = seule(cats.filter((c) => c.genre === 'fixe' && c.theme === o.theme && proche(c, o, o.rythme ? 0.3 : 0.05)))
  return fixe ?? (o.rythme ? null : seule(variables.filter((c) => c.theme === o.theme)))
}

const memeCommercant = (a: Operation, b: Operation) => !!a.marchand && a.marchand === b.marchand && a.compte === b.compte

/** Toutes les dépenses du compte commun, rangées. Un choix fait à la main passe toujours devant, et sert d'exemple pour le même commerçant. */
export function ranger({ comptes, operations }: Comptes, brutes: Categorie[], choix: Choix[], an = new Date().getFullYear()): Rangee[] {
  const communs = new Set(comptes.filter((c) => c.proprietaire === null).map((c) => c.id))
  const ops = operations.filter((o) => communs.has(o.compte) && o.nature === 'depense' && o.montant < 0)
  const cats = brutes.filter((c) => c.portee === 'commun' && c.genre !== 'cagnotte' && !c.archivee && !(c.cree_le && Number(c.cree_le.slice(0, 4)) > an))
  const connues = new Set(brutes.filter((c) => c.portee === 'commun' && c.genre !== 'cagnotte').map((c) => c.id))
  const faits = new Map(choix.filter((c) => c.categorie_id === null || connues.has(c.categorie_id)).map((c) => [c.operation, c]))
  const cle = (o: Operation) => `${o.compte}/${o.marchand}`
  const appris = new Map<string, string | null>()
  for (const o of [...ops].sort((a, b) => a.date.localeCompare(b.date))) {
    const c = faits.get(o.id)
    if (c && !c.seule && o.marchand) appris.set(cle(o), c.categorie_id)
  }
  return ops.map((o) => {
    const fait = faits.get(o.id)
    const su = fait ? fait.categorie_id : o.marchand ? appris.get(cle(o)) : undefined
    if (su === null) return { ...o, categorie: null, etat: 'ignoree' }
    const categorie = su ?? deviner(o, cats)
    return { ...o, categorie, etat: categorie ? 'rangee' : 'a_classer' }
  })
}

/** Les choix à enregistrer quand on range une dépense ; `tout` : aussi pour les autres du même commerçant, passées et à venir. */
export const choixPour = (o: Operation, categorie_id: string | null, tout: boolean, ops: Operation[], choix: Choix[]): Choix[] => {
  const faits = new Set(choix.map((c) => c.operation))
  return [{ operation: o.id, categorie_id, seule: !tout },
    ...(tout ? ops.filter((x) => x.id !== o.id && faits.has(x.id) && memeCommercant(x, o)).map((x) => ({ operation: x.id, categorie_id, seule: false })) : [])]
}
export const memes = (o: Operation, ops: Operation[]) => ops.filter((x) => x.id !== o.id && memeCommercant(x, o))

const jours = (a: string, b: string) => Math.round((Date.parse(a) - Date.parse(b)) / 86_400_000)

/** Les dépenses de la banque déjà saisies à la main : même montant au centime, passées en banque de 2 jours avant à 6 jours après. */
export function dejaSaisies(ops: Operation[], depenses: Depense[], communes: Set<string>): Map<string, Depense> {
  const paires = ops.flatMap((o) => depenses
    .filter((d) => communes.has(d.categorie_id) && Math.round(d.montant * 100) === -o.montant)
    .map((d) => ({ o, d, n: jours(o.date, d.le) })).filter((p) => p.n >= -2 && p.n <= 6))
    .sort((a, b) => Math.abs(a.n) - Math.abs(b.n))
  const vues = new Map<string, Depense>()
  const prises = new Set<string>()
  for (const { o, d } of paires) if (!vues.has(o.id) && !prises.has(d.id)) { vues.set(o.id, d); prises.add(d.id) }
  return vues
}

/**
 * Le budget, avec les dépenses de la banque en plus. Saisie à la main et vue en banque : c'est la saisie qui compte, une fois.
 * Pour une charge fixe, la banque donne le vrai montant du mois, sauf si quelqu'un l'a déjà saisi.
 */
export function fusionner({ depenses, reels }: Annuel, rangees: Rangee[], brutes: Categorie[]): Annuel {
  const cats = new Map(brutes.filter((c) => c.portee === 'commun').map((c) => [c.id, c]))
  const vues = dejaSaisies(rangees, depenses, new Set(cats.keys()))
  const enBanque = new Set([...vues.values()].map((d) => d.id))
  const saisis = new Set(reels.map((r) => `${r.categorie_id}/${r.mois}`))
  const ajoutees: Depense[] = []
  const factures = new Map<string, Reel>()
  for (const o of rangees) {
    const c = o.categorie && !vues.has(o.id) ? cats.get(o.categorie) : undefined
    if (!c) continue
    if (c.genre === 'variable') {
      ajoutees.push({ id: o.id, foyer_id: c.foyer_id, categorie_id: c.id, montant: -o.montant / 100, le: o.date, paye_par: null, note: nomOperation(o).slice(0, 120), banque: 'seule' })
    } else if (c.genre === 'fixe') {
      const mois = debutMois(moisDe(o.date))
      const cle = `${c.id}/${mois}`
      if (!saisis.has(cle)) factures.set(cle, { categorie_id: c.id, mois, montant: arrondi((factures.get(cle)?.montant ?? 0) - o.montant / 100), banque: true })
    }
  }
  return {
    depenses: [...depenses.map((d) => (enBanque.has(d.id) ? { ...d, banque: 'saisie' as const } : d)), ...ajoutees].sort((a, b) => b.le.localeCompare(a.le)),
    reels: [...reels, ...factures.values()],
  }
}
