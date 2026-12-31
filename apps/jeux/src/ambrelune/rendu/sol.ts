import { CASES, HAUTEUR, LARGEUR, px, py, rang } from '../grille'
import { graineDe } from '../alea'
import type { Carte, Theme } from '../monde'
import { decor, PLATS } from './decor'
import { des, ENCRE, halo, ligne, ton, type Ctx } from './trait'

/** Marge peinte autour de la grille, pour que l'image remplisse les écrans plus larges ou plus hauts. */
export const MARGE = 260
export const TEINTES: Record<Theme, { sol: string; tache: string; route: string; bord: string; air: string }> = {
  village: { sol: '#a9c46c', tache: '#bcd27c', route: '#e0c594', bord: '#b08f62', air: '#ffcf7a' },
  pre: { sol: '#a4cf68', tache: '#bbdc78', route: '#dcc48c', bord: '#a88f56', air: '#fff0a8' },
  champs: { sol: '#d6be62', tache: '#e6d07a', route: '#c9a068', bord: '#96703f', air: '#ffdf8a' },
  mare: { sol: '#85bd80', tache: '#9ccb8c', route: '#d2c08c', bord: '#93805a', air: '#c9f2e4' },
  verger: { sol: '#b2cc66', tache: '#c5d97c', route: '#d9b884', bord: '#a07a4c', air: '#ffe0a0' },
  pins: { sol: '#76a878', tache: '#86b684', route: '#bfa57c', bord: '#7d6648', air: '#d8f0c0' },
  mousse: { sol: '#5f9572', tache: '#70a67c', route: '#a3946e', bord: '#66593f', air: '#b8f0c8' },
  carriere: { sol: '#cfae84', tache: '#dcbf98', route: '#e6d0ac', bord: '#a08055', air: '#ffcf7a' },
  eboulis: { sol: '#b09a98', tache: '#bfaaa4', route: '#d3beb0', bord: '#857072', air: '#ffbf6a' },
  falaise: { sol: '#b3c878', tache: '#c6d68c', route: '#e0cda0', bord: '#a08a60', air: '#e4f4ff' },
  ponton: { sol: '#e2cf98', tache: '#ecdcac', route: '#c99a66', bord: '#8a5f42', air: '#e4f4ff' },
  terrier: { sol: '#76606c', tache: '#846c76', route: '#92787c', bord: '#54424e', air: '#ffb84a' },
}
/** Une nappe aux bords ronds, faite de disques posés sur les cases. */
function nappe(l: number[], rx: number, ry: number, s: number): Path2D {
  const p = new Path2D(), r = des(s)
  for (const c of l) { const k = 0.93 + r() * 0.14; p.moveTo(px(c) + rx * k, py(c)); p.ellipse(px(c), py(c), rx * k, ry * k, 0, 0, 7) }
  return p
}
/** Peint le sol d'une carte, une fois pour toutes, à l'échelle demandée. */
export function peindreSol(c: Carte, echelle: number): HTMLCanvasElement {
  const toile = document.createElement('canvas')
  toile.width = Math.ceil((LARGEUR + MARGE * 2) * echelle); toile.height = Math.ceil((HAUTEUR + MARGE * 2) * echelle)
  const x = toile.getContext('2d')! as Ctx & CanvasRenderingContext2D
  x.scale(echelle, echelle); x.translate(MARGE, MARGE)
  const T = TEINTES[c.theme], g = graineDe(c.id), r = des(g)
  x.fillStyle = T.sol; x.fillRect(-MARGE, -MARGE, LARGEUR + MARGE * 2, HAUTEUR + MARGE * 2)
  for (let i = 0; i < 130; i++) {
    const a = -MARGE + r() * (LARGEUR + MARGE * 2), b = -MARGE + r() * (HAUTEUR + MARGE * 2), w = 40 + r() * 120
    x.globalAlpha = 0.3; x.fillStyle = i % 3 ? T.tache : ton(T.sol, -0.12); x.beginPath(); x.ellipse(a, b, w, w * 0.42, 0, 0, 7); x.fill()
  }
  x.globalAlpha = 1
  if (c.theme === 'champs') for (let i = -8; i < 40; i++) { x.globalAlpha = 0.28; ligne(x, `M${-MARGE} ${i * 40 - 200} L${LARGEUR + MARGE} ${i * 40 - 200 + (LARGEUR + MARGE * 2) / 2}`, '#b3923f', 5); x.globalAlpha = 1 }
  // Touches d'herbe ou de gravier, toutes petites.
  for (let i = 0; i < 900; i++) {
    const a = -MARGE + r() * (LARGEUR + MARGE * 2), b = -MARGE + r() * (HAUTEUR + MARGE * 2)
    x.globalAlpha = 0.35; x.strokeStyle = r() < 0.5 ? ton(T.sol, -0.25) : ton(T.sol, 0.35); x.lineWidth = 2; x.lineCap = 'round'
    x.beginPath(); if (['carriere', 'eboulis', 'terrier', 'ponton'].includes(c.theme)) { x.moveTo(a, b); x.lineTo(a + 5, b + 1) } else { x.moveTo(a, b); x.lineTo(a - 2, b - 6); x.moveTo(a + 3, b); x.lineTo(a + 5, b - 5) } x.stroke()
  }
  x.globalAlpha = 1
  const l: number[] = [], e: number[] = []
  for (let z = 0; z < CASES; z++) { if (c.chemin[z]) l.push(z); if (c.eau[z]) e.push(z) }
  // Chemins : une bordure, la terre, puis des pierres au village.
  x.save(); x.fillStyle = T.bord; x.globalAlpha = 0.55; x.translate(0, 3); x.fill(nappe(l, 47, 25, g)); x.restore()
  x.fillStyle = T.route; x.fill(nappe(l, 43, 21.5, g))
  for (const z of l) for (let i = 0; i < (c.theme === 'village' ? 5 : 2); i++) {
    const a = px(z) - 30 + r() * 60, b = py(z) - 12 + r() * 24
    x.fillStyle = ton(T.route, r() < 0.5 ? -0.14 : 0.22); x.beginPath(); x.ellipse(a, b, c.theme === 'village' ? 9 : 5, c.theme === 'village' ? 5 : 2.4, 0, 0, 7); x.fill()
  }
  if (c.theme === 'ponton') for (const z of l) { x.globalAlpha = 0.5; ligne(x, `M${px(z) - 30} ${py(z) - 6} L${px(z) + 6} ${py(z) + 13} M${px(z) - 8} ${py(z) - 14} L${px(z) + 30} ${py(z) + 5}`, '#8a5f42', 2); x.globalAlpha = 1 }
  if (e.length) {
    // L'eau : berge, profondeur, reflets. Elle déborde de l'écran si elle touche le bord.
    const large = [...e]
    x.save(); x.translate(0, 4); x.fillStyle = ENCRE; x.globalAlpha = 0.35; x.fill(nappe(large, 52, 28, g)); x.restore()
    x.fillStyle = ton(T.route, -0.1); x.fill(nappe(large, 50, 26, g))
    const mer = nappe(large, 44, 21.5, g)
    for (const z of e) { const col = z % 14, R = rang(z); if (col === 13) mer.rect(px(z) - 20, py(z) - 22, MARGE + 60, 44); if (R > 25) mer.rect(px(z) - 42, py(z), 84, MARGE + 40) }
    const d = x.createLinearGradient(0, 0, 0, HAUTEUR); d.addColorStop(0, '#6cc0cf'); d.addColorStop(1, '#3f8fb4')
    x.fillStyle = d; x.fill(mer)
    x.save(); x.clip(mer)
    x.fillStyle = 'rgba(24,60,100,.2)'; x.fill(nappe(large.filter((z) => [-28, 28, -1, 1].every((k) => c.eau[z + k] !== false)), 62, 34, g + 3))
    for (let i = 0; i < e.length * 1.3; i++) { const z = e[Math.floor(r() * e.length)], a = px(z) - 30 + r() * 60, b = py(z) - 14 + r() * 28, w = 7 + r() * 13; x.globalAlpha = 0.45; ligne(x, `M${a - w} ${b} Q${a} ${b - 3} ${a + w} ${b}`, '#dff6f4', 2); x.globalAlpha = 1 }
    x.restore()
  }
  if (c.theme === 'terrier') { const p = c.decor.filter((q) => q.t === 'cristal' || q.t === 'lampion'); for (const q of p) halo(x, px(q.c), py(q.c), 170, '#ffb84a', 0.3) }
  for (const q of c.decor) if (PLATS.includes(q.t)) { x.save(); x.translate(px(q.c), py(q.c)); decor(x, q.t, q.g); x.restore() }
  // Au-delà de la grille, le monde s'estompe dans une ombre violette.
  const v = x.createRadialGradient(LARGEUR / 2, HAUTEUR / 2, HAUTEUR * 0.62, LARGEUR / 2, HAUTEUR / 2, LARGEUR * 0.82)
  v.addColorStop(0, 'rgba(48,24,58,0)'); v.addColorStop(1, c.theme === 'terrier' ? 'rgba(30,14,36,.92)' : 'rgba(48,24,58,.5)')
  x.fillStyle = v; x.fillRect(-MARGE, -MARGE, LARGEUR + MARGE * 2, HAUTEUR + MARGE * 2)
  return toile
}
/** Les décors debout, peints une fois chacun, rangés du fond vers le devant. */
export type Debout = { c: number; y: number; t: string; toile: HTMLCanvasElement; dx: number; dy: number; bas: boolean }
export function peindreDecors(c: Carte, echelle: number): Debout[] {
  const L: Partial<Record<string, [number, number]>> = { maison: [300, 290], moulin: [260, 260], gueule: [330, 300], bateau: [260, 260], phare: [180, 280], arbre: [150, 220], pin: [120, 235], fruitier: [130, 170], cristal: [140, 170], pilier: [80, 190], lampion: [120, 180] }
  return c.decor.filter((q) => !PLATS.includes(q.t)).map((q) => {
    const [w, h] = L[q.t] ?? [130, 150], toile = document.createElement('canvas')
    toile.width = Math.ceil(w * echelle); toile.height = Math.ceil(h * echelle)
    const x = toile.getContext('2d')!
    x.scale(echelle, echelle); x.translate(w / 2, h - 60)
    decor(x, q.t, q.g, q.x)
    return { c: q.c, y: py(q.c) + (['maison', 'moulin', 'gueule'].includes(q.t) ? 22 : 0), t: q.t, toile, dx: w / 2, dy: h - 60, bas: h < 171 }
  }).sort((a, b) => a.y - b.y)
}
