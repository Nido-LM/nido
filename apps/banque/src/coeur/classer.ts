/** Range chaque opération : thème, marchand, virement entre ses comptes, charge régulière. Tout se calcule sur l'appareil. */
import { virementsInternes, type Nature, type Rythme, type Theme } from '../partage/lecteur'
import type { Operation } from './types'

export type Regles = Record<string, Theme>
export type OperationClassee = Operation & {
  compte: string; theme: Theme; nature: Nature; marchand: string; virement?: true; rythme?: Rythme
}

const simple = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

const VIREMENT = /\b(vir|vrt|virements?|wero|paylib)\b/
const PRELEVEMENT = /\b(prlv|prelevements?)\b/

// Du plus précis au plus général : le premier qui correspond gagne.
const MOTS: [Theme, RegExp][] = [
  ['impots', /\b(dgfip|impots?|taxes?|tresor public|finances publiques)\b/],
  ['animaux', /\b(veterinaires?|animaux|animalerie|zooplus|maxi ?zoo|croquettes?)\b/],
  ['energie', /\b(edf|engie|totalenergies|total ?energies electricite|eni|ekwateur|enedis|grdf|veolia|suez|saur|electricite|gaz|eau|energies?)\b/],
  ['transport', /\b(sncf|ratp|navigo|idf mobilites|uber(?! ?eats)|bolt|blablacar|essence|carburants?|station|peages?|autoroutes?|vinci|sanef|parking|stationnement|norauto|feu vert|garage|controle technique|esso|shell|avia|total|transports?|auto|voiture|vehicules?)\b/],
  ['abonnements', /\b(free|orange|sfr|bouygues telecom|sosh|red by|prixtel|netflix|spotify|deezer|disney|canal|icloud|apple com bill|google one|youtube|amazon prime|prime video|playstation|telephone|telephonie|internet|abonnements?|box)\b/],
  ['alimentation', /\b(carrefour|leclerc|auchan|lidl|aldi|intermarche|monoprix|franprix|casino|super u|hyper u|u express|picard|biocoop|naturalia|grand frais|boulangerie|boucherie|primeur|epicerie|supermarche|alimentation|courses)\b/],
  ['loisirs', /\b(restaurants?|resto|bar|cafe|brasserie|pizz\w*|mcdo\w*|burger\w*|kfc|uber ?eats|deliveroo|cinemas?|ugc|pathe|theatre|concert|fnac spectacles|booking|airbnb|hotel|voyages?|vacances|sport|basic ?fit|decathlon|steam|nintendo|loisirs|sorties?)\b/],
  ['sante', /\b(pharmacie|docteur|dr|medecins?|dentistes?|opticien|laboratoire|hopital|clinique|mutuelle|cpam|sante)\b/],
  ['logement', /\b(loyers?|syndic|copropriete|foncia|nexity|leroy merlin|castorama|brico\w*|ikea|assurance habitation|habitation|logement|maison)\b/],
  ['epargne', /\b(epargne|livret|ldds?|pel|assurance vie)\b/],
  ['banque', /\b(credit|prets?|echeance|cotisation|frais bancaires|commissions?|agios|banque|assurances?|interets)\b/],
  ['achats', /\b(amazon|amzn|cdiscount|fnac|darty|boulanger|zalando|vinted|aliexpress|temu|shein|leboncoin|zara|h&m|kiabi|action|paypal|shopping|vetements?|achats?)\b/],
]

const BRUIT = /\b(cb|carte|paiement|achat|prlv|prelevements?|sepa|vir|vrt|virements?|inst|instantane|fact(?:ure)?|recurrent|web|du|en|date|ref|mandat|de|faveur|par|recu|emis|envoye|europeen|sas|sarl|sa|eur)\b/g

/** Un nom court et stable : « CB BOULANGERIE DU PORT FACT 191226 » et « BOULANGERIE DU PORT 05/01 » donnent le même. */
export function marchand(libelle: string): string {
  const s = simple(libelle)
    .replace(/\[(iban|numero)\]/g, ' ')
    .replace(/\b\d{1,2}[/.-]\d{1,2}([/.-]\d{2,4})?\b/g, ' ')
    .replace(/\S*\d\S*/g, ' ')
    .replace(/[^a-z&' ]+/g, ' ')
  const mots = (s.replace(BRUIT, ' ').match(/\S{2,}/g) ?? []).slice(0, 3)
  const nom = mots.join(' ') || simple(libelle).replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim() || 'sans libelle'
  return nom[0].toUpperCase() + nom.slice(1)
}

function themeDe(o: Operation, nom: string, virement: boolean, regles: Regles): Theme {
  if (Object.hasOwn(regles, nom)) return regles[nom]
  // Le libellé d'abord : la catégorie de la banque est souvent plus vague.
  for (const t of [`${o.libelle} ${o.detail ?? ''}`, o.categorie ?? '']) {
    const s = simple(t)
    const trouve = MOTS.find(([, r]) => r.test(s))?.[0]
    if (trouve && !(virement && o.montant > 0)) return trouve
  }
  if (o.montant > 0) return virement || /salaire|revenu|paie/.test(simple(`${o.libelle} ${o.categorie ?? ''}`)) ? 'revenus' : 'autres'
  return virement ? 'virements' : 'autres'
}

const RYTHMES: [Rythme, number, number, number][] = [['mensuel', 25, 36, 3], ['trimestriel', 80, 100, 3], ['annuel', 350, 380, 2]]

/** Dépenses d'un même marchand qui tombent à intervalle régulier, pour un montant proche. */
function rythmeDe(l: OperationClassee[]): Rythme | undefined {
  const tri = [...l].sort((a, b) => a.date.localeCompare(b.date))
  const montants = tri.map((o) => -o.montant).sort((a, b) => a - b)
  const milieu = montants[montants.length >> 1]
  if (montants[0] < milieu * 0.6 || montants.at(-1)! > milieu * 1.6) return undefined
  const ecarts = tri.slice(1).map((o, i) => (Date.parse(o.date) - Date.parse(tri[i].date)) / 86_400_000)
  return RYTHMES.find(([, min, max, fois]) => tri.length >= fois && ecarts.every((e) => e >= min && e <= max))?.[0]
}

/** `ops` : toutes les opérations du coffre, pour reconnaître les virements d'un compte à l'autre. */
export function classer(ops: (Operation & { compte: string })[], regles: Regles = {}): OperationClassee[] {
  const l = ops.map((o): OperationClassee => {
    const s = simple(`${o.libelle} ${o.detail ?? ''}`)
    const virement = VIREMENT.test(s) && !PRELEVEMENT.test(s)
    const nom = marchand(o.libelle)
    return {
      ...o, marchand: nom, theme: themeDe(o, nom, virement, regles), nature: o.montant > 0 ? 'revenu' : 'depense',
      ...(virement ? { virement: true as const } : {}),
    }
  })
  const internes = virementsInternes(l)
  const groupes = new Map<string, OperationClassee[]>()
  for (const o of l) {
    if (internes.has(o.id)) {
      o.nature = 'interne'
      o.theme = 'virements'
    } else if (o.montant < 0) {
      const cle = `${o.compte}/${o.marchand}`
      groupes.set(cle, [...(groupes.get(cle) ?? []), o])
    }
  }
  for (const g of groupes.values()) {
    const rythme = rythmeDe(g)
    if (rythme) for (const o of g) o.rythme = rythme
  }
  return l
}
