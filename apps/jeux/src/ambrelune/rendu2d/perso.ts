import type { Allure } from '../allure'
import { OBJET } from '../objets'
import { des, ovale, ton, type Ctx } from '../rendu/trait'
import type { Boite } from './atlas'
import { BRUN, dans, lueur, piece, plein, sourd, touffe, trait } from './pinceau'

/** Un membre dessiné autour de son articulation. `dans` : le membre qui le porte ; `en` : où il s'y accroche. */
export type Membre = { nom: string; dans?: string; en: [number, number]; boite: Boite; dessine: (x: Ctx) => void }
export type Vue = 'face' | 'dos'
const AMBRE = '#e39a2c', FER = '#7d7f88', BOIS = '#6b4a34', LAITON = '#a07a48', LIN = '#a3957e'
/** Tout est dessiné deux fois plus grand puis réduit : un adulte fait un peu moins de sept têtes. */
const fin = (f: (x: Ctx) => void) => (x: Ctx) => { x.scale(0.5, 0.5); f(x) }
const pli = (x: Ctx, d: string, c: string, t = 1.6) => trait(x, d, ton(c, -0.5), t)

/** Six coiffures. `devant` : ce qui couvre le crâne ; sinon, la masse derrière. */
function cheveux(x: Ctx, n: number, c: string, dos: boolean, devant: boolean) {
  const fil = (d: string) => { trait(x, d, ton(c, 0.24), 0.9) }
  if (!devant) {
    if (n === 2) { piece(x, 'M-9 -30 C-22 -28 -20 -8 -17 14 C-14 6 -9 0 -7 -12 Z', c); fil('M-13 -22 Q-16 -6 -15 6') }
    if (n === 3) piece(x, ovale(-12, -31, 6.5, 6), c)
    if (n === 4) piece(x, touffe([[-9, -12, 7], [-11, -22, 8], [-7, -31, 8], [1, -35, 8], [8, -32, 6]]), c)
    if (n === 5) for (const s of dos ? [-9, 9] : [-10]) { piece(x, `M${s - 4} -12 Q${s - 6} 8 ${s - 2} 26 L${s + 1} 32 L${s + 3} 25 Q${s + 5} 6 ${s + 3} -12 Z`, c); trait(x, `M${s - 4} -4 l7 4 M${s - 4} 4 l7 4 M${s - 4} 12 l7 4 M${s - 3} 20 l5 3`, ton(c, -0.5), 1.2) }
    return
  }
  if (dos) { piece(x, n === 1 ? 'M-13 -10 L-16 -20 L-12 -24 L-14 -33 L-6 -34 L0 -40 L6 -35 L13 -34 L12 -25 L15 -18 L11 -8 L7 -3 L2 -6 L-3 -2 L-8 -6 Z' : 'M-12 -10 C-16 -28 -8 -38 1 -38 C11 -38 16 -27 13 -9 L9 -3 L4 -5 L-1 -2 L-7 -5 Z', c); fil('M-6 -31 Q-9 -20 -7 -9 M1 -34 V-8 M7 -30 Q9 -18 7 -8'); if (n === 2) piece(x, 'M-4 -20 C-9 -4 -6 14 -2 24 C4 12 7 -4 4 -20 Z', c); return }
  const d = [
    'M-12 -12 C-16 -28 -9 -38 2 -38 C11 -38 15 -31 13 -24 C10 -29 4 -30 -1 -28 C-6 -26 -7 -20 -8 -14 L-10 -9 Z',
    'M-12 -11 L-15 -20 L-12 -25 L-14 -33 L-6 -34 L-1 -40 L5 -36 L12 -36 L12 -30 L15 -25 L11 -26 L7 -29 L2 -25 L-3 -28 L-6 -21 L-8 -13 Z',
    'M-12 -9 C-16 -28 -9 -38 2 -38 C11 -38 15 -31 13 -23 C9 -29 5 -32 3 -33 C0 -26 -5 -22 -8 -14 Z',
    'M-12 -11 C-15 -30 -7 -37 2 -37 C11 -37 15 -30 13 -23 C8 -30 -3 -30 -8 -14 Z',
    'M-11 -14 C-16 -30 -9 -39 1 -39 C11 -40 16 -31 13 -24 C10 -30 6 -27 3 -29 C-1 -27 -4 -26 -6 -21 Z',
    'M-12 -8 C-16 -28 -8 -38 2 -38 C12 -38 15 -29 13 -22 C10 -30 6 -33 3 -34 C-1 -29 -6 -22 -8 -10 Z',
  ][n] ?? ''
  piece(x, d, c); fil('M-10 -22 Q-7 -33 2 -35 M-6 -26 Q-2 -33 7 -33')
}
function chapeau(x: Ctx, id: string) {
  const [f, p, q] = OBJET[id]?.ico ?? ['bonnet', '#d9574a', '#f7c544'], a = sourd(p, 0.4), b = sourd(q, 0.35)
  if (f === 'couronne') { piece(x, 'M-12 -27 L-14 -39 L-7 -34 L1 -42 L8 -34 L15 -38 L13 -26 Q1 -31 -12 -27 Z', a); piece(x, ovale(2, -33, 2.4), b); return }
  if (f === 'paille') { piece(x, 'M-12 -27 C-13 -43 13 -44 14 -28 Q1 -24 -12 -27 Z', a); piece(x, 'M-25 -24 C-14 -32 16 -33 28 -26 C18 -20 -14 -19 -25 -24 Z', a); trait(x, 'M-12 -29 Q1 -25 14 -30', b, 2.6); return }
  piece(x, 'M-13 -21 C-17 -36 -6 -43 5 -41 C15 -39 18 -31 14 -22 Q0 -30 -13 -21 Z', a); piece(x, 'M-14 -20 Q0 -31 15 -23 L15 -18 Q0 -25 -14 -15 Z', b)
}
function tete(x: Ctx, a: Allure, vue: Vue) {
  const fem = a.corps === 1, vieux = a.age === 'ancien', enfant = a.age === 'enfant', cab = a.classe === 'cabosseur', poil = sourd(a.cheveux, 0.3), peau = sourd(a.peau, 0.14), O = ton(peau, -0.42), dos = vue === 'dos'
  cheveux(x, a.coiffe, poil, dos, false)
  piece(x, fem ? 'M-5 -8 L-6 8 L7 8 L5 -6 Z' : 'M-7 -9 L-8 8 L9 8 L7 -6 Z', ton(peau, -0.24))
  if (dos) { piece(x, 'M-11 -12 C-14 -30 -7 -36 1 -36 C10 -36 14 -28 12 -12 C10 -3 5 0 0 0 C-5 0 -9 -3 -11 -12 Z', peau); cheveux(x, a.coiffe, poil, true, true) } else {
    // Un vrai crâne : front, pommette, mâchoire. Trois plans de lumière, pas une bille.
    const crane = fem || enfant ? 'M-10 -14 C-14 -28 -7 -36 3 -36 C11 -36 14 -29 13 -20 C13.500 -14 12 -7 7 -1 Q4 1 1 0 C-5 -3 -9 -8 -10 -14 Z' : 'M-10 -14 C-14 -28 -7 -36 3 -36 C11 -36 14 -29 13 -21 L14 -13 L11 -3 Q8 2 3 2 L-3 -1 Q-9 -6 -10 -14 Z'
    piece(x, crane, peau, { o: 2.4 })
    dans(x, crane, () => {
      x.globalAlpha = 0.5; plein(x, 'M-12 -16 L-4 -14 L-1 -5 L2 3 L-14 3 Z', O); plein(x, 'M7 -20 L10 -11 L6 -9 L5 -17 Z', O); plein(x, 'M-3 -20 Q2 -18 5 -20 L5 -15 L-3 -15 Z M8 -20 L14 -20 L13 -15 L9 -15 Z', O)
      x.globalAlpha = 0.5; plein(x, 'M-1 -12 Q3 -13 5 -10 Q1 -8 -1 -12 Z', ton(peau, 0.4)); plein(x, 'M-1 -31 Q5 -33 10 -30 L10 -25 Q4 -27 -2 -25 Z', ton(peau, 0.3)); x.globalAlpha = 1
    })
    const g = enfant ? 1.25 : 1
    for (const [u, r] of [[1, 2.8 * g], [10.4, 2.1 * g]] as const) {
      const o = `M${u - r} -16.6 Q${u} ${-18.6 - (g - 1) * 3} ${u + r} -16.8 Q${u} ${-15 + (g - 1) * 3} ${u - r} -16.6 Z`
      plein(x, o, '#cfc6b8'); dans(x, o, () => { plein(x, ovale(u + 0.6, -16.8, 1.3 * g), cab ? '#4f6a50' : '#4c5a6c'); plein(x, ovale(u + 0.6, -16.8, 0.65 * g), '#140e12') })
      trait(x, `M${u - r} -16.7 Q${u} ${-19 - (g - 1) * 3} ${u + r} -16.9`, '#2b1a1c', fem ? 1.2 : 0.9)
    }
    trait(x, fem || enfant ? 'M-2.500 -20.6 Q1 -22.4 4.4 -20.6 M8.4 -20.8 Q10.6 -22.2 13 -20.6' : 'M-3 -20.8 Q1 -22 5 -19.6 M8 -19.8 Q10.6 -21.6 13.2 -20.4', ton(poil, -0.4), fem ? 1.2 : 2.1)
    trait(x, 'M7.4 -18 L9.6 -11.4 Q9.4 -10 6.8 -10.2', O, 1.1); trait(x, 'M7 -17 L8.400 -12', ton(peau, 0.42), 1)
    trait(x, 'M3.4 -5.8 Q6.4 -6.8 9.6 -5.800', fem ? '#7a3f3c' : '#5c3230', fem ? 1.7 : 1.2); trait(x, 'M5 -3.8 h3', O, 0.8)
    if (vieux) { trait(x, 'M-1 -25 Q5 -26.500 11 -24.6 M0 -28 Q5 -29 10 -27.6 M-1.500 -13.6 q2 1.4 4 1 M3 -11 Q0.500 -7 2 -3 M10.4 -11 Q12 -7 10 -4 M-4 -17 l-3 -1 M-4 -16 l-3 1', O, 0.8) }
    piece(x, 'M-9 -18 C-14 -20 -13 -11 -8.5 -10.500 Z', peau, { o: 1 })
    if (cab && !fem) {
      const b = 'M-9 -15 L-7 -9 L-1 -7.4 L3 -9 L7 -8 L11 -9 L13.6 -14 L14 -5 L11 4 L7 10 L3 11 L-3 6 L-8 -3 Z'
      piece(x, b, poil, { o: 2 }); const s = des(9); dans(x, b, () => { for (let i = 0; i < 34; i++) { const u = -9 + s() * 24, v = -10 + s() * 14; trait(x, `M${u} ${v} q0.500 3 ${2 - s() * 2.500} 6`, ton(poil, i % 3 ? -0.42 : 0.3), 0.9) } }); trait(x, 'M3 -5.6 Q6.4 -6.600 9.6 -5.4', '#3a1d1c', 1.500)
      trait(x, 'M10.6 -25 L12.8 -19.600 M11 -14 L12 -11.500', ton(peau, 0.5), 1)
    }
    cheveux(x, a.coiffe, poil, false, true)
  }
  if (cab && !a.chapeau) piece(x, dos ? 'M-13 -23 Q0 -19 14 -23 L14 -19 Q0 -15 -13 -19 Z' : 'M-13 -23 Q0 -30 13.6 -26 L13.600 -22.500 Q0 -26 -12.500 -18.500 Z', '#4d3529', { o: 1.2 })
  if (a.chapeau) chapeau(x, a.chapeau)
}
function buste(x: Ctx, a: Allure, vue: Vue) {
  const [c1, c2, cuir] = a.c.map((c) => sourd(c, 0.42)), fem = a.corps === 1, dos = vue === 'dos', s = des(17)
  if (a.classe === 'cabosseur') {
    const K = '#54392b', torse = 'M-24 -58 Q0 -65 25 -57 C28 -42 22 -26 19 -4 L18 8 Q0 14 -17 8 L-18 -4 C-21 -26 -28 -42 -24 -58 Z'
    // Gambison usé, plastron de cuir clouté, tassettes : une armure de carrier, réparée trop souvent.
    for (const u of [-17, -6, 5]) piece(x, `M${u} 2 L${u + 12} 2 L${u + 13} 27 L${u + 6} 32 L${u - 1} 27 Z`, ton(K, u === -6 ? 0 : -0.14), { o: 2.4 })
    piece(x, torse, LIN, { o: 6 }); dans(x, torse, () => { for (let i = -30; i < 32; i += 7) pli(x, `M${i} -64 Q${i * 0.8} -30 ${i * 0.7} 12`, LIN, 1.2) })
    const pl = dos ? 'M-19 -54 Q0 -48 20 -54 L17 -6 Q0 0 -16 -6 Z' : 'M-15 -56 Q2 -47 19 -56 L20 -30 L17 -5 Q1 2 -15 -5 L-18 -30 Z'
    piece(x, pl, K, { o: 5 }); pli(x, dos ? 'M0 -50 V-2 M-17 -30 Q0 -24 18 -30' : 'M3 -51 L3 -1 M-17 -32 Q2 -22 20 -32', K, 2)
    for (let i = 0; i < 6; i++) for (const u of [-13, 15]) piece(x, ovale(u + (i > 3 ? 0 : 1), -49 + i * 8, 1.3), LAITON, { o: 0.8, t: 0.8 })
    if (!dos) { trait(x, 'M-19 -57 L16 -8', BRUN, 7); trait(x, 'M-19 -57 L16 -8', ton(cuir, -0.1), 5); trait(x, 'M-10 -20 l8 -3 M-9 -13 l5 -2 M9 -42 l6 6', ton(K, 0.4), 1.1) }
    piece(x, 'M-19 -6 Q0 2 20 -6 L20 2 Q0 10 -19 2 Z', ton(cuir, -0.24), { o: 2 }); piece(x, 'M-3 -3 h11 v9 h-11 Z', LAITON, { o: 2 }); if (!dos) piece(x, 'M-17 2 h11 v12 q-5 4 -11 0 Z', cuir, { o: 2 })
    // Le col de fourrure et l'écharpe passée.
    const f = 'M-23 -57 Q-14 -68 0 -66 Q16 -68 25 -56 Q18 -46 3 -50 Q-14 -46 -23 -57 Z'
    piece(x, f, '#5d5048', { o: 3 }); for (let i = 0; i < 60; i++) { const u = -22 + s() * 45, v = -63 + s() * 12; trait(x, `M${u} ${v} q${(s() - 0.5) * 3} 3 ${(s() - 0.5) * 5 + u * 0.1} 7`, ton('#5d5048', i % 3 ? -0.36 : 0.3), 1.1) }
    return
  }
  const L = fem ? 18 : 21, long = fem ? 78 : a.age === 'ancien' ? 60 : 26, T = fem ? 11 : 16, B = fem ? 27 : 19
  const corps = `M${-L} -58 Q0 -65 ${L + 1} -57 C${L + 3} -40 ${T + 3} -24 ${T} -6 C${T + 4} 12 ${B - 2} ${long * 0.6} ${B} ${long} Q6 ${long + 5} -2 ${long} Q${-B * 0.6} ${long + 5} ${-B} ${long} C${-B + 2} ${long * 0.6} ${-T - 4} 12 ${-T} -6 C${-T - 3} -24 ${-L - 2} -40 ${-L} -58 Z`
  piece(x, corps, c1, { o: 6 })
  dans(x, corps, () => { for (const u of [-0.7, -0.35, 0.1, 0.45, 0.8]) pli(x, `M${u * T} 0 Q${u * B * 0.9} ${long * 0.5} ${u * B * 1.1} ${long + 4}`, c1, 2.2); pli(x, `M${-T} -22 Q-4 -14 4 -16 M${T} -30 Q8 -20 6 -14`, c1, 1.5); x.globalAlpha = 0.4; plein(x, `M${-B - 4} ${long - 9} Q0 ${long - 3} ${B + 4} ${long - 10} V${long + 9} H${-B - 4} Z`, '#2e2420'); x.globalAlpha = 1 })
  if (!dos) { if (fem) piece(x, 'M-11 4 L13 4 L16 58 Q2 64 -13 58 Z', ton(c2, -0.2), { o: 3 }); piece(x, 'M-7 -61 L10 -61 L3 -36 Z', LIN, { o: 2 }); trait(x, 'M-2 -52 l7 -2 M-1 -46 l5 -2', '#3a2c26', 1.1) }
  piece(x, `M${-T - 1} -7 Q0 0 ${T + 1} -7 L${T + 1} 0 Q0 7 ${-T - 1} 0 Z`, cuir, { o: 1.8 }); if (!dos) piece(x, 'M0 -4 h7 v7 h-7 Z', LAITON, { o: 1.4 })
  if (a.age === 'ancien' || fem) { piece(x, `M${-L - 3} -56 Q0 -68 ${L + 4} -56 L${L + 6} -30 L8 -20 L-6 -24 L${-L - 5} -30 Z`, c2, { o: 4 }); pli(x, `M${-L + 2} -50 Q-6 -38 -4 -25 M${L - 2} -50 Q10 -36 8 -22 M0 -58 V-26`, c2, 1.5); if (!dos) piece(x, ovale(3, -54, 2.8), AMBRE, { o: 1, clair: 0.5 }) }
  else piece(x, dos ? 'M-15 -62 Q0 -56 15 -62 L14 -54 Q0 -48 -14 -54 Z' : 'M-14 -62 L-7 -63 L2 -40 L10 -63 L16 -61 L6 -34 L-1 -34 Z', c2, { o: 1.8 })
}
const cape = (x: Ctx, q: string) => { const c = sourd(q, 0.4); piece(x, 'M-19 -2 Q0 4 19 -2 C24 30 27 58 28 90 L20 84 L13 94 L4 86 L-6 95 L-14 85 L-27 91 C-27 58 -24 30 -19 -2 Z', c, { o: 6 }); pli(x, 'M-11 8 Q-15 46 -16 84 M0 8 Q0 46 -2 86 M11 8 Q14 46 14 86', c, 2.2) }
function arme(x: Ctx, f: string, p: string, q: string) {
  const a = sourd(p, 0.42), b = sourd(q, 0.4)
  if (f === 'arc') { trait(x, 'M-6 -66 L-6 66', '#cfc4ac', 1); piece(x, 'M-7 -68 C14 -44 6 -16 10 0 C6 16 14 44 -7 68 C6 42 0 16 4 0 C0 -16 6 -42 -7 -68 Z', a, { o: 2 }); piece(x, 'M3 -9 h8 v18 h-8 Z', '#4a3328', { o: 1.4 }); return }
  piece(x, 'M-3 34 L-2.6 -86 L2.6 -86 L3 34 Z', f === 'marteau' ? BOIS : a, { o: 2 }); for (let i = 0; i < 6; i++) trait(x, `M-3 ${-8 + i * 5} l6 -3`, '#35241d', 2)
  if (f === 'marteau') {
    // Une masse de carrier : un bloc de fer forgé, une veine d'ambre qui a fondu dans la fente.
    piece(x, 'M-5 -72 L5 -72 L6 -58 L-6 -58 Z', FER, { o: 1.6 }); piece(x, 'M-25 -104 L23 -106 L25 -78 L-24 -74 Z', FER, { o: 6 }); piece(x, 'M-31 -108 L-23 -107 L-22 -72 L-30 -70 Z', ton(FER, 0.12), { o: 2.4 }); piece(x, 'M22 -109 L31 -111 L32 -72 L23 -74 Z', ton(FER, 0.06), { o: 2.4 })
    lueur(x, 0, -90, 24, '#ff9a2c', 0.55); trait(x, 'M-9 -103 L-3 -94 L-7 -88 L3 -76', '#2a1410', 5); trait(x, 'M-9 -103 L-3 -94 L-7 -88 L3 -76', '#ffae3c', 2.4); trait(x, 'M-19 -100 l8 5 M12 -98 l6 8 M10 -82 l7 -2', ton(FER, 0.5), 1); void b
  } else if (f === 'pelle') { piece(x, 'M-15 -80 L15 -80 L13 -108 Q0 -124 -13 -108 Z', FER, { o: 4 }); trait(x, 'M0 -82 V-108', ton(FER, -0.4), 1.6) }
  else if (f === 'cloche') { piece(x, 'M-5 -78 C-17 -82 -14 -102 -20 -110 L20 -110 C14 -102 17 -82 5 -78 Z', LAITON, { o: 4 }); trait(x, 'M-17 -104 H17 M-13 -90 H13', ton(LAITON, -0.45), 1.4); piece(x, ovale(0, -112, 4), FER) }
  else { trait(x, 'M0 -84 C-14 -92 -13 -112 2 -114 C14 -114 14 -100 6 -98', BRUN, 7); trait(x, 'M0 -84 C-14 -92 -13 -112 2 -114 C14 -114 14 -100 6 -98', a, 4.6); lueur(x, 1, -100, 16, '#ffb04a', 0.6); piece(x, 'M1 -107 L6 -99 L1 -92 L-4 -99 Z', b, { o: 1.6 }) }
}
const DEFAUT = { cabosseur: ['marteau', '#a86a3c', '#8b8f98'], plumette: ['arc', '#a87646', '#efe6cf'], sevine: ['baton', '#8d6a44', '#a7d46f'], tintemps: ['cloche', '#c98544', '#6d4a2c'] } as const

