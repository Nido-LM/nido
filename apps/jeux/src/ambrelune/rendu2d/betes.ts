import { ovale, ton, type Ctx } from '../rendu/trait'
import type { Membre, Vue } from './perso'
import { BETES_PLUS } from './betes2'
import { BRUN, lueur, dans, piece, plein, trait } from './pinceau'

const oeil = (x: Ctx, a: number, b: number, r: number, iris: string) => { piece(x, ovale(a, b, r, r * 1.15), '#fff8e6', { o: 1.6, clair: 0 }); plein(x, ovale(a + r * 0.28, b + 0.8, r * 0.58, r * 0.72), iris); plein(x, ovale(a + r * 0.36, b + 1, r * 0.32, r * 0.46), '#2e1a22'); plein(x, ovale(a + r * 0.08, b - r * 0.3, r * 0.2), '#fff') }
/** Une boule de poils : des mèches tout autour, plus longues en haut. */
function poils(n: number, rx: number, ry: number, l: number) {
  const p = new Path2D()
  for (let i = 0; i <= n; i++) { const w = (i / n) * Math.PI * 2 - Math.PI / 2, w1 = w - Math.PI / n, f = 1 + (((i * 7) % 5) - 2) * 0.035, k = 1 + (l / rx) * (0.7 + ((i * 3) % 4) * 0.16); if (!i) p.moveTo(Math.cos(w) * rx * f, Math.sin(w) * ry * f); else p.quadraticCurveTo(Math.cos(w1 - 0.13) * rx * k, Math.sin(w1 - 0.13) * ry * k, Math.cos(w) * rx * f, Math.sin(w) * ry * f) }
  p.closePath(); return p
}
const POIL = '#6a78cf', PALE = '#c9d4ff'
const CORPS = 'M-31 -4 C-33 14 -13 17 -5 31 Q0 37 5 31 C13 17 33 14 31 -4 Q0 -18 -31 -4 Z'
/** Le Toupin : une vraie toupie de bois, coiffée d'un tourbillon de peluche. Il ricane en tournant. */
const toupin = (vue: Vue): Membre[] => [
  { nom: 'pied', en: [0, -34], boite: [-38, -18, 76, 58], dessine: (x) => { piece(x, CORPS, '#e9b64c', { o: 4 }); dans(x, CORPS, () => { trait(x, 'M-34 4 Q0 20 34 4', '#2f8a80', 7); trait(x, 'M-24 14 Q0 24 24 14', '#fff0c8', 3); trait(x, 'M-9 26 Q0 30 9 26', '#cf5638', 5) }); trait(x, CORPS, BRUN, 1.7) } },
  { nom: 'corps', en: [0, -38], boite: [-46, -34, 92, 56], dessine: (x) => {
    piece(x, poils(19, 31, 19, 8), POIL, { o: 4 }); trait(x, 'M-24 -6 q5 -7 12 -8 M-26 6 q2 5 7 7 M22 8 q-3 5 -9 6', ton(POIL, -0.36), 1.7)
    if (vue === 'dos') { trait(x, 'M-16 -2 q14 9 30 0 M-10 7 q10 5 20 0', ton(POIL, -0.36), 1.9); return }
    oeil(x, -5, -4, 8.2, '#e08a1e'); oeil(x, 15, -4, 7.2, '#e08a1e'); trait(x, 'M-15 -14 q7 -1 12 4 M24 -13 q-5 -1 -10 3', BRUN, 3.2)
    piece(x, 'M-9 6 Q6 12 22 5 Q19 18 6 18 Q-6 17 -9 6 Z', '#7a2450', { t: 1.6, ombre: 0, clair: 0 }); plein(x, 'M-1 9 h6 v5 q-3 1 -6 -0.500 Z', '#fff6e0'); trait(x, 'M8 16.500 q5 -3 8 -3', '#f08aa0', 3) } },
  { nom: 'meche', dans: 'corps', en: [0, -14], boite: [-30, -46, 62, 56], dessine: (x) => { piece(x, 'M-24 5 C-27 -10 -14 -14 -13 -20 C-12 -32 0 -42 15 -38 C27 -34 25 -20 14 -20 C8 -20 7 -26 11 -28 C2 -28 3 -18 10 -14 C22 -12 27 -4 23 5 Q0 14 -24 5 Z', POIL, { o: 3.4 }); trait(x, 'M-15 -8 Q0 0 14 -10 M-9 -21 Q-4 -14 3 -14', ton(POIL, -0.36), 1.7); plein(x, 'M-8 -24 C-5 -32 3 -36 11 -35 C3 -32 -3 -28 -4 -21 Z', PALE) } },
]
/** L'épouvantail du village : une barrique en guise de ventre, une cible peinte par Pistache. */
/** Le mannequin d'exercice : un poteau, un sac de toile éventré, un plastron cabossé. Il a pris des coups avant toi. */
const mannequin = (vue: Vue): Membre[] => [
  { nom: 'pied', en: [0, 0], boite: [-26, -50, 52, 62], dessine: (x) => { piece(x, 'M-20 4 L-3 -4 L20 5 L17 9 L0 2 L-17 9 Z', '#54402f'); piece(x, 'M-3 -46 L3 -46 L4 4 L-4 4 Z', '#5f4836') } },
  { nom: 'corps', en: [0, -40], boite: [-48, -44, 96, 72], dessine: (x) => {
    piece(x, 'M-42 -29 L42 -32 L42 -27 L-42 -24 Z', '#5f4836'); for (const s of [-1, 1]) { trait(x, `M${s * 34} -31 l3 7 M${s * 37} -32 l3 7`, '#a3957e', 1.8); for (let i = 0; i < 5; i++) trait(x, `M${s * 41} -28 l${s * (2 + i)} ${-5 + i * 3}`, '#9a8450', 1) }
    const c = 'M-15 -33 Q0 -38 15 -33 L18 -10 L14 14 L6 20 L-7 19 L-15 13 L-18 -10 Z'; piece(x, c, '#85765c', { o: 5 }); dans(x, c, () => { for (let i = 0; i < 9; i++) trait(x, `M${-18 + i * 4.500} -38 q2 28 0 60`, '#4a3e3066', 0.9) })
    if (vue === 'face') { piece(x, 'M-13 -30 L13 -31 L14 -8 L3 2 L-13 -6 Z', '#6d6f78', { o: 4 }); trait(x, 'M-7 -24 L4 -12 M6 -26 L-3 -8 M9 -14 l-5 5', '#2a2a30', 1.6); trait(x, 'M-7 -25 L4 -13', '#a8a8b0', 0.7) }
    trait(x, 'M-17 -4 L17 -1 M-15 9 L15 8', '#2a1f1a', 3.4); trait(x, 'M-17 -4 L17 -1 M-15 9 L15 8', '#8b7a5e', 2); for (let i = 0; i < 8; i++) trait(x, `M${-8 + i * 2.200} 17 l${(i - 4) * 1.200} 8`, '#9a8450', 1)
  } },
  { nom: 'tete', dans: 'corps', en: [0, -34], boite: [-22, -34, 44, 42], dessine: (x) => {
    piece(x, 'M-8 0 C-13 -8 -11 -22 0 -23 C11 -22 13 -9 8 0 L3 3 L-3 3 Z', '#8f7f63', { o: 3 }); trait(x, 'M-7 -1 Q0 3 7 -1', '#3a2c22', 2.2)
    if (vue === 'face') { trait(x, 'M-2 -20 L1 -4', '#3a2c22', 1); trait(x, 'M-3 -17 l5 1 M-2 -12 l5 1 M-1 -7 l4 1', '#3a2c22', 1) }
    piece(x, 'M-12 -11 C-13 -26 -4 -31 1 -31 C9 -30 13 -24 12 -11 L9 -15 L2 -17 L-8 -15 Z', '#5f616a', { o: 3 }); trait(x, 'M1 -31 V-18', '#2a2a30', 1.4)
  } },
]
export const BETES: Record<string, (v: Vue) => Membre[]> = { toupin, mannequin, ...BETES_PLUS }
