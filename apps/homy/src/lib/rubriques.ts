import { simple } from './recherche.ts'

// Catégories et sous-catégories du suivi des comptes, reprises de Bankin. L'id d'une sous-catégorie suffit à retrouver sa catégorie.
export type Sous = { id: string; nom: string; icone: string }
export type Rubrique = Sous & { teinte: string; entree?: true; sous: Sous[] }

export const AUTRES = 'dots'
const r = (id: string, nom: string, icone: string, teinte: string, sous: [id: string, nom: string, icone: string][]): Rubrique =>
  ({ id, nom, icone, teinte, sous: [...sous.map(([s, n, i]) => ({ id: `${id}-${s}`, nom: n, icone: i })), { id: `${id}-autres`, nom: `${nom} - Autres`, icone: AUTRES }] })

const entree = (id: string, nom: string, icone: string, teinte: string): Rubrique =>
  ({ id: `entree-${id}`, nom, icone, teinte, entree: true, sous: [{ id: `revenus-${id}`, nom, icone }] })

export const A_CLASSER = 'divers-a-classer'
export const RUBRIQUES: Rubrique[] = [
  r('logement', 'Logement', 'home', 'logement', [['decoration', 'Décoration', 'image'], ['jardin', 'Extérieur et jardin', 'tree'], ['entretien', 'Entretien', 'paint-roller'],
    ['assurance', 'Assurance habitation', 'home-shield'], ['charges', 'Charges diverses', 'wrench'], ['eau', 'Eau', 'droplet'], ['electricite', 'Électricité', 'bolt'], ['gaz', 'Gaz', 'flame'], ['loyer', 'Loyer', 'key']]),
  r('banque', 'Banque', 'building-bank', 'banque', [['epargne', 'Épargne', 'pig-money'], ['frais', 'Frais bancaires', 'receipt'], ['credit', 'Remboursement d’emprunt', 'hand-coins'], ['carte', 'Débit de carte', 'credit-card'], ['incidents', 'Incidents de paiement', 'warning']]),
  r('achats', 'Achats & Shopping', 'shopping-cart', 'achats', [['vetements', 'Vêtements et chaussures', 't-shirt'], ['high-tech', 'High-tech', 'laptop'], ['cadeaux', 'Cadeaux', 'gift'], ['livres', 'Livres', 'book'], ['musique', 'Musique', 'music'], ['films', 'Films', 'film'], ['sport', 'Articles de sport', 'basketball']]),
  r('alimentation', 'Alimentation & Restau.', 'fork-knife', 'alimentation', [['supermarche', 'Supermarché et épicerie', 'shopping-bag'], ['restaurants', 'Restaurants', 'storefront'], ['fast-food', 'Fast-food', 'hamburger'], ['cafe', 'Café', 'coffee']]),
  r('sante', 'Santé', 'first-aid', 'sante', [['medecin', 'Médecin', 'stethoscope'], ['pharmacie', 'Pharmacie', 'pill'], ['dentiste', 'Dentiste', 'tooth'], ['opticien', 'Opticien', 'eyeglasses'], ['mutuelle', 'Mutuelle', 'heartbeat']]),
  r('transport', 'Auto & Transports', 'car', 'transport', [['carburant', 'Carburant', 'gas-station'], ['assurance', 'Assurance véhicule', 'home-shield'], ['entretien', 'Entretien véhicule', 'wrench'], ['parking', 'Stationnement', 'letter-p'], ['peage', 'Péage', 'ticket'], ['commun', 'Transports en commun', 'bus'], ['train', 'Train', 'train'], ['avion', 'Avion', 'airplane'], ['location', 'Location de véhicule', 'key']]),
  r('pro', 'Dépenses pro', 'briefcase', 'energie', [['frais', 'Notes de frais', 'receipt'], ['fournitures', 'Fournitures de bureau', 'paperclip'], ['services', 'Services en ligne', 'cloud'], ['publicite', 'Publicité', 'megaphone'], ['comptable', 'Comptabilité', 'calculator'], ['cotisations', 'Cotisations sociales', 'users']]),
  r('loisirs', 'Loisirs & Sorties', 'rocket', 'loisirs', [['bars', 'Bars et sorties', 'glass-full'], ['divertissement', 'Divertissements', 'ticket'], ['voyages', 'Voyages et vacances', 'beach'], ['hotels', 'Hôtels', 'bed'], ['sport', 'Sport', 'barbell'], ['hobbies', 'Hobbies', 'puzzle'], ['animaux', 'Animaux', 'cat']]),
  r('retraits', 'Retraits, Chq. et Vir.', 'wallet', 'epargne', [['retraits', 'Retraits', 'money'], ['cheques', 'Chèques', 'pencil'], ['virements', 'Virements', 'arrows']]),
  r('abonnements', 'Abonnements', 'device-mobile', 'abonnements', [['mobile', 'Téléphone mobile', 'device-mobile'], ['internet', 'Internet', 'wifi'], ['tv', 'Télé et streaming', 'device-tv'], ['musique', 'Musique', 'music'], ['fixe', 'Téléphone fixe', 'phone']]),
  r('divers', 'Divers', 'folder', 'autres', [['a-classer', 'À classer', 'question'], ['assurance', 'Assurances', 'umbrella'], ['dons', 'Dons', 'hand-heart'], ['pressing', 'Pressing', 't-shirt'], ['tabac', 'Tabac', 'smoking']]),
  r('esthetique', 'Esthétique & Soins', 'flower', 'animaux', [['coiffeur', 'Coiffeur', 'scissors'], ['cosmetique', 'Cosmétique', 'sparkle'], ['spa', 'Spa et massage', 'bathtub']]),
  r('impots', 'Impôts & Taxes', 'scales', 'impots', [['revenu', 'Impôt sur le revenu', 'percent'], ['fonciers', 'Impôts fonciers', 'home'], ['amendes', 'Amendes', 'warning'], ['taxes', 'Taxes', 'receipt']]),
  r('scolarite', 'Scolarité & Enfants', 'pencil', 'scolarite', [['creche', 'Crèche et garde', 'baby'], ['ecole', 'École', 'student'], ['fournitures', 'Fournitures scolaires', 'backpack'], ['jouets', 'Jouets', 'lego'], ['pensions', 'Pensions', 'hand-coins']]),
  // Les entrées : chacune est une catégorie à part, pour voir d'un coup d'œil ce qui est un salaire ou un virement.
  entree('salaires', 'Salaires', 'briefcase', 'alimentation'), entree('virements', 'Virements reçus', 'arrows', 'sante'), entree('remboursements', 'Remboursements', 'receipt', 'abonnements'),
  entree('allocations', 'Allocations et pensions', 'hand-coins', 'scolarite'), entree('ventes', 'Ventes', 'tag', 'achats'), entree('interets', 'Intérêts', 'percent', 'epargne'),
  entree('autres', 'Autres entrées', 'trend-up', 'autres'),
]

