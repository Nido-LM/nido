import { ENCRE, forme, halo, ligne, membre, ovale, P, ton, type Ctx } from './trait'
import type { Pose } from './persos'

const yeux = (x: Ctx, a: number, b: number, y: number, r = 4, colere = false, ferme = false) => {
  if (ferme) { ligne(x, `M${a - r} ${y} L${a + r} ${y + 1} M${b - r} ${y} L${b + r} ${y + 1}`, ENCRE, 2.2); return }
  for (const e of [a, b]) {
    x.fillStyle = '#fffaf0'; x.beginPath(); x.ellipse(e, y, r, r * 1.25, 0, 0, 7); x.fill(); ligne(x, ovale(e, y, r, r * 1.25), ENCRE, 1.4)
    x.fillStyle = ENCRE; x.beginPath(); x.ellipse(e + r * 0.28, y + r * 0.15, r * 0.55, r * 0.8, 0, 0, 7); x.fill()
    x.fillStyle = '#fff'; x.beginPath(); x.arc(e + r * 0.1, y - r * 0.35, r * 0.27, 0, 7); x.fill()
  }
  if (colere) ligne(x, `M${a - r - 1} ${y - r * 1.9} L${a + r} ${y - r * 1.2} M${b - r} ${y - r * 1.2} L${b + r + 1} ${y - r * 1.9}`, ENCRE, 2.6)
}
type B = (x: Ctx, p: Pose & { k: number; s: number; r: number; ferme: boolean }) => void
const pattes = (x: Ctx, c: string, l: number[], s: number, e = 6, h = -12) => l.forEach((dx, i) => { const q = i % 2 ? s : -s; membre(x, `M${dx * 0.8} ${h} L${dx + q * 5} ${-2 - Math.max(0, q) * 4}`, c, e) })

