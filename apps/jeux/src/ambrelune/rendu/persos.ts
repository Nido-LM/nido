import type { ClasseId } from '../sorts'
import { ENCRE, forme, halo, ligne, membre, ovale, P, ton, type Ctx } from './trait'

export const PEAUX = ['#f8d9bd', '#efbf98', '#d59a6c', '#a86f4a', '#7a4c36']
export const CHEVEUX = ['#2f2430', '#6b3f2a', '#c8743a', '#ecc25e', '#b94a3a', '#e9e2dc', '#4f7f8f', '#8a5a9c']
/** Tenues : trois jeux de couleurs par classe. */
export const TENUES: Record<ClasseId, [string, string, string][]> = {
  cabosseur: [['#c8553d', '#f0c06a', '#5a3a2e'], ['#3f7a8c', '#f2b04a', '#3a3340'], ['#7a9440', '#f3e2b0', '#5a3a2e']],
  plumette: [['#3f9a7a', '#f3e2b0', '#8a5a34'], ['#c97b3a', '#fbe8c0', '#4a3a34'], ['#6d79b8', '#f5d9e2', '#4a3a4a']],
  sevine: [['#7a5cab', '#a7d46f', '#4a3558'], ['#c8688f', '#f5e3a6', '#5b3246'], ['#3d8f95', '#e9c7e0', '#2e4a55']],
  tintemps: [['#33507f', '#d98a4a', '#2a2c48'], ['#7a3f52', '#e9b85a', '#38222e'], ['#4c7a63', '#e6d2a0', '#2b3d3a']],
}
export type Allure = {
  classe?: ClasseId; corps: 0 | 1; peau: string; cheveux: string; coiffe: number
  c: [string, string, string]; chapeau?: string; cape?: string; arme?: string
}
export type Pose = {
  t: number
  /** Phase de marche en radians, ou null à l'arrêt. */
  pas: number | null
  dos: boolean
  /** 0 à 1 pendant un coup ; `geste` choisit le mouvement. */
  coup?: number; geste?: 'frappe' | 'tir' | 'magie'
  touche?: number; joie?: boolean; assis?: boolean
}

