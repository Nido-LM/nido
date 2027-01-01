// Calculs du budget, sans accès réseau (testés par budget.test.ts).

export type Genre = 'variable' | 'fixe' | 'cagnotte'

export type Periodicite = 'mensuel' | 'trimestriel' | 'annuel'
// Tous les combien de mois tombe la charge.
export const DUREE: Record<Periodicite, number> = { mensuel: 1, trimestriel: 3, annuel: 12 }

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
}

// Vrai montant d'une charge fixe pour un mois (mois = AAAA-MM-01).
export type Reel = { categorie_id: string; mois: string; montant: number }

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

// Les catégories avec leur montant, leur fréquence et leur répartition de cette année-là.
// shortcut: nom, type et thème ne sont pas datés (un renommage se voit aussi dans le passé), à dater si ça gêne.
export const pourAnnee = (cats: Categorie[], budgets: Budget[], an: number): Categorie[] =>
  cats.map((c) => {
    const b = ligneBudget(budgets, c.id, an)
    return b ? { ...c, montant: b.montant, periodicite: b.periodicite, parts: b.parts } : c
  })

// Ce qu'il faut écrire quand on modifie une catégorie : l'année en cours, et les années déjà préparées
// (elles gardent leur montant, converti si la fréquence change). Jamais une année passée.
export function lignesModifiees(budgets: Budget[], avant: Categorie, an: number, apres: Conditions & { genre: Genre }): Budget[] {
  const { genre, ...conditions } = apres
  const fixe = avant.genre === 'fixe' && genre === 'fixe'
  return [
    { categorie_id: avant.id, annee: an, ...conditions },
    ...budgets.filter((b) => b.categorie_id === avant.id && b.annee > an)
      .map((b) => ({ ...b, ...conditions, montant: fixe ? convertir(b.montant, b.periodicite, apres.periodicite) : b.montant })),
  ]
}

// Une nouvelle fréquence change l'unité du montant (par mois, par trimestre, par an).
export const convertir = (montant: number, de: Periodicite, vers: Periodicite) => arrondi((montant * DUREE[vers]) / DUREE[de])

// Ce que la catégorie pèse dans le mois : budget, charge (trimestrielle = 1/3, annuelle = 1/12), rien pour une cagnotte.
export function budgetMensuel(c: Categorie) {
  if (c.genre === 'cagnotte') return 0
  return c.genre === 'fixe' ? arrondi(c.montant / DUREE[c.periodicite]) : c.montant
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

// Ce que la catégorie est prévue coûter sur une année (les cagnottes n'en font pas partie).
export const prevuAnnuel = (c: Categorie) =>
  c.genre === 'cagnotte' ? 0 : c.genre === 'fixe' ? (c.montant * 12) / DUREE[c.periodicite] : c.montant * 12

// Ce que chacun prend en charge dans le budget commun du mois : part du prévu et part du déjà dépensé.
export function partsDuMois(cats: Categorie[], deps: Depense[], membres: string[], m: number, aujourdhui: Date, reels: Reel[] = []) {
  const vis = suivies(cats, 'commun')
  return membres.map((id) => {
    const part = (c: Categorie) => (c.parts ? (c.parts[id] ?? 0) / 100 : 1 / membres.length)
    return {
      id,
      budget: arrondi(vis.reduce((s, c) => s + budgetMensuel(c) * part(c), 0)),
      depense: arrondi(vis.reduce((s, c) => s + depenseCategorie(c, deps, m, aujourdhui, reels) * part(c), 0)),
    }
  })
}

const an4 = (d: string) => Number(d.slice(0, 4))

// Les années à montrer dans l'historique, de la plus récente (éventuellement déjà préparée) à la première.
export function anneesConnues(cats: Categorie[], budgets: Budget[], courante: number) {
  const l = [courante, ...budgets.map((b) => b.annee), ...cats.flatMap((c) => (c.cree_le ? [an4(c.cree_le)] : []))]
  const min = Math.min(...l), max = Math.max(...l)
  return Array.from({ length: max - min + 1 }, (_, i) => max - i)
}

// Les budgets d'une année tels qu'ils étaient : catégories déjà créées et pas encore archivées avant cette année-là.
export function historique(brutes: Categorie[], budgets: Budget[], deps: Depense[], reels: Reel[], p: Portee, an: number, aujourdhui: Date) {
  const en = (a: number) => pourAnnee(brutes, budgets, a).filter((c) => dansPortee(c, p)
    && (!c.cree_le || an4(c.cree_le) <= a) && (!c.archivee || (!!c.archivee_le && an4(c.archivee_le) >= a)))
  const total = (l: Categorie[]) => arrondi(l.reduce((s, c) => s + prevuAnnuel(c), 0))
  const lignes = en(an).map((c) => ({
    c, prevu: arrondi(prevuAnnuel(c)),
    reel: arrondi(Array.from({ length: 12 }, (_, i) => depenseCategorie(c, deps, an * 12 + i, aujourdhui, reels)).reduce((s, x) => s + x, 0)),
  }))
  const avant = en(an - 1)
  return {
    lignes, prevu: total(lignes.map((l) => l.c)), avant: avant.length ? total(avant) : null,
    reel: arrondi(lignes.filter((l) => l.c.genre !== 'cagnotte').reduce((s, l) => s + l.reel, 0)),
  }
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
  return arrondi(total / (fin - debut))
}

// Vue de l'année civile : prévu (et lissé sur 12 mois), réel mois par mois, répartition par thème.
export function annee(cats: Categorie[], deps: Depense[], reels: Reel[], p: Portee, an: number, aujourdhui: Date) {
  const vis = suivies(cats, p)
  const courant = mois(aujourdhui)
  const prevu = arrondi(vis.reduce((s, c) => s + prevuAnnuel(c), 0))
  const mensuel = Array.from({ length: 12 }, (_, i) => {
    const m = an * 12 + i
    const reel = arrondi(vis.reduce((s, c) => s + depenseCategorie(c, deps, m, aujourdhui, reels), 0))
    return { m, reel, futur: m > courant }
  })
  const parTheme = new Map<string, { theme: string; prevu: number; reel: number }>()
  for (const c of vis) {
    const t = parTheme.get(c.theme) ?? { theme: c.theme, prevu: 0, reel: 0 }
    t.prevu += prevuAnnuel(c)
    t.reel += mensuel.reduce((s, x) => s + depenseCategorie(c, deps, x.m, aujourdhui, reels), 0)
    parTheme.set(c.theme, t)
  }
  const themes = [...parTheme.values()].map((t) => ({ ...t, prevu: arrondi(t.prevu), reel: arrondi(t.reel) }))
    .sort((a, b) => b.prevu - a.prevu)
  const ecoules = mensuel.filter((x) => !x.futur)
  const reelADate = arrondi(ecoules.reduce((s, x) => s + x.reel, 0))
  return { prevu, lisse: arrondi(prevu / 12), mensuel, themes, reelADate, prevuADate: arrondi((prevu / 12) * ecoules.length) }
}

export const arrondi = (n: number) => Math.round(n * 100) / 100

const entier = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
const centimes = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2 })
// « 400 € », mais « 129,50 € » dès qu'il y a des centimes.
export const euros = (n: number) => (Number.isInteger(arrondi(n)) ? entier : centimes).format(arrondi(n))

// « 12,5 » ou « 12.50 » → 12.5 ; null si ce n'est pas un montant valable.
export function lireMontant(s: string): number | null {
  const n = Number(s.replace(/\s/g, '').replace(',', '.'))
  return Number.isFinite(n) && n > 0 && n < 1_000_000 ? arrondi(n) : null
}
