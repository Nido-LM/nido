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
const mannequin = (vue: Vue): Membre[] => [
  { nom: 'pied', en: [0, 0], boite: [-26, -44, 52, 56], dessine: (x) => { piece(x, 'M-22 6 Q0 -6 22 6 Q0 14 -22 6 Z', '#8d5a34'); piece(x, 'M-4 -40 L4 -40 L5 4 Q0 7 -5 4 Z', '#a8683a') } },
  { nom: 'corps', en: [0, -34], boite: [-58, -44, 116, 72], dessine: (x) => {
    piece(x, 'M-52 -24 Q0 -34 52 -26 L52 -19 Q0 -25 -52 -17 Z', '#a8683a'); for (const s of [-1, 1]) { piece(x, `M${s * 44} -27 L${s * 55} -34 L${s * 52} -25 L${s * 58} -20 L${s * 51} -19 L${s * 53} -10 L${s * 44} -16 Z`, '#f0c95c', { o: 2 }); piece(x, `M${s * 20} -32 Q${s * 34} -34 ${s * 43} -29 L${s * 42} -14 Q${s * 32} -14 ${s * 21} -12 Z`, '#4f7f92', { o: 2.6 }) }
    piece(x, 'M-19 -32 Q0 -38 19 -32 Q27 -8 18 17 Q0 24 -18 17 Q-27 -8 -19 -32 Z', '#c48a4c', { o: 4 }); trait(x, 'M-8 -34 Q-11 -8 -7 20 M8 -34 Q11 -8 7 20', '#8d5a34', 1.4); trait(x, 'M-21 -22 Q0 -16 21 -22 M-20 9 Q0 15 20 9', '#7c7488', 4)
    if (vue === 'face') { plein(x, ovale(0, -6, 12), '#fff3dc'); plein(x, ovale(0, -6, 8.4), '#d8432f'); plein(x, ovale(0, -6, 5), '#fff3dc'); plein(x, ovale(0, -6, 2.4), '#d8432f') } } },
  { nom: 'tete', dans: 'corps', en: [0, -32], boite: [-36, -54, 72, 62], dessine: (x) => {
    piece(x, 'M-15 -6 C-20 -20 -13 -33 0 -33 C14 -33 20 -20 15 -6 C10 1 -9 2 -15 -6 Z', '#e8cf9a', { o: 3.6 })
    if (vue === 'face') { trait(x, 'M-9 -21 l6 6 M-3 -21 l-6 6', BRUN, 2.4); piece(x, ovale(8, -18, 4.2), '#3f8a86', { o: 1.4 }); trait(x, 'M-7 -8 Q1 -2 10 -9 M-4 -9 v4 M1 -7.6 v4 M6 -9 v4', BRUN, 1.7) }
    piece(x, 'M-6 2 Q0 -3 7 2 L10 8 L-9 8 Z', '#c8402f', { o: 1.6 }); piece(x, 'M-28 -25 C-14 -33 14 -34 30 -27 C18 -21 -16 -19 -28 -25 Z', '#6d4f8a'); piece(x, 'M-13 -28 C-11 -40 -2 -44 13 -51 C10 -42 14 -36 14 -29 Q0 -24 -13 -28 Z', '#6d4f8a', { o: 3 }); lueur(x, 13, -50, 8, '#ffc84a', 0.5); piece(x, ovale(13, -50, 3), '#f7a928', { o: 1 }) } },
]
export const BETES: Record<string, (v: Vue) => Membre[]> = { toupin, mannequin, ...BETES_PLUS }