/** Les membres d'un personnage, du plus lointain au plus proche. */
export function personnage(a: Allure, vue: Vue): Membre[] {
  const [c1, c2, cuir] = a.c.map((c) => sourd(c, 0.42)), cab = a.classe === 'cabosseur', fem = a.corps === 1, manche = cab ? LIN : ton(c1, -0.06), peau = sourd(a.peau, 0.14), e = cab ? 1.24 : fem ? 0.82 : 1, toile = cab ? '#453d42' : ton(cuir, -0.3), botteC = cab ? '#46301f' : ton(cuir, -0.2)
  const jambe = fin((x) => { piece(x, `M${-9 * e} -7 C${-11 * e} 8 -8 28 -6.500 45 L7 45 C9 28 ${11 * e} 8 ${9 * e} -7 Z`, toile, { o: 3.4 }); pli(x, 'M-6 12 Q0 16 7 12 M-5 36 Q1 40 6 36', toile, 1.3) })
  const botte = fin((x) => {
    piece(x, 'M-6.500 -4 C-9 10 -7 26 -5.500 42 L6 42 C8 26 8 10 7 -4 Z', toile, { o: 3 })
    piece(x, vue === 'face' ? 'M-8.500 8 L8.500 6 L7 34 C8 40 16 42 18 48 L18 52 L-7 52 L-6.500 34 Z' : 'M-8.500 8 L8.500 8 L7 36 L9 50 L8 52 L-7 52 L-8 36 Z', botteC, { o: 3.4 }); trait(x, 'M-7 50.500 H17', ton(botteC, -0.6), 2.4); piece(x, 'M-9.500 6 L9.500 4 L9 11 L-9 13 Z', ton(botteC, 0.12), { o: 1.6 }); trait(x, 'M-7 22 L7 20 M-7 30 L7 28', ton(botteC, -0.5), 1.8)
    if (cab) piece(x, 'M-8 -9 Q0 -14 9 -9 L8 5 L1 10 L-7 5 Z', FER, { o: 2.6 })
  })
  const bras = fin((x) => { piece(x, `M${-7 * e} -5 C${-9.500 * e} 4 ${-7 * e} 20 ${-5 * e} 32 L${5 * e} 32 C${7.500 * e} 20 ${9 * e} 4 ${7 * e} -5 Q0 -11 ${-7 * e} -5 Z`, manche, { o: 3 }); pli(x, `M${-5 * e} 22 Q0 26 ${5 * e} 21 M${-6 * e} 10 Q0 13 ${4 * e} 11`, manche, 1.2) })
  const avant = fin((x) => {
    piece(x, `M${-4.600 * e} 24 L${-5 * e} 33 L${-3 * e} 40 L${3 * e} 40 L${5 * e} 33 L${4.200 * e} 24 Z`, peau, { o: 2 }); trait(x, `M${-1.500 * e} 34 V39 M${1.300 * e} 34 V39`, ton(peau, -0.5), 0.9)
    piece(x, `M${-5 * e} -4 C${-6.500 * e} 6 ${-5 * e} 18 ${-4 * e} 27 L${4 * e} 27 C${5.500 * e} 18 ${6.500 * e} 6 ${5 * e} -4 Z`, cab ? peau : manche, { o: 2.6 })
    piece(x, `M${-6 * e} ${cab ? 5 : 17} L${6 * e} ${cab ? 5 : 17} L${4.800 * e} 28 L${-4.800 * e} 28 Z`, cab ? '#4d3529' : c2, { o: 2.2 }); if (cab) trait(x, `M${-5.500 * e} 11 H${5.500 * e} M${-5 * e} 20 H${5 * e}`, LAITON, 1.4)
  })
  const ico = (a.arme && OBJET[a.arme]?.ico) || (a.classe ? DEFAUT[a.classe] : null), B: Boite = [-11, -13, 22, 32], H: Boite = [-9, -6, 18, 30], J: Boite = [-10, -9, 20, 36], P: Boite = [-9, -9, 21, 38], ep = cab ? 12 : fem ? 8.5 : 10
  const l: Membre[] = [
    { nom: 'brasL', dans: 'buste', en: [ep, -26], boite: B, dessine: bras }, { nom: 'avantL', dans: 'brasL', en: [0, 14.5], boite: H, dessine: avant },
    { nom: 'jambeL', en: [5, -47], boite: J, dessine: jambe }, { nom: 'botteL', dans: 'jambeL', en: [0, 21], boite: P, dessine: botte },
    { nom: 'jambeP', en: [-5, -46], boite: J, dessine: jambe }, { nom: 'botteP', dans: 'jambeP', en: [0, 21], boite: P, dessine: botte },
    { nom: 'buste', en: [0, -48], boite: [-20, -38, 40, 84], dessine: fin((x) => buste(x, a, vue)) },
    { nom: 'tete', dans: 'buste', en: [1, -32], boite: [-16, -26, 34, 46], dessine: fin((x) => tete(x, a, vue)) },
    ...(ico ? [{ nom: 'arme', dans: 'avantP', en: [0, 18] as [number, number], boite: [-20, -64, 40, 100] as Boite, dessine: fin((x) => arme(x, ico[0], ico[1], ico[2])) }] : []),
    { nom: 'brasP', dans: 'buste', en: [-ep, -26], boite: B, dessine: (x) => { x.save(); bras(x); x.restore(); if (cab) fin((z) => { piece(z, 'M-15 7 C-18 -14 -4 -22 7 -17 C15 -12 14 2 12 8 Q-2 14 -15 7 Z', FER, { o: 4 }); trait(z, 'M-14 -1 Q-2 6 13 0', ton(FER, -0.5), 1.6); trait(z, 'M-9 -9 l7 -4 M2 -10 l5 3', ton(FER, 0.5), 1.2) })(x) } },
    { nom: 'avantP', dans: 'brasP', en: [0, 14.5], boite: H, dessine: avant },
  ]
  const drap = a.cape ? OBJET[a.cape]?.ico[1] : cab ? '#7a3a30' : undefined
  if (drap) { const q: Membre = { nom: 'cape', dans: 'buste', en: [0, -28], boite: [-18, -4, 36, 56], dessine: fin((x) => cape(x, drap)) }; l.splice(vue === 'face' ? 0 : l.findIndex((m) => m.nom === 'buste') + 1, 0, q) }
  return l
}
