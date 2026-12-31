import type { ClasseId, Cle } from './sorts'

export type Emplacement = 'chapeau' | 'cape' | 'amulette' | 'anneau' | 'ceinture' | 'bottes' | 'arme'
export const EMPLACEMENTS: { id: Emplacement; nom: string; n: number }[] = [
  { id: 'chapeau', nom: 'Chapeau', n: 1 }, { id: 'amulette', nom: 'Amulette', n: 1 }, { id: 'cape', nom: 'Cape', n: 1 }, { id: 'arme', nom: 'Arme', n: 1 },
  { id: 'ceinture', nom: 'Ceinture', n: 1 }, { id: 'anneau', nom: 'Anneau', n: 2 }, { id: 'bottes', nom: 'Bottes', n: 1 },
]
/** Lancers possibles d'une caractéristique : l'objet ramassé tire une valeur entre les deux. */
export type Jets = Partial<Record<Cle, [number, number]>>
export type Objet = {
  id: string; nom: string; desc?: string; niveau: number; prix: number
  genre: 'equipement' | 'ressource' | 'nourriture' | 'quete'
  ou?: Emplacement; jets?: Jets; panoplie?: string; pour?: ClasseId
  /** PV rendus en mangeant. */
  soin?: number
  /** Dessin de l'icône : motif et deux couleurs. */
  ico: [string, string, string]
}
const E = (id: string, nom: string, ou: Emplacement, niveau: number, jets: Jets, ico: [string, string, string], panoplie?: string, pour?: ClasseId): Objet => ({ id, nom, genre: 'equipement', ou, niveau, jets, ico, panoplie, pour, prix: 12 + niveau * 9 })
const R = (id: string, nom: string, niveau: number, prix: number, ico: [string, string, string], desc = ''): Objet => ({ id, nom, genre: 'ressource', niveau, prix, ico, desc })
const N = (id: string, nom: string, niveau: number, soin: number, prix: number, ico: [string, string, string]): Objet => ({ id, nom, genre: 'nourriture', niveau, soin, prix, ico, desc: `Rend ${soin} PV, hors combat.` })

