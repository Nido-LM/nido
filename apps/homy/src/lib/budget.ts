// Calculs du budget, sans accès réseau (testés par budget.test.ts).

export type Genre = 'variable' | 'fixe' | 'cagnotte'

export type Periodicite = 'mensuel' | 'trimestriel' | 'semestriel' | 'annuel'
// Tous les combien de mois tombe la charge.
export const DUREE: Record<Periodicite, number> = { mensuel: 1, trimestriel: 3, semestriel: 6, annuel: 12 }

export type Categorie = {
  id: string
  foyer_id: string
  nom: string
  portee: 'commun' | 'perso'
  personne: string | null
  genre: Genre
  montant: number
  periodicite: Periodicite
  jour: number | null
  couleur: string
  icone: string
  theme: string
  ordre: number
  archivee: boolean
  parts?: Record<string, number> | null // qui paye : pourcentage par personne ; vide = à parts égales
  cree_le?: string
  archivee_le?: string | null
}

export type Depense = {
  id: string
  foyer_id: string
  categorie_id: string
  montant: number
  le: string // AAAA-MM-JJ
  paye_par: string | null
  note: string | null
  banque?: 'seule' | 'saisie' // lue sur le compte commun (lib/commun.ts) ; « saisie » : aussi entrée à la main, comptée une fois
}

// Vrai montant d'une charge fixe pour un mois (mois = AAAA-MM-01).
export type Reel = { categorie_id: string; mois: string; montant: number; banque?: true }

// Budget d'une catégorie à partir d'une année. Les lignes des années passées ne sont jamais réécrites.
export type Budget = { categorie_id: string; annee: number } & Conditions
export type Conditions = { montant: number; periodicite: Periodicite; parts?: Record<string, number> | null }

// « commun », ou l'id de la personne dont on regarde les frais perso.
export type Portee = string

export const mois = (d: Date) => d.getFullYear() * 12 + d.getMonth()
export const moisDe = (le: string) => Number(le.slice(0, 4)) * 12 + Number(le.slice(5, 7)) - 1
export const debutMois = (m: number) => `${Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, '0')}-01`

export const dansPortee = (c: Categorie, p: Portee) => (p === 'commun' ? c.portee === 'commun' : c.personne === p)

// La ligne qui fixe le budget d'une catégorie pour une année : la plus récente jusqu'à cette année.
export const ligneBudget = (budgets: Budget[], categorie: string, an: number) =>
  budgets.filter((b) => b.categorie_id === categorie && b.annee <= an).sort((a, b) => b.annee - a.annee)[0]

const an4 = (d: string) => Number(d.slice(0, 4))
// Première année d'une catégorie ; une date à venir = un frais ajouté en préparant l'année suivante.
export const debut = (c: Categorie) => (c.cree_le ? an4(c.cree_le) : 0)
// Pas encore commencée, ou finie avant cette année-là (archivee_le au 31 décembre = supprimée à partir de l'année suivante).
const horsAnnee = (c: Categorie, an: number) => debut(c) > an || (c.archivee_le ? an4(c.archivee_le) < an : c.archivee)

// Dernier jour d'une catégorie supprimée pendant l'année `an`. Les années d'avant la gardent toujours.
// Si elle a déjà servi cette année (`utilisee`, ou une charge déjà prélevée), elle reste aussi dans les mois écoulés.
export const finCategorie = (c: Categorie, an: number, utilisee: boolean, auj: Date) =>
  utilisee || (c.genre === 'fixe' && an === auj.getFullYear() && auj.getMonth() > 0 && (!c.cree_le || moisDe(c.cree_le) < mois(auj)))
    ? auj.toLocaleDateString('sv') : `${an - 1}-12-31`

// Les catégories avec leur montant, leur fréquence et leur répartition de cette année-là ; celles qui n'y sont pas sont archivées.
// shortcut: nom, type et thème ne sont pas datés (un renommage se voit aussi dans le passé), à dater si ça gêne.
export const pourAnnee = (cats: Categorie[], budgets: Budget[], an: number): Categorie[] =>
  cats.map((c) => {
    const b = ligneBudget(budgets, c.id, an)
    const archivee = horsAnnee(c, an) || (c.archivee && !!c.archivee_le && an4(c.archivee_le) === an)
    return { ...c, archivee, ...(b && { montant: b.montant, periodicite: b.periodicite, parts: b.parts }) }
  })

