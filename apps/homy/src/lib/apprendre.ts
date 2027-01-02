// Une dépense rangée à la main sert d'exemple : les mêmes, puis celles qui lui ressemblent, vont au même endroit, les mois suivants aussi.
import { simple } from './recherche.ts'
import type { Operation } from './suivi.ts'

// Ce que la banque ajoute autour du nom, et les intermédiaires de paiement : le vrai commerçant est derrière.
const VIDES = new Set(['carte', 'paiement', 'achat', 'facture', 'prlv', 'prelevement', 'sepa', 'vir', 'virement', 'inst', 'chez', 'les', 'des', 'the', 'sas', 'sarl', 'eurl',
  'paypal', 'sumup', 'zettle', 'stripe', 'www', 'com'])
// Premiers mots qui ne disent pas de quel commerçant il s'agit : « Mme Durand » n'est pas « Mme Martin ».
const VAGUES = new Set(['mme', 'mlle', 'monsieur', 'madame', 'credit', 'banque', 'societe', 'compagnie', 'caisse', 'remboursement', 'cheque', 'retrait', 'saint', 'grand', 'petit', 'maison', 'france', 'paris'])

const mots = (o: Operation) => simple(o.marchand || o.libelle).split(/[^a-z0-9]+/).filter((m) => m && !/\d/.test(m))
/** La même dépense : même commerçant, sinon même libellé une fois les dates et les numéros retirés. */
const cle = (o: Operation) => { const m = mots(o).join(' '); const nom = m.length > 2 ? m : o.marchand; return nom ? `${o.nature}/${nom}` : null }
/** L'enseigne : « Carrefour » pour Carrefour City comme pour Carrefour Market. Jamais pour un virement, qui va à une personne. */
const enseigne = (o: Operation) => {
  const m = o.theme === 'virements' ? undefined : mots(o).find((x) => x.length > 2 && !VIDES.has(x))
  return m && !VAGUES.has(m) ? `${o.nature}/${m}` : null
}

export const identiques = (a: Operation, b: Operation) => a.id === b.id || (!!cle(a) && cle(a) === cle(b))
export const semblables = (o: Operation, ops: Operation[]) => ops.filter((x) => identiques(o, x) || (!!enseigne(o) && enseigne(o) === enseigne(x)))

export type Exemple = { vers: string | null; seule: boolean }

/**
 * Ce que les choix déjà faits disent d'une dépense. `meme` : la même dépense (le choix le plus récent gagne ; null : ne pas compter).
 * `proche` : même enseigne et même thème ; `enseigne` : même enseigne seulement. Si les exemples se contredisent, rien.
 */
export function apprendre(ops: Operation[], faits: Map<string, Exemple>) {
  const memes = new Map<string, { vers: string | null; o: Operation }>()
  for (const o of [...ops].sort((a, b) => a.date.localeCompare(b.date))) {
    const f = faits.get(o.id), k = cle(o)
    if (f && !f.seule && k) memes.set(k, { vers: f.vers, o })
  }
  const parEnseigne = new Map<string, { vers: string | null; theme: string }[]>()
  for (const { vers, o } of memes.values()) {
    const e = enseigne(o)
    if (e) parEnseigne.set(e, [...(parEnseigne.get(e) ?? []), { vers, theme: o.theme }])
  }
  const daccord = (l: { vers: string | null }[]) => (l.length && l.every((x) => x.vers === l[0].vers) ? l[0].vers ?? undefined : undefined)
  return (o: Operation): { meme?: string | null; proche?: string; enseigne?: string } => {
    const k = cle(o), e = enseigne(o)
    const l = (e && parEnseigne.get(e)) || []
    return { meme: k ? memes.get(k)?.vers : undefined, proche: daccord(l.filter((x) => x.theme === o.theme)), enseigne: daccord(l) }
  }
}
