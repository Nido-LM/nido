import type { Allure } from '../allure'
import { OBJET } from '../objets'
import { ovale, ton, type Ctx } from '../rendu/trait'
import type { Boite } from './atlas'
import { BRUN, lueur, dans, piece, plein, touffe, trait } from './pinceau'

/** Un membre dessiné autour de son articulation. `dans` : le membre qui le porte ; `en` : où il s'y accroche. */
export type Membre = { nom: string; dans?: string; en: [number, number]; boite: Boite; dessine: (x: Ctx) => void }
export type Vue = 'face' | 'dos'
const AMBRE = '#f7a928', FER = '#8f8aa0', BOIS = '#a8683a', CUIVRE = '#d98a4a'

/** Un regard d'adulte : l'œil est petit, la paupière lourde, le cerne marqué. */
function regard(x: Ctx, fem: boolean, iris: string, peau: string) {
  for (const [a, r] of [[-3.4, 3.3], [9.2, 2.9]] as const) {
    const o = `M${a - r} -14.6 Q${a - 0.4} -17.8 ${a + r} -15 Q${a + 0.4} -12.4 ${a - r} -14.6 Z`
    plein(x, o, '#efe4d2'); dans(x, o, () => { plein(x, ovale(a + 0.8, -15, 1.7, 2.2), iris); plein(x, ovale(a + 0.9, -15, 0.9, 1.3), '#1e1218') })
    trait(x, `M${a - r - 0.5} -14.8 Q${a - 0.4} -18.4 ${a + r + 0.5} -15.2`, BRUN, fem ? 2.1 : 1.8); trait(x, `M${a - r * 0.7} -11.6 q${r * 0.8} 1.2 ${r * 1.5} -0.2`, ton(peau, -0.3), 1.2)
  }
}
function yeux(x: Ctx, fem: boolean, iris: string, vieux: boolean) {
  for (const [a, r] of [[-3.2, 3.7], [9.6, 3.2]] as const) {
    if (vieux) { trait(x, `M${a - 3} -15 q3 -3.4 6 0`, BRUN, 2); continue }
    plein(x, ovale(a, -15.5, r, 4.9), '#fffaf0'); dans(x, ovale(a, -15.5, r, 4.9), () => { plein(x, ovale(a + 1.1, -14.8, 2.5, 3.5), iris); plein(x, ovale(a + 1.3, -14.6, 1.4, 2.2), '#2e1a22') }); plein(x, ovale(a + 0.3, -16.8, 1), '#fff')
    trait(x, `M${a - r} -17 q${r} ${fem ? -5 : -4.2} ${r * 2} 0`, BRUN, fem ? 2.3 : 1.8)
    if (fem) trait(x, `M${a - r} -17 l-1.6 -1.8`, BRUN, 1.6)
  }
}
/** Six coiffures. `fond` : la masse derrière le crâne ; `mèches` : ce qui tombe devant. */
function cheveux(x: Ctx, n: number, c: string, dos: boolean, devant: boolean) {
  if (!devant) {
    if (n === 2) piece(x, 'M-12 -24 C-25 -30 -32 -17 -27 -6 C-26 0 -30 4 -33 5 C-25 8 -17 2 -17 -7 C-17 -13 -14 -17 -9 -18 Z', c)
    if (n === 3) piece(x, ovale(-8, -40, 9, 8.4), c)
    if (n === 4) piece(x, touffe([[-14, -13, 9], [-16, -24, 9], [-9, -34, 9], [2, -37, 9], [12, -32, 8], [16, -23, 6], [-11, -5, 6]]), c, { o: 2.4 })
    if (n === 5) for (const s of dos ? [-13, 13] : [-15]) { for (let i = 0; i < 3; i++) piece(x, ovale(s, -4 + i * 7, 5 - i * 0.5, 5), c); piece(x, `M${s - 3} 15 l3 8 l4 -8 Z`, c) }
    return
  }
  if (dos) {
    piece(x, 'M-18 -12 C-22 -30 -12 -39 1 -38 C15 -38 21 -27 18 -11 C17 -4 13 -5 11 -1 C8 -6 6 -2 2 1 C-1 -5 -4 -2 -7 0 C-9 -5 -16 -3 -18 -12 Z', c, { o: 3.6 })
    trait(x, 'M-9 -28 q-3 10 -1 20 M1 -31 q0 12 1 23 M10 -27 q3 9 1 18', ton(c, -0.4), 1.5)
    if (n === 2) piece(x, 'M-3 -26 q7 -5 10 1 q4 14 -2 25 q-2 5 -6 8 q-2 -16 -2 -34 Z', c); if (n === 3) piece(x, ovale(1, -36, 9, 8), c)
    if (n === 1) piece(x, 'M-17 -26 l-9 -7 l11 -2 l-3 -10 l11 6 l3 -10 l7 9 l9 -6 l0 10 l9 0 l-7 8 Z', c)
    return
  }
  const d = [
    'M-18 -14 C-24 -26 -17 -36 -8 -36 C-7 -41 2 -42 4 -39 C12 -42 21 -34 19 -23 C17 -27 14 -28 11 -28 C12 -25 10 -23 9 -22 C7 -26 3 -27 0 -27 C0 -23 -4 -21 -7 -21 C-7 -17 -11 -16 -12 -11 C-14 -10 -17 -10 -18 -14 Z',
    'M-18 -12 L-27 -19 L-19 -23 L-25 -33 L-14 -32 L-15 -43 L-4 -37 L2 -47 L7 -37 L18 -40 L16 -31 L24 -27 L16 -23 C12 -27 9 -27 7 -23 C4 -28 -1 -28 -3 -22 C-7 -24 -10 -20 -11 -10 Z',
    'M-18 -13 C-21 -31 -9 -39 4 -38 C15 -37 20 -29 18 -21 C12 -23 8 -28 5 -31 C2 -24 -6 -20 -11 -19 C-11 -15 -12 -11 -13 -8 C-16 -8 -18 -10 -18 -13 Z',
    'M-18 -11 C-21 -29 -11 -37 2 -37 C14 -37 20 -29 18 -19 C15 -26 9 -30 2 -30 C-5 -28 -11 -22 -12 -9 Z',
    'M-16 -16 C-21 -27 -14 -34 -9 -33 C-7 -40 3 -40 5 -36 C11 -40 19 -33 17 -24 C14 -21 11 -23 10 -26 C7 -21 2 -23 1 -26 C-2 -20 -7 -21 -8 -23 C-9 -18 -13 -14 -16 -16 Z',
    'M-18 -9 C-22 -30 -11 -38 2 -38 C15 -38 21 -28 18 -17 C16 -24 12 -28 9 -28 L6 -23 L3 -28 L-1 -22 L-5 -27 L-9 -20 C-12 -16 -13 -12 -13 -7 Z',
  ][n] ?? ''
  piece(x, d, c, { o: 2.6 }); trait(x, 'M-13 -27 q4 -5 9 -6', ton(c, 0.42), 2)
}
function chapeau(x: Ctx, id: string, dos: boolean) {
  const [f, a, b] = OBJET[id]?.ico ?? ['bonnet', '#d9574a', '#f7c544']
  if (f === 'couronne') { piece(x, 'M-16 -29 L-19 -44 L-9 -37 L1 -49 L10 -37 L20 -44 L17 -29 Q0 -23 -16 -29 Z', a); piece(x, ovale(1, -34, 4), b); return }
  if (f === 'paille') { piece(x, 'M-29 -26 C-18 -36 18 -37 32 -27 C22 -17 -18 -16 -29 -26 Z', a); piece(x, 'M-14 -28 C-15 -45 15 -47 16 -29 Q1 -23 -14 -28 Z', a); piece(x, 'M-14 -31 Q1 -25 16 -32 L16 -28 Q1 -21 -14 -27 Z', b, { ombre: 0, clair: 0 }); return }
  piece(x, 'M-19 -22 C-20 -42 -4 -47 8 -42 C16 -46 27 -42 29 -30 C24 -34 21 -33 20 -31 L19 -23 Q0 -30 -19 -22 Z', a, { o: 3.6 })
  piece(x, 'M-20 -23 Q0 -32 20 -24 L20 -17 Q0 -25 -20 -16 Z', ton(b, dos ? -0.05 : 0.1)); piece(x, ovale(29, -28, 4.6), AMBRE)
}
function tete(x: Ctx, a: Allure, vue: Vue) {
  const fem = a.corps === 1, vieux = a.age === 'ancien', cab = a.classe === 'cabosseur', poil = a.cheveux, enfant = a.age === 'enfant'
  cheveux(x, a.coiffe, poil, vue === 'dos', false)
  if (vue === 'dos') {
    piece(x, 'M-15 -14 C-17 -31 -9 -35 1 -35 C13 -35 18 -28 16 -14 C15 -3 7 0 0 0 C-7 0 -14 -4 -15 -14 Z', a.peau); for (const s of [-17, 18]) piece(x, ovale(s, -14, 3.6, 5), a.peau, { o: 1.4 })
    cheveux(x, a.coiffe, poil, true, true)
    if (cab) piece(x, 'M-19 -23 Q0 -29 19 -24 L19 -19 Q0 -24 -19 -18 Z', a.c[2])
  } else {
    piece(x, 'M-15 -15 C-17 -31 -8 -36 3 -35 C14 -35 19 -27 17.5 -15 C17 -5 11 1 4 1 C-6 1 -14 -4 -15 -15 Z', a.peau, { o: 3.4 })
    if (enfant) dans(x, ovale(2, -17, 18, 19), () => { for (const q of [-6.5, 13]) plein(x, ovale(q, -8, 4, 2.6), ton(a.peau, -0.12).replace(/^/, '')) })
    // Des joues creusées et une mâchoire : l'ombre fait l'âge.
    if (!enfant) { dans(x, 'M-15 -15 C-17 -31 -8 -36 3 -35 C14 -35 19 -27 17.5 -15 C17 -5 11 1 4 1 C-6 1 -14 -4 -15 -15 Z', () => { plein(x, 'M-15 -13 Q-9 -10 -7 -2 L-4 3 L-18 3 Z', ton(a.peau, -0.17)); plein(x, 'M18 -13 Q13 -9 12 -2 L9 3 L20 3 Z', ton(a.peau, -0.2)) }) }
    if (enfant) yeux(x, fem, '#5a6fae', false); else regard(x, fem, cab ? '#5f8a62' : '#66789a', a.peau)
    const sourcil = ton(poil, -0.18); trait(x, !enfant ? 'M-8.6 -20.4 q5 -1.4 9.4 1.6 M6.4 -18.8 q3.4 -2.6 7.4 -1.8' : cab ? 'M-8 -22.5 q5 -2.6 9 0.8 M7 -21.6 q4 -3 7.6 -1' : 'M-7.4 -23.4 q4.5 -2.8 8 -0.6 M7 -23.4 q3.6 -2.4 6.4 -0.2', sourcil, fem ? 2 : 3.2)
    if (vieux) trait(x, 'M-6 -27 q8 -2.4 17 0 M-4 -24 q6 -1.6 13 0 M-11 -12 q1 5 4 7 M13.500 -11 q0 4 -3 6 M-12 -17 l-2.4 -1.400 M-12 -15 l-2.6 0.6', ton(a.peau, -0.36), 1.2)
    // La bouche, puis la barbe : une masse qui avance sous le nez.
    if (cab && !fem) {
      piece(x, 'M-14 -13 C-12 -9 -9 -7 -5 -7 C0 -11 3 -9 5 -7 C8 -10 13 -9 16 -13 C18 -4 16 5 10 7 C9 10 5 11 3 9 C0 12 -5 10 -6 7 C-12 6 -15 -3 -14 -13 Z', poil, { o: 2.6 })
      trait(x, 'M1 -3 q4 -1.8 8 0.2', '#4a1f24', 2); trait(x, 'M-4 3 q1 4 3 6 M8 3 q0 3 -1 5 M-9 -7 q3 1 6 0', ton(poil, 0.3), 1.3); trait(x, 'M13 -23 l2.6 5 l-1.4 4', ton(a.peau, 0.35), 1.7); trait(x, 'M-9 -1 q1 4 4 5 M12 -1 q0 3 -2 5', ton(poil, -0.38), 1.4)
    } else trait(x, enfant ? 'M1 -5 q4 3.4 8 0' : fem ? 'M1.8 -4.4 q3.2 0.8 6.2 -0.6' : 'M1 -4.2 q4 -0.4 7.6 0.2', enfant ? '#8a3a3c' : '#6f3034', 1.9)
    piece(x, cab ? ovale(5.4, -10.4, 4.6, 3.8) : ovale(5, -10.4, 2.5, 2.1), ton(a.peau, -0.05), { t: 1.3, o: 1.4 })
    piece(x, 'M-15 -18 C-22 -21 -22 -9 -15 -9 Z', a.peau, { o: 1.4 }); trait(x, 'M-17.6 -16 q-1.6 2 0.6 4', ton(a.peau, -0.32), 1.2)
    cheveux(x, a.coiffe, poil, false, true)
    if (cab) {
      piece(x, 'M-19 -26 Q0 -34 19 -28 L19 -23 Q0 -29 -19 -20 Z', a.c[2], { o: 1.6 })
      for (const [q, r] of [[-3, 6.8], [11.5, 5.9]] as const) { piece(x, ovale(q, -30, r), CUIVRE, { o: 1.8 }); piece(x, ovale(q, -30, r - 2.3), '#ffcf5e', { t: 1, o: 1.6, clair: 0.6 }) }
    }
  }
  if (a.chapeau) chapeau(x, a.chapeau, vue === 'dos')
}
function buste(x: Ctx, a: Allure, vue: Vue) {
  const [c1, c2, cuir] = a.c, fem = a.corps === 1, cab = a.classe === 'cabosseur', dos = vue === 'dos'
  if (cab) {
    piece(x, 'M-17 -29 C-8 -33 9 -33 18 -28 C20 -18 17 -8 16 3 C8 7 -9 7 -16 3 C-17 -8 -20 -18 -17 -29 Z', c2, { o: 4 })
    if (dos) { trait(x, 'M-14 -28 L12 0 M14 -28 L-12 0', BRUN, 6.4); trait(x, 'M-14 -28 L12 0 M14 -28 L-12 0', cuir, 3.6); piece(x, ovale(0, -14, 4), CUIVRE) }
    else {
      piece(x, 'M-9 -25 C-3 -23 8 -23 13 -25 L15 -4 C17 4 18 9 17 15 C8 19 -7 19 -14 15 C-14 8 -13 2 -12 -4 Z', cuir, { o: 3 })
      trait(x, 'M-7 -22 C-3 -20 7 -20 11 -22', ton(cuir, 0.35), 1.4); piece(x, 'M-6 -14 h15 v8 q-7 4 -15 0 Z', ton(cuir, 0.12), { t: 1.4, o: 1.6 }); trait(x, 'M4 -15 v-6 M7 -15 l1 -5', FER, 2.4)
    }
    piece(x, 'M-17 -4 Q0 2 17 -4 L17 3 Q0 9 -17 3 Z', c1, { o: 2 }); piece(x, 'M-3 -3.5 h10 v9 h-10 Z', CUIVRE, { o: 1.8 }); plein(x, ovale(2, 1, 2.2), AMBRE)
    piece(x, dos ? 'M-14 -33 Q0 -27 14 -33 L16 -26 Q0 -18 -16 -26 Z' : 'M-15 -33 Q0 -26 16 -33 L18 -25 Q8 -17 3 -17 Q-10 -18 -17 -26 Z', c1, { o: 2.4 }); trait(x, 'M-9 -27 q8 4 18 1', ton(c1, -0.35), 1.5)
  } else {
    const l = fem ? 14 : 15
    piece(x, `M${-l} -28 C-7 -32 8 -32 ${l + 1} -28 C${l + 2} -18 13 -10 14 -2 C17 5 ${fem ? '21 13 20 19' : '17 9 17 13'} C8 ${fem ? 24 : 17} -8 ${fem ? 24 : 17} ${fem ? '-19 19 C-20 13 -16 5' : '-16 13 C-16 9 -16 5'} -13 -2 C-12 -10 ${-l - 2} -18 ${-l} -28 Z`, c1, { o: 4 })
    if (!dos) piece(x, 'M-4 -30 Q3 -27 10 -30 L6 -13 Q2 -10 0 -13 Z', c2, { o: 1.8 })
    if (fem) { dans(x, 'M-19 13 Q0 20 20 13 L22 26 L-21 26 Z', () => { for (let i = -3; i < 4; i++) plein(x, ovale(i * 6 + 1, 19, 2.4), c2) }) }
    piece(x, 'M-14 -4 Q0 1 15 -4 L15 2 Q0 7 -14 2 Z', cuir, { o: 1.8 }); if (!dos) piece(x, 'M2 -3.5 h7 v7 h-7 Z', AMBRE, { t: 1.4, o: 1.4 })
    if (a.age === 'ancien') { piece(x, 'M-18 -30 Q0 -24 19 -30 L21 -15 L13 -10 L7 -14 L1 -6 L-6 -13 L-13 -8 L-21 -14 Z', c2, { o: 3 }); piece(x, ovale(2, -22, 3.4), AMBRE) } else piece(x, 'M-11 -32 Q1 -27 13 -32 L14 -27 Q1 -21 -12 -27 Z', c2, { o: 1.8 })
  }
}
const cape = (x: Ctx, c: string) => { piece(x, 'M-13 -2 Q0 3 13 -2 C18 14 22 34 21 48 L13 44 L7 50 L-1 45 L-8 50 L-14 45 L-22 48 C-22 34 -18 14 -13 -2 Z', c, { o: 4 }); trait(x, 'M-7 6 q-4 18 -5 34 M7 6 q4 18 4 34', ton(c, -0.34), 1.6) }
function arme(x: Ctx, f: string, a: string, b: string) {
  if (f === 'arc') { trait(x, 'M-3 -36 Q-9 0 -3 36', '#f3e6c8', 1.6); piece(x, 'M-4 -38 C18 -22 18 22 -4 38 C9 18 9 -18 -4 -38 Z', a, { o: 1.8 }); piece(x, 'M8 -7 h6 v14 h-6 Z', b, { o: 1.4 }); return }
  piece(x, 'M-2.8 14 L-2.6 -44 Q0 -46 2.8 -44 L3 14 Q0 17 -2.8 14 Z', f === 'marteau' ? BOIS : a, { o: 1.8 }); trait(x, 'M-2 4 l4 -3 M-2 9 l4 -3', '#6d3a30', 1.8)
  if (f === 'marteau') {
    lueur(x, 0, -46, 26, '#ffb63c', 0.3)
    piece(x, 'M-23 -60 Q-25 -46 -22 -33 L22 -31 Q26 -46 23 -62 Z', a, { o: 4 }); trait(x, 'M-9 -53 q4 3 9 1 M-13 -40 q6 2 10 0', ton(a, -0.36), 1.4)
    for (const s of [-1, 1]) piece(x, `M${s * 15} -62 L${s * 25} -64 Q${s * 29} -46 ${s * 24} -29 L${s * 15} -31 Q${s * 17} -46 ${s * 15} -62 Z`, b, { o: 2.6 })
    piece(x, 'M0 -57 L8 -47 L1 -37 L-7 -46 Z', AMBRE, { o: 2.4, clair: 0.6 })
  } else if (f === 'pelle') piece(x, 'M-12 -44 L12 -44 Q15 -64 0 -72 Q-15 -64 -12 -44 Z', b, { o: 3 })
  else if (f === 'cloche') { piece(x, 'M-4 -40 C-16 -42 -14 -58 -20 -64 L20 -64 C14 -58 16 -42 4 -40 Z', a, { o: 3 }); piece(x, ovale(0, -66, 5), b) }
  else { trait(x, 'M0 -44 C-12 -50 -10 -64 2 -64 C12 -64 11 -52 4 -53', BRUN, 7); trait(x, 'M0 -44 C-12 -50 -10 -64 2 -64 C12 -64 11 -52 4 -53', a, 3.8); piece(x, ovale(1, -55, 5.4), b) }
}
const DEFAUT = { cabosseur: ['marteau', '#a86a3c', '#8b8f98'], plumette: ['arc', '#a87646', '#efe6cf'], sevine: ['baton', '#8d6a44', '#a7d46f'], tintemps: ['cloche', '#c98544', '#6d4a2c'] } as const

