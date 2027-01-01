import { entre, graineDe, parmi, tirer, type Graine } from './alea'
import { caseUV, CASES, chemin, COLS, EAU, LIBRE, MUR, portee, px, py, rang, RANGS, U, V, VOISINES, type Sol } from './grille'
import { MONSTRE } from './monstres'
import type { MetierId } from './objets'

/** Le Val-Berceau : douze cartes à ciel ouvert (4 × 3) et les quatre salles du Terrier royal. */
export type Theme = 'village' | 'pre' | 'champs' | 'mare' | 'verger' | 'pins' | 'mousse' | 'carriere' | 'eboulis' | 'falaise' | 'ponton' | 'terrier'
export type TypeDecor =
  | 'arbre' | 'pin' | 'fruitier' | 'champi' | 'buisson' | 'rocher' | 'cristal' | 'souche' | 'barriere' | 'fleurs' | 'herbes' | 'cailloux' | 'roseaux' | 'nenuphar'
  | 'maison' | 'moulin' | 'phare' | 'puits' | 'lampion' | 'etal' | 'atelier' | 'charrette' | 'epouvantail' | 'ruche' | 'tonneau' | 'gueule' | 'bateau' | 'pilier' | 'meule' | 'os'
export type Decor = { t: TypeDecor; c: number; g: number; x?: string }
export type Recolte = { id: string; o: string; metier: MetierId; c: number }
export type Atelier = { c: number; metier: MetierId }
export type Carte = {
  id: string; nom: string; theme: Theme; x: number; y: number; niveau: string
  sol: Sol[]; eau: boolean[]; chemin: boolean[]; decor: Decor[]; recoltes: Recolte[]; ateliers: Atelier[]
  pnj: { id: string; c: number }[]
  phare?: number; porte?: number
  /** Créatures qui vivent ici, tirées au sort ; ou, dans le Terrier, un groupe fixe. */
  faune: string[]; fixe?: string[]; salle?: number
  arrivee: number
}
export const k = (col: number, r: number) => r * COLS + col
type Plan = {
  id: string; nom: string; theme: Theme; x: number; y: number; niveau: string; faune?: string[]
  pose?: [TypeDecor, number, number, string?][]; pnj?: [string, number, number][]
  eaux?: [number, number, number, number][]
  recolte?: [string, MetierId, number][]; ateliers?: [MetierId, number, number][]
  seme?: Partial<Record<TypeDecor, number>>; phare?: [number, number]; porte?: [number, number]; centre?: [number, number]
}
/** Cases bouchées par un décor. */
const LARGE: TypeDecor[] = ['maison', 'moulin', 'gueule']
const DOUX: TypeDecor[] = ['fleurs', 'herbes', 'cailloux', 'nenuphar', 'os']
const BAS: TypeDecor[] = ['barriere', 'tonneau', 'ruche', 'souche']
const emprise = (t: TypeDecor, c: number): number[] => {
  if (DOUX.includes(t)) return []
  if (!LARGE.includes(t)) return [c]
  const l: number[] = []
  for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { const x = caseUV(U[c] + u, V[c] + v); if (x >= 0) l.push(x) }
  return l
}