// Une catégorie supprimée en juin compte jusqu'à juin compris, plus en juillet.
const finie = (c: Categorie, m: number) => !!c.archivee_le && moisDe(c.archivee_le) < m

// Les catégories telles qu'elles étaient un mois donné.
export const pourMois = (cats: Categorie[], budgets: Budget[], m: number) => {
  const an = Math.floor(m / 12)
  return pourAnnee(cats, budgets, an).map((c) => ({ ...c, archivee: horsAnnee(c, an) || finie(c, m) }))
}

// Pour la vue d'une année : aussi ce qui a été supprimé en cours d'année, pour les mois où ça a servi.
export const vueAnnee = (brutes: Categorie[], budgets: Budget[], an: number) =>
  pourAnnee(brutes, budgets, an).map((c) => ({ ...c, archivee: horsAnnee(c, an) }))

// Ce qu'il faut écrire quand on modifie une catégorie : l'année en cours, et les années déjà préparées
// (elles gardent leur montant, converti si la fréquence change). Jamais une année passée.
export function lignesModifiees(budgets: Budget[], avant: Categorie, an: number, apres: Conditions & { genre: Genre }): Budget[] {
  const { genre, ...conditions } = apres
  const lisse = avant.genre !== 'cagnotte' && genre !== 'cagnotte'
  return [
    { categorie_id: avant.id, annee: an, ...conditions },
    ...budgets.filter((b) => b.categorie_id === avant.id && b.annee > an)
      .map((b) => ({ ...b, ...conditions, montant: lisse ? convertir(b.montant, b.periodicite, apres.periodicite) : b.montant })),
  ]
}

// Une nouvelle fréquence change l'unité du montant (par mois, par trimestre, par an).
export const convertir = (montant: number, de: Periodicite, vers: Periodicite) => arrondi((montant * DUREE[vers]) / DUREE[de])

// Ce que la catégorie pèse dans le mois (tous les 3 mois = 1/3, 6 mois = 1/6, par an = 1/12), rien pour une cagnotte.
export function budgetMensuel(c: Pick<Categorie, 'genre' | 'montant' | 'periodicite'>) {
  return c.genre === 'cagnotte' ? 0 : arrondi(c.montant / DUREE[c.periodicite])
}

// Une charge mensuelle est prélevée une fois son jour passé ; les provisions (3 mois, année) comptent tout le mois.
export function prelevee(c: Categorie, m: number, aujourdhui: Date) {
  const courant = mois(aujourdhui)
  if (m !== courant) return m < courant
  return c.periodicite !== 'mensuel' || (c.jour ?? 1) <= aujourdhui.getDate()
}

// Charge fixe : le vrai montant du mois s'il est saisi, sinon l'estimation une fois prélevée.
// Dès qu'un vrai montant est saisi dans le trimestre (ou l'année) d'une charge étalée, seuls les vrais montants y comptent.
export function depenseCategorie(c: Categorie, deps: Depense[], m: number, aujourdhui: Date, reels: Reel[] = []) {
  if (c.genre === 'fixe') {
    const siens = reels.filter((r) => r.categorie_id === c.id)
    const r = siens.find((x) => moisDe(x.mois) === m)
    if (r) return r.montant
    if (finie(c, m)) return 0
    const duree = DUREE[c.periodicite]
    if (siens.some((x) => Math.floor(moisDe(x.mois) / duree) === Math.floor(m / duree))) return 0
    return prelevee(c, m, aujourdhui) ? budgetMensuel(c) : 0
  }
  return deps.filter((d) => d.categorie_id === c.id && moisDe(d.le) === m).reduce((s, d) => s + d.montant, 0)
}

const suivies = (cats: Categorie[], p: Portee) => cats.filter((c) => !c.archivee && c.genre !== 'cagnotte' && dansPortee(c, p))

export function resume(cats: Categorie[], deps: Depense[], p: Portee, m: number, aujourdhui: Date, reels: Reel[] = []) {
  const vis = suivies(cats, p)
  const budget = vis.reduce((s, c) => s + budgetMensuel(c), 0)
  const depense = vis.reduce((s, c) => s + depenseCategorie(c, deps, m, aujourdhui, reels), 0)
  return { budget: arrondi(budget), depense: arrondi(depense), reste: arrondi(budget - depense) }
}

