import type { Zone } from './grille'

export type Elt = 'terre' | 'feu' | 'eau' | 'air'
export const ELTS: Elt[] = ['terre', 'feu', 'eau', 'air']
/** Toutes les caractéristiques : celles qu'on monte soi-même, et celles qui ne viennent que de l'équipement. */
export type Cle =
  | 'vie' | 'pa' | 'pm' | 'portee' | 'ini' | 'crit' | 'savoir' | Elt | 'degats' | 'soin' | 'butin' | 'tacle' | 'fuite'
  | 'rterre' | 'rfeu' | 'reau' | 'rair' | 'invoc'
export type Stats = Partial<Record<Cle, number>>
export const NOMS: Record<Cle, string> = {
  vie: 'Vigueur', pa: 'PA', pm: 'PM', portee: 'Portée', ini: 'Vivacité', crit: '% critique', savoir: 'Savoir',
  terre: 'Poigne', feu: 'Ardeur', eau: 'Flair', air: 'Adresse', degats: 'Dégâts', soin: 'Soins', butin: 'Chance de butin',
  tacle: 'Tacle', fuite: 'Fuite', rterre: '% rés. Terre', rfeu: '% rés. Feu', reau: '% rés. Eau', rair: '% rés. Air', invoc: 'Invocations',
}
export const COULEUR_ELT: Record<Elt, string> = { terre: '#b9854a', feu: '#ee6b3b', eau: '#3e9fd8', air: '#58b368' }
export const NOM_ELT: Record<Elt, string> = { terre: 'Terre', feu: 'Feu', eau: 'Eau', air: 'Air' }

type Qui = 'soi' | 'allies' | 'ennemis'
/** Un effet de sort. `q` restreint qui il touche ; sans `q`, un effet touche tous ceux qui sont dans la zone. */
export type Effet =
  | { t: 'degats' | 'vol'; e: Elt; v: [number, number]; q?: Qui }
  | { t: 'soin'; v: [number, number]; q?: Qui }
  | { t: 'pousse' | 'attire' | 'recul'; n: number; q?: Qui }
  | { t: 'bonus'; k: Cle; v: number; d: number; q?: Qui }
  | { t: 'poison'; e: Elt; v: number; d: number; q?: Qui }
  | { t: 'bouclier'; v: number; d: number; q?: Qui }
  | { t: 'saut' }
  | { t: 'echange' }
  | { t: 'invoque'; m: string }
  | { t: 'glyphe'; e: Elt; v: number; d: number; z: Zone }

export type Sort = {
  id: string; nom: string; desc: string; niveau: number
  pa: number; portee: [number, number]
  /** Portée modifiable par les bonus. */
  modif?: boolean
  ligne?: boolean
  /** Passe par-dessus les obstacles. */
  sansVue?: boolean
  /** La case visée doit être vide. */
  vide?: boolean
  zone?: Zone
  crit?: number
  parTour?: number
  parCible?: number
  recharge?: number
  effets: Effet[]
  /** Icône : couleur de fond et motif, dessinés dans rendu/icones.ts. */
  ico: [string, string]
}

const S = (id: string, nom: string, niveau: number, pa: number, portee: [number, number], ico: [string, string], effets: Effet[], plus: Partial<Sort>, desc: string): Sort =>
  ({ id, nom, niveau, pa, portee, ico, effets, desc, crit: 5, ...plus })

export type ClasseId = 'cabosseur' | 'plumette' | 'sevine' | 'tintemps'
export type Classe = { id: ClasseId; nom: string; titre: string; desc: string; elts: Elt[]; vie: number; conseil: Elt; couleurs: [string, string, string]; sorts: Sort[] }