const PLANS: Plan[] = [
  {
    id: 'village', nom: 'Place du Berceau', theme: 'village', x: 0, y: 0, niveau: 'Village', phare: [6, 10], centre: [6, 15],
    pose: [['maison', 2, 6, 'rouge'], ['maison', 10, 5, 'bleu'], ['maison', 11, 18, 'vert'], ['maison', 2, 21, 'jaune'], ['puits', 9, 13], ['etal', 3, 13], ['lampion', 5, 18], ['lampion', 9, 20], ['lampion', 4, 9], ['tonneau', 4, 23], ['charrette', 9, 23]],
    pnj: [['loupiote', 7, 12], ['zelie', 3, 15], ['pistache', 8, 19], ['mannequin', 5, 22]], seme: { fleurs: 16, buisson: 5, herbes: 14, arbre: 4 },
  },
  {
    id: 'ateliers', nom: 'Rue des Ateliers', theme: 'village', x: 1, y: 0, niveau: 'Village',
    pose: [['maison', 2, 5, 'jaune'], ['maison', 7, 4, 'vert'], ['maison', 11, 7, 'rouge'], ['maison', 11, 21, 'bleu'], ['lampion', 5, 12], ['lampion', 9, 17], ['tonneau', 9, 8], ['tonneau', 3, 23]],
    ateliers: [['mineur', 9, 11], ['bucheron', 4, 9], ['tailleur', 7, 8], ['paysan', 4, 18], ['herboriste', 7, 21], ['pecheur', 10, 16]],
    pnj: [['basile', 10, 12], ['perrine', 6, 9]], seme: { fleurs: 10, herbes: 14, buisson: 4 },
  },
  {
    id: 'pre', nom: 'Pré aux Grelots', theme: 'pre', x: -1, y: 0, niveau: '1 à 2', faune: ['toupin', 'toupin', 'pollinette'],
    pose: [['ruche', 3, 7], ['ruche', 4, 6]], pnj: [['tilleul', 10, 12]],
    recolte: [['menthe', 'herboriste', 4], ['ble', 'paysan', 3]], seme: { fleurs: 42, arbre: 7, buisson: 8, herbes: 30, rocher: 3 },
  },
  {
    id: 'champs', nom: 'Champs dorés', theme: 'champs', x: 0, y: 1, niveau: '2 à 4', faune: ['toupin', 'epilou', 'epilou', 'radichef'],
    pose: [['moulin', 10, 6], ['epouvantail', 4, 9], ['meule', 11, 18], ['meule', 3, 20], ['charrette', 9, 10]], pnj: [['gaspard', 8, 8]],
    recolte: [['ble', 'paysan', 12], ['avoine', 'paysan', 4]], seme: { herbes: 26, barriere: 8, fleurs: 8, arbre: 3, buisson: 3 },
  },
  {
    id: 'mare', nom: 'Mare aux Reflets', theme: 'mare', x: -1, y: 1, niveau: '3 à 5', faune: ['gobulle', 'gobulle', 'nenuflan', 'pollinette'],
    eaux: [[6, 12, 300, 125], [9, 19, 180, 70]], pnj: [['nenesse', 11, 8]],
    recolte: [['ablette', 'pecheur', 4], ['carpe', 'pecheur', 3], ['menthe', 'herboriste', 3]], seme: { roseaux: 12, nenuphar: 12, fleurs: 14, herbes: 20, arbre: 6, rocher: 3 }, centre: [11, 12],
  },
  {
    id: 'verger', nom: 'Verger bourdonnant', theme: 'verger', x: 1, y: 1, niveau: '3 à 5', faune: ['radichef', 'epilou', 'pollinette', 'lumiole'],
    pose: [['ruche', 3, 8], ['ruche', 10, 19], ['charrette', 8, 7]], recolte: [['menthe', 'herboriste', 4], ['bois', 'bucheron', 4]],
    seme: { fruitier: 18, fleurs: 18, herbes: 24, barriere: 4 }, pnj: [['odette', 6, 9]],
  },
  {
    id: 'pins', nom: 'Sentier des Pins', theme: 'pins', x: 0, y: -1, niveau: '4 à 6', faune: ['lumiole', 'radichef', 'epilou', 'souchard'],
    recolte: [['bois', 'bucheron', 7], ['menthe', 'herboriste', 2]], seme: { pin: 24, champi: 8, herbes: 20, rocher: 5, souche: 4 }, pnj: [['firmin', 8, 17]],
  },
  {
    id: 'mousse', nom: 'Bois Moussu', theme: 'mousse', x: -1, y: -1, niveau: '6 à 8', faune: ['souchard', 'lumiole', 'lumiole', 'souchard'],
    eaux: [[10, 8, 140, 55]], recolte: [['bois_ancien', 'bucheron', 5], ['orchis', 'herboriste', 5]], seme: { arbre: 18, champi: 16, herbes: 24, souche: 5, rocher: 4, fleurs: 6 },
  },
  {
    id: 'carriere', nom: 'Carrière d’ambre', theme: 'carriere', x: 1, y: -1, niveau: '7 à 9', faune: ['cailloutin', 'cailloutin', 'taupinot', 'lumiole'],
    recolte: [['cuivre', 'mineur', 7], ['ambre_brut', 'mineur', 4]], pose: [['charrette', 5, 9]], seme: { rocher: 16, cristal: 6, cailloux: 24, souche: 2 },
  },
  {
    id: 'eboulis', nom: 'Éboulis du Terrier', theme: 'eboulis', x: 2, y: -1, niveau: '8 à 10', faune: ['taupinot', 'cailloutin', 'taupinot', 'ventrillon'],
    pose: [['gueule', 8, 6]], porte: [8, 10], recolte: [['ambre_brut', 'mineur', 5], ['cuivre', 'mineur', 3]], seme: { rocher: 14, cristal: 9, cailloux: 26, os: 3 }, centre: [8, 14], pnj: [['bertille', 6, 12]],
  },
  {
    id: 'falaise', nom: 'Falaises du Levant', theme: 'falaise', x: 2, y: 0, niveau: '7 à 9', faune: ['ventrillon', 'ventrillon', 'cailloutin', 'souchard'],
    eaux: [[13, 14, 170, 300]], recolte: [['cuivre', 'mineur', 3], ['orchis', 'herboriste', 3]], seme: { rocher: 12, herbes: 26, fleurs: 12, pin: 5 }, centre: [5, 14],
  },
  {
    id: 'ponton', nom: 'Le Ponton', theme: 'ponton', x: 2, y: 1, niveau: '5 à 9', faune: ['gobulle', 'nenuflan', 'ventrillon', 'nenuflan'],
    eaux: [[12, 20, 330, 170], [13, 6, 150, 160]], pose: [['bateau', 10, 19], ['tonneau', 6, 9], ['tonneau', 7, 9], ['lampion', 5, 15]],
    recolte: [['ablette', 'pecheur', 3], ['carpe', 'pecheur', 4]], pnj: [['rosalie', 7, 16]], seme: { roseaux: 8, herbes: 14, rocher: 4, fleurs: 6 }, centre: [5, 12],
  },
  ...([['Galerie des lampions', ['taupinot', 'cailloutin', 'taupinot', 'lumiole', 'taupinot']], ['Garde-manger', ['souchard', 'taupinot', 'lumiole', 'taupinot', 'souchard']], ['Salle des pépites', ['cailloutin', 'taupinot', 'cailloutin', 'taupinot', 'cailloutin', 'taupinot']], ['Chambre de l’Avale-Lune', ['avalelune', 'taupinot', 'taupinot', 'cailloutin', 'taupinot']]] as [string, string[]][])
    .map(([nom, faune], i): Plan => ({ id: `terrier${i + 1}`, nom, theme: 'terrier', x: 100 + i * 10, y: 0, niveau: i === 3 ? 'Chef, 13' : '9 à 11', faune, porte: [11, 5], centre: [3, 21], seme: { rocher: 7, cristal: 7 + i, pilier: 5, cailloux: 20, os: 4, lampion: 3 } })),
]
const plan = (x: number, y: number) => PLANS.find((p) => p.x === x && p.y === y)