// Ce que la catégorie est prévue coûter sur une année, ou jusqu'au mois de sa suppression (les cagnottes n'en font pas partie).
export const prevuAnnuel = (c: Categorie, an: number) =>
  c.genre === 'cagnotte' ? 0 : (c.montant * (c.archivee_le && an4(c.archivee_le) === an ? moisDe(c.archivee_le) % 12 + 1 : 12)) / DUREE[c.periodicite]

const partDe = (c: Categorie, id: string, n: number) => (c.parts ? (c.parts[id] ?? 0) / 100 : 1 / n)

// Ce que chacun prend en charge dans le budget commun du mois : part du prévu et part du déjà dépensé.
export function partsDuMois(cats: Categorie[], deps: Depense[], membres: string[], m: number, aujourdhui: Date, reels: Reel[] = []) {
  const vis = suivies(cats, 'commun')
  return membres.map((id) => ({
    id,
    budget: arrondi(vis.reduce((s, c) => s + budgetMensuel(c) * partDe(c, id, membres.length), 0)),
    depense: arrondi(vis.reduce((s, c) => s + depenseCategorie(c, deps, m, aujourdhui, reels) * partDe(c, id, membres.length), 0)),
  }))
}

// Le fonds d'urgence est alimenté par les factures irrégulières : il est déjà dans le budget, pas en plus.
// shortcut: reconnu à son nom, à remplacer par un vrai réglage si quelqu'un le renomme.
const estFonds = (c: Categorie) => /urgence/i.test(c.nom)

// Ce qu'on vire chaque mois au compte commun, toujours le même montant : le budget lissé, plus un douzième des cagnottes.
// Dans le budget, le fonds d'urgence reçoit ce qui dépasse la plus petite facture de l'année d'avant (`reels` de `an - 1`) :
// le compte courant paye cette base tous les mois, le fonds paye le reste des grosses factures.
export function versement(cats: Categorie[], reels: Reel[], membres: string[], an: number) {
  const vis = suivies(cats, 'commun')
  const fonds = vis.filter((c) => c.genre === 'fixe').map((c) => {
    if (c.periodicite !== 'mensuel') return { c, montant: budgetMensuel(c) }
    const l = reels.filter((r) => r.categorie_id === c.id && Math.floor(moisDe(r.mois) / 12) === an - 1).map((r) => r.montant)
    const moyenne = l.reduce((s, x) => s + x, 0) / l.length
    return { c, montant: moyenne > 0 ? arrondi(c.montant * (1 - Math.min(...l) / moyenne)) : 0 }
  }).filter((l) => l.montant > 0)
  const cagnottes = cats.filter((c) => !c.archivee && c.genre === 'cagnotte' && c.portee === 'commun' && !estFonds(c) && c.montant > 0)
    .map((c) => ({ c, montant: arrondi(c.montant / 12) }))
  const somme = (l: { montant: number }[]) => arrondi(l.reduce((s, x) => s + x.montant, 0))
  const budget = arrondi(vis.reduce((s, c) => s + budgetMensuel(c), 0))
  return {
    total: arrondi(budget + somme(cagnottes)), courant: arrondi(budget - somme(fonds)), fonds: somme(fonds), factures: fonds, cagnottes,
    parts: membres.map((id) => ({ id, montant: arrondi(vis.reduce((s, c) => s + budgetMensuel(c) * partDe(c, id, membres.length), 0)
      + cagnottes.reduce((s, l) => s + l.montant * partDe(l.c, id, membres.length), 0)) })),
  }
}

export type Ligne = { c: Categorie; prevu: number; reel: number }
export type ParTheme = { theme: string; prevu: number; reel: number; lignes: Ligne[] }

function parTheme(lignes: Ligne[]): ParTheme[] {
  const themes = new Map<string, ParTheme>()
  for (const l of lignes) {
    const t = themes.get(l.c.theme) ?? { theme: l.c.theme, prevu: 0, reel: 0, lignes: [] }
    themes.set(l.c.theme, { ...t, prevu: t.prevu + l.prevu, reel: t.reel + l.reel, lignes: [...t.lignes, l] })
  }
  return [...themes.values()].map((t) => ({ ...t, prevu: arrondi(t.prevu), reel: arrondi(t.reel) }))
}