/** Les membres d'un personnage, du plus lointain au plus proche. */
export function personnage(a: Allure, vue: Vue): Membre[] {
  const [c1, c2, cuir] = a.c, cab = a.classe === 'cabosseur', fem = a.corps === 1, manche = cab ? c2 : c1, e = cab ? 1.18 : fem ? 0.84 : 1
  const jambe = (x: Ctx) => { piece(x, 'M-6.5 -3 Q0 -6 6.5 -3 L6 13 Q0 16 -6 13 Z', cab ? '#5c4a5e' : ton(cuir, -0.08), { o: 2.4 }) }
  const botte = (x: Ctx) => { piece(x, vue === 'face' ? 'M-6.5 -2 Q0 -5 6.5 -2 L7 6 C13 7 16 11 14 15 L-7 15 Q-8 6 -6.5 -2 Z' : 'M-6.5 -2 Q0 -5 6.5 -2 L8 12 Q8 15 4 15 L-7 15 Q-9 6 -6.5 -2 Z', cuir, { o: 2.6 }); trait(x, 'M-7 12.6 H13', ton(cuir, -0.45), 2); piece(x, 'M-8 -4 Q0 -7.5 8 -4 L7.5 1 Q0 -2 -7.5 1 Z', ton(cuir, 0.24), { t: 1.4, o: 1.4 }) }
  const bras = (x: Ctx) => { piece(x, `M${-6.5 * e} -3 C${-6 * e} -9 ${6 * e} -9 ${6.5 * e} -3 L${5.6 * e} 12 Q0 16 ${-5.6 * e} 12 Z`, manche, { o: 2.4 }) }
  const avant = (x: Ctx) => {
    piece(x, `M${-4.8 * e} -2 Q0 -5 ${4.8 * e} -2 L${5.4 * e} 9 Q0 12 ${-5.4 * e} 9 Z`, cab ? a.peau : manche, { o: 2 }); piece(x, `M${-5.8 * e} 5 Q0 8 ${5.8 * e} 5 L${6 * e} 11 Q0 14 ${-6 * e} 11 Z`, cab ? cuir : c2, { o: 1.8, t: 1.4 })
    piece(x, `M${-6 * e} 14 C${-8 * e} 21 ${-4 * e} 25 0 25 C${6 * e} 25 ${8.4 * e} 20 ${6.4 * e} 14 Q0 9 ${-6 * e} 14 Z`, a.peau, { o: 2.2 }); trait(x, `M${-1.5 * e} 20 v3 M${2 * e} 19.6 v3`, ton(a.peau, -0.36), 1.2)
  }
  const ico = (a.arme && OBJET[a.arme]?.ico) || (a.classe ? DEFAUT[a.classe] : null), B: Boite = [-14, -14, 32, 34], H: Boite = [-14, -10, 30, 40]
  const l: Membre[] = [
    { nom: 'brasL', dans: 'buste', en: [cab ? 18 : 14, -23], boite: B, dessine: bras }, { nom: 'avantL', dans: 'brasL', en: [0, 11], boite: H, dessine: avant },
    { nom: 'jambeL', en: [9, -30], boite: B, dessine: jambe }, { nom: 'botteL', dans: 'jambeL', en: [0, 13], boite: [-14, -12, 34, 32], dessine: botte },
    { nom: 'jambeP', en: [-8, -28], boite: B, dessine: jambe }, { nom: 'botteP', dans: 'jambeP', en: [0, 13], boite: [-14, -12, 34, 32], dessine: botte },
    { nom: 'buste', en: [0, -32], boite: [-30, -42, 62, 74], dessine: (x) => buste(x, a, vue) },
    { nom: 'tete', dans: 'buste', en: [1, -29], boite: [-42, -58, 86, 88], dessine: (x) => tete(x, a, vue) },
    ...(ico ? [{ nom: 'arme', dans: 'avantP', en: [0, 19] as [number, number], boite: [-36, -80, 72, 122] as Boite, dessine: (x: Ctx) => arme(x, ico[0], ico[1], ico[2]) }] : []),
    { nom: 'brasP', dans: 'buste', en: [cab ? -18 : -14, -23], boite: B, dessine: (x) => { bras(x); if (cab) { piece(x, 'M-11 1 C-12 -12 10 -13 11 0 Q0 6 -11 1 Z', CUIVRE, { o: 2.6 }); plein(x, ovale(-1, -4, 1.8), ton(CUIVRE, -0.4)) } } },
    { nom: 'avantP', dans: 'brasP', en: [0, 11], boite: H, dessine: avant },
  ]
  // Un adulte tient cinq têtes de haut : la tête rétrécit, les jambes s'allongent, les épaules restent.
  if (a.age !== 'enfant') for (const m of l) {
    const d = m.dessine
    if (m.nom.startsWith('jambe')) { m.en = [m.en[0], m.en[1] - 13]; m.boite = [-14, -14, 32, 44]; m.dessine = (x) => { x.scale(0.94, 1.55); d(x) } }
    if (m.nom.startsWith('botte')) { m.en = [0, 20]; m.boite = [-14, -14, 34, 40]; m.dessine = (x) => { x.scale(0.94, 1.3); d(x) } }
    if (m.nom === 'buste') m.en = [m.en[0], m.en[1] - 13]
    if (m.nom === 'tete') m.dessine = (x) => { x.scale(0.77, 0.79); d(x) }
    if (m.nom.startsWith('avant')) { m.boite = [-14, -12, 30, 44]; m.dessine = (x) => { x.scale(0.92, 1.12); d(x) } }
    if (m.nom === 'arme') m.en = [0, 21]
  }
  const toile = a.cape ? OBJET[a.cape]?.ico[1] : undefined
  if (toile) { const q: Membre = { nom: 'cape', dans: 'buste', en: [0, -28], boite: [-28, -8, 56, 64], dessine: (x) => cape(x, toile) }; l.splice(vue === 'face' ? 0 : l.findIndex((m) => m.nom === 'buste') + 1, 0, q) }
  else if (cab) { const q: Membre = { nom: 'cape', dans: 'buste', en: [vue === 'face' ? -12 : 4, -28], boite: [-30, -8, 44, 46], dessine: (x) => { piece(x, 'M-2 -4 C-14 0 -20 12 -26 22 L-18 21 L-17 28 C-10 18 -4 10 6 4 Z', c1, { o: 2.4 }); piece(x, 'M0 -3 C-8 6 -10 18 -11 30 L-5 26 L1 32 C1 20 4 10 8 2 Z', ton(c1, 0.1), { o: 2.4 }) } }; l.splice(vue === 'face' ? 0 : l.findIndex((m) => m.nom === 'buste') + 1, 0, q) }
  return l
}