/** Cases de passage vers la carte voisine : même endroit des deux côtés de la frontière. */
const PASSAGE = { d: [k(13, 13), k(13, 14), k(13, 15), k(13, 12), k(13, 16)], g: [k(0, 13), k(0, 14), k(0, 15), k(0, 12), k(0, 16)], h: [k(6, 0), k(6, 1), k(7, 0), k(7, 1), k(5, 1)], b: [k(6, 27), k(6, 26), k(7, 26), k(7, 27), k(5, 27)] }
export type Cote = keyof typeof PASSAGE
const DECALE: Record<Cote, [number, number]> = { d: [1, 0], g: [-1, 0], h: [0, -1], b: [0, 1] }

function batir(p: Plan): Carte {
  const s: Graine = { g: graineDe(p.id) }
  const sol: Sol[] = Array(CASES).fill(LIBRE), route: boolean[] = Array(CASES).fill(false), pris: boolean[] = Array(CASES).fill(false)
  const decor: Decor[] = [], recoltes: Recolte[] = []
  const centre = p.centre ? k(...p.centre) : k(6, 14)
  const poser = (t: TypeDecor, c: number, x?: string) => {
    decor.push({ t, c, g: Math.floor(tirer(s) * 1e6), x })
    for (const z of emprise(t, c)) { sol[z] = BAS.includes(t) ? EAU : MUR; pris[z] = true }
    pris[c] = true
  }
  for (const [c, r, rx, ry] of p.eaux ?? []) for (let z = 0; z < CASES; z++) {
    const dx = (px(z) - px(k(c, r))) / rx, dy = (py(z) - py(k(c, r))) / ry
    if (dx * dx + dy * dy < 1) { sol[z] = EAU; pris[z] = true }
  }
  const eau = sol.map((x) => x === EAU)
  const cotes = (Object.keys(DECALE) as Cote[]).filter((c) => plan(p.x + DECALE[c][0], p.y + DECALE[c][1]))
  for (const c of cotes) for (const z of PASSAGE[c]) { sol[z] = LIBRE; eau[z] = false; pris[z] = true }
  for (const [t, c, r, x] of p.pose ?? []) poser(t, k(c, r), x)
  const ateliers = (p.ateliers ?? []).map(([metier, c, r]) => { poser('atelier', k(c, r), metier); return { c: k(c, r), metier } })
  if (p.phare) poser('phare', k(...p.phare))
  const pnj = (p.pnj ?? []).map(([id, c, r]) => { pris[k(c, r)] = true; for (const v of VOISINES[k(c, r)]) pris[v] = true; return { id, c: k(c, r) } })
  // Les chemins : du centre vers chaque sortie, chaque habitant et chaque atelier.
  const buts = [...cotes.map((c) => PASSAGE[c][0]), ...pnj.map((x) => x.c), ...ateliers.map((a) => a.c), ...(p.porte ? [k(...p.porte)] : []), ...(p.phare ? [k(...p.phare)] : [])]
  for (const b of buts) {
    const pnjIci = pnj.some((x) => x.c === b)
    const l = chemin(centre, b, (z) => (sol[z] === LIBRE || z === b) && !(pnj.some((x) => x.c === z) && z !== b), false, true)
    for (const z of [centre, ...(l ?? [])]) {
      if (sol[z] !== LIBRE) continue
      if (!pnjIci || z !== b) route[z] = true
      pris[z] = true
      if (p.theme !== 'terrier') for (const v of VOISINES[z]) if (tirer(s) < 0.5) pris[v] = true
    }
  }
  if (p.porte) pris[k(...p.porte)] = true
  // Le bord sans voisin est fermé par le relief.
  const bordure: Partial<Record<Theme, TypeDecor>> = { pins: 'pin', mousse: 'arbre', carriere: 'rocher', eboulis: 'rocher', falaise: 'rocher', terrier: 'rocher', verger: 'fruitier' }
  for (let z = 0; z < CASES; z++) {
    const col = z % COLS, r = rang(z)
    const ferme = (col === 0 && !cotes.includes('g')) || (col === 13 && !cotes.includes('d')) || (r < 2 && !cotes.includes('h')) || (r >= RANGS - 2 && !cotes.includes('b'))
    const bord = col === 0 || col === 13 || r < 2 || r >= RANGS - 2
    if (bord && !pris[z] && sol[z] === LIBRE && (ferme || !cotes.some((c) => PASSAGE[c].includes(z)))) {
      if (ferme && (r & 1 || p.theme === 'terrier') && tirer(s) < 0.8) poser(bordure[p.theme] ?? (tirer(s) < 0.5 ? 'arbre' : 'buisson'), z)
      else { sol[z] = MUR; pris[z] = true; decor.push({ t: 'herbes', c: z, g: Math.floor(tirer(s) * 1e6) }) }
    }
  }
  const ouvert = () => { const l: number[] = []; for (let z = 0; z < CASES; z++) if (!pris[z] && sol[z] === LIBRE) l.push(z); return l }
  // Une pose ne doit jamais couper la carte en deux ni créer de recoin fermé.
  const tient = (c: number) => {
    const v = VOISINES[c].filter((z) => sol[z] === LIBRE)
    if (v.length < 2) return true
    const tour = portee(v[0], 5, (z) => z !== c && sol[z] === LIBRE)
    return v.every((z) => tour.has(z))
  }
  // Récoltes : regroupées par petites grappes.
  for (const [o, metier, n] of p.recolte ?? []) {
    let mis = 0
    for (let e = 0; e < 400 && mis < n; e++) {
      const poisson = metier === 'pecheur'
      const l = poisson ? Array.from({ length: CASES }, (_, z) => z).filter((z) => eau[z] && !recoltes.some((x) => x.c === z) && !decor.some((d) => d.c === z) && VOISINES[z].some((v) => sol[v] === LIBRE)) : ouvert().filter((z) => rang(z) > 2 && rang(z) < 25)
      if (!l.length) break
      const c = parmi(s, l)
      if (!poisson && !tient(c)) continue
      if (!poisson) { sol[c] = metier === 'bucheron' || metier === 'mineur' ? MUR : EAU; pris[c] = true }
      recoltes.push({ id: `${p.id}:${o}:${mis}`, o, metier, c })
      mis++
    }
  }
  for (const [t, n] of Object.entries(p.seme ?? {}) as [TypeDecor, number][]) for (let i = 0; i < n; i++) {
    if (t === 'roseaux' || t === 'nenuphar') {
      const l = Array.from({ length: CASES }, (_, z) => z).filter((z) => eau[z] && !decor.some((d) => d.c === z) && !recoltes.some((x) => x.c === z) && (t === 'nenuphar' || VOISINES[z].some((v) => !eau[v])))
      if (l.length) decor.push({ t, c: parmi(s, l), g: Math.floor(tirer(s) * 1e6) })
      continue
    }
    const l = DOUX.includes(t) ? Array.from({ length: CASES }, (_, z) => z).filter((z) => sol[z] === LIBRE && !route[z]) : ouvert()
    if (!l.length) break
    const c = parmi(s, l)
    if (DOUX.includes(t)) decor.push({ t, c, g: Math.floor(tirer(s) * 1e6) })
    else if (tient(c)) poser(t, c)
  }
  // Tout ce qu'on ne peut pas atteindre est fermé.
  const atteint = portee(centre, 999, (z) => sol[z] === LIBRE)
  for (let z = 0; z < CASES; z++) if (sol[z] === LIBRE && !atteint.has(z)) sol[z] = MUR
  const salle = p.theme === 'terrier' ? Number(p.id.slice(-1)) : undefined
  return {
    id: p.id, nom: p.nom, theme: p.theme, x: p.x, y: p.y, niveau: p.niveau, sol, eau, chemin: route, decor, recoltes, ateliers, pnj,
    phare: p.phare && k(...p.phare), porte: p.porte && k(...p.porte), faune: salle ? [] : p.faune ?? [], fixe: salle ? p.faune : undefined, salle, arrivee: centre,
  }
}
export const CARTES: Carte[] = PLANS.map(batir)
export const CARTE: Record<string, Carte> = Object.fromEntries(CARTES.map((c) => [c.id, c]))
export const voisineDe = (c: Carte, cote: Cote) => (c.salle ? undefined : CARTES.find((x) => !x.salle && x.x === c.x + DECALE[cote][0] && x.y === c.y + DECALE[cote][1]))
export const sortieDe = (c: Carte, z: number): Cote | null => (Object.keys(PASSAGE) as Cote[]).find((x) => PASSAGE[x].includes(z) && voisineDe(c, x)) ?? null
export const passage = (cote: Cote) => PASSAGE[cote][0]
/** Case d'arrivée quand on entre par le côté opposé, un pas à l'intérieur pour ne pas ressortir aussitôt. */
export function entree(c: Carte, venant: Cote): number {
  const par: Cote = venant === 'd' ? 'g' : venant === 'g' ? 'd' : venant === 'h' ? 'b' : 'h'
  const l = portee(PASSAGE[par][0], 6, (z) => c.sol[z] === LIBRE)
  return [...l.keys()].find((z) => !PASSAGE[par].includes(z)) ?? c.arrivee
}