function chapeau(x: Ctx, id: string, dos: boolean) {
  switch (id) {
    case 'chapeau_grelot':
      forme(x, P('M-19 -71 C-20 -92 -4 -97 6 -94 C18 -91 20 -80 19 -71 Z'), '#d9574a', { clair: 0.2 })
      forme(x, P('M4 -95 C14 -106 26 -98 25 -88 C20 -94 14 -94 9 -91 Z'), '#d9574a')
      forme(x, ovale(26, -85, 5), '#f7c544', { o: [-1.5, -1.5] })
      forme(x, P('M-21 -74 C-10 -79 12 -79 21 -74 C22 -70 21 -67 19 -66 C8 -71 -8 -71 -19 -66 C-22 -68 -22 -71 -21 -74 Z'), '#f3e2b0')
      break
    case 'chapeau_epi':
      forme(x, ovale(0, -76, 30, 9), '#e6bd55', { clair: 0.2 })
      forme(x, P('M-15 -78 C-15 -95 -7 -99 1 -98 C10 -98 16 -92 16 -78 C8 -74 -8 -74 -15 -78 Z'), '#e6bd55', { clair: 0.2 })
      forme(x, P('M-15 -82 C-6 -78 8 -78 16 -82 L16 -77 C8 -73 -8 -73 -15 -77 Z'), '#b5562f', { t: 1.6 })
      ligne(x, 'M14 -80 C22 -88 24 -96 23 -103 M20 -90 L27 -92 M22 -95 L28 -99 M20 -92 L16 -98', '#c89433', 2)
      break
    case 'couronne_ambre':
      forme(x, P('M-18 -74 L-21 -92 L-11 -84 L-6 -98 L1 -86 L8 -99 L13 -84 L22 -91 L19 -74 C8 -69 -8 -69 -18 -74 Z'), '#f2b43c', { clair: 0.35 })
      for (const [a, b] of [[-9, -78], [2, -77], [12, -78]]) forme(x, ovale(a, b, 2.6), '#c8553d', { t: 1.2, ombre: 0 })
      if (!dos) halo(x, 1, -88, 22, '#ffd980', 0.4)
      break
  }
}
function coiffure(x: Ctx, n: number, c: string, dos: boolean, couche: 'arriere' | 'avant') {
  const f = (d: string) => forme(x, P(d), c, { clair: 0.12 })
  if (couche === 'arriere') {
    if (n === 2) f(dos ? '' : 'M-14 -76 C-26 -70 -25 -50 -20 -42 C-12 -42 -8 -50 -6 -58 Z')
    if (n === 3 && !dos) f('M-16 -72 C-24 -60 -20 -48 -10 -46 L4 -54 Z')
    if (n === 5 && !dos) f('M-18 -78 C-30 -66 -28 -44 -24 -36 C-14 -34 -2 -40 0 -52 Z')
    return
  }
  if (dos) {
    switch (n) {
      case 0: f('M-19 -64 C-22 -84 -10 -88 0 -88 C12 -88 22 -82 19 -62 C16 -54 8 -51 0 -51 C-9 -51 -17 -55 -19 -64 Z'); break
      case 1: f('M-20 -62 C-27 -72 -21 -78 -24 -86 C-14 -84 -12 -94 -4 -95 C2 -90 10 -98 16 -90 C20 -88 26 -82 21 -74 C25 -66 20 -58 16 -52 C10 -56 6 -48 0 -50 C-6 -48 -10 -55 -20 -62 Z'); break
      case 2: f('M-19 -66 C-22 -86 -8 -89 1 -89 C13 -89 22 -82 19 -62 C20 -52 14 -50 8 -49 C10 -40 6 -32 1 -28 C-5 -32 -9 -40 -7 -49 C-14 -50 -18 -54 -19 -66 Z'); ligne(x, 'M-6 -49 C-2 -46 4 -46 8 -49', '#f2b04a', 3.4); break
      case 3: f('M-19 -64 C-22 -86 -8 -88 0 -88 C12 -88 22 -84 19 -62 C16 -53 8 -51 0 -51 C-9 -51 -17 -54 -19 -64 Z'); f('M-9 -84 C-13 -97 -4 -103 3 -102 C12 -101 13 -90 9 -84 C4 -81 -4 -81 -9 -84 Z'); break
      case 4: f('M-22 -62 C-30 -72 -24 -90 -8 -93 C6 -98 26 -88 24 -70 C29 -58 20 -46 10 -47 C2 -43 -8 -44 -12 -48 C-20 -47 -26 -54 -22 -62 Z'); break
      default: f('M-20 -66 C-24 -88 -8 -90 0 -90 C14 -90 24 -84 20 -62 C22 -46 18 -34 12 -30 C4 -34 -6 -34 -13 -30 C-20 -38 -20 -52 -20 -66 Z')
    }
    return
  }
  switch (n) {
    case 0: f('M-18 -66 C-23 -86 -8 -90 3 -89 C16 -88 21 -80 19 -70 C14 -72 11 -77 8 -80 C2 -74 -8 -74 -12 -74 C-14 -71 -14 -64 -15 -60 Z'); break
    case 1: f('M-17 -58 C-26 -66 -20 -74 -25 -84 C-14 -83 -13 -94 -4 -96 C1 -91 10 -100 16 -91 C24 -91 24 -80 20 -70 C16 -72 14 -76 12 -79 C9 -74 5 -74 2 -78 C-2 -72 -8 -72 -11 -74 C-13 -68 -14 -62 -17 -58 Z'); break
    case 2: f('M-18 -62 C-23 -84 -8 -91 3 -90 C16 -89 22 -80 19 -68 C15 -70 13 -74 11 -78 C2 -79 -8 -75 -13 -66 Z'); ligne(x, 'M-18 -61 L-13 -58', '#f2b04a', 3.4); break
    case 3: f('M-18 -64 C-22 -84 -8 -89 3 -88 C16 -87 21 -78 18 -70 C10 -80 -2 -80 -12 -72 C-14 -69 -15 -64 -18 -64 Z'); f('M-12 -85 C-17 -98 -7 -104 0 -103 C9 -102 10 -91 5 -86 C0 -83 -7 -83 -12 -85 Z'); break
    case 4: f('M-19 -54 C-30 -58 -26 -70 -26 -78 C-24 -92 -8 -97 3 -95 C18 -96 28 -84 23 -70 C24 -64 21 -62 19 -62 C20 -70 16 -76 11 -79 C4 -75 -6 -77 -12 -72 C-12 -64 -14 -58 -19 -54 Z'); break
    default: f('M-19 -56 C-24 -84 -8 -92 3 -91 C18 -90 24 -80 20 -64 C17 -66 15 -72 13 -78 C6 -80 -4 -80 -9 -78 C-14 -70 -14 -62 -14 -54 Z')
  }
}
export function arme(x: Ctx, id: string) {
  // Dessinée main en (0, 0), manche vers le haut.
  const manche = (c: string, h = -34, b = 12) => membre(x, `M0 ${b} L0 ${h}`, c, 4)
  switch (id) {
    case 'maillet': manche('#a87646'); forme(x, P('M-12 -46 L12 -46 C15 -46 15 -30 12 -30 L-12 -30 C-15 -30 -15 -46 -12 -46 Z'), '#c79a62', { clair: 0.2 }); ligne(x, 'M-7 -45 L-7 -31 M7 -45 L7 -31', '#7a4f30', 2.4); break
    case 'masse_cuivre': manche('#7a4f30', -36); forme(x, P('M-15 -50 L13 -50 L18 -40 L13 -30 L-15 -30 L-11 -40 Z'), '#d98a4a', { clair: 0.35 }); ligne(x, 'M-4 -49 L-4 -31', '#8a4a28', 2.4); break
    case 'masse_ambre': manche('#4c3a38', -38); forme(x, P('M-15 -52 L-3 -58 L15 -53 L21 -41 L13 -29 L-10 -28 L-19 -40 Z'), '#f2a52c', { clair: 0.5 }); ligne(x, 'M-3 -57 L1 -42 L13 -30 M1 -42 L-18 -40', '#ffd980', 1.6); halo(x, 0, -42, 30, '#ffb84a', 0.35); break
    case 'pelle_royale': manche('#5a3a2e', -32); forme(x, P('M-13 -30 L13 -30 L12 -50 C8 -60 -8 -60 -12 -50 Z'), '#f7c544', { clair: 0.4 }); ligne(x, 'M0 -34 L0 -52', '#b5762a', 2.4); break
    case 'arc_noisetier': case 'arc_cuivre': case 'arc_ambre': {
      const c = id === 'arc_noisetier' ? '#a87646' : id === 'arc_cuivre' ? '#d98a4a' : '#f2a52c'
      ligne(x, 'M-3 -34 L-3 34', '#efe6cf', 1.6)
      membre(x, 'M-3 -34 C6 -30 10 -14 7 0 C10 14 6 30 -3 34', c, 4)
      if (id !== 'arc_noisetier') { forme(x, ovale(-1, -33, 4.5), ton(c, 0.3), { t: 1.8 }); forme(x, ovale(-1, 33, 4.5), ton(c, 0.3), { t: 1.8 }) }
      if (id === 'arc_ambre') halo(x, 6, 0, 26, '#ffb84a', 0.35)
      break
    }
    case 'baton_saule': case 'baton_perle': case 'baton_ambre': {
      membre(x, 'M0 26 C-2 4 2 -20 0 -38 C-1 -48 10 -52 12 -44 C13 -39 7 -37 5 -40', id === 'baton_ambre' ? '#4c3a38' : '#8d6a44', 4)
      const c = id === 'baton_saule' ? '#a7d46f' : id === 'baton_perle' ? '#9adcf2' : '#f2a52c'
      if (id === 'baton_saule') forme(x, P('M1 -30 C-10 -34 -14 -28 -14 -22 C-6 -20 0 -22 1 -30 Z'), c, { t: 1.8 })
      else { forme(x, ovale(4, -45, 6), c, { clair: 0.5, t: 1.8 }); halo(x, 4, -45, 20, c, 0.5) }
      break
    }
    case 'cloche_fele': case 'cloche_cuivre': case 'cloche_ambre': {
      const c = id === 'cloche_ambre' ? '#f2a52c' : id === 'cloche_cuivre' ? '#d98a4a' : '#b58a5a'
      membre(x, 'M0 10 L0 -14', '#5a3a2e', 4)
      forme(x, ovale(0, -14, 4), '#5a3a2e')
      membre(x, 'M0 -14 C8 -20 14 -18 16 -12', '#5a3a2e', 3)
      x.save(); x.translate(16, -12)
      forme(x, ovale(0, 17, 3.4), '#4c3a38', { t: 1.6 })
      forme(x, P('M-4 0 C-8 1 -8 9 -11 14 C-4 17 4 17 11 14 C8 9 8 1 4 0 Z'), c, { clair: 0.4 })
      if (id === 'cloche_fele') ligne(x, 'M3 14 L1 9 L4 6', ENCRE, 1.4)
      if (id === 'cloche_ambre') halo(x, 0, 8, 24, '#ffb84a', 0.4)
      x.restore()
    }
  }
}
function capes(x: Ctx, id: string, dos: boolean, v: number) {
  const [a, b] = ({ cape_grelot: ['#d9574a', '#f3e2b0'], cape_mousse: ['#5c7f3a', '#9ccb5b'], cape_ambre: ['#6b3148', '#f2a52c'] } as Record<string, string[]>)[id] ?? ['#888888', '#aaaaaa']
  if (dos) {
    forme(x, P(`M-13 -49 C-20 -34 ${-22 + v} -18 ${-20 + v} -9 C-8 -5 8 -5 ${20 + v} -9 C${22 + v} -20 20 -34 13 -49 Z`), a, { clair: 0.12 })
    ligne(x, `M${-18 + v} -12 C-8 -8 8 -8 ${18 + v} -12`, b, 3)
  } else forme(x, P(`M-10 -49 C-22 -38 ${-27 + v} -20 ${-25 + v} -9 C-16 -5 -4 -8 4 -12 L8 -48 Z`), a)
  if (id === 'cape_mousse' && dos) for (const [q, w] of [[-9, -36], [6, -30], [-4, -20], [10, -17]]) forme(x, ovale(q, w, 3.6, 2.6), b, { t: 1.4, ombre: 0 })
}

