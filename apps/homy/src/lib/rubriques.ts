// Catégories et sous-catégories du suivi des comptes, reprises de Bankin. L'id d'une sous-catégorie suffit à retrouver sa catégorie.
export type Sous = { id: string; nom: string; icone: string }
export type Rubrique = Sous & { teinte: string; entree?: true; sous: Sous[] }

export const AUTRES = 'dots'
const r = (id: string, nom: string, icone: string, teinte: string, sous: [id: string, nom: string, icone: string][]): Rubrique =>
  ({ id, nom, icone, teinte, sous: [...sous.map(([s, n, i]) => ({ id: `${id}-${s}`, nom: n, icone: i })), { id: `${id}-autres`, nom: `${nom} - Autres`, icone: AUTRES }] })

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
  { ...r('revenus', 'Revenus', 'trend-up', 'revenus', [['salaires', 'Salaires', 'briefcase'], ['remboursements', 'Remboursements', 'arrows'], ['allocations', 'Allocations et pensions', 'hand-coins'], ['ventes', 'Ventes', 'tag']]), entree: true },
]

// Nido Banque ne donne qu'un thème large : voici où va une opération tant que personne ne l'a rangée.
const PAR_THEME: Record<string, string> = {
  logement: 'logement-autres', energie: 'logement-charges', abonnements: 'abonnements-autres', alimentation: 'alimentation-autres', animaux: 'loisirs-animaux',
  transport: 'transport-autres', loisirs: 'loisirs-autres', banque: 'banque-autres', epargne: 'banque-epargne', achats: 'achats-autres', sante: 'sante-autres',
  impots: 'impots-autres', virements: 'retraits-virements',
}
export const sousParDefaut = (theme: string, entree: boolean) => (entree ? 'revenus-autres' : PAR_THEME[theme] ?? A_CLASSER)

export const nomLibre = (l: { nom: string }[], nom: string) => !!nom.trim() && !l.some((x) => x.nom.toLowerCase() === nom.trim().toLowerCase())
export const ajouterRubrique = (l: Rubrique[], n: { nom: string; icone: string; teinte: string; entree?: true }, id: string = crypto.randomUUID()): Rubrique[] =>
  [...l, { ...r(id, n.nom.trim(), n.icone, n.teinte, []), ...(n.entree && { entree: true }) }]
export const ajouterSous = (l: Rubrique[], id: string, n: { nom: string; icone: string }, sous: string = crypto.randomUUID()): Rubrique[] =>
  l.map((x) => (x.id === id ? { ...x, sous: [...x.sous, { id: sous, nom: n.nom.trim(), icone: n.icone }] } : x))

/** Une ligne de la table homy_rubriques. `parent` : la catégorie d'une sous-catégorie ; vide, c'est une catégorie. */
export type RubriquePerso = { id: string; parent: string | null; nom: string; icone: string; teinte: string; entree: boolean }
/** La liste de départ, avec les catégories et sous-catégories créées par le foyer. */
export const rubriquesAvec = (persos: RubriquePerso[]): Rubrique[] => {
  const avec = persos.filter((p) => !p.parent).reduce((l, p) => ajouterRubrique(l, { nom: p.nom, icone: p.icone, teinte: p.teinte, ...(p.entree && { entree: true as const }) }, p.id), RUBRIQUES)
  return persos.filter((p) => p.parent).reduce((l, p) => ajouterSous(l, p.parent!, p, p.id), avec)
}