/* ---------- Créatures en balade ---------- */
export type Groupe = { id: number; qui: string[]; c: number; ne: number }
let numero = 1
export function nouveauGroupe(c: Carte, s: Graine, occupees: number[], maintenant: number): Groupe | null {
  if (!c.faune.length) return null
  const l: number[] = []
  for (let z = 0; z < CASES; z++) if (c.sol[z] === LIBRE && !c.chemin[z] && rang(z) > 3 && rang(z) < 24 && z % COLS > 0 && z % COLS < 13 && !occupees.some((o) => Math.hypot(px(o) - px(z), py(o) - py(z)) < 130) && !c.pnj.some((p) => Math.hypot(px(p.c) - px(z), py(p.c) - py(z)) < 150)) l.push(z)
  if (!l.length) return null
  // Beaucoup de petits groupes, quelques gros.
  const t = tirer(s), n = t < 0.34 ? 1 : t < 0.72 ? 2 : t < 0.93 ? 3 : 4
  return { id: numero++, qui: Array.from({ length: n }, () => parmi(s, c.faune)), c: parmi(s, l), ne: maintenant }
}
/** Un groupe tranquille depuis longtemps rapporte plus : +10 % toutes les 2 minutes, jusqu'à +50 %. */
export const patience = (g: Groupe, maintenant: number) => Math.min(5, Math.max(0, Math.floor((maintenant - g.ne) / 120_000)))
/** Le groupe d'une salle du Terrier : seul, deux ou trois adversaires ; chaque joueur de plus en ramène un. */
export const groupeSalle = (c: Carte, joueurs: number) => (c.fixe ?? []).slice(0, Math.max(2, (c.salle ?? 1) + (c.salle === 4 ? -2 : 0)) + joueurs - 1)
export const niveauGroupe = (l: string[]) => l.reduce((n, m) => n + MONSTRE[m].niveau, 0)
export { entre }