/** Un personnage, pieds en (0, 0), tourné vers la droite. Pour la gauche, l'appelant retourne le dessin. */
export function perso(x: Ctx, a: Allure, p: Pose) {
  const [c1, c2, c3] = a.c, { dos } = p
  const marche = p.pas !== null
  const s = marche ? Math.sin(p.pas!) : 0, resp = Math.sin(p.t / 520) * 0.8
  const saut = marche ? Math.abs(Math.cos(p.pas!)) * 3 : p.joie ? Math.abs(Math.sin(p.t / 170)) * 9 : 0
  const k = p.coup ?? 0
  // Un coup : on arme (0 à 0,4), on lâche (0,4 à 0,6), on revient.
  const elan = k <= 0 ? 0 : k < 0.4 ? -(k / 0.4) : k < 0.58 ? -1 + (k - 0.4) / 0.18 * 2.4 : 1.4 * (1 - (k - 0.58) / 0.42)
  x.save()
  if (p.touche) { x.translate(-7 * p.touche, 0); x.rotate(-0.16 * p.touche) }
  if (p.geste === 'frappe') x.translate(elan * 7, 0)
  const large = a.corps ? 0.93 : 1.04
  // Jambes
  const pied = (dx: number, l: number, avant: boolean) => {
    const y = Math.max(0, l) * 5, px = dx + l * 9
    membre(x, `M${dx * 0.8} -20 Q${dx + l * 4 + 1} -12 ${px} ${-6 - y}`, avant ? c3 : ton(c3, -0.18), 8)
    forme(x, P(`M${px - 6} ${-7 - y} C${px - 7} ${-1 - y} ${px - 6} ${1 - y} ${px - 2} ${1 - y} L${px + 8} ${1 - y} C${px + 12} ${-1 - y} ${px + 8} ${-7 - y} ${px + 4} ${-8 - y} Z`), avant ? ton(c3, 0.12) : ton(c3, -0.1), { t: 2 })
  }
  if (p.assis) { membre(x, 'M-6 -8 L10 -4', c3, 9); membre(x, 'M4 -8 L16 -5', ton(c3, 0.1), 9); x.translate(0, 13) } else { pied(-7, -s, false); pied(6, s, true) }
  x.translate(0, -saut + resp * 0.4)
  x.rotate(marche ? 0.05 : p.geste === 'frappe' ? elan * 0.12 : 0)
  const bal = marche ? -s * 9 : resp
  if (a.cape && !dos) capes(x, a.cape, false, marche ? -5 + s * 2 : resp)
  if (!dos) coiffure(x, a.coiffe, a.cheveux, false, 'arriere')

  // Bras du fond
  const bras = (sx: number, hx: number, hy: number, fond: boolean) => {
    membre(x, `M${sx} -44 Q${(sx + hx) / 2 - 2} ${(-44 + hy) / 2 + 3} ${hx} ${hy}`, fond ? ton(c1, -0.2) : c1, 7.5)
    forme(x, ovale(hx, hy, 5.4), fond ? ton(a.peau, -0.14) : a.peau, { t: 2, o: [-1.5, -1.5] })
  }
  // Main qui tient l'arme : position et angle selon le geste.
  let hx = 19, hy = -24 + resp, ang = a.arme?.startsWith('cloche') ? 0.2 : a.arme?.startsWith('baton') ? 0.3 : 0.95
  if (marche) { hx = 15 + s * 5; hy = -26 }
  if (k > 0) {
    if (p.geste === 'frappe') { ang = 0.3 + elan * 1.55; hx = 15 + elan * 9; hy = -34 - (elan < 0 ? -elan * 14 : 0) + Math.max(0, elan) * 5 }
    else if (p.geste === 'tir') { ang = 0; hx = 24; hy = -39 } else { ang = 0.2 + elan * 0.3; hx = 18 + elan * 3; hy = -40 - Math.abs(elan) * 11 }
  }
  const estArc = a.arme?.startsWith('arc')
  const tenir = () => {
    if (a.arme) { x.save(); x.translate(hx, hy); x.rotate(estArc && !(k > 0) ? 0.25 : ang); arme(x, a.arme); x.restore() }
  }
  const autreX = p.geste === 'tir' && k > 0 ? 20 - Math.min(1, k / 0.4) * (k < 0.5 ? 22 : 8) : p.geste === 'magie' && k > 0 ? 14 + elan * 6 : -15 + bal * 0.5
  const autreY = k > 0 && p.geste !== 'frappe' ? -39 : -25 - Math.abs(bal) * 0.2
  if (dos) { tenir(); bras(10, hx, hy, true) } else bras(-10, autreX, autreY, true)

  // Tronc : tunique évasée, ceinture, et la petite lanterne des Veilleurs.
  x.save()
  x.scale(large, 1)
  if (a.classe === 'sevine' || (a.corps && !a.classe)) forme(x, P('M-12 -49 C-16 -36 -19 -22 -20 -12 C-8 -7 8 -7 20 -12 C19 -24 16 -36 12 -49 C4 -53 -4 -53 -12 -49 Z'), c1, { clair: 0.14 })
  else forme(x, P('M-13 -49 C-16 -38 -16 -26 -17 -17 C-7 -13 7 -13 17 -17 C16 -28 16 -38 13 -49 C4 -53 -4 -53 -13 -49 Z'), c1, { clair: 0.14 })
  if (!dos) {
    if (a.classe === 'cabosseur') { forme(x, P('M-9 -48 L11 -48 L11 -16 C5 -14 -3 -14 -8 -15 Z'), ton(c3, 0.12), { t: 1.8 }); ligne(x, 'M-8 -41 L10 -41', c2, 2.4) }
    if (a.classe === 'plumette') { forme(x, P('M-13 -48 C-6 -40 8 -40 13 -48 L15 -41 C6 -33 -6 -33 -15 -41 Z'), c2, { t: 1.8 }); ligne(x, 'M-11 -38 L13 -22', c3, 3.4) }
    if (a.classe === 'sevine') { forme(x, P('M-4 -50 L10 -50 L14 -11 C8 -9 0 -9 -6 -10 Z'), c2, { t: 1.8 }); ligne(x, 'M3 -42 C6 -36 0 -32 4 -26', ton(c2, -0.35), 2) }
    if (a.classe === 'tintemps') { ligne(x, 'M3 -50 L4 -16', c2, 2.6); for (const y of [-42, -34]) forme(x, ovale(8, y, 2.2), c2, { t: 1.2, ombre: 0 }); forme(x, P('M-14 -49 C-6 -56 8 -56 14 -49 C10 -42 -8 -42 -14 -49 Z'), ton(c1, 0.18), { t: 1.8 }) }
    if (!a.classe) forme(x, P('M-3 -50 L9 -50 L11 -15 C6 -14 0 -14 -4 -15 Z'), c2, { t: 1.8 })
  }
  forme(x, P('M-16.500 -28 C-6 -24 6 -24 16.500 -28 L17 -22 C6 -18 -6 -18 -17 -22 Z'), c3, { t: 1.8, ombre: 0 })
  if (!dos) forme(x, P('M3 -28 L10 -28.500 L10.500 -20.500 L3.500 -20 Z'), c2, { t: 1.6, ombre: 0 })
  if (a.classe) {
    const l = dos ? 12 : -12
    x.save(); x.translate(l, -21); x.rotate(marche ? s * 0.25 : resp * 0.05)
    forme(x, P('M-4 1 L4 1 L5 11 L-5 11 Z'), '#ffcf5e', { t: 1.6, ombre: 0 }); ligne(x, 'M-4 1 L4 1 M-5 11 L5 11', c3, 2.4); halo(x, 0, 6, 15, '#ffcf5e', 0.55)
    x.restore()
  }
  x.restore()
  if (a.cape && dos) capes(x, a.cape, true, marche ? s * 2 : resp * 0.5)

  // Tête
  x.save()
  x.translate(0, resp * 0.6 + (marche ? Math.abs(s) : 0))
  x.rotate(p.touche ? -0.2 * p.touche : k > 0 ? elan * 0.05 : 0)
  if (!dos) forme(x, ovale(-15, -65, 5, 6), a.peau, { t: 2, o: [-1, -1] })
  forme(x, P('M-17 -69 C-17 -84 -7 -88 1 -88 C12 -88 19 -80 19 -68 C19 -56 11 -49 2 -49 C-9 -49 -17 -57 -17 -69 Z'), a.peau, { o: [-3, -3], ombre: -0.16 })
  if (!dos) {
    const cligne = p.t % 3900 < 130 || (p.touche ?? 0) > 0.3
    if (cligne) ligne(x, 'M1 -66 L6 -65.500 M12 -66 L17 -65.500', ENCRE, 2.2)
    else for (const ex of [3.5, 14]) {
      x.fillStyle = '#fffaf0'; x.beginPath(); x.ellipse(ex, -66.5, 3.9, 5.4, 0, 0, 7); x.fill(); ligne(x, ovale(ex, -66.5, 3.9, 5.4), ENCRE, 1.3)
      x.fillStyle = ENCRE; x.beginPath(); x.ellipse(ex + 1.1, -65.6, 2.3, 3.6, 0, 0, 7); x.fill()
      x.fillStyle = '#fff'; x.beginPath(); x.arc(ex + 0.5, -67.4, 1.1, 0, 7); x.fill()
    }
    ligne(x, k > 0 && p.geste === 'frappe' ? 'M-1 -75 L6 -72.500 M12 -72.500 L18 -75' : 'M-1 -74.500 Q3 -76.500 6 -74.500 M12 -74.500 Q15 -76 18 -74', ton(a.cheveux, -0.3), 2.4)
    if (p.joie || (k > 0.35 && k < 0.7)) forme(x, P('M5 -58 Q10 -60 14 -58 Q13 -51.500 9.500 -51.500 Q6 -52 5 -58 Z'), '#8a2f3a', { t: 1.4, ombre: 0 })
    else ligne(x, p.touche ? 'M6 -55 Q10 -58 14 -55' : 'M6 -56.500 Q10 -53.500 14 -57', ENCRE, 1.8)
    x.fillStyle = 'rgba(224,92,72,.28)'; for (const jx of [-1, 17]) { x.beginPath(); x.ellipse(jx, -59.5, 3.4, 2.2, 0, 0, 7); x.fill() }
  }
  coiffure(x, a.coiffe, a.cheveux, dos, 'avant')
  if (a.chapeau) chapeau(x, a.chapeau, dos)
  x.restore()

  if (dos) bras(-11, -16 - bal * 0.5, -26 - Math.abs(bal) * 0.2, false)
  else { tenir(); bras(10, hx, hy, false) }
  if (p.geste === 'tir' && k > 0 && k < 0.5 && estArc) { ligne(x, `M${autreX} -39 L38 -39`, '#efe6cf', 2.6); forme(x, P('M38 -43 L46 -39 L38 -35 Z'), '#cfd6dc', { t: 1.4, ombre: 0 }) }
  x.restore()
}
