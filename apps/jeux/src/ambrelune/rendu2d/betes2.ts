import { ovale, ton, type Ctx } from '../rendu/trait'
import type { Membre, Vue } from './perso'
import { BRUN, dans, feuillage, lueur, piece, plein, trait } from './pinceau'

/**
 * Les créatures d'Ambrelune, inventées pour ce jeu. Chacune part d'une blague : un légume qui commande, une bulle qui garde l'air, des cailloux amis.
 * Membres reconnus par l'animation : patteG, patteD, corps, tete, brasG, brasD, aileG, aileD, queue, plume.
 */
const AMBRE = '#f7a928', CREME = '#f6e3bd', OS = '#f0e2c6'
const oeil = (x: Ctx, a: number, b: number, r: number, iris: string, humeur = 0) => {
  piece(x, ovale(a, b, r, r * 1.12), '#fff8e6', { o: 1.4, clair: 0, t: 1.5 }); plein(x, ovale(a + r * 0.26, b + 0.6, r * 0.6, r * 0.74), iris); plein(x, ovale(a + r * 0.34, b + 0.8, r * 0.32, r * 0.46), '#2e1a22'); plein(x, ovale(a + r * 0.04, b - r * 0.32, r * 0.22), '#fff')
  if (humeur) trait(x, humeur > 0 ? `M${a - r} ${b - r * 1.5} q${r} ${-r * 0.7} ${r * 2.1} ${r * 0.2}` : `M${a - r * 1.1} ${b - r * 1.3} q${r} ${r * 0.1} ${r * 2.2} ${r * 0.5}`, BRUN, 2.8)
}
const M = (nom: string, en: [number, number], boite: Membre['boite'], dessine: Membre['dessine'], de?: string): Membre => ({ nom, en, boite, dessine, dans: de })
const feuille = (l: number, h: number) => `M0 0 C${-l} ${-h * 0.3} ${-l * 0.9} ${-h * 0.8} 0 ${-h} C${l * 0.9} ${-h * 0.8} ${l} ${-h * 0.3} 0 0 Z`