export const CLASSES: Classe[] = [
  {
    id: 'cabosseur', nom: 'Cabosseur', titre: 'Le marteau d’abord, les questions ensuite', elts: ['terre', 'feu'], vie: 58, conseil: 'terre', couleurs: ['#c8553d', '#f0c06a', '#5a3a2e'],
    desc: 'Au contact, il encaisse et frappe fort. Facile à prendre en main.',
    sorts: [
      S('marteloche', 'Marteloche', 1, 3, [1, 1], ['#b9854a', 'marteau'], [{ t: 'degats', e: 'terre', v: [9, 13] }], { parTour: 2, crit: 10 }, 'Un grand coup de marteau, au contact.'),
      S('epaule', 'Coup d’épaule', 1, 2, [1, 1], ['#8d6a4a', 'pousse'], [{ t: 'degats', e: 'terre', v: [4, 6] }, { t: 'pousse', n: 2 }], { parTour: 2 }, 'Repousse de 2 cases. Contre un obstacle, ça fait encore plus mal.'),
      S('enjambee', 'Grande enjambée', 1, 4, [1, 4], ['#e0a63f', 'saut'], [{ t: 'saut' }], { vide: true, sansVue: true, recharge: 3, crit: 0 }, 'Bondit sur une case libre, par-dessus tout.'),
      S('braillard', 'Cri de ralliement', 3, 2, [0, 0], ['#d9574a', 'cri'], [{ t: 'bonus', k: 'degats', v: 3, d: 3, q: 'allies' }], { zone: { f: 'cercle', n: 3 }, recharge: 4, crit: 0 }, 'Les alliés proches frappent plus fort pendant 3 tours.'),
      S('seisme', 'Séisme de poche', 5, 4, [0, 0], ['#a0703c', 'seisme'], [{ t: 'degats', e: 'terre', v: [10, 14], q: 'ennemis' }], { zone: { f: 'cercle', n: 2 }, parTour: 1 }, 'La terre tremble autour de lui, jusqu’à 2 cases.'),
      S('caboche', 'Caboche dure', 7, 3, [0, 0], ['#7a8a99', 'bouclier'], [{ t: 'bouclier', v: 22, d: 2, q: 'soi' }, { t: 'bonus', k: 'tacle', v: 8, d: 2, q: 'soi' }], { recharge: 3, crit: 0 }, 'Un bouclier qui absorbe les coups. On ne lui échappe plus.'),
      S('forge', 'Marteau de forge', 9, 4, [1, 2], ['#ee6b3b', 'marteaufeu'], [{ t: 'degats', e: 'feu', v: [13, 18] }, { t: 'poison', e: 'feu', v: 4, d: 2 }], { ligne: true, parTour: 1 }, 'Un marteau chauffé au rouge, qui brûle pendant 2 tours.'),
      S('chaine', 'Chaîne de forge', 11, 3, [2, 5], ['#5f7387', 'attire'], [{ t: 'degats', e: 'feu', v: [7, 10] }, { t: 'attire', n: 4 }], { ligne: true, parTour: 1, recharge: 2 }, 'Lance une chaîne et ramène la cible jusqu’à lui.'),
      S('avalanche', 'Colère du cratère', 12, 6, [1, 1], ['#94382c', 'comete'], [{ t: 'degats', e: 'terre', v: [30, 40] }], { zone: { f: 'front', n: 1 }, recharge: 3, crit: 15 }, 'Le coup de toute une vie, sur trois cases de front.'),
      S('regain', 'Second souffle', 15, 3, [0, 0], ['#4fae7c', 'coeur'], [{ t: 'soin', v: [32, 42], q: 'soi' }, { t: 'bonus', k: 'pm', v: 2, d: 2, q: 'soi' }], { recharge: 5, crit: 0 }, 'Reprend des forces d’un coup, et des jambes : +2 PM pendant 2 tours.'),
    ],
  },
  {
    id: 'plumette', nom: 'Plumette', titre: 'Elle a déjà tiré quand tu l’aperçois', elts: ['air', 'eau'], vie: 48, conseil: 'air', couleurs: ['#3f9a7a', '#f3e2b0', '#e8a24a'],
    desc: 'À l’arc, de loin. Elle ralentit, repousse et garde ses distances.',
    sorts: [
      S('traitvif', 'Trait vif', 1, 3, [2, 6], ['#58b368', 'fleche'], [{ t: 'degats', e: 'air', v: [7, 10] }], { modif: true, parTour: 2, crit: 12 }, 'Une flèche rapide et sûre.'),
      S('traitlourd', 'Trait de vase', 1, 2, [1, 5], ['#3e9fd8', 'vase'], [{ t: 'degats', e: 'eau', v: [3, 5] }, { t: 'bonus', k: 'pm', v: -1, d: 1 }], { modif: true, parTour: 3, parCible: 2 }, 'Colle aux pattes : la cible perd 1 PM.'),
      S('ruade', 'Flèche bourrasque', 1, 3, [1, 4], ['#79c7a4', 'pousse'], [{ t: 'degats', e: 'air', v: [4, 7] }, { t: 'pousse', n: 3 }], { ligne: true, parTour: 1 }, 'Repousse de 3 cases, en ligne.'),
      S('oeil', 'Œil de rapace', 3, 2, [0, 4], ['#e8a24a', 'oeil'], [{ t: 'bonus', k: 'portee', v: 2, d: 3, q: 'allies' }, { t: 'bonus', k: 'crit', v: 10, d: 3, q: 'allies' }], { recharge: 4, crit: 0 }, '+2 en portée et +10 % de critique pour un allié ou soi-même.'),
      S('averse', 'Averse de plumes', 5, 4, [3, 6], ['#4f9e8d', 'pluie'], [{ t: 'degats', e: 'air', v: [9, 13], q: 'ennemis' }], { zone: { f: 'cercle', n: 1 }, modif: true, sansVue: true, parTour: 1 }, 'Des flèches retombent sur toute une zone, même cachée.'),
      S('esquive', 'Roulade', 7, 2, [1, 3], ['#bfd98a', 'saut'], [{ t: 'saut' }, { t: 'bonus', k: 'fuite', v: 10, d: 2, q: 'soi' }], { vide: true, recharge: 3, crit: 0 }, 'Roule vers une case libre et devient insaisissable.'),
      S('source', 'Trait de source', 9, 3, [1, 5], ['#2f7fc0', 'goutte'], [{ t: 'vol', e: 'eau', v: [9, 13] }], { modif: true, parTour: 2, parCible: 1 }, 'Rend la moitié des dégâts en points de vie.'),
      S('aube', 'Trait de l’aube', 12, 5, [4, 9], ['#f2b632', 'soleil'], [{ t: 'degats', e: 'air', v: [27, 34] }], { modif: true, recharge: 2, crit: 20 }, 'Une flèche de lumière, tirée du bout du monde.'),
    ],
  },
  {
    id: 'sevine', nom: 'Sévine', titre: 'Elle parle aux racines, et elles répondent', elts: ['eau', 'terre'], vie: 52, conseil: 'eau', couleurs: ['#6a4f9c', '#a7d46f', '#e9c7e0'],
    desc: 'Elle soigne, protège et fait pousser des alliés. Idéale pour durer.',
    sorts: [
      S('seve', 'Goutte de sève', 1, 3, [1, 5], ['#3e9fd8', 'goutte'], [{ t: 'vol', e: 'eau', v: [6, 9] }], { modif: true, parTour: 2 }, 'Blesse et rend la moitié en points de vie.'),
      S('rosee', 'Rosée du matin', 1, 3, [0, 5], ['#7fc8e8', 'coeur'], [{ t: 'soin', v: [11, 15] }], { modif: true, parTour: 2, parCible: 1 }, 'Soigne un allié, ou elle-même.'),
      S('ronce', 'Ronce pressée', 1, 3, [1, 4], ['#6f9a3c', 'ronce'], [{ t: 'degats', e: 'terre', v: [6, 9] }, { t: 'bonus', k: 'pm', v: -2, d: 1 }], { parTour: 2, parCible: 1 }, 'S’enroule autour des pattes : 2 PM en moins.'),
      S('bourgeon', 'Bourgeon bagarreur', 3, 4, [1, 3], ['#a7d46f', 'pousseplante'], [{ t: 'invoque', m: 'bourgeon' }], { vide: true, recharge: 4, crit: 0 }, 'Fait pousser un petit allié qui mord.'),
      S('ecorce', 'Peau d’écorce', 5, 2, [0, 4], ['#9b7650', 'bouclier'], [{ t: 'bouclier', v: 16, d: 2 }], { recharge: 2, crit: 0 }, 'Un bouclier de bois pour soi ou un allié.'),
      S('pluiedete', 'Pluie d’été', 7, 4, [1, 5], ['#5a86d6', 'pluie'], [{ t: 'degats', e: 'eau', v: [9, 13], q: 'ennemis' }, { t: 'soin', v: [9, 13], q: 'allies' }], { zone: { f: 'cercle', n: 2 }, modif: true, parTour: 1 }, 'Soigne les amis et blesse les ennemis de la zone.'),
      S('epines', 'Jardin d’épines', 9, 3, [1, 5], ['#4d7a35', 'epines'], [{ t: 'glyphe', e: 'terre', v: 11, d: 3, z: { f: 'cercle', n: 2 } }], { sansVue: true, recharge: 3, crit: 0 }, 'Un massif piquant : blesse les ennemis qui y commencent leur tour.'),
      S('floraison', 'Grande floraison', 12, 5, [0, 0], ['#e58ac0', 'fleur'], [{ t: 'soin', v: [22, 30], q: 'allies' }, { t: 'degats', e: 'eau', v: [18, 24], q: 'ennemis' }], { zone: { f: 'cercle', n: 3 }, recharge: 4 }, 'Tout refleurit d’un coup, amis comme ennemis.'),
    ],
  },
  {
    id: 'tintemps', nom: 'Tintemps', titre: 'Un coup de cloche, et l’heure change de camp', elts: ['feu', 'air'], vie: 48, conseil: 'feu', couleurs: ['#2f4672', '#d98a4a', '#f4e6c4'],
    desc: 'Mage du temps : il vole des points d’action, en offre aux siens et déplace tout le monde.',
    sorts: [
      S('tintement', 'Tintement', 1, 3, [1, 5], ['#e07b45', 'cloche'], [{ t: 'degats', e: 'feu', v: [7, 10] }, { t: 'bonus', k: 'pa', v: -1, d: 1 }], { modif: true, parTour: 2 }, 'Une note qui pique et qui engourdit : 1 PA en moins.'),
      S('battant', 'Retour de battant', 1, 2, [2, 6], ['#6fb8c9', 'attire'], [{ t: 'degats', e: 'air', v: [3, 5] }, { t: 'attire', n: 3 }], { ligne: true, parTour: 2, parCible: 1 }, 'Le battant revient toujours : attire la cible de 3 cases.'),
      S('onde', 'Onde qui dort', 1, 3, [1, 4], ['#c9632b', 'epines'], [{ t: 'glyphe', e: 'feu', v: 9, d: 2, z: { f: 'croix', n: 1 } }], { sansVue: true, recharge: 2, crit: 0 }, 'Laisse un son au sol : il blesse ceux qui y commencent leur tour.'),
      S('contretemps', 'Contretemps', 3, 3, [1, 5], ['#8a90c8', 'echange'], [{ t: 'echange' }], { recharge: 3, crit: 0 }, 'Échange sa place avec la cible.'),
      S('ralenti', 'Au ralenti', 5, 3, [1, 5], ['#5a6fb0', 'sablier'], [{ t: 'degats', e: 'air', v: [5, 8], q: 'ennemis' }, { t: 'bonus', k: 'pa', v: -2, d: 1, q: 'ennemis' }], { zone: { f: 'cercle', n: 1 }, modif: true, recharge: 2 }, 'Dans la zone, les ennemis perdent 2 PA à leur prochain tour.'),
      S('avance', 'Une heure d’avance', 7, 2, [0, 4], ['#f2b632', 'avance'], [{ t: 'bonus', k: 'pa', v: 2, d: 3, q: 'allies' }], { recharge: 5, crit: 0 }, '+2 PA pendant 3 tours, pour soi ou un allié.'),
      S('echo', 'Écho brûlant', 9, 3, [1, 5], ['#b0402f', 'echo'], [{ t: 'poison', e: 'feu', v: 9, d: 3 }], { modif: true, parTour: 2, parCible: 1, crit: 0 }, 'La note revient au début de ses 3 prochains tours, et elle brûle.'),
      S('minuit', 'Les douze coups', 12, 6, [1, 6], ['#3a3f86', 'lune'], [{ t: 'degats', e: 'feu', v: [26, 33] }, { t: 'bonus', k: 'pa', v: -3, d: 1 }], { modif: true, recharge: 3, crit: 12 }, 'Minuit sonne pour la cible : gros dégâts et 3 PA en moins.'),
    ],
  },
]
export const CLASSE = Object.fromEntries(CLASSES.map((c) => [c.id, c])) as Record<ClasseId, Classe>