// Ce qui a été dépensé dans le mois, thème par thème, du plus gros au plus petit.
export const depensesParTheme = (cats: Categorie[], deps: Depense[], p: Portee, m: number, aujourdhui: Date, reels: Reel[] = []) =>
  parTheme(suivies(cats, p).map((c) => ({ c, prevu: budgetMensuel(c), reel: depenseCategorie(c, deps, m, aujourdhui, reels) })).filter((l) => l.reel > 0))
    .sort((a, b) => b.reel - a.reel)

// Ce que donnerait un partage selon les salaires : il remplace les parts égales, pas ce que l'un paye déjà seul ou à part choisie.
export function partsSelonSalaires(themes: ParTheme[], salaires: Record<string, number>) {
  const total = Object.values(salaires).reduce((s, x) => s + x, 0)
  const parts = Object.fromEntries(Object.entries(salaires).map(([id, x]) => [id, (x / total) * 100]))
  return partsAnnee(themes.map((t) => ({ ...t, lignes: t.lignes.map((l) => ({ ...l, c: { ...l.c, parts: l.c.parts ?? parts } })) })), Object.keys(salaires))
}

// Qui paye quoi sur l'année : la part de chacun dans chaque ligne du budget commun.
export const partsAnnee = (themes: ParTheme[], membres: string[]) => membres.map((id) => {
  const lignes = themes.flatMap((t) => t.lignes).map((l) => {
    const part = partDe(l.c, id, membres.length)
    return { ...l, part, prevu: l.prevu * part, reel: l.reel * part }
  }).filter((l) => l.prevu > 0 || l.reel > 0).sort((a, b) => b.prevu - a.prevu)
  return { id, lignes, prevu: arrondi(lignes.reduce((s, l) => s + l.prevu, 0)), reel: arrondi(lignes.reduce((s, l) => s + l.reel, 0)) }
})

// Les prochains prélèvements du budget commun, au montant de l'année où ils tombent (le 31 devient le dernier jour du mois).
export function prochainsPrelevements(brutes: Categorie[], budgets: Budget[], aujourdhui: Date) {
  const [a, m, j] = [aujourdhui.getFullYear(), aujourdhui.getMonth(), aujourdhui.getDate()]
  const le = (jour: number, dans: number) => new Date(a, m + dans, Math.min(jour, new Date(a, m + dans + 1, 0).getDate()))
  return brutes.filter((c) => c.portee === 'commun' && c.genre === 'fixe' && c.jour).map((c) => {
    const date = le(c.jour!, 0).getDate() > j ? le(c.jour!, 0) : le(c.jour!, 1)
    return { c: pourAnnee([c], budgets, date.getFullYear())[0], le: date }
  }).filter(({ c }) => !c.archivee && c.periodicite === 'mensuel' && c.montant > 0).sort((x, y) => x.le.getTime() - y.le.getTime())
}

// Les années à montrer, de la plus récente (éventuellement déjà préparée) à la première.
export function anneesConnues(cats: Categorie[], budgets: Budget[], courante: number) {
  const l = [courante, ...budgets.map((b) => b.annee), ...cats.map(debut).filter(Boolean)]
  const min = Math.min(...l), max = Math.max(...l)
  return Array.from({ length: max - min + 1 }, (_, i) => max - i)
}

// L'année dont on prépare les budgets : la suivante dès décembre, sinon celle en cours.
export const anneeAPreparer = (d: Date) => d.getFullYear() + (d.getMonth() === 11 ? 1 : 0)

// Ce que la catégorie a vraiment coûté dans l'année, dans l'unité de son montant (par mois, par facture, par an).
// null s'il n'y a pas de quoi le dire. Le mois en cours, incomplet, ne compte pas.
export function reelMoyen(c: Categorie, deps: Depense[], reels: Reel[], an: number, aujourdhui: Date): number | null {
  if (c.genre === 'cagnotte') return null
  if (c.genre === 'fixe') {
    const siens = reels.filter((r) => r.categorie_id === c.id && Math.floor(moisDe(r.mois) / 12) === an)
    if (!siens.length) return null
    const total = siens.reduce((s, r) => s + r.montant, 0)
    return arrondi(c.periodicite === 'annuel' ? total : total / siens.length)
  }
  // À partir du premier mois où le foyer a saisi quelque chose : l'appli a pu démarrer en cours d'année.
  const debut = Math.min(...deps.map((d) => moisDe(d.le)).filter((m) => Math.floor(m / 12) === an))
  const fin = Math.min(an * 12 + 12, mois(aujourdhui))
  if (!(debut < fin)) return null
  const total = deps.filter((d) => d.categorie_id === c.id && moisDe(d.le) >= debut && moisDe(d.le) < fin).reduce((s, d) => s + d.montant, 0)
  return arrondi((total / (fin - debut)) * DUREE[c.periodicite])
}