/** Chaque créature, pattes en (0, 0), tournée vers la droite. */
const BETES: Record<string, B> = {
  toupin(x, { t, k, s, dos, ferme }) {
    // Une boule de laine en forme de toupie, avec sa huppe et sa pointe.
    const tourne = k > 0 ? k * Math.PI * 4 : 0, w = k > 0 ? 0.72 + Math.abs(Math.cos(tourne)) * 0.28 : 1
    x.save(); x.scale(w, 1); x.rotate(s * 0.14 + Math.sin(t / 380) * 0.05)
    forme(x, P('M-5 -9 L0 2 L5 -9 Z'), '#8a4b34')
    forme(x, P('M-25 -30 C-29 -22 -20 -21 -18 -13 C-12 -15 -8 -6 0 -7 C8 -6 12 -14 18 -13 C20 -21 29 -22 25 -30 C30 -38 21 -43 20 -49 C12 -50 8 -58 0 -56 C-8 -58 -13 -51 -20 -49 C-21 -43 -30 -38 -25 -30 Z'), '#e58f5e', { clair: 0.25 })
    ligne(x, 'M-24 -31 C-10 -24 10 -24 24 -31', '#fbe3b8', 5); ligne(x, 'M-19 -46 C-8 -41 8 -41 19 -46', '#c8553d', 3.4)
    forme(x, P('M-4 -55 C-12 -68 -2 -74 0 -66 C3 -76 13 -70 6 -56 Z'), '#c8553d')
    if (!dos) { yeux(x, 4, 16, -36, 4.4, k > 0, ferme); ligne(x, 'M7 -26 Q11 -23 15 -27', ENCRE, 2) }
    x.restore()
  },
  pollinette(x, { t, k, s, dos, ferme }) {
    membre(x, `M0 -26 C-3 -16 3 -12 0 -8`, '#6f9a3c', 6)
    pattes(x, '#6f9a3c', [-7, 7], s, 5, -9)
    forme(x, P(`M-2 -18 C-18 ${-26 - s * 4} -22 -14 -18 -10 C-10 -8 -4 -10 -2 -18 Z`), '#7fb24a'); forme(x, P(`M2 -18 C16 ${-28 + s * 4} 22 -16 18 -10 C10 -8 4 -10 2 -18 Z`), '#7fb24a')
    x.save(); x.translate(0, -44); x.rotate(Math.sin(t / 460) * 0.07 + (k > 0 ? (k < 0.4 ? -k * 0.8 : 0.3 * (1 - k)) : 0))
    for (let i = 0; i < 7; i++) { x.save(); x.rotate((i / 7) * Math.PI * 2 + 0.2); forme(x, ovale(0, -17, 8.5, 11), i % 2 ? '#ef8fb0' : '#f6a9c3', { clair: 0.2, t: 2 }); x.restore() }
    forme(x, ovale(0, 0, 15), '#f7d25a', { clair: 0.35 })
    if (!dos) { yeux(x, 1, 11, -2, 3.6, false, ferme); if (k > 0.35) forme(x, ovale(7, 7, 3.6, 4), '#8a3a2a', { t: 1.4, ombre: 0 }); else ligne(x, 'M4 6 Q7 9 10 6', ENCRE, 1.8) } else ligne(x, 'M-6 -4 L6 4 M-6 4 L6 -4', '#d3a93c', 2)
    x.restore()
    if (k > 0.35) for (let i = 0; i < 6; i++) { x.fillStyle = `rgba(247,210,90,${1 - k})`; x.beginPath(); x.arc(18 + (k - 0.35) * (20 + i * 9), -40 + Math.sin(i * 2.4) * 13, 3, 0, 7); x.fill() }
  },
  epilou(x, { t, k, s, dos, ferme }) {
    pattes(x, '#8a5a3c', [-14, 12], s, 6, -9)
    const h = 1 + Math.sin(t / 600) * 0.02 + (k > 0 ? Math.sin(k * Math.PI) * 0.12 : 0)
    x.save(); x.scale(h, h)
    // Les épis d'abord, du fond vers le devant.
    for (let r = 0; r < 3; r++) for (let i = 0; i < 9 - r; i++) {
      const a = -Math.PI * (0.02 + (i + r * 0.5) / (8.6)) - 0.1, R = 40 - r * 8, X = Math.cos(a) * R * 0.92 - 3, Y = Math.sin(a) * R * 0.98 - 14
      x.save(); x.translate(X, Y); x.rotate(a + Math.PI / 2); forme(x, P('M-4 9 C-6 0 -4 -9 0 -14 C4 -9 6 0 4 9 Z'), r % 2 ? '#e6bd55' : '#f0cf72', { t: 1.6 }); ligne(x, 'M0 6 L0 -8 M-2 0 L0 3 L2 0 M-2 -5 L0 -2 L2 -5', '#b5863a', 1.2); x.restore()
    }
    if (dos) forme(x, ovale(-2, -14, 22, 14), '#d3a24a', { ombre: -0.1 })
    else {
      forme(x, P('M-20 -10 C-20 -28 -4 -34 8 -32 C22 -30 34 -18 32 -13 C28 -6 10 -4 -4 -4 C-14 -4 -20 -5 -20 -10 Z'), '#c99468', { clair: 0.18 })
      forme(x, ovale(32, -15, 4.4), ENCRE, { ombre: 0, t: 1 })
      yeux(x, 9, 20, -21, 3.8, k > 0, ferme); ligne(x, 'M18 -9 Q23 -8 27 -10', ENCRE, 2)
    }
    x.restore()
  },
  radichef(x, { t, k, s, dos, ferme }) { radis(x, t, k, s, dos, ferme, true) },
  radinette(x, { t, k, s, dos, ferme }) { radis(x, t, k, s, dos, ferme, false) },
  gobulle(x, { t, k, s, dos, ferme }) {
    const saut = Math.abs(s) * 7
    x.translate(0, -saut)
    const g = 1 + Math.sin(t / 420) * 0.03
    membre(x, `M-16 -10 C-26 -14 -26 -2 -15 -2`, '#4f9b62', 8); membre(x, `M16 -8 C22 -10 24 -2 18 -1`, '#5fb072', 7)
    // La bulle d'air sur le dos
    const bulle = () => { x.save(); x.translate(-10, -40); x.scale(g, g); x.fillStyle = 'rgba(170,224,244,.6)'; x.beginPath(); x.arc(0, 0, 19, 0, 7); x.fill(); ligne(x, ovale(0, 0, 19), '#4f8fb0', 2); ligne(x, 'M-11 -7 A13 13 0 0 1 -2 -13', '#fff', 3); x.restore() }
    if (!dos) bulle()
    forme(x, P('M-24 -12 C-26 -32 -8 -38 6 -37 C22 -37 29 -24 27 -12 C24 -2 -20 -1 -24 -12 Z'), '#62b374', { clair: 0.22 })
    if (dos) { bulle(); for (const [a, b] of [[4, -26], [14, -17], [0, -13]]) forme(x, ovale(a, b, 4, 3), '#3f8a56', { t: 1, ombre: 0, encre: null }) }
    else {
      forme(x, P('M-8 -6 C-4 -16 20 -17 26 -10 C22 -2 0 -1 -8 -6 Z'), '#dcefb4', { t: 1.4, ombre: -0.08 })
      for (const e of [3, 20]) forme(x, ovale(e, -37, 8.5), '#62b374', { t: 2 })
      yeux(x, 4, 21, -38, 5, false, ferme)
      if (k > 0.3) forme(x, P('M2 -20 C8 -24 22 -24 26 -19 C22 -10 8 -9 2 -20 Z'), '#8a2f3a', { t: 2, ombre: 0 }); else ligne(x, 'M-2 -20 Q12 -13 26 -20', ENCRE, 2.2)
    }
  },
  nenuflan(x, { t, k, s, dos, ferme }) {
    const g = Math.sin(t / 360) * 1.6 + Math.abs(s) * 3, b = k > 0 ? Math.sin(k * Math.PI) * 8 : 0
    forme(x, P(`M${-29 - g} -6 C${-30 - g} ${-22 + g} -22 ${-42 + g - b} 0 ${-43 + g - b} C22 ${-42 + g - b} ${30 + g} ${-22 + g} ${29 + g} -6 C20 2 -20 2 ${-29 - g} -6 Z`), '#7fc4b4', { clair: 0.35 })
    x.fillStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.ellipse(-14, -28 + g, 4, 8, 0.5, 0, 7); x.fill()
    x.save(); x.translate(0, g - b); forme(x, P('M-31 -41 C-26 -52 26 -52 31 -41 C24 -33 8 -32 4 -33 L0 -40 L-5 -33 C-10 -32 -25 -33 -31 -41 Z'), '#5f9a45', { clair: 0.2 })
    for (const a of [-0.9, -0.3, 0.3, 0.9]) { x.save(); x.translate(0, -47); x.rotate(a); forme(x, P('M-6 0 C-8 -10 -3 -17 0 -20 C3 -17 8 -10 6 0 Z'), '#f6b7cf', { t: 1.8, clair: 0.2 }); x.restore() }
    forme(x, ovale(0, -50, 5), '#f7d25a', { t: 1.6 }); x.restore()
    if (!dos) { yeux(x, 2, 17, -21 + g / 2, 4.4, false, ferme); ligne(x, k > 0 ? 'M5 -10 Q10 -14 15 -10' : 'M5 -11 Q10 -7 15 -11', ENCRE, 2.2) }
  },
  lumiole(x, { t, k, s, dos, ferme }) {
    const v = Math.sin(t / 300) * 4 - 22 - Math.abs(s) * 3, bat = Math.sin(t / 45)
    x.translate(0, v)
    halo(x, -8, -16, 44 + (k > 0 ? Math.sin(k * Math.PI) * 26 : Math.sin(t / 240) * 4), '#ffd54a', 0.62)
    x.globalAlpha *= 0.75
    for (const d of [-1, 1]) { x.save(); x.translate(-2, -34); x.rotate(d * (0.55 + bat * 0.28) - 0.35); forme(x, P('M0 0 C-10 -12 -9 -30 0 -36 C9 -30 10 -12 0 0 Z'), '#dff3ec', { t: 1.8, ombre: -0.08 }); x.restore() }
    x.globalAlpha /= 0.75
    forme(x, P('M-26 -12 C-28 -24 -14 -30 -4 -26 C2 -20 2 -10 -4 -5 C-14 0 -25 -2 -26 -12 Z'), '#ffd54a', { clair: 0.5 }); ligne(x, 'M-18 -26 C-14 -18 -14 -10 -18 -3 M-10 -28 C-6 -20 -6 -10 -10 -3', '#d18a2a', 2)
    forme(x, ovale(8, -27, 14, 13), '#5a4668', { clair: 0.2 })
    ligne(x, 'M6 -39 C4 -48 10 -50 13 -52 M13 -38 C15 -46 20 -46 23 -47', ENCRE, 2.2); forme(x, ovale(13, -52, 2.6), '#ffd54a', { t: 1.4, ombre: 0 }); forme(x, ovale(23, -47, 2.6), '#ffd54a', { t: 1.4, ombre: 0 })
    if (!dos) { yeux(x, 7, 17, -28, 4.3, false, ferme); ligne(x, 'M10 -19 Q13 -17 16 -19.500', '#f3e2b0', 1.8) }
    ligne(x, 'M2 -14 L4 -8 M8 -14 L11 -9', ENCRE, 2.2)
  },
  souchard(x, { t, k, s, dos, ferme }) {
    const h = k > 0 ? (k < 0.4 ? -k * 16 : (1 - k) * 12) : 0
    membre(x, `M-13 -14 L${-16 - s * 6} -2`, '#5f4434', 12); membre(x, `M13 -14 L${15 + s * 6} -2`, '#6f5140', 12)
    membre(x, `M-22 -38 C-36 -36 -38 -24 -34 ${-16 + s * 3}`, '#5f4434', 9)
    forme(x, P('M-24 -10 C-22 -30 -26 -46 -24 -60 C-12 -54 12 -54 25 -61 C23 -46 24 -28 26 -10 C14 -5 -12 -5 -24 -10 Z'), '#8a6348', { clair: 0.12 })
    forme(x, ovale(0, -60, 25, 9), '#d9b07c', { t: 2.2, ombre: -0.08 }); ligne(x, ovale(0, -60, 16, 5.4), '#a87a4c', 1.8); ligne(x, ovale(1, -60, 7, 2.4), '#a87a4c', 1.8)
    ligne(x, 'M-17 -44 C-15 -34 -18 -24 -16 -14 M-9 -20 L-8 -11', '#5f4434', 2)
    forme(x, P('M-26 -56 C-34 -62 -30 -70 -22 -68 C-18 -76 -8 -72 -10 -64 C-14 -58 -20 -54 -26 -56 Z'), '#7fae4a', { clair: 0.2 })
    membre(x, 'M18 -64 C22 -74 20 -80 26 -84', '#6f5140', 5); forme(x, P('M25 -84 C26 -96 40 -94 40 -86 C36 -80 28 -80 25 -84 Z'), '#7fae4a')
    if (!dos) { x.fillStyle = '#4a3029'; for (const e of [2, 17]) { x.beginPath(); x.ellipse(e, -38, 6, 6.500, 0, 0, 7); x.fill() } if (!ferme) for (const e of [3, 18]) { x.fillStyle = '#ffcf5e'; x.beginPath(); x.arc(e, -37, 3, 0, 7); x.fill() } ligne(x, 'M-6 -48 L8 -43 M12 -43 L25 -48', '#4a3029', 4); forme(x, P('M0 -23 C6 -27 14 -27 20 -22 C16 -16 6 -16 0 -23 Z'), '#4a3029', { t: 1.4, ombre: 0 }) }
    membre(x, `M22 -40 C34 ${-38 + h} 40 ${-30 + h * 2} ${38 + h * 0.4} ${-18 + h * 2 - s * 3}`, '#8a6348', 10)
  },
  cailloutin(x, { t, k, s, dos, ferme }) {
    const r = Math.sin(t / 500), e = k > 0 ? (k < 0.4 ? -k * 20 : (1 - k) * 22) : 0
    forme(x, P(`M-20 ${-12 + s * 2} L-10 -14 L-6 -2 L-20 0 L-24 -5 Z`), '#7d7780'); forme(x, P(`M6 -13 L18 ${-13 - s * 2} L23 -4 L18 0 L6 -1 Z`), '#8f8992')
    forme(x, P(`M-38 ${-34 + r} L-28 ${-40 + r} L-22 ${-30 + r} L-26 ${-17 + r} L-38 ${-18 + r} Z`), '#7d7780', { clair: 0.15 })
    forme(x, P('M-25 -20 L-22 -46 L-6 -58 L14 -56 L27 -40 L25 -18 L10 -8 L-14 -9 Z'), '#a19aa3', { clair: 0.25 })
    ligne(x, 'M-22 -46 L-8 -38 L-6 -58 M27 -40 L16 -34', '#7d7780', 2)
    forme(x, P('M-4 -25 L4 -32 L13 -26 L11 -16 L0 -15 Z'), '#f2a52c', { clair: 0.5, t: 2 }); halo(x, 4, -23, 26, '#ffb84a', 0.5 + r * 0.08)
    if (!dos) yeux(x, 3, 17, -43, 4.4, true, ferme)
    forme(x, P('M-14 -55 C-12 -62 -2 -62 0 -57 Z'), '#7fae4a', { t: 1.8 })
    forme(x, P(`M${24 + e * 0.3} ${-38 - r + e} L${36 + e * 0.5} ${-38 - r + e} L${41 + e * 0.5} ${-26 - r + e} L${33 + e * 0.4} ${-15 - r + e} L${22 + e * 0.3} ${-20 - r + e} Z`), '#a19aa3', { clair: 0.2 })
  },
  ventrillon(x, { t, k, s, dos, ferme }) {
    const a = k > 0 ? Math.sin(k * Math.PI * 5) * 0.8 : Math.sin(t / 400) * 0.08, b = k > 0 ? Math.sin(k * Math.PI) * 6 : 0
    ligne(x, `M-7 -12 L${-8 - s * 6} -1 M7 -12 L${8 + s * 6} -1`, '#e08a34', 4.4); ligne(x, `M${-13 - s * 6} 0 L${-2 - s * 6} 0 M${3 + s * 6} 0 L${15 + s * 6} 0`, '#e08a34', 4)
    for (const [d, c] of [[-0.35, '#3f6a94'], [0, '#e8a24a'], [0.35, '#3f6a94']] as const) { x.save(); x.translate(-24, -26); x.rotate(-1.9 + d); forme(x, P('M-4 0 C-7 -12 -4 -22 0 -26 C4 -22 7 -12 4 0 Z'), c, { t: 1.8 }); x.restore() }
    forme(x, P('M-28 -32 C-30 -56 -14 -68 4 -68 C22 -68 32 -52 30 -32 C28 -14 14 -8 0 -8 C-16 -8 -27 -16 -28 -32 Z'), '#5f8fbf', { clair: 0.2 })
    if (!dos) {
      forme(x, P('M-10 -22 C-10 -38 8 -46 20 -42 C30 -36 28 -16 14 -11 C2 -8 -9 -12 -10 -22 Z'), '#f3e6c8', { t: 1.4, ombre: -0.08 }); ligne(x, 'M0 -28 l4 3 l4 -3 M9 -22 l4 3 l4 -3 M2 -18 l3 2 l3 -2', '#c8a878', 1.8)
      yeux(x, 5, 20, -52, 5, false, ferme)
      forme(x, P(`M10 -48 L${31 + b} -45 L${28 + b} -40 L11 -39 Z`), '#f0a23c', { clair: 0.25 }); ligne(x, `M12 -43.500 L${28 + b} -43`, '#a85f22', 1.6)
    }
    forme(x, P('M-6 -67 C-10 -78 -2 -82 0 -75 C3 -84 11 -80 6 -67 Z'), '#e8a24a')
    x.save(); x.translate(-14, -42); x.rotate(a); forme(x, P('M0 0 C-18 2 -24 18 -18 28 C-12 28 -10 24 -8 22 C-6 26 -2 24 0 20 C6 16 8 4 0 0 Z'), '#3f6a94', { clair: 0.15 }); x.restore()
  },
  taupinot(x, p) { taupe(x, p, false) },
  avalelune(x, p) { taupe(x, p, true) },
  bourgeon(x, { t, k, s, dos, ferme }) {
    pattes(x, '#8a6348', [-8, 8], s, 6, -9)
    const b = k > 0 ? Math.sin(k * Math.PI) : 0
    forme(x, P(`M-20 -14 C-22 -36 -8 -46 2 ${-50 - b * 5} C10 -44 24 -34 21 -14 C14 -5 -12 -5 -20 -14 Z`), '#8fcb5c', { clair: 0.25 })
    forme(x, P('M0 -48 C-14 -56 -18 -66 -12 -72 C-2 -70 2 -60 2 -50 C6 -60 14 -64 22 -60 C20 -50 10 -46 0 -48 Z'), '#5f9a45', { clair: 0.15 })
    x.rotate(Math.sin(t / 500) * 0.02)
    if (!dos) { yeux(x, 2, 14, -27, 4, true, ferme); forme(x, P(`M0 -17 C6 -20 14 -20 20 -17 C18 ${-9 + b * 4} 4 ${-9 + b * 4} 0 -17 Z`), '#7a2f3a', { t: 1.8, ombre: 0 }); x.fillStyle = '#fff'; x.fill(P('M4 -18 L7 -14 L10 -18.500 L13 -14 L16 -18 Z')) }
  },
}
function radis(x: Ctx, t: number, k: number, s: number, dos: boolean, ferme: boolean, chef: boolean) {
  pattes(x, '#e9dfe0', [-8, 8], s, 6, -9)
  const g = Math.sin(t / 430) * 0.04
  x.save(); x.rotate(g + (k > 0 ? (k < 0.4 ? -k * 0.6 : (1 - k) * 0.4) : 0))
  for (const a of [-0.7, 0, 0.65]) { x.save(); x.translate(0, -50); x.rotate(a + g); forme(x, P('M-3 2 C-13 -8 -9 -22 -1 -28 C9 -22 12 -8 3 2 Z'), '#6f9a3c', { clair: 0.2 }); ligne(x, 'M0 0 L0 -20', '#4d7a35', 1.8); x.restore() }
  forme(x, P('M-22 -34 C-23 -50 -10 -54 0 -52 C11 -54 24 -50 23 -34 C22 -18 9 -10 0 -5 C-9 -10 -21 -18 -22 -34 Z'), '#d6426a', { clair: 0.3 })
  x.save(); x.clip(P('M-22 -34 C-23 -50 -10 -54 0 -52 C11 -54 24 -50 23 -34 C22 -18 9 -10 0 -5 C-9 -10 -21 -18 -22 -34 Z')); x.fillStyle = '#f8e9ea'; x.fill(P('M-30 -16 C-10 -22 12 -22 30 -16 L20 10 L-20 10 Z')); x.restore()
  ligne(x, 'M-22 -34 C-23 -50 -10 -54 0 -52 C11 -54 24 -50 23 -34 C22 -18 9 -10 0 -5 C-9 -10 -21 -18 -22 -34 Z', ENCRE, 2.2)
  if (!dos) {
    yeux(x, 3, 15, -34, 4.2, chef, ferme)
    if (chef) { forme(x, P('M8 -26 C4 -30 -4 -26 -4 -21 C2 -20 6 -21 9 -24 C12 -21 16 -20 22 -22 C22 -27 13 -30 8 -26 Z'), '#6b3f2a', { t: 1.6 }) } else ligne(x, 'M6 -23 Q9 -20 13 -23', ENCRE, 1.8)
  }
  x.restore()
  if (chef) { const h = k > 0 ? (k < 0.4 ? -k * 40 : (1 - k) * 24) : 0; membre(x, `M20 -30 L31 ${-28 + h * 0.4}`, '#d6426a', 5); x.save(); x.translate(31, -28 + h * 0.4); x.rotate(0.3 + h * 0.03); membre(x, 'M0 8 L0 -18', '#a87646', 3.4); forme(x, P('M-6 -18 C-8 -30 8 -30 6 -18 C3 -15 -3 -15 -6 -18 Z'), '#cfd6dc', { t: 1.8, clair: 0.4 }); x.restore() }
}
function taupe(x: Ctx, { t, k, s, dos, ferme }: Parameters<B>[1], chef: boolean) {
  const pelage = chef ? '#6b4a5e' : '#7a6478', f = k > 0 ? (k < 0.4 ? -k * 26 : (1 - k) * 26) : 0, r = Math.sin(t / 460)
  pattes(x, ton(pelage, -0.2), [-11, 11], s, 9, -10)
  if (chef && dos) forme(x, P('M-24 -46 C-34 -30 -34 -10 -28 -2 C-10 3 12 3 28 -2 C34 -12 32 -32 24 -46 Z'), '#c8553d', { clair: 0.1 })
  else if (chef) forme(x, P('M-20 -50 C-38 -34 -40 -10 -34 0 C-22 2 -8 -2 0 -8 Z'), '#c8553d')
  membre(x, `M-20 -34 C-30 -30 -32 -22 -29 ${-16 + s * 3}`, ton(pelage, -0.12), 10)
  if (!dos || !chef) forme(x, P(`M-24 -12 C-28 -36 -22 -62 2 ${-63 + r * 0.6} C24 -62 30 -38 26 -12 C16 -4 -14 -4 -24 -12 Z`), pelage, { clair: 0.14 })
  else forme(x, P('M-19 -46 C-18 -60 -8 -64 2 -64 C14 -64 22 -58 21 -46 C10 -40 -8 -40 -19 -46 Z'), pelage)
  if (!dos) {
    forme(x, P('M-10 -12 C-13 -28 0 -34 10 -33 C22 -32 25 -20 21 -11 C12 -6 -4 -6 -10 -12 Z'), chef ? '#e8c9b0' : '#cdb6b4', { t: 1.6, ombre: -0.1 })
    if (chef) { halo(x, 7, -20, 24 + r * 3, '#ffb84a', 0.75); forme(x, ovale(7, -20, 7), '#ffcf5e', { t: 1.4, clair: 0.4 }) }
    forme(x, P('M8 -46 C16 -52 30 -48 33 -42 C30 -35 16 -33 8 -38 Z'), '#e8a9a0', { clair: 0.2 }); forme(x, ovale(33, -42, 4), '#c8553d', { t: 1.6 })
    if (chef) yeux(x, 3, 17, -52, 4.4, true, ferme)
    else { for (const e of [2, 16]) { forme(x, ovale(e, -51, 6), '#f2a52c', { clair: 0.4, t: 2 }) } ligne(x, 'M-22 -52 L-4 -51 M8 -51 L10 -51', '#4c3a38', 3) }
    x.fillStyle = '#fff'; x.fill(P('M14 -35 L16 -29 L19 -35 L21 -29 L24 -36 Z')); ligne(x, 'M14 -35 L16 -29 L19 -35 L21 -29 L24 -36', ENCRE, 1.4)
  }
  if (chef) { forme(x, P('M-15 -60 L-18 -78 L-8 -70 L-1 -84 L7 -70 L17 -78 L16 -60 C6 -55 -6 -55 -15 -60 Z'), '#f2b43c', { clair: 0.35 }); for (const a of [-8, 1, 10]) forme(x, ovale(a, -64, 2.4), '#5a86d6', { t: 1.2, ombre: 0 }) }
  else { forme(x, P('M-20 -57 C-18 -72 18 -74 22 -57 C10 -62 -8 -62 -20 -57 Z'), '#d9a94a', { clair: 0.25 }); forme(x, ovale(3, -66, 4), '#fff3cf', { t: 1.6, ombre: 0 }); halo(x, 3, -66, 16, '#fff3cf', 0.6) }
  // Le bras qui frappe
  const X = 30 + f * 0.3, Y = -24 + f
  membre(x, `M20 -34 Q30 ${-36 + f * 0.5} ${X} ${Y}`, pelage, 10)
  if (chef) { x.save(); x.translate(X, Y); x.rotate(0.35 + f * 0.045); membre(x, 'M0 16 L0 -26', '#5a3a2e', 4.4); forme(x, P('M-11 -24 L11 -24 L10 -42 C6 -50 -6 -50 -10 -42 Z'), '#cfd6dc', { clair: 0.4 }); x.restore() }
  for (const d of [-5, 0, 5]) forme(x, P(`M${X + d - 2.4} ${Y + 2} L${X + d + 1.5} ${Y + 13} L${X + d + 3.4} ${Y + 1} Z`), '#f2a52c', { t: 1.4, ombre: 0 })
}

export function bete(x: Ctx, id: string, p: Pose) {
  x.save()
  if (p.touche) { x.translate(-7 * p.touche, 0); x.rotate(-0.14 * p.touche) }
  const k = p.coup ?? 0
  if (k > 0.35) x.translate(Math.sin(Math.min(1, (k - 0.35) / 0.65) * Math.PI) * 8, 0)
  if (p.joie) x.translate(0, -Math.abs(Math.sin(p.t / 170)) * 8)
  BETES[id]?.(x, { ...p, k, s: p.pas === null ? 0 : Math.sin(p.pas), r: 0, ferme: p.t % 3400 < 120 || (p.touche ?? 0) > 0.3 })
  x.restore()
}
/** Hauteur, pour poser la barre de vie et le nom au-dessus. */
export const HAUT: Record<string, number> = { toupin: 74, pollinette: 74, epilou: 60, radichef: 82, radinette: 82, gobulle: 62, nenuflan: 72, lumiole: 84, souchard: 98, cailloutin: 66, ventrillon: 86, taupinot: 78, avalelune: 88, bourgeon: 76 }
