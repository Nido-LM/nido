import { arrondi, moisDe } from './budget.ts'
import { apprendre, type Exemple } from './apprendre.ts'
import { A_CLASSER, sousParDefaut, type Rubrique } from './rubriques.ts'

// Les comptes d'une personne, mois par mois. Même format que le partage de Nido Banque (montants en centimes, dépenses négatives) :
// le lecteur de Max se branchera ici sans conversion.
export type Operation = {
  id: string; compte: string; date: string; montant: number; theme: string
  /** « interne » : virement entre deux comptes connus, ni dépense ni revenu. */
  nature: 'depense' | 'revenu' | 'interne'
  libelle: string; marchand?: string
  /** Revient à intervalle régulier : abonnement, assurance… */
  rythme?: 'mensuel' | 'trimestriel' | 'annuel'
  /** Sous-catégorie choisie dans Homy ; sans elle, on la déduit du thème. */
  sous?: string
}
export type Comptes = { comptes: { id: string; nom: string; proprietaire: string | null; solde?: { montant: number; date: string } }[]; operations: Operation[] }

export const nomOperation = (o: Operation) => o.marchand || o.libelle || 'Sans libellé'
const total = (ops: Operation[]) => arrondi(Math.abs(ops.reduce((t, o) => t + o.montant, 0)) / 100)

/** Les opérations d'une personne, chacune avec sa sous-catégorie : le choix fait à la main, sinon celui d'une dépense identique ou similaire. */
export function rangerSuivi({ comptes, operations }: Comptes, personne: string, choix: { operation: string; sous?: string | null; seule: boolean }[]): Comptes {
  const siens = new Set(comptes.filter((c) => c.proprietaire === personne).map((c) => c.id))
  const ops = operations.filter((o) => siens.has(o.compte))
  const faits = new Map(choix.filter((c) => c.sous).map((c): [string, Exemple] => [c.operation, { vers: c.sous!, seule: c.seule }]))
  const su = apprendre(ops, faits)
  return { comptes, operations: ops.map((o) => {
    const a = su(o)
    const sous = faits.get(o.id)?.vers ?? a.meme ?? a.proche ?? (sousParDefaut(o.theme, o.nature === 'revenu') === A_CLASSER ? a.enseigne : undefined)
    return sous ? { ...o, sous } : o
  }) }
}

export type Vue = 'entrees' | 'sorties' | 'recurrences'
const garde: Record<Vue, (o: Operation) => boolean> = {
  entrees: (o) => o.nature === 'revenu',
  sorties: (o) => o.nature === 'depense',
  recurrences: (o) => o.nature === 'depense' && !!o.rythme,
}

// Un mois des comptes d'une personne (ou d'un seul de ses comptes), en euros : chaque catégorie et ses sous-catégories,
// la plus grosse d'abord, puis les vides par ordre alphabétique.
export function analyse({ comptes, operations }: Comptes, rubriques: Rubrique[], personne: string, mois: number, vue: Vue, compte = '') {
  const siens = new Set(comptes.filter((c) => c.proprietaire === personne && (!compte || c.id === compte)).map((c) => c.id))
  const ops = operations.filter((o) => siens.has(o.compte) && moisDe(o.date) === mois && garde[vue](o)).sort((a, b) => b.date.localeCompare(a.date))
  const connues = new Set(rubriques.flatMap((r) => r.sous.map((s) => s.id)))
  const parSous = new Map<string, Operation[]>()
  for (const o of ops) {
    const id = o.sous && connues.has(o.sous) ? o.sous : sousParDefaut(o.theme, o.nature === 'revenu')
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