// Le budget qui aurait collé aux vraies dépenses de l'année, dans l'unité de la catégorie ; null si rien n'a été dépensé.
// Année complète : le total de l'année tombe juste. Sinon, la moyenne des mois connus (le mois en cours, incomplet, ne compte pas).
export function budgetReel(c: Categorie, { depenses, reels }: { depenses: Depense[]; reels: Reel[] }, communes: Set<string>, an: number, aujourdhui: Date): number | null {
  const fin = Math.min(an * 12 + 12, mois(aujourdhui))
  const l = [...depenses.map((d) => ({ id: d.categorie_id, m: moisDe(d.le), montant: d.montant })), ...reels.map((r) => ({ id: r.categorie_id, m: moisDe(r.mois), montant: r.montant }))]
    .filter((x) => communes.has(x.id) && x.m >= an * 12 && x.m < fin)
  const debut = Math.min(...l.map((x) => x.m))
  const siens = l.filter((x) => x.id === c.id)
  const total = siens.reduce((s, x) => s + x.montant, 0)
  if (total <= 0) return null
  const duree = DUREE[c.periodicite]
  const arret = c.archivee_le && an4(c.archivee_le) === an ? moisDe(c.archivee_le) + 1 : an * 12 + 12
  if (debut === an * 12 && fin === an * 12 + 12) return arrondi((total * duree) / (arret - an * 12))
  // Une facture tous les 3 mois, 6 mois ou 1 an ne se ramène pas à une moyenne par mois quand l'année est incomplète.
  return arrondi(c.genre === 'fixe' && duree > 1 ? total / siens.length : (total / (Math.min(fin, arret) - debut)) * duree)
}

// Vue de l'année civile : prévu (et lissé sur 12 mois), réel mois par mois, répartition par thème.
export function annee(cats: Categorie[], deps: Depense[], reels: Reel[], p: Portee, an: number, aujourdhui: Date) {
  const vis = suivies(cats, p)
  const courant = mois(aujourdhui)
  const prevu = arrondi(vis.reduce((s, c) => s + prevuAnnuel(c, an), 0))
  const mensuel = Array.from({ length: 12 }, (_, i) => {
    const m = an * 12 + i
    const reel = arrondi(vis.reduce((s, c) => s + depenseCategorie(c, deps, m, aujourdhui, reels), 0))
    return { m, reel, futur: m > courant }
  })
  const themes = parTheme(vis.map((c) => ({ c, prevu: arrondi(prevuAnnuel(c, an)),
    reel: arrondi(mensuel.reduce((s, x) => s + depenseCategorie(c, deps, x.m, aujourdhui, reels), 0)) }))).sort((a, b) => b.prevu - a.prevu)
  return { prevu, lisse: arrondi(prevu / 12), mensuel, themes }
}

export const arrondi = (n: number) => Math.round(n * 100) / 100

const entier = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
const centimes = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2 })
// « 400 € », mais « 129,50 € » dès qu'il y a des centimes.
export const euros = (n: number) => (Number.isInteger(arrondi(n)) ? entier : centimes).format(arrondi(n))

// « 12,5 » ou « 12.50 » → 12.5 ; null si ce n'est pas un montant valable.
export function lireMontant(s: string): number | null {
  const n = Number(chiffres(s))
  return Number.isFinite(n) && n > 0 && n < 1_000_000 ? arrondi(n) : null
}
// « 40 € », « 29,99 euros » et « 1.200,50 » se lisent comme 40, 29.99 et 1200.50.
const chiffres = (s: string) => {
  const t = s.replace(/\s/g, '').replace(/(€|euros?|eur)$/i, '')
  return (/\..*,/.test(t) ? t.replace(/\./g, '') : t).replace(',', '.')
}
/** Le montant d'un budget : vide ou zéro (« 0,00 ») veut dire pas de budget. null si ça ne se lit pas. */
export const lireBudget = (s: string) => (/^0*(\.0*)?$/.test(chiffres(s)) ? 0 : lireMontant(s))