// Nido Banque ne donne qu'un thème large : voici où va une opération tant que personne ne l'a rangée.
const PAR_THEME: Record<string, string> = {
  logement: 'logement-autres', energie: 'logement-charges', abonnements: 'abonnements-autres', alimentation: 'alimentation-autres', animaux: 'loisirs-animaux',
  transport: 'transport-autres', loisirs: 'loisirs-autres', banque: 'banque-autres', epargne: 'banque-epargne', achats: 'achats-autres', sante: 'sante-autres',
  impots: 'impots-autres', virements: 'retraits-virements',
}
// Une entrée se reconnaît à son libellé, dans cet ordre : « VIR SALAIRE » est un salaire, pas un simple virement.
const ENTREES: [RegExp, string][] = [
  [/\b(salaires?|paie|remuneration|traitement net)\b/, 'revenus-salaires'],
  [/\b(caf|cnaf|france travail|pole emploi|allocations?|pensions?|retraite|carsat|agirc|msa)\b/, 'revenus-allocations'],
  [/\b(cpam|ameli|assurance maladie|mutuelle|rembt?|remboursements?|dgfip|finances publiques)\b/, 'revenus-remboursements'],
  [/\b(vinted|leboncoin|ebay)\b/, 'revenus-ventes'],
  [/\b(interets?|dividendes?)\b/, 'revenus-interets'],
  [/\b(vir|vrt|virements?|wero|paylib|lydia)\b/, 'revenus-virements'],
]
type Lue = { theme: string; nature: string; libelle: string; marchand?: string; detail?: string }
export const sousParDefaut = (o: Lue) => {
  if (o.nature !== 'revenu') return PAR_THEME[o.theme] ?? A_CLASSER
  const texte = simple(`${o.marchand ?? ''} ${o.libelle} ${o.detail ?? ''}`).replace(/[^a-z0-9]+/g, ' ')
  return ENTREES.find(([mots]) => mots.test(texte))?.[1] ?? (o.theme === 'virements' ? 'revenus-virements' : 'revenus-autres')
}

