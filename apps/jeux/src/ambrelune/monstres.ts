import type { Stats } from './sorts'

/** `loin` : préfère garder ses distances. `butin` : [objet, chance de base en %]. */
export type Monstre = {
  id: string; nom: string; desc: string; niveau: number; vie: number; pa: number; pm: number; stats: Stats; sorts: string[]
  xp: number; lunes: [number, number]; butin: [string, number][]; loin?: boolean; invoque?: boolean; /** Mannequin d'entraînement : encaisse sans jamais tomber. */ mannequin?: boolean; chef?: boolean; taille?: number
}
const m = (id: string, nom: string, niveau: number, vie: number, pa: number, pm: number, sorts: string[], stats: Stats, xp: number, lunes: [number, number], butin: [string, number][], desc: string, plus: Partial<Monstre> = {}): Monstre =>
  ({ id, nom, niveau, vie, pa, pm, sorts, stats, xp, lunes, butin, desc, ...plus })

export const MONSTRES: Monstre[] = [
  m('toupin', 'Toupin', 1, 20, 4, 3, ['toupie'], { rair: 10, rterre: -10, ini: 20 }, 11, [1, 3], [['peluche', 55], ['grelot', 22], ['chapeau_grelot', 2]], 'Une boule de poils qui tourne sur elle-même dès qu’elle est contente. Ou fâchée.'),
  m('pollinette', 'Pollinette', 2, 18, 5, 3, ['pollen'], { rair: 15, rfeu: -15, ini: 35 }, 15, [1, 4], [['petale', 55], ['grelot', 25], ['cape_grelot', 2]], 'Une fleur montée sur pattes. Elle éternue exprès.', { loin: true }),
  m('epilou', 'Gerbeux', 3, 34, 5, 3, ['picotis', 'herisse'], { rterre: 15, rfeu: -20, tacle: 3 }, 26, [2, 5], [['paille', 55], ['piquant', 30], ['ceinture_epi', 2]], 'Un porc-épic qui s’est roulé dans le blé, et qui a gardé le style.'),
  m('radichef', 'Radichef', 4, 38, 6, 3, ['racinade', 'semis'], { rterre: 10, reau: 10, rfeu: -15 }, 34, [3, 6], [['fane', 50], ['piquant', 20], ['chapeau_epi', 2]], 'Il commande un potager entier, et il ne supporte pas la vinaigrette.', { loin: true }),
  m('gobulle', 'Gobulle', 4, 36, 6, 4, ['bulle', 'langue'], { reau: 20, rair: -15 }, 34, [3, 6], [['bave', 50], ['perle', 14], ['bottes_epi', 2]], 'Une grenouille qui garde sa réserve d’air sur le dos.'),
  m('nenuflan', 'Nénuflan', 5, 48, 6, 2, ['claque', 'eaudouce'], { reau: 25, rterre: -15, tacle: 4 }, 42, [3, 7], [['bave', 40], ['perle', 20], ['anneau_epi', 2]], 'Mi-nénuphar, mi-dessert. Il soigne ses copains, ce qui est agaçant.'),
  m('lumiole', 'Lumiole', 6, 40, 6, 4, ['lueur', 'eblouir'], { rfeu: 25, reau: -20, ini: 50, fuite: 4 }, 54, [4, 8], [['aile', 48], ['ambre_brut', 12], ['amulette_mousse', 2]], 'Une luciole qui a avalé une lanterne.', { loin: true }),
  m('souchard', 'Souchard', 7, 74, 6, 2, ['buche', 'racines'], { rterre: 20, reau: 10, rfeu: -25, tacle: 7 }, 72, [4, 9], [['ecorce', 50], ['mousse', 40], ['cape_mousse', 2]], 'Une vieille souche de mauvaise humeur depuis trois cents ans.'),
  m('cailloutin', 'Cailloutin', 8, 70, 6, 3, ['jet', 'roulade'], { rterre: 30, rair: -20, tacle: 5 }, 84, [5, 10], [['gravier', 50], ['ambre_brut', 24], ['ceinture_mousse', 2]], 'Des cailloux qui se sont pris d’amitié autour d’un éclat d’ambre.'),
  m('ventrillon', 'Ventrillon', 9, 68, 6, 5, ['bec', 'rafale'], { rair: 25, rterre: -10, fuite: 5, ini: 60 }, 100, [6, 12], [['plume', 50], ['bec_os', 20], ['bottes_mousse', 2]], 'Trop rond pour voler, trop fier pour l’admettre.'),
  m('taupinot', 'Taupinot', 9, 60, 6, 4, ['griffambre', 'eclat'], { rfeu: 20, reau: -20, tacle: 3 }, 104, [6, 12], [['griffe', 50], ['ambre_brut', 30], ['anneau_ambre', 2]], 'Une taupe mineuse. Elle creuse pour le patron, et le patron a faim.'),
  m('avalelune', 'Taupambre l’Avale-Lune', 13, 260, 8, 4, ['pelle', 'avalune', 'eboulis', 'terrier'], { rterre: 20, rfeu: 20, reau: -10, rair: 0, tacle: 10, ini: 80 }, 900, [80, 130], [['coeur_ambre', 100], ['griffe', 80], ['couronne_ambre', 14], ['cape_ambre', 14], ['pelle_royale', 9]], 'Il a trouvé un morceau de lune au fond de son terrier. Il l’a mangé. Il en veut d’autres.', { chef: true, taille: 1.7 }),
  m('radinette', 'Radinette', 2, 12, 4, 3, ['racinade'], {}, 0, [0, 0], [], 'Le petit personnel du potager.', { invoque: true, taille: 0.7 }),
  m('bourgeon', 'Bourgeon', 3, 26, 5, 4, ['morsure'], { terre: 10 }, 0, [0, 0], [], 'Un allié sorti de terre.', { invoque: true, taille: 0.85 }),
  m('mannequin', 'Épouvantail', 1, 500, 0, 0, [], { ini: -999, tacle: -99 }, 0, [0, 0], [], 'Il encaisse tout, il ne rend rien, et il ne se plaint jamais.', { mannequin: true }),
]
export const MONSTRE: Record<string, Monstre> = Object.fromEntries(MONSTRES.map((x) => [x.id, x]))