/** Sorts des créatures. */
const M = (id: string, nom: string, pa: number, portee: [number, number], effets: Effet[], plus: Partial<Sort> = {}): Sort => S(id, nom, 1, pa, portee, ['#777777', 'griffe'], effets, plus, '')
const SORTS_MONSTRES: Sort[] = [
  M('toupie', 'Pirouette', 3, [1, 1], [{ t: 'degats', e: 'air', v: [4, 6] }], { parTour: 2 }),
  M('pollen', 'Nuage de pollen', 3, [1, 4], [{ t: 'degats', e: 'air', v: [3, 5] }], { parTour: 2 }),
  M('picotis', 'Picotis', 3, [1, 1], [{ t: 'degats', e: 'terre', v: [5, 8] }], { parTour: 2 }),
  M('herisse', 'Se hérisser', 2, [0, 0], [{ t: 'bouclier', v: 8, d: 2, q: 'soi' }], { recharge: 3, crit: 0 }),
  M('racinade', 'Racinade', 3, [1, 3], [{ t: 'degats', e: 'terre', v: [5, 8] }], { parTour: 2 }),
  M('semis', 'Semis express', 4, [1, 2], [{ t: 'invoque', m: 'radinette' }], { vide: true, recharge: 5, crit: 0 }),
  M('bulle', 'Bulle claquante', 3, [1, 4], [{ t: 'degats', e: 'eau', v: [6, 8] }, { t: 'pousse', n: 1 }], { parTour: 2, ligne: true }),
  M('langue', 'Coup de langue', 2, [2, 5], [{ t: 'degats', e: 'eau', v: [2, 4] }, { t: 'attire', n: 2 }], { parTour: 1, ligne: true }),
  M('eaudouce', 'Eau douce', 3, [0, 4], [{ t: 'soin', v: [8, 12], q: 'allies' }], { parTour: 1 }),
  M('claque', 'Claque mouillée', 3, [1, 1], [{ t: 'degats', e: 'eau', v: [6, 9] }], { parTour: 2 }),
  M('lueur', 'Lueur cuisante', 3, [2, 6], [{ t: 'degats', e: 'feu', v: [7, 10] }], { parTour: 2 }),
  M('eblouir', 'Éblouir', 2, [1, 5], [{ t: 'bonus', k: 'portee', v: -2, d: 2 }], { recharge: 2, crit: 0 }),
  M('buche', 'Coup de bûche', 4, [1, 1], [{ t: 'degats', e: 'terre', v: [12, 16] }], { parTour: 1 }),
  M('racines', 'Racines', 2, [1, 4], [{ t: 'degats', e: 'terre', v: [3, 5] }, { t: 'bonus', k: 'pm', v: -2, d: 1 }], { parTour: 1 }),
  M('jet', 'Jet de caillou', 3, [1, 4], [{ t: 'degats', e: 'terre', v: [7, 11] }], { parTour: 2 }),
  M('roulade', 'Boulet', 4, [1, 1], [{ t: 'degats', e: 'terre', v: [11, 15] }, { t: 'pousse', n: 2 }], { parTour: 1 }),
  M('griffambre', 'Griffes d’ambre', 3, [1, 1], [{ t: 'degats', e: 'feu', v: [9, 13] }], { parTour: 2 }),
  M('eclat', 'Éclat brûlant', 3, [1, 4], [{ t: 'degats', e: 'feu', v: [6, 9] }, { t: 'poison', e: 'feu', v: 4, d: 2 }], { parTour: 1 }),
  M('bec', 'Bec de travers', 3, [1, 1], [{ t: 'degats', e: 'air', v: [10, 14] }], { parTour: 2 }),
  M('rafale', 'Battement d’ailes', 3, [1, 5], [{ t: 'degats', e: 'air', v: [7, 10] }, { t: 'pousse', n: 2 }], { parTour: 1, ligne: true }),
  M('morsure', 'Morsure verte', 3, [1, 1], [{ t: 'degats', e: 'terre', v: [6, 9] }], { parTour: 2 }),
  M('pelle', 'Coup de pelle', 4, [1, 2], [{ t: 'degats', e: 'terre', v: [14, 18] }], { parTour: 1, ligne: true }),
  M('avalune', 'Avale-lune', 3, [2, 7], [{ t: 'attire', n: 5 }, { t: 'vol', e: 'feu', v: [8, 12] }], { parTour: 1, ligne: true }),
  M('eboulis', 'Éboulement', 4, [2, 7], [{ t: 'degats', e: 'terre', v: [11, 14], q: 'ennemis' }], { zone: { f: 'cercle', n: 1 }, sansVue: true, recharge: 2 }),
  M('terrier', 'Tout le monde au travail', 3, [1, 3], [{ t: 'invoque', m: 'taupinot' }], { vide: true, recharge: 5, crit: 0 }),
]
export const SORT: Record<string, Sort> = Object.fromEntries([...CLASSES.flatMap((c) => c.sorts), ...SORTS_MONSTRES].map((s) => [s.id, s]))

export const GRADE_MAX = 5
/** Points de sort pour passer au grade suivant. */
export const coutGrade = (g: number) => g
/** Un sort à un grade donné : +12 % de puissance par grade, et un petit plus au dernier. */
export function auGrade(s: Sort, g: number): Sort {
  if (g <= 1) return s
  const k = 1 + 0.12 * (g - 1), f = (x: number) => Math.round(x * k)
  return {
    ...s,
    crit: (s.crit ?? 0) + (s.crit ? g - 1 : 0),
    portee: s.modif && g >= GRADE_MAX ? [s.portee[0], s.portee[1] + 1] : s.portee,
    recharge: s.recharge && g >= GRADE_MAX ? Math.max(1, s.recharge - 1) : s.recharge,
    effets: s.effets.map((e): Effet => {
      if (e.t === 'degats' || e.t === 'vol' || e.t === 'soin') return { ...e, v: [f(e.v[0]), f(e.v[1])] }
      if (e.t === 'poison' || e.t === 'bouclier' || e.t === 'glyphe') return { ...e, v: f(e.v) }
      if (e.t === 'bonus' && !['pa', 'pm', 'portee'].includes(e.k)) return { ...e, v: f(e.v) }
      return e
    }),
  }
}