export const nomLibre = (l: { nom: string }[], nom: string) => !!nom.trim() && !l.some((x) => x.nom.toLowerCase() === nom.trim().toLowerCase())
export const ajouterRubrique = (l: Rubrique[], n: { nom: string; icone: string; teinte: string; entree?: true }, id: string = crypto.randomUUID()): Rubrique[] =>
  [...l, { ...r(id, n.nom.trim(), n.icone, n.teinte, []), ...(n.entree && { entree: true, sous: [{ id: `${id}-autres`, nom: n.nom.trim(), icone: n.icone }] }) }]
export const ajouterSous = (l: Rubrique[], id: string, n: { nom: string; icone: string }, sous: string = crypto.randomUUID()): Rubrique[] =>
  l.map((x) => (x.id === id ? { ...x, sous: [...x.sous, { id: sous, nom: n.nom.trim(), icone: n.icone }] } : x))

/** Une ligne de la table homy_rubriques. `parent` : la catégorie d'une sous-catégorie ; vide, c'est une catégorie. */
export type RubriquePerso = { id: string; parent: string | null; nom: string; icone: string; teinte: string; entree: boolean }
/** Une ligne de la table homy_apparences. `qui` : « commun », ou la personne à qui appartient l'onglet. */
export type Apparence = { qui: string; cible: string; nom: string; icone: string; teinte: string | null }
/** Les noms, les icônes et les couleurs choisis dans les réglages. Une catégorie d'entrées et son unique sous-catégorie vont ensemble. */
const habiller = (l: Rubrique[], apparences: Apparence[], qui: string): Rubrique[] => {
  const a = new Map(apparences.filter((x) => x.qui === qui).map((x) => [x.cible, x]))
  return !a.size ? l : l.map((x) => {
    const { nom, icone, teinte } = { ...x, ...a.get(x.id) }
    const meme = (s: Sous) => (x.entree && x.sous.length === 1 ? { nom, icone } : s.id === `${x.id}-autres` ? { nom: `${nom} - Autres` } : {})
    return { ...x, nom, icone, teinte: teinte ?? x.teinte, sous: x.sous.map((s) => { const f = a.get(s.id); return { ...s, ...meme(s), ...(f && { nom: f.nom, icone: f.icone }) } }) }
  })
}
/** La liste de départ, avec les catégories et sous-catégories créées par le foyer, et l'apparence choisie dans les réglages. */
export const rubriquesAvec = (persos: RubriquePerso[], apparences: Apparence[] = [], qui = 'commun'): Rubrique[] => {
  const avec = persos.filter((p) => !p.parent).reduce((l, p) => ajouterRubrique(l, { nom: p.nom, icone: p.icone, teinte: p.teinte, ...(p.entree && { entree: true as const }) }, p.id), RUBRIQUES)
  // « revenus » : l'ancienne catégorie unique des entrées. Ce qui avait été créé dedans devient une catégorie.
  const enfants = persos.filter((p) => p.parent)
  const complete = enfants.filter((p) => p.parent !== 'revenus').reduce((l, p) => ajouterSous(l, p.parent!, p, p.id), avec)
  const anciennes = enfants.filter((p) => p.parent === 'revenus').map((p): Rubrique => ({ id: `entree-${p.id}`, nom: p.nom, icone: p.icone, teinte: p.teinte, entree: true, sous: [{ id: p.id, nom: p.nom, icone: p.icone }] }))
  return habiller([...complete, ...anciennes], apparences, qui)
}
