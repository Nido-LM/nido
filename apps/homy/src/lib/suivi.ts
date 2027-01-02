import { arrondi, moisDe } from './budget.ts'
import { apprendre, type Exemple } from './apprendre.ts'
import { trouve } from './recherche.ts'
import { A_CLASSER, sousParDefaut, type Rubrique } from './rubriques.ts'

// Les comptes d'une personne, mois par mois. Même format que le partage de Nido Banque (montants en centimes, dépenses négatives) :
// le lecteur de Max se branchera ici sans conversion.
export type Operation = {
  id: string; compte: string; date: string; montant: number; theme: string
  /** « interne » : virement entre deux comptes connus, ni dépense ni revenu. */
  nature: 'depense' | 'revenu' | 'interne'
  libelle: string; marchand?: string; detail?: string
  /** Revient à intervalle régulier : abonnement, assurance… */
  rythme?: 'mensuel' | 'trimestriel' | 'annuel'
  /** Sous-catégorie choisie dans Homy ; sans elle, on la déduit du thème. */
  sous?: string
}
export type Comptes = { comptes: { id: string; nom: string; proprietaire: string | null; solde?: { montant: number; date: string } }[]; operations: Operation[] }

/** Ce qu'il faut pour ranger et annoter des comptes. `creer` rend la sous-catégorie où ranger ; absent, on ne crée pas. */
export type Banque = {
  comptes: Comptes; rubriques: Rubrique[]; notes: Record<string, string>
  noter(o: Operation, texte: string): Promise<void>
  classer(o: Operation, sous: string, tout: boolean): Promise<void>
  creer?(n: { nom: string; icone: string; teinte: string; groupe?: string }, entree: boolean): Promise<string>
}

export const nomOperation = (o: Operation) => o.marchand || o.libelle || 'Sans libellé'
const total = (ops: Operation[]) => arrondi(Math.abs(ops.reduce((t, o) => t + o.montant, 0)) / 100)

/** Les opérations d'une personne, chacune avec sa sous-catégorie : le choix fait à la main, sinon celui d'une dépense identique ou similaire. */
export function rangerSuivi({ comptes, operations }: Comptes, personne: string | null, choix: { operation: string; sous?: string | null; seule: boolean }[]): Comptes {
  const siens = new Set(comptes.filter((c) => c.proprietaire === personne).map((c) => c.id))
  const ops = operations.filter((o) => siens.has(o.compte))
  const faits = new Map(choix.filter((c) => c.sous).map((c): [string, Exemple] => [c.operation, { vers: c.sous!, seule: c.seule }]))
  const su = apprendre(ops, faits)
  return { comptes, operations: ops.map((o) => {
    const a = su(o)
    const sous = faits.get(o.id)?.vers ?? a.meme ?? a.proche ?? (sousParDefaut(o) === A_CLASSER ? a.enseigne : undefined)
    return sous ? { ...o, sous } : o
  }) }
}

/** La sous-catégorie d'une opération : celle choisie si elle existe encore, sinon celle de départ. */
export const sousDe = (o: Operation, rubriques: Rubrique[]) => (o.sous && rubriques.some((r) => r.sous.some((s) => s.id === o.sous)) ? o.sous : sousParDefaut(o))

/** Ce qui correspond à la recherche : nom, libellé, note ou montant (« 84,32 »), du plus récent au plus ancien. */
export const chercherOperations = <T extends Operation>(q: string, ops: T[], notes: Record<string, string>): T[] =>
  !q.trim() ? [] : ops.filter((o) => trouve(q, nomOperation(o), o.libelle, notes[o.id] ?? '', (Math.abs(o.montant) / 100).toFixed(2).replace('.', ','))).sort((a, b) => b.date.localeCompare(a.date))

const ecartJours = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000
/**
 * Ce qui entre sur les comptes communs. Un virement de Léa ou de Max y est une entrée, même si Nido Banque le sait « interne » parce que l'autre compte
 * est partagé aussi. Entre deux comptes communs (le livret), ce n'en est pas une.
 */
export function entreesCommunes({ comptes, operations }: Comptes): Operation[] {
  const communs = new Set(comptes.filter((c) => c.proprietaire === null).map((c) => c.id))
  const siennes = operations.filter((o) => communs.has(o.compte))
  const departs = siennes.filter((o) => o.nature === 'interne' && o.montant < 0)
  const pris = new Set<string>()
  return siennes.filter((o) => o.montant > 0).flatMap((o): Operation[] => {
    if (o.nature !== 'interne') return o.nature === 'revenu' ? [o] : []
    const d = departs.find((x) => !pris.has(x.id) && x.compte !== o.compte && x.montant === -o.montant && ecartJours(x.date, o.date) <= 4)
    if (d) { pris.add(d.id); return [] }
    return [{ ...o, nature: 'revenu', theme: 'virements' }]
  })
}

export type Vue = 'entrees' | 'sorties' | 'recurrences'
const garde: Record<Vue, (o: Operation) => boolean> = {
  entrees: (o) => o.nature === 'revenu',
  sorties: (o) => o.nature === 'depense',
  recurrences: (o) => o.nature === 'depense' && !!o.rythme,
}

// Un mois des comptes d'une personne (ou d'un seul de ses comptes), en euros : chaque catégorie et ses sous-catégories,
// la plus grosse d'abord, puis les vides par ordre alphabétique.
export function analyse({ comptes, operations }: Comptes, rubriques: Rubrique[], personne: string | null, mois: number, vue: Vue, compte = '') {
  const siens = new Set(comptes.filter((c) => c.proprietaire === personne && (!compte || c.id === compte)).map((c) => c.id))
  const ops = operations.filter((o) => siens.has(o.compte) && moisDe(o.date) === mois && garde[vue](o)).sort((a, b) => b.date.localeCompare(a.date))
  const parSous = new Map<string, Operation[]>()
  for (const o of ops) {
    const id = sousDe(o, rubriques)
    parSous.set(id, [...(parSous.get(id) ?? []), o])
  }
  const ordre = (a: { valeur: number; nom: string }, b: { valeur: number; nom: string }) => b.valeur - a.valeur || a.nom.localeCompare(b.nom, 'fr')
  return {
    total: total(ops),
    aClasser: parSous.get(A_CLASSER)?.length ?? 0,
    rubriques: rubriques.filter((r) => !!r.entree === (vue === 'entrees')).map((r) => {
      const sous = r.sous.map((s) => { const l = parSous.get(s.id) ?? []; return { ...s, valeur: total(l), operations: l } }).sort(ordre)
      return { ...r, sous, valeur: arrondi(sous.reduce((t, s) => t + s.valeur, 0)), nombre: sous.reduce((t, s) => t + s.operations.length, 0) }
    }).sort(ordre),
  }
}