const pollinette = (v: Vue): Membre[] => [
  ...[['patteG', -9], ['patteD', 9]].map(([n, a]) => M(n as string, [a as number, -26], [-14, -6, 28, 38], (x) => { trait(x, 'M0 0 Q-3 12 0 24', BRUN, 6.4); trait(x, 'M0 0 Q-3 12 0 24', '#5f9a4a', 3.8); piece(x, 'M-7 27 Q-4 19 3 21 Q11 22 11 27 Z', '#7a5aa8', { o: 1.6 }) })),
  M('corps', [0, -26], [-24, -26, 48, 36], (x) => { piece(x, 'M-12 4 C-15 -8 -8 -18 0 -20 C9 -18 15 -8 12 4 Q0 9 -12 4 Z', '#6fa53c', { o: 3 }); trait(x, 'M-5 -14 V4 M4 -15 V5', ton('#6fa53c', -0.34), 1.5); for (const s of [-1, 1]) { x.save(); x.translate(s * 9, -8); x.rotate(s * 1.9); piece(x, feuille(5, 15), '#86ad38', { o: 1.8 }); x.restore() } }),
  M('tete', [0, -20], [-36, -56, 72, 66], (x) => {
    for (let i = 0; i < 9; i++) { x.save(); x.translate(2, -22); x.rotate(i * 0.698 + 0.2); x.translate(0, -12); piece(x, feuille(9.5, 18), i % 2 ? '#ef7fa4' : '#ff9ab8', { o: 2.6 }); x.restore() }
    piece(x, ovale(2, -22, 17, 16), '#ffcf5e', { o: 3.6 })
    if (v === 'dos') { feuillage(x, [[-4, -24, 7], [7, -24, 7], [2, -16, 6]], '#6fa53c', 1.4); return }
    // Elle retient un éternuement. Elle ne le retiendra pas longtemps.
    trait(x, 'M-6 -26 q4 -5 8 0 M8 -26 q4 -5 8 0', BRUN, 2.4); piece(x, ovale(6, -20, 4.4, 3.6), '#f0803c', { o: 1.4, t: 1.4 }); plein(x, ovale(-5, -16, 4, 2.6), '#ff9a7a'); plein(x, ovale(15, -17, 3, 2.4), '#ff9a7a'); piece(x, ovale(5, -12, 3, 2.4), '#8a3048', { t: 1.3, ombre: 0, clair: 0 })
  }, 'corps'),
]
const epilou = (v: Vue): Membre[] => [
  ...[['patteG', -13], ['patteD', 13]].map(([n, a]) => M(n as string, [a as number, -10], [-10, -6, 22, 20], (x) => piece(x, 'M-5 -3 L5 -3 L6 6 Q9 7 9 11 L-6 11 Z', '#8d5f42', { o: 2 }))),
  M('queue', [-6, -24], [-58, -56, 116, 90], (x) => {
    // Le dos : une gerbe entière, liée d'une ficelle, un épi au bout de chaque piquant.
    for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) { const w = -3.5 + i * 0.36 + r * 0.16, l = 37 - r * 8 + (i % 3) * 3, a = Math.cos(w) * l, b = Math.sin(w) * l * 0.92; trait(x, `M0 2 L${a * 0.8} ${b * 0.8}`, BRUN, 5); trait(x, `M0 2 L${a * 0.8} ${b * 0.8}`, '#cf9c3c', 3); x.save(); x.translate(a, b); x.rotate(w + Math.PI / 2); piece(x, 'M0 -9 C5 -5 5 4 0 8 C-5 4 -5 -5 0 -9 Z', r ? '#ffd968' : '#edbe48', { o: 1.8, t: 1.4 }); trait(x, 'M-3 -2 l3 2 l3 -2 M-3 3 l3 2 l3 -2', ton('#edbe48', -0.34), 1.1); x.restore() }
  }, 'corps'),
  M('corps', [0, -12], [-36, -44, 74, 60], (x) => { piece(x, 'M-27 6 C-34 -18 -18 -33 2 -32 C22 -30 31 -14 27 5 Q2 15 -27 6 Z', '#b07a50', { o: 5 }); if (v === 'dos') { trait(x, 'M-18 -16 l5 7 M-2 -22 l3 8 M13 -18 l1 8', '#e6b950', 3.4); return } piece(x, 'M-4 6 C-6 -10 6 -18 16 -14 C26 -10 27 0 24 6 Q10 11 -4 6 Z', '#edd0a0', { o: 2, t: 0 }); trait(x, 'M-23 -4 Q-6 6 6 -30', '#c9482f', 3.6) }),
  M('tete', [12, -18], [-26, -28, 60, 46], (x) => { if (v === 'dos') return; piece(x, 'M-17 6 C-22 -10 -10 -20 3 -17 C13 -15 18 -5 27 0 C28 7 12 13 0 12 Q-13 13 -17 6 Z', '#c98f62', { o: 3.6 }); piece(x, ovale(-12, -14, 5.6), '#b07a50', { o: 1.6 }); oeil(x, -1, -5, 4.6, '#4a7a3a', -1); oeil(x, 12, -4, 4, '#4a7a3a', -1); piece(x, ovale(26, 1, 4, 3.6), '#4a2a34', { o: 1.2, t: 1.2 }); trait(x, 'M5 7 q7 3 13 -1 M20 7 l12 4', BRUN, 1.8) }, 'corps'),
]
const radis = (v: Vue, chef: boolean): Membre[] => {
  const k = chef ? 1 : 0.82, R = chef ? '#d6426a' : '#e87a96'
  return [
    ...[['patteG', -7], ['patteD', 8]].map(([n, a]) => M(n as string, [a as number, -13], [-10, -5, 22, 22], (x) => { trait(x, 'M0 0 Q-2 7 0 11', BRUN, 7); trait(x, 'M0 0 Q-2 7 0 11', CREME, 4.4); piece(x, 'M-5 13 Q-3 8 3 9 Q8 10 8 13 Z', CREME, { o: 1.4, t: 1.4 }) })),
    M('corps', [0, -13], [-34, -52, 68, 64], (x) => {
      x.scale(k, k); const c = 'M-23 -23 C-25 -42 -10 -46 0 -44 C12 -46 26 -40 24 -22 C22 -6 9 2 2 9 C-7 3 -21 -6 -23 -23 Z'; piece(x, c, R, { o: 5, clair: 0.3 }); dans(x, c, () => { plein(x, 'M-30 -5 Q-8 -13 0 -7 Q12 -13 30 -6 L20 20 L-20 20 Z', CREME); trait(x, 'M-12 -1 h7 M4 1 h6', ton(CREME, -0.3), 1.4) }); trait(x, c, BRUN, 1.7)
      if (v === 'dos') return
      oeil(x, -5, -25, 6, '#5a3a8a', chef ? -1 : 1); oeil(x, 11, -25, 5.4, '#5a3a8a', chef ? -1 : 1)
      if (chef) { piece(x, 'M4 -16 C-4 -21 -14 -16 -17 -9 Q-9 -8 -4 -11 Q0 -8 4 -12 Q8 -8 12 -11 Q18 -8 23 -12 C20 -18 11 -21 4 -16 Z', '#fff3dc', { o: 1.8, t: 1.5 }); trait(x, 'M-21 -14 L20 -2', '#e9b64c', 4.6); piece(x, ovale(2, -7, 3.6), AMBRE, { o: 1, t: 1.3 }) } else piece(x, 'M-2 -15 Q4 -10 10 -15 Q9 -8 4 -8 Q-1 -9 -2 -15 Z', '#8a2448', { t: 1.4, ombre: 0, clair: 0 })
    }),
    M('plume', [0, chef ? -43 : -35], [-32, -44, 64, 52], (x) => { for (const [r, l] of chef ? [[-0.85, 27], [0.85, 26], [-0.4, 34], [0.45, 33], [0, 38]] : [[-0.6, 22], [0.6, 22], [0, 28]]) { x.save(); x.rotate(r); piece(x, feuille(7.5, l), r ? '#6fa53c' : '#8fbc48', { o: 2.4 }); trait(x, `M0 -3 V${-l * 0.8}`, ton('#6fa53c', -0.32), 1.4); x.restore() } if (chef) piece(x, 'M-12 3 Q0 -5 12 3 L11 -4 Q0 -11 -11 -4 Z', '#e9b64c', { o: 1.6 }) }, 'corps'),
    M('brasD', [chef ? 21 : 17, -21], [-12, -40, 42, 62], (x) => { trait(x, 'M0 0 Q8 4 11 -3', BRUN, 6.6); trait(x, 'M0 0 Q8 4 11 -3', R, 4); if (chef) { trait(x, 'M10 10 L15 -26', BRUN, 5.4); trait(x, 'M10 10 L15 -26', '#c48a4c', 3); piece(x, 'M8 -27 Q16 -23 24 -28 Q24 -17 15 -18 Q8 -18 8 -27 Z', '#b9b2c4', { o: 2 }) } else { piece(x, 'M4 2 L19 2 L17 15 Q11 18 6 15 Z', '#4f8fae', { o: 2 }); trait(x, 'M5 2 Q11 -9 18 2', BRUN, 1.8) } }, 'corps'),
    M('brasG', [chef ? -21 : -17, -21], [-18, -8, 26, 26], (x) => { trait(x, 'M0 0 Q-8 4 -9 11', BRUN, 6.6); trait(x, 'M0 0 Q-8 4 -9 11', R, 4) }, 'corps'),
  ]
}
const gobulle = (v: Vue): Membre[] => [
  M('patteG', [-16, -9], [-22, -14, 40, 28], (x) => { piece(x, 'M-10 5 C-14 -8 4 -14 9 -4 Q10 4 4 6 L14 9 L-14 10 Z', '#4a9a6c', { o: 2.6 }) }), M('patteD', [17, -9], [-18, -14, 40, 28], (x) => { piece(x, 'M10 5 C14 -8 -4 -14 -9 -4 Q-10 4 -4 6 L-10 10 L16 10 Z', '#4a9a6c', { o: 2.6 }) }),
  M('queue', [-9, -28], [-30, -40, 60, 60], (x) => { piece(x, ovale(0, -9, 22, 23), '#a8def0', { o: 5, clair: 0.5, ombre: -0.16 }); plein(x, ovale(-9, -19, 6, 4, -0.6), '#ffffff'); trait(x, 'M-14 4 q7 5 14 0 t13 -1', '#5fa8cc', 2.4); for (const [a, b, r] of [[4, -8, 3], [-4, -2, 2], [9, -16, 2.2]]) trait(x, ovale(a, b, r), '#ffffff', 1.4); piece(x, 'M-7 -30 L7 -30 L6 -35 L-6 -35 Z', '#d98a4a', { o: 1.4 }) }, 'corps'),
  M('corps', [0, -10], [-34, -34, 70, 48], (x) => { piece(x, 'M-26 5 C-32 -14 -16 -27 3 -26 C24 -25 33 -10 27 5 Q2 14 -26 5 Z', '#5fb27c', { o: 5 }); if (v === 'dos') { trait(x, 'M-20 -12 Q0 -2 22 -13', '#d98a4a', 3.6); return } piece(x, 'M-8 6 C-10 -6 2 -12 13 -11 C23 -10 26 -2 23 5 Q8 11 -8 6 Z', '#d8efb8', { t: 0, o: 2 }); trait(x, 'M-23 -8 Q-10 0 -8 8', '#d98a4a', 3.6) }),
  M('tete', [6, -26], [-28, -28, 60, 40], (x) => { piece(x, 'M-22 1 C-24 -10 -10 -14 2 -13 C16 -13 26 -8 24 2 C22 11 -20 11 -22 1 Z', '#6cc08a', { o: 3.6 }); for (const a of [-9, 14]) piece(x, ovale(a, -14, 8.4), '#6cc08a', { o: 2.4 }); if (v === 'dos') return; oeil(x, -8, -14, 5.4, '#d07a24', 1); oeil(x, 15, -14, 5, '#d07a24', 1); trait(x, 'M-13 1 Q5 9 21 0', BRUN, 2.2); plein(x, ovale(-14, -2, 3, 2), '#ff9a8a'); plein(x, ovale(21, -4, 2.4, 1.8), '#ff9a8a') }, 'corps'),
]
const nenuflan = (v: Vue): Membre[] => [
  M('corps', [0, -2], [-36, -52, 72, 62], (x) => {
    const c = 'M-29 3 C-29 -8 -23 -22 -19 -34 Q0 -43 20 -34 C24 -22 30 -8 30 3 Q0 14 -29 3 Z'; piece(x, c, '#8fdcb4', { o: 6, clair: 0.42 }); dans(x, c, () => { plein(x, 'M-34 -28 Q0 -14 34 -28 L34 -50 L-34 -50 Z', '#e8a04a'); plein(x, 'M-20 -26 q4 14 7 2 M4 -22 q4 16 8 0', '#e8a04a'); plein(x, ovale(-14, -12, 4, 6, 0.3), '#d8f8e6') }); trait(x, c, BRUN, 1.7)
    if (v === 'dos') return
    oeil(x, -5, -15, 5, '#3a6a7a', 1); oeil(x, 12, -15, 4.6, '#3a6a7a', 1); trait(x, 'M-1 -5 Q5 0 11 -5', BRUN, 2); plein(x, ovale(-13, -7, 3.6, 2.2), '#ff9a9a'); plein(x, ovale(20, -8, 3, 2), '#ff9a9a')
  }),
  M('tete', [0, -37], [-34, -26, 68, 36], (x) => { piece(x, 'M0 0 L27 -6 C30 8 -26 10 -29 -1 C-28 -11 10 -13 20 -10 Z', '#5f9f52', { o: 2.6 }); trait(x, 'M-2 -1 L-20 0 M-2 -1 L-8 6 M-2 -1 L12 5', ton('#5f9f52', -0.34), 1.4); for (const r of [-1.1, -0.55, 0, 0.55, 1.1]) { x.save(); x.translate(-3, -4); x.rotate(r); piece(x, feuille(4.6, 14), r % 1.1 ? '#ffd0dc' : '#ffb0c8', { o: 1.4, t: 1.3 }); x.restore() } plein(x, ovale(-3, -5, 3.4, 2.4), '#ffcf5e') }, 'corps'),
]
/** La Lumiole : un grand papillon de nuit décharné. Elle a avalé de l'ambre, et on la voit brûler à travers. */
const lumiole = (v: Vue): Membre[] => [
  ...[['aileG', -1], ['aileD', 1]].map(([n, q]) => M(n as string, [(q as number) * 4, -58], [-48, -36, 96, 82], (x) => {
    const k = q as number, a = `M0 -4 C${k * 10} -26 ${k * 30} -34 ${k * 44} -30 L${k * 39} -21 L${k * 41} -13 L${k * 33} -9 L${k * 34} 1 L${k * 25} 1 Q${k * 12} 5 0 4 Z`, b = `M0 2 Q${k * 16} 4 ${k * 27} 12 L${k * 24} 20 L${k * 27} 32 L${k * 19} 27 L${k * 16} 41 L${k * 10} 28 Q${k * 3} 16 0 8 Z`
    piece(x, b, '#4d4550', { o: 3 }); piece(x, a, '#6b6066', { o: 4 }); trait(x, `M${k * 3} -4 Q${k * 20} -20 ${k * 41} -28 M${k * 4} -2 Q${k * 20} -11 ${k * 37} -14 M${k * 4} 1 Q${k * 18} -2 ${k * 31} 0 M${k * 3} 6 Q${k * 14} 14 ${k * 18} 28`, '#2a2229', 1.1)
    piece(x, `M${k * 22} -22 L${k * 30} -23 L${k * 28} -14 L${k * 21} -13 Z`, '#2a2024', { o: 1, clair: 0 }); lueur(x, k * 26, -18, 8, '#ff9a2c', 0.6); plein(x, ovale(k * 26, -18, 1.8), '#ffb84c')
  }, 'corps')),
  M('corps', [0, 0], [-34, -76, 68, 84], (x) => {
    for (const q of [-1, 1]) for (let i = 0; i < 3; i++) { const d = `M${q * 4} ${-54 + i * 5} L${q * (15 + i)} ${-58 + i * 9} L${q * (13 - i * 2)} ${-38 + i * 9} L${q * (16 - i * 2)} ${-31 + i * 9}`; trait(x, d, '#17111a', 2.8); trait(x, d, '#5a4c4c', 1.5) }
    // L'abdomen : des anneaux de chitine, la braise entre eux.
    lueur(x, 0, -28, 30, '#ff9a2c', 0.75); const c = 'M-9 -46 C-13 -32 -9 -14 0 -3 C9 -14 13 -32 9 -46 Z'; piece(x, c, '#e08a2c', { o: 3, clair: 0.5 }); dans(x, c, () => { for (let i = 0; i < 6; i++) piece(x, `M-14 ${-46 + i * 8} Q0 ${-40 + i * 8} 14 ${-46 + i * 8} L14 ${-41 + i * 8} Q0 ${-35 + i * 8} -14 ${-41 + i * 8} Z`, '#3b2f33', { o: 1.2, t: 1 }) })
    piece(x, 'M-10 -44 C-13 -56 -8 -64 0 -65 C8 -64 13 -56 10 -44 L4 -40 L-4 -40 Z', '#57494a', { o: 3 }); for (let i = 0; i < 16; i++) trait(x, `M${-9 + i * 1.2} ${-60 + (i % 4) * 3} l${(i - 8) * 0.3} 6`, i % 2 ? '#8b7a70' : '#2c2226', 1)
  }),
  M('tete', [1, -63], [-24, -34, 50, 44], (x) => {
    for (const q of [-1, 1]) { const d = `M${q * 3} -10 Q${q * 8} -24 ${q * 18} -28`; trait(x, d, '#1b1418', 2); for (let i = 0; i < 6; i++) { const u = q * (5 + i * 2.300), w = -14 - i * 2.400; trait(x, `M${u} ${w} l${q * 5} 1 M${u} ${w} l${q * 0.5} -5`, '#6b5a54', 0.9) } }
    piece(x, 'M-8 -5 C-9 -13 -4 -16 1 -16 C7 -16 10 -12 9 -5 L5 2 L1 5 L-3 2 Z', '#4a3d40', { o: 2.4 }); if (v === 'dos') return
    for (const [u, r] of [[-4, 3.4], [7, 3]] as const) { piece(x, ovale(u, -7, r, r * 1.2), '#120c10', { o: 1, t: 1 }); lueur(x, u, -7, 5, '#ff9a2c', 0.4); plein(x, ovale(u + 0.6, -8.200, 0.9), '#ffc46a') } trait(x, 'M0 3 L-1 9 M3 3 L4 9', '#1b1418', 1.4)
  }, 'corps'),
]
/** Le Souchard : un arbre abattu qui s'est relevé. Creux, fendu, l'ambre y couve encore. */
const ECORCE = '#5f4a44', NOIR = '#1f1420'
const souchard = (v: Vue): Membre[] => {
  const racine = (s: number) => (x: Ctx) => piece(x, `M${s * -8} -6 L${s * 7} -5 C${s * 9} 4 ${s * 15} 9 ${s * 25} 11 L${s * 13} 13 L${s * 15} 18 L${s * 5} 14 L${s * -2} 18 L${s * -4} 12 L${s * -13} 14 C${s * -8} 8 ${s * -9} 2 ${s * -8} -6 Z`, ECORCE, { o: 3 })
  const griffe = (s: number) => (x: Ctx) => { piece(x, `M${s * -5} -6 C${s * 8} -10 ${s * 21} 2 ${s * 20} 22 L${s * 31} 42 L${s * 20} 35 L${s * 21} 52 L${s * 13} 37 L${s * 5} 48 L${s * 8} 28 C${s * 9} 14 ${s * 2} 8 ${s * -6} 7 Z`, ECORCE, { o: 3.4 }); trait(x, `M${s * 4} -1 Q${s * 14} 8 ${s * 14} 24`, ton(ECORCE, -0.4), 1.6) }
  return [
    M('patteG', [-13, -14], [-30, -10, 48, 32], racine(-1)), M('patteD', [14, -14], [-18, -10, 48, 32], racine(1)),
    M('brasG', [-21, -62], [-36, -14, 48, 70], griffe(-1), 'corps'),
    M('corps', [0, -12], [-44, -120, 90, 134], (x) => {
      const c = 'M-23 5 C-18 -18 -29 -44 -23 -70 L-31 -96 L-18 -84 L-15 -112 L-6 -88 L2 -101 L8 -86 L24 -106 L20 -80 L33 -88 L23 -68 C29 -44 19 -18 25 5 Q2 13 -23 5 Z'
      piece(x, c, ECORCE, { o: 7 }); dans(x, c, () => { trait(x, 'M-16 -66 q5 22 0 40 M18 -64 q-6 18 1 36 M-10 -14 q2 -6 -1 -12 M12 -8 q-3 -8 1 -16 M-20 -40 q4 3 6 9', ton(ECORCE, -0.45), 2.1); plein(x, 'M-30 0 Q0 -8 30 0 L30 14 L-30 14 Z', '#46603e') })
      if (v === 'dos') { feuillage(x, [[-10, -52, 8], [2, -46, 9], [-3, -38, 8]], '#4f6b42', 1.4); return }
      // La fente du tronc : une braise d'ambre à la place du cœur, et deux orbites qui l'ont suivie.
      lueur(x, 4, -30, 34, '#ff9a2c', 0.6); piece(x, 'M3 -44 L10 -30 L6 -16 L9 -4 L2 -10 L-2 -24 L1 -32 Z', NOIR, { ombre: 0, clair: 0 }); plein(x, 'M4 -36 L7 -28 L4 -17 L2 -24 Z', '#ffab3c')
      piece(x, 'M-13 -66 L1 -60 L-1 -51 Q-9 -50 -13 -57 Z', NOIR, { ombre: 0, clair: 0 }); piece(x, 'M21 -67 L8 -60 L9 -51 Q17 -51 20 -58 Z', NOIR, { ombre: 0, clair: 0 })
      for (const a of [-5, 14]) { lueur(x, a, -57, 11, '#ffb53c', 0.9); plein(x, ovale(a, -57, 2.7, 2.2), '#ffd98a') }
      feuillage(x, [[-22, -72, 5], [-17, -78, 4], [23, -70, 4.6]], '#4f6b42', 1.3)
    }),
    M('brasD', [23, -60], [-12, -14, 48, 70], griffe(1), 'corps'),
  ]
}
const galet = (x: Ctx, a: number, b: number, r: number, c: string) => piece(x, `M${a - r} ${b + r * 0.2} C${a - r} ${b - r * 0.8} ${a - r * 0.2} ${b - r} ${a + r * 0.4} ${b - r * 0.8} C${a + r * 1.1} ${b - r * 0.5} ${a + r} ${b + r * 0.6} ${a + r * 0.3} ${b + r * 0.8} C${a - r * 0.4} ${b + r} ${a - r * 0.9} ${b + r * 0.8} ${a - r} ${b + r * 0.2} Z`, c, { o: r * 0.26, clair: 0.3 })
const cailloutin = (v: Vue): Membre[] => [
  M('patteG', [-12, -9], [-16, -14, 32, 28], (x) => galet(x, 0, 0, 10, '#a99aa0')), M('patteD', [14, -9], [-16, -14, 32, 28], (x) => galet(x, 0, 0, 10, '#b8a894')),
  M('brasG', [-28, -34], [-18, -18, 36, 36], (x) => galet(x, 0, 0, 11, '#b8a894')),
  M('corps', [0, -34], [-32, -30, 64, 58], (x) => { lueur(x, 2, -2, 32, '#ffb53c', 0.6); galet(x, -11, 6, 14, '#a99aa0'); galet(x, 12, 7, 13, '#c4b2a2'); galet(x, 0, -10, 14, '#b3a29c'); if (v === 'face') { piece(x, 'M2 -14 L11 -2 L3 13 L-7 1 Z', AMBRE, { o: 4, clair: 0.6 }); plein(x, 'M1 -11 L7 -2 L1 -1 Z', '#ffe49a') } }),
  M('tete', [2, -60], [-24, -24, 48, 44], (x) => { galet(x, 0, 0, 17, '#c4b2a2'); feuillage(x, [[-9, -13, 4], [-2, -15, 5], [6, -13, 4]], '#7fae4a', 1.3); if (v === 'dos') return; oeil(x, -4, -2, 4.6, '#8a5ac0', 1); oeil(x, 9, -2, 4.2, '#8a5ac0', 1); trait(x, 'M-2 7 Q4 11 10 6', BRUN, 2) }),
  M('brasD', [30, -32], [-18, -18, 36, 36], (x) => galet(x, 0, 0, 11, '#a99aa0')),
]
const ventrillon = (v: Vue): Membre[] => [
  ...[['patteG', -9], ['patteD', 10]].map(([n, a]) => M(n as string, [a as number, -12], [-14, -5, 30, 20], (x) => { trait(x, 'M0 0 V8', BRUN, 5.4); trait(x, 'M0 0 V8', '#f0a23c', 3); piece(x, 'M-7 12 L0 6 L10 12 L5 11 L2 13 L-2 11 Z', '#f0a23c', { o: 1.4, t: 1.5 }) })),
  M('corps', [0, -12], [-38, -58, 76, 66], (x) => {
    const c = 'M-30 -16 C-32 -40 -16 -54 2 -54 C22 -54 34 -38 32 -15 C30 3 -28 3 -30 -16 Z'; piece(x, c, '#3f6a9c', { o: 6 }); if (v === 'dos') { trait(x, 'M-14 -14 q6 5 12 0 M2 -12 q6 5 12 0 M-6 -4 q6 5 12 0', ton('#3f6a9c', -0.36), 2); return }
    // Le ventre avant tout, tenu par une ceinture qui n'en peut plus.
    piece(x, 'M-15 -8 C-17 -28 -4 -34 8 -33 C22 -33 29 -22 27 -9 C24 1 -12 1 -15 -8 Z', CREME, { o: 4, t: 1.4 }); trait(x, 'M-1 -22 q3 3 6 0 M10 -23 q3 3 6 0', ton(CREME, -0.24), 1.7); trait(x, 'M-28 -13 Q4 -2 31 -13', '#8a3a48', 5); piece(x, 'M2 -13 h10 v9 h-10 Z', AMBRE, { o: 1.6, t: 1.5 })
  }),
  M('tete', [3, -58], [-28, -32, 62, 46], (x) => { piece(x, 'M-19 6 C-23 -10 -10 -18 2 -18 C16 -18 22 -8 20 6 Q0 14 -19 6 Z', '#4a78ac', { o: 3.6 }); if (v === 'dos') return; oeil(x, -4, -5, 5.4, '#8a5a24', -1); oeil(x, 12, -5, 4.8, '#8a5a24', -1); piece(x, 'M2 -1 C8 -4 18 -2 24 4 C18 9 7 9 2 5 Z', '#f0a23c', { o: 2 }); trait(x, 'M4 3 Q12 5 21 4', BRUN, 1.4) }, 'corps'),
  M('plume', [0, -17], [-22, -26, 46, 32], (x) => { for (const [r, c] of [[-0.8, '#8fb8dc'], [-0.2, '#e8c050'], [0.4, '#8fb8dc']] as const) { x.save(); x.rotate(r); piece(x, feuille(5, 21), c, { o: 1.6, t: 1.5 }); x.restore() } }, 'tete'),
  M('aileG', [-26, -36], [-20, -8, 30, 34], (x) => piece(x, 'M4 -3 C-12 0 -16 12 -11 22 Q-7 19 -5 21 Q-1 17 1 18 Q8 8 4 -3 Z', '#35598a', { o: 2.6 }), 'corps'),
  M('aileD', [30, -34], [-10, -8, 28, 34], (x) => piece(x, 'M-4 -3 C10 0 13 12 9 22 Q5 19 3 21 Q0 17 -2 18 Q-8 8 -4 -3 Z', '#35598a', { o: 2.6 }), 'corps'),
]
const taupe = (x: Ctx, v: Vue) => {
  piece(x, 'M-18 7 C-23 -10 -12 -20 1 -20 C15 -20 20 -10 28 -2 C31 6 14 14 0 13 Q-15 14 -18 7 Z', '#8a6a70', { o: 3.8 }); piece(x, 'M-19 -7 C-18 -23 -7 -28 2 -28 C14 -28 19 -20 18 -11 Q0 -5 -19 -7 Z', '#e0a03a', { o: 3 }); if (v === 'dos') return
  lueur(x, 9, -18, 18, '#ffd45a', 0.7); piece(x, ovale(9, -18, 5.6), '#fff0a8', { o: 1.6 }); oeil(x, -3, -2, 3.8, '#5a3a24'); oeil(x, 10, -1, 3.6, '#5a3a24'); piece(x, ovale(28, 0, 5, 4.4), '#f08a9a', { o: 1.6 }); trait(x, 'M2 8 q7 3 13 0 M22 5 l11 3 M21 7 l9 6', BRUN, 1.7); piece(x, 'M7 9 h5 v5 h-5 Z', '#fff6e0', { o: 1, t: 1.2 })
}
const griffes = (x: Ctx, s: number, c: string) => { piece(x, `M${s * -5} -5 C${s * 8} -8 ${s * 15} 2 ${s * 13} 12 C${s * 8} 17 ${s * -2} 15 ${s * -5} 8 Z`, '#f0a8a0', { o: 2.4 }); for (const [a, b] of [[1, 14], [7, 15], [13, 11]]) piece(x, `M${s * (a - 2.4)} ${b - 2} L${s * (a + 2.4)} ${b - 3} L${s * (a + 2)} ${b + 8} Z`, c, { o: 1.2, t: 1.4 }) }
const taupinot = (v: Vue): Membre[] => [
  ...[['patteG', -10], ['patteD', 11]].map(([n, a]) => M(n as string, [a as number, -7], [-10, -6, 24, 18], (x) => piece(x, 'M-6 -3 L6 -3 Q13 3 11 8 L-7 8 Z', '#5f5a80', { o: 1.8 }))),
  M('brasG', [-20, -28], [-22, -14, 32, 42], (x) => griffes(x, -1, OS), 'corps'),
  M('corps', [0, -7], [-30, -46, 60, 54], (x) => { piece(x, 'M-22 1 C-27 -20 -17 -38 1 -39 C20 -38 28 -20 24 1 Q1 9 -22 1 Z', '#7a5c64', { o: 5 }); if (v === 'dos') { piece(x, 'M-13 -29 L14 -30 L15 -8 Q1 -3 -13 -8 Z', '#c9a26a', { o: 3 }); piece(x, 'M-2 -34 L8 -35 L7 -24 L-1 -24 Z', AMBRE, { o: 1.8 }); return } piece(x, 'M-23 -4 C-24 -14 -21 -20 -18 -24 L-3 -20 L18 -26 C23 -18 25 -8 24 1 Q1 9 -22 1 Z', '#5f7a9c', { o: 4 }); trait(x, 'M-15 -36 L-10 -21 M15 -37 L11 -23', '#5f7a9c', 5); for (const a of [-9, 11]) piece(x, ovale(a, -20, 2.6), AMBRE, { o: 0.8, t: 1.2 }); trait(x, 'M-3 -11 h12 v9 h-12 Z', ton('#5f7a9c', -0.4), 1.6) }),
  M('tete', [2, -42], [-28, -34, 64, 54], (x) => taupe(x, v), 'corps'),
  M('brasD', [22, -26], [-10, -14, 32, 42], (x) => griffes(x, 1, OS), 'corps'),
]
const avalelune = (v: Vue): Membre[] => [
  ...[['patteG', -20], ['patteD', 22]].map(([n, a]) => M(n as string, [a as number, -8], [-18, -8, 40, 22], (x) => { piece(x, 'M-13 -4 L12 -4 Q21 4 17 10 L-14 10 Q-17 2 -13 -4 Z', '#4a3a62', { o: 2.6 }); for (const u of [-6, 2, 10]) piece(x, `M${u - 3} 8 L${u + 3} 7 L${u + 2} 13 Z`, AMBRE, { o: 1, t: 1.2 }) })),
  M('brasG', [-36, -42], [-30, -18, 46, 60], (x) => { x.scale(1.35, 1.35); griffes(x, -1, AMBRE) }, 'corps'),
  M('corps', [0, -8], [-52, -74, 104, 84], (x) => {
    piece(x, 'M-41 2 C-50 -34 -32 -64 1 -66 C36 -64 51 -34 43 1 Q1 14 -41 2 Z', '#5f4a7a', { o: 8 }); if (v === 'dos') { for (const [a, b, r] of [[-18, -34, -0.4], [2, -40, 0], [20, -34, 0.4]]) { x.save(); x.translate(a, b); x.rotate(r); piece(x, 'M-6 6 L0 -18 L7 5 Z', AMBRE, { o: 3 }); x.restore() } return }
    // La lune avalée luit encore à travers son ventre.
    piece(x, 'M-23 -4 C-28 -30 -12 -42 6 -42 C26 -42 36 -28 32 -4 Q6 7 -23 -4 Z', '#8a72a8', { o: 4, t: 1.4 }); lueur(x, 4, -20, 34, '#ffd45a', 0.9); piece(x, 'M10 -35 C-8 -37 -14 -10 4 -4 C12 -2 18 -5 21 -10 C6 -10 3 -26 10 -35 Z', '#ffd968', { o: 3, clair: 0.6 })
  }),
  M('tete', [3, -66], [-46, -62, 98, 88], (x) => {
    piece(x, 'M-32 8 C-38 -18 -20 -34 2 -34 C24 -34 32 -18 42 -4 C44 14 18 23 0 22 Q-26 22 -32 8 Z', '#6f588c', { o: 6 }); for (const [a, r, h] of [[-19, -0.36, 17], [-8, -0.16, 22], [4, 0.02, 27], [16, 0.22, 21], [25, 0.44, 15]]) { x.save(); x.translate(a, -28 + Math.abs(a - 3) * 0.32); x.rotate(r); piece(x, `M-6 5 L-3 ${-h * 0.6} L1 ${-h} L6 4 Z`, AMBRE, { o: 2.4, clair: 0.5 }); x.restore() } if (v === 'dos') return
    oeil(x, -8, -12, 6.6, '#e07a24', -1); oeil(x, 14, -11, 6, '#e07a24', -1); const g = 'M-22 2 Q8 11 36 0 Q34 17 8 18 Q-18 18 -22 2 Z'; piece(x, g, '#3a1a3c', { ombre: 0, clair: 0 }); dans(x, g, () => { for (let i = 0; i < 8; i++) { const a = -21 + i * 7.6; plein(x, `M${a} 0 h7 l-3.500 11 Z`, '#fff0cc') } }); trait(x, g, BRUN, 1.8); piece(x, ovale(41, -5, 7.4, 6.4), '#f08a9a', { o: 2.2 })
  }, 'corps'),
  M('brasD', [38, -40], [-16, -18, 46, 60], (x) => { x.scale(1.35, 1.35); griffes(x, 1, AMBRE) }, 'corps'),
]
const bourgeon = (v: Vue): Membre[] => [
  ...[['patteG', -8], ['patteD', 9]].map(([n, a]) => M(n as string, [a as number, -9], [-12, -6, 24, 20], (x) => piece(x, 'M-4 -3 L4 -3 Q6 4 10 9 L2 8 L-2 11 L-9 9 Q-5 4 -4 -3 Z', '#a8764c', { o: 1.8 }))),
  M('corps', [0, -9], [-28, -34, 56, 44], (x) => { piece(x, 'M-20 -2 C-25 -16 -11 -28 1 -29 C14 -28 26 -16 21 -2 Q1 9 -20 -2 Z', '#d9a066', { o: 4.4 }); trait(x, 'M-13 -20 Q-16 -10 -11 1 M16 -19 Q18 -9 14 1', ton('#d9a066', -0.3), 1.5); if (v === 'dos') return; oeil(x, -4, -13, 4.8, '#3f7a4a', 1); oeil(x, 10, -13, 4.4, '#3f7a4a', 1); piece(x, 'M-1 -5 Q4 0 9 -5 Q8 1 4 1 Q0 1 -1 -5 Z', '#8a3048', { t: 1.3, ombre: 0, clair: 0 }) }),
  M('plume', [0, -36], [-32, -38, 64, 44], (x) => { trait(x, 'M0 2 Q-2 -8 1 -16', BRUN, 6); trait(x, 'M0 2 Q-2 -8 1 -16', '#6fa53c', 3.6); for (const s of [-1, 1]) { x.save(); x.translate(0, -5); x.rotate(s * 1.15); piece(x, feuille(7, 25), s < 0 ? '#86ad38' : '#6fa53c', { o: 2.4 }); trait(x, 'M0 -3 V-19', ton('#6fa53c', -0.3), 1.3); x.restore() } piece(x, 'M1 -34 C9 -28 9 -18 1 -13 C-7 -18 -7 -28 1 -34 Z', '#ff9ab8', { o: 2.4 }); trait(x, 'M1 -31 Q-3 -22 1 -15', ton('#ff9ab8', -0.3), 1.4) }, 'corps'),
]
export const BETES_PLUS: Record<string, (v: Vue) => Membre[]> = { pollinette, epilou, radichef: (v) => radis(v, true), radinette: (v) => radis(v, false), gobulle, nenuflan, lumiole, souchard, cailloutin, ventrillon, taupinot, avalelune, bourgeon }