export const OBJETS: Objet[] = [
  // Armes de départ et de forge : une par classe, à chaque palier.
  E('maillet', 'Maillet de charpentier', 'arme', 1, { terre: [2, 5] }, ['marteau', '#a87646', '#8b8f98'], undefined, 'cabosseur'),
  E('arc_noisetier', 'Arc en noisetier', 'arme', 1, { air: [2, 5] }, ['arc', '#a87646', '#efe6cf'], undefined, 'plumette'),
  E('baton_saule', 'Bâton de saule', 'arme', 1, { eau: [2, 5] }, ['baton', '#8d6a44', '#a7d46f'], undefined, 'sevine'),
  E('cloche_fele', 'Clochette fêlée', 'arme', 1, { feu: [2, 5] }, ['cloche', '#c98544', '#6d4a2c'], undefined, 'tintemps'),
  E('masse_cuivre', 'Masse de cuivre', 'arme', 5, { terre: [8, 13], vie: [5, 10], crit: [2, 4] }, ['marteau', '#7a4f30', '#d98a4a'], undefined, 'cabosseur'),
  E('arc_cuivre', 'Arc à poulies', 'arme', 5, { air: [8, 13], ini: [10, 20], crit: [2, 4] }, ['arc', '#d98a4a', '#efe6cf'], undefined, 'plumette'),
  E('baton_perle', 'Bâton à perle', 'arme', 5, { eau: [8, 13], soin: [1, 3], vie: [4, 8] }, ['baton', '#7a4f30', '#7fd0ee'], undefined, 'sevine'),
  E('cloche_cuivre', 'Cloche de cuivre', 'arme', 5, { feu: [8, 13], ini: [10, 20], crit: [2, 4] }, ['cloche', '#d98a4a', '#5a3a2e'], undefined, 'tintemps'),
  E('masse_ambre', 'Broyeur d’ambre', 'arme', 10, { terre: [16, 24], feu: [6, 12], degats: [2, 3], crit: [3, 5] }, ['marteau', '#4c3a38', '#f2a52c'], 'ambre', 'cabosseur'),
  E('arc_ambre', 'Arc d’ambre', 'arme', 10, { air: [16, 24], degats: [2, 3], portee: [1, 1], crit: [3, 5] }, ['arc', '#f2a52c', '#fff3cf'], 'ambre', 'plumette'),
  E('baton_ambre', 'Bâton d’ambre', 'arme', 10, { eau: [16, 24], terre: [6, 12], soin: [3, 5], vie: [10, 16] }, ['baton', '#4c3a38', '#f2a52c'], 'ambre', 'sevine'),
  E('cloche_ambre', 'Grand carillon d’ambre', 'arme', 10, { feu: [16, 24], degats: [2, 3], savoir: [4, 8], crit: [3, 5] }, ['cloche', '#f2a52c', '#4c3a38'], 'ambre', 'tintemps'),
  E('pelle_royale', 'Pelle royale', 'arme', 13, { vie: [20, 30], terre: [20, 28], feu: [10, 16], pa: [1, 1], tacle: [3, 5] }, ['pelle', '#5a3a2e', '#f7c544']),
  // Panoplie du Grelot, niveaux 1 à 3.
  E('chapeau_grelot', 'Bonnet à grelot', 'chapeau', 1, { vie: [4, 8], savoir: [1, 3] }, ['bonnet', '#d9574a', '#f7c544'], 'grelot'),
  E('cape_grelot', 'Capeline en peluche', 'cape', 2, { vie: [3, 7], ini: [5, 12] }, ['cape', '#d9574a', '#f3e2b0'], 'grelot'),
  E('anneau_grelot', 'Anneau qui tinte', 'anneau', 2, { terre: [2, 4], feu: [2, 4], eau: [2, 4], air: [2, 4] }, ['anneau', '#f7c544', '#d9574a'], 'grelot'),
  E('bottes_grelot', 'Chaussons doublés', 'bottes', 3, { vie: [3, 6], fuite: [2, 4] }, ['bottes', '#b8483e', '#f3e2b0'], 'grelot'),
  // Panoplie de l'Épi, niveaux 4 à 6.
  E('chapeau_epi', 'Chapeau de moisson', 'chapeau', 4, { vie: [8, 14], terre: [4, 8], eau: [4, 8] }, ['paille', '#e6bd55', '#b5562f'], 'epi'),
  E('ceinture_epi', 'Ceinture tressée', 'ceinture', 4, { vie: [6, 10], air: [4, 8], feu: [4, 8] }, ['ceinture', '#d9a94a', '#6f9a3c'], 'epi'),
  E('anneau_epi', 'Anneau de paille d’or', 'anneau', 5, { degats: [1, 2], butin: [5, 10] }, ['anneau', '#e6bd55', '#6f9a3c'], 'epi'),
  E('bottes_epi', 'Sabots crottés', 'bottes', 6, { vie: [8, 14], tacle: [2, 4], savoir: [3, 6] }, ['bottes', '#a87646', '#e6bd55'], 'epi'),
  // Panoplie de Mousse, niveaux 7 à 9.
  E('amulette_mousse', 'Pendentif de luciole', 'amulette', 7, { feu: [8, 13], air: [8, 13], ini: [15, 30] }, ['amulette', '#6f9a3c', '#f9e27a'], 'mousse'),
  E('cape_mousse', 'Manteau de mousse', 'cape', 7, { vie: [14, 22], rterre: [3, 6], reau: [3, 6] }, ['cape', '#5c7f3a', '#9ccb5b'], 'mousse'),
  E('ceinture_mousse', 'Ceinture de galets', 'ceinture', 8, { terre: [8, 13], eau: [8, 13], tacle: [2, 4] }, ['ceinture', '#7a7f78', '#9ccb5b'], 'mousse'),
  E('bottes_mousse', 'Bottes de sous-bois', 'bottes', 9, { pm: [1, 1], vie: [6, 12] }, ['bottes', '#4d6b33', '#9ccb5b'], 'mousse'),
  // Panoplie d'Ambre, niveaux 10 à 14.
  E('anneau_ambre', 'Anneau d’ambre vif', 'anneau', 10, { degats: [2, 4], crit: [2, 4], vie: [8, 14] }, ['anneau', '#8b8f98', '#f2a52c'], 'ambre'),
  E('amulette_ambre', 'Larme de lune', 'amulette', 11, { pa: [1, 1], vie: [10, 16] }, ['amulette', '#5a5f78', '#f2a52c'], 'ambre'),
  E('couronne_ambre', 'Couronne de l’Avale-Lune', 'chapeau', 12, { vie: [22, 32], terre: [10, 16], feu: [10, 16], eau: [10, 16], air: [10, 16] }, ['couronne', '#f2a52c', '#c8553d'], 'ambre'),
  E('cape_ambre', 'Cape du Terrier royal', 'cape', 12, { vie: [16, 26], degats: [2, 4], savoir: [6, 10] }, ['cape', '#6b3148', '#f2a52c'], 'ambre'),
  // Récolte.
  R('bois', 'Bois de pin', 1, 2, ['buche', '#a87646', '#e2b981']),
  R('bois_ancien', 'Bois ancien', 5, 5, ['buche', '#6b4a3a', '#c98f6a']),
  R('ble', 'Blé doré', 1, 2, ['epi', '#e6bd55', '#c89433']),
  R('avoine', 'Avoine bleue', 5, 5, ['epi', '#8fb6d9', '#5a86b0']),
  R('cuivre', 'Minerai de cuivre', 1, 3, ['minerai', '#8b8f98', '#d98a4a']),
  R('ambre_brut', 'Ambre brut', 6, 9, ['minerai', '#6b6470', '#f2a52c'], 'Un éclat tombé de la lune, encore tiède.'),
  R('ablette', 'Ablette', 1, 2, ['poisson', '#9cc7d9', '#5a86b0']),
  R('carpe', 'Carpe lanterne', 5, 6, ['poisson', '#f2a52c', '#c8553d']),
  R('menthe', 'Menthe grelotte', 1, 2, ['herbe', '#6fbf73', '#e8f6e0']),
  R('orchis', 'Orchis de lune', 5, 6, ['herbe', '#8d6fc4', '#f3e2b0']),
  // Créatures.
  R('peluche', 'Touffe de peluche', 1, 1, ['touffe', '#e9b08a', '#c9784f']),
  R('grelot', 'Grelot perdu', 1, 3, ['grelot', '#f7c544', '#b5762a']),
  R('petale', 'Pétale éternueur', 2, 1, ['petale', '#ef8fb0', '#f7d25a']),
  R('paille', 'Paille piquante', 3, 2, ['epi', '#e6d08a', '#b5964a']),
  R('piquant', 'Piquant', 3, 2, ['piquant', '#6b4a3a', '#d9b98a']),
  R('fane', 'Fane de radis', 4, 2, ['herbe', '#6f9a3c', '#d6426a']),
  R('bave', 'Bave propre', 4, 2, ['goutte', '#8fd6a0', '#dff6e4']),
  R('perle', 'Perle d’eau douce', 5, 8, ['perle', '#cfe9f4', '#7fb8d6']),
  R('aile', 'Aile de lumiole', 6, 4, ['aile', '#f9e27a', '#9ccb5b']),
  R('ecorce', 'Écorce ridée', 7, 4, ['ecorce', '#7a5a42', '#a98a63']),
  R('mousse', 'Mousse douce', 7, 3, ['touffe', '#7fae4a', '#4d7a35']),
  R('gravier', 'Gravier amical', 8, 4, ['minerai', '#9a948e', '#cfc8bd']),
  R('plume', 'Plume de Ventrillon', 9, 5, ['plume', '#5a86b0', '#efe6cf']),
  R('bec_os', 'Bec poli', 9, 9, ['bec', '#f0a23c', '#b5632a']),
  R('griffe', 'Griffe ambrée', 9, 6, ['griffe', '#f2a52c', '#7a4f30']),
  R('coeur_ambre', 'Cœur de lune', 13, 60, ['lune', '#f7c544', '#c9632b'], 'Le morceau que l’Avale-Lune avait gardé pour la fin.'),
  // À manger.
  N('pain', 'Pain du matin', 1, 30, 4, ['pain', '#d99a4e', '#f3d9a4']),
  N('tisane', 'Tisane de menthe', 1, 25, 4, ['fiole', '#6fbf73', '#e8f6e0']),
  N('friture', 'Friture d’ablettes', 2, 45, 7, ['assiette', '#efe6cf', '#9cc7d9']),
  N('galette', 'Galette bleue', 5, 80, 12, ['pain', '#7ea6cf', '#dbe9f5']),
  N('elixir', 'Élixir d’orchis', 6, 110, 18, ['fiole', '#8d6fc4', '#f3e2b0']),
  N('carpe_roti', 'Carpe rôtie', 6, 130, 20, ['assiette', '#efe6cf', '#f2a52c']),
  // Quêtes.
  { id: 'cle_terrier', nom: 'Clé du terrier', genre: 'quete', niveau: 8, prix: 0, ico: ['cle', '#f2a52c', '#7a4f30'], desc: 'Ouvre la grille du Terrier royal. Se casse à l’usage, évidemment.' },
  { id: 'lentille', nom: 'Lentille de la lanterne', genre: 'quete', niveau: 1, prix: 0, ico: ['perle', '#f9e27a', '#f2a52c'], desc: 'Elle a roulé loin du village.' },
  { id: 'lettre', nom: 'Lettre sans timbre', genre: 'quete', niveau: 1, prix: 0, ico: ['lettre', '#fff3cf', '#8d6fc4'], desc: '« Pour celui qui pêche. » L’encre est violette.' },
  { id: 'reponse', nom: 'Réponse de Nénesse', genre: 'quete', niveau: 1, prix: 0, ico: ['lettre', '#dff0ea', '#4f86a8'], desc: 'Quatre brouillons, une écaille. Elle sent un peu la mare.' },
  { id: 'ciseaux', nom: 'Ciseaux qui chantent', genre: 'quete', niveau: 1, prix: 0, ico: ['ciseaux', '#d98a4a', '#c06a9a'], desc: 'Ils donnent un sol, quand on coupe droit.' },
  { id: 'lampe', nom: 'Lampe qui ne se mange pas', genre: 'quete', niveau: 1, prix: 0, ico: ['lampe', '#f7c544', '#d98a4a'], desc: 'Verre épais, flamme d’ambre. Pour quelqu’un de grand.' },
]
export const OBJET: Record<string, Objet> = Object.fromEntries(OBJETS.map((o) => [o.id, o]))

/** Bonus selon le nombre d'objets portés : [2 objets, 3 objets, 4 objets et plus]. */
export const PANOPLIES: Record<string, { nom: string; paliers: Partial<Record<Cle, number>>[] }> = {
  grelot: { nom: 'Panoplie du Grelot', paliers: [{ vie: 6 }, { vie: 10, savoir: 5 }, { vie: 15, savoir: 8, terre: 6, feu: 6, eau: 6, air: 6 }] },
  epi: { nom: 'Panoplie de l’Épi', paliers: [{ vie: 10, butin: 5 }, { vie: 16, degats: 1, butin: 10 }, { vie: 24, degats: 2, butin: 15, pm: 1 }] },
  mousse: { nom: 'Panoplie de Mousse', paliers: [{ vie: 14, tacle: 3 }, { vie: 22, tacle: 4, rfeu: 6, rair: 6 }, { vie: 32, rfeu: 8, rair: 8, terre: 12, feu: 12, eau: 12, air: 12 }] },
  ambre: { nom: 'Panoplie d’Ambre', paliers: [{ degats: 2, vie: 12 }, { degats: 3, vie: 22, crit: 4 }, { degats: 5, vie: 34, crit: 6, pa: 1 }] },
}

/* ---------- Métiers ---------- */
export type MetierId = 'bucheron' | 'paysan' | 'mineur' | 'pecheur' | 'herboriste' | 'tailleur'
export type Recette = { o: string; metier: MetierId; niveau: number; avec: [string, number][] }
export const METIERS: Record<MetierId, { nom: string; geste: string; atelier: string; ico: string; recolte: { o: string; niveau: number }[] }> = {
  bucheron: { nom: 'Bûcheron', geste: 'Couper', atelier: 'Établi', ico: 'buche', recolte: [{ o: 'bois', niveau: 1 }, { o: 'bois_ancien', niveau: 5 }] },
  paysan: { nom: 'Paysan', geste: 'Faucher', atelier: 'Fournil', ico: 'epi', recolte: [{ o: 'ble', niveau: 1 }, { o: 'avoine', niveau: 5 }] },
  mineur: { nom: 'Mineur', geste: 'Creuser', atelier: 'Forge', ico: 'minerai', recolte: [{ o: 'cuivre', niveau: 1 }, { o: 'ambre_brut', niveau: 5 }] },
  pecheur: { nom: 'Pêcheur', geste: 'Pêcher', atelier: 'Fumoir', ico: 'poisson', recolte: [{ o: 'ablette', niveau: 1 }, { o: 'carpe', niveau: 5 }] },
  herboriste: { nom: 'Herboriste', geste: 'Cueillir', atelier: 'Alambic', ico: 'herbe', recolte: [{ o: 'menthe', niveau: 1 }, { o: 'orchis', niveau: 5 }] },
  tailleur: { nom: 'Tailleur', geste: '', atelier: 'Table à couture', ico: 'cape', recolte: [] },
}
export const RECETTES: Recette[] = [
  { o: 'cle_terrier', metier: 'mineur', niveau: 3, avec: [['cuivre', 5], ['griffe', 3]] },
  { o: 'pain', metier: 'paysan', niveau: 1, avec: [['ble', 3]] },
  { o: 'galette', metier: 'paysan', niveau: 5, avec: [['avoine', 3], ['ble', 2]] },
  { o: 'tisane', metier: 'herboriste', niveau: 1, avec: [['menthe', 3]] },
  { o: 'elixir', metier: 'herboriste', niveau: 5, avec: [['orchis', 3], ['bave', 1]] },
  { o: 'friture', metier: 'pecheur', niveau: 1, avec: [['ablette', 3]] },
  { o: 'carpe_roti', metier: 'pecheur', niveau: 5, avec: [['carpe', 2], ['menthe', 1]] },
  { o: 'arc_noisetier', metier: 'bucheron', niveau: 1, avec: [['bois', 5]] },
  { o: 'baton_saule', metier: 'bucheron', niveau: 1, avec: [['bois', 5]] },
  { o: 'arc_cuivre', metier: 'bucheron', niveau: 3, avec: [['bois', 10], ['cuivre', 6], ['piquant', 5]] },
  { o: 'baton_perle', metier: 'bucheron', niveau: 3, avec: [['bois', 10], ['perle', 3], ['bave', 5]] },
  { o: 'arc_ambre', metier: 'bucheron', niveau: 7, avec: [['bois_ancien', 12], ['ambre_brut', 8], ['plume', 8]] },
  { o: 'baton_ambre', metier: 'bucheron', niveau: 7, avec: [['bois_ancien', 12], ['ambre_brut', 8], ['mousse', 8]] },
  { o: 'maillet', metier: 'mineur', niveau: 1, avec: [['cuivre', 3], ['bois', 2]] },
  { o: 'cloche_fele', metier: 'mineur', niveau: 1, avec: [['cuivre', 4]] },
  { o: 'anneau_grelot', metier: 'mineur', niveau: 2, avec: [['cuivre', 4], ['grelot', 4]] },
  { o: 'masse_cuivre', metier: 'mineur', niveau: 3, avec: [['cuivre', 12], ['bois', 5], ['piquant', 5]] },
  { o: 'cloche_cuivre', metier: 'mineur', niveau: 3, avec: [['cuivre', 12], ['grelot', 6], ['bave', 4]] },
  { o: 'anneau_epi', metier: 'mineur', niveau: 4, avec: [['cuivre', 6], ['paille', 8], ['perle', 1]] },
  { o: 'amulette_mousse', metier: 'mineur', niveau: 5, avec: [['cuivre', 6], ['aile', 8], ['mousse', 4]] },
  { o: 'masse_ambre', metier: 'mineur', niveau: 7, avec: [['ambre_brut', 10], ['cuivre', 10], ['gravier', 8]] },
  { o: 'cloche_ambre', metier: 'mineur', niveau: 7, avec: [['ambre_brut', 10], ['cuivre', 10], ['aile', 8]] },
  { o: 'anneau_ambre', metier: 'mineur', niveau: 7, avec: [['ambre_brut', 6], ['griffe', 6]] },
  { o: 'amulette_ambre', metier: 'mineur', niveau: 8, avec: [['ambre_brut', 10], ['griffe', 8], ['coeur_ambre', 1]] },
  { o: 'chapeau_grelot', metier: 'tailleur', niveau: 1, avec: [['peluche', 5], ['grelot', 2]] },
  { o: 'cape_grelot', metier: 'tailleur', niveau: 1, avec: [['peluche', 5], ['petale', 4]] },
  { o: 'bottes_grelot', metier: 'tailleur', niveau: 2, avec: [['peluche', 6], ['grelot', 3], ['petale', 4]] },
  { o: 'chapeau_epi', metier: 'tailleur', niveau: 3, avec: [['paille', 7], ['fane', 5]] },
  { o: 'ceinture_epi', metier: 'tailleur', niveau: 3, avec: [['paille', 6], ['piquant', 6]] },
  { o: 'bottes_epi', metier: 'tailleur', niveau: 4, avec: [['bois', 6], ['paille', 6], ['bave', 5]] },
  { o: 'cape_mousse', metier: 'tailleur', niveau: 5, avec: [['mousse', 10], ['ecorce', 6]] },
  { o: 'ceinture_mousse', metier: 'tailleur', niveau: 6, avec: [['gravier', 8], ['mousse', 6]] },
  { o: 'bottes_mousse', metier: 'tailleur', niveau: 6, avec: [['plume', 8], ['mousse', 8], ['ecorce', 5]] },
]
