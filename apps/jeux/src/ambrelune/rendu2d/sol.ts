import { CASES, COLS, HAUTEUR, HC, LARGEUR, px, py, RANGS } from '../grille'
import { voisineDe, type Carte, type TypeDecor } from '../monde'
import { des, ovale, ton, type Ctx } from '../rendu/trait'
import { brosse, dans, plein, sourd, touffe, trait } from './pinceau'
import { AMBIANCES } from './themes'

/** Le sol dépasse largement de la grille : les écrans larges voient de l'herbe et des arbres, jamais une bande vide. */
export const BORD: [number, number, number, number] = [-420, -300, LARGEUR + 840, HAUTEUR + 600]
/** L'eau de la carte en grosses taches, prolongée au-delà des bords. En coordonnées aplaties : y compte double. */
function flaques(c: Carte): [number, number, number][] {
  const l: [number, number, number][] = []
  for (let k = 0; k < CASES; k++) if (c.eau[k]) {
    const a = px(k), b = py(k) * 2, r = Math.floor(k / COLS), sens = [k % COLS === 0 ? -1 : k % COLS === COLS - 1 ? 1 : 0, r < 2 ? -1 : r >= RANGS - 2 ? 1 : 0]
    l.push([a, b, 44 + ((k * 7) % 5)])
    // Au-delà des bords, et dans l'angle quand la case touche un coin.
    for (let i = 0; i < (sens[0] ? 13 : 1); i++) for (let j = 0; j < (sens[1] ? 13 : 1); j++) if (i || j) l.push([a + sens[0] * i * 36, b + sens[1] * j * 48, 50 + ((k + i + j) * 5) % 13])
  }
  return l
}
/** Les abords : du décor qui prolonge la carte, sans jamais compter pour le jeu. */
export function abords(c: Carte): { t: TypeDecor; x: number; y: number; g: number }[] {
  const s = des(c.x * 71 + c.y * 37 + 9), l: ReturnType<typeof abords> = [], [X, Y, L, H] = BORD, A = AMBIANCES[c.theme], eau = flaques(c)
  const va = { g: !!voisineDe(c, 'g'), d: !!voisineDe(c, 'd'), h: !!voisineDe(c, 'h'), b: !!voisineDe(c, 'b') }
  for (let y = Y + 30; y < Y + H - 10; y += 46) for (let x = X + 20; x < X + L; x += 74) {
    const a = x + s() * 54, b = y + s() * 30, loin = Math.max(-a, a - LARGEUR, -b, b - HAUTEUR), q = s(), g = Math.floor(s() * 1e6)
    if (loin < 26) continue
    // Un passage reste ouvert en face de chaque sortie.
    if ((Math.abs(b - HAUTEUR / 2) < 76 && ((a < 0 && va.g) || (a > LARGEUR && va.d))) || (Math.abs(a - LARGEUR / 2) < 110 && ((b < 0 && va.h) || (b > HAUTEUR && va.b)))) continue
    if (eau.some(([m, n, r]) => Math.hypot(m - a, n - b * 2) < r + 24)) continue
    if (loin > 48 && q < 0.6 && !(b > HAUTEUR && loin < 130)) l.push({ t: A.grands[g % A.grands.length], x: a, y: b, g: g >> 3 }); else l.push({ t: A.petits[Math.floor(q * 0.999 * A.petits.length)], x: a, y: b, g })
  }
  return l
}
export function peindreSol(x: Ctx, c: Carte) {
  const [X, Y, L, H] = BORD, s = des(77 + c.x * 13 + c.y * 5), chemins = [...Array(CASES).keys()].filter((k) => c.chemin[k]), A = AMBIANCES[c.theme], HERBE = sourd(A.sol, 0.34), TERRE = sourd(A.terre, 0.3)
  plein(x, `M${X} ${Y} h${L} v${H} h${-L} Z`, HERBE)
  // Des nappes très douces, puis des milliers de brins : un sol qu'on pourrait fouler.
  for (let i = 0; i < 150; i++) { const a = X + s() * L, b = Y + s() * H, r = 60 + s() * 150, g = (x as CanvasRenderingContext2D).createRadialGradient(0, 0, 0, 0, 0, r), q = ton(HERBE, i % 2 ? 0.16 : -0.34); g.addColorStop(0, q + '66'); g.addColorStop(1, q + '00'); x.save(); x.translate(a, b); x.scale(1, 0.46); x.fillStyle = g; x.fillRect(-r, -r, r * 2, r * 2); x.restore() }
  brosse(x, 0.7, 0.9)
  const brins = (n: number, ou: () => [number, number], force = 1) => { const tons = [-0.46, -0.3, -0.12, 0.08, 0.2], p = tons.map(() => new Path2D()); for (let i = 0; i < n; i++) { const [a, b] = ou(), h = 3 + s() * 6, q = p[Math.floor(s() * 5)]; q.moveTo(a, b); q.quadraticCurveTo(a + (s() - 0.5) * 2, b - h * 0.6, a + (s() - 0.4) * 5, b - h) } p.forEach((q, i) => trait(x, q, ton(HERBE, tons[i] * force), 0.9)) }
  if (A.brin !== 0) brins(15000 * (A.brin ?? 1), () => [X + s() * L, Y + s() * H])
  for (let i = 0; i < 130; i++) plein(x, ovale(X + s() * L, Y + s() * H, 1.1, 0.8), sourd(A.semis[i % A.semis.length], 0.4))
  const col = (k: number) => k % COLS, taches: [number, number, number][] = []
  for (const k of chemins) { taches.push([px(k), py(k) * 2, 33 + s() * 6]); for (const d of [-1, 1]) if (chemins.includes(k + 2 * COLS) && s() < 0.7) taches.push([px(k) + d * 5, (py(k) + HC / 2) * 2, 30]) }
  for (const k of chemins) { const r = Math.floor(k / COLS), sens = col(k) === 0 ? [-1, 0] : col(k) === COLS - 1 ? [1, 0] : r < 2 ? [0, -1] : r >= RANGS - 2 ? [0, 1] : null; if (sens) for (let i = 1; i < 14; i++) taches.push([px(k) + sens[0] * i * 32 + (s() - 0.5) * 12, (py(k) + sens[1] * i * 22) * 2 + (s() - 0.5) * 20, 34 + s() * 8]) }
  // Un bord rongé : chaque tache de terre s'effrite en dizaines d'autres.
  const miettes: [number, number, number][] = taches.flatMap(([a, b, r]) => Array.from({ length: 16 }, () => { const w = s() * 6.283, q = r * (0.8 + s() * 0.4); return [a + Math.cos(w) * q, b + Math.sin(w) * q, 2 + s() * 7] as [number, number, number] }))
  const tapis = (g: number) => touffe([...taches.map(([a, b, r]) => [a, b, r + g] as [number, number, number]), ...miettes.map(([a, b, r]) => [a, b, Math.max(0.5, r + g * 0.5)] as [number, number, number])])
  x.save(); x.scale(1, 0.5); x.globalAlpha = 0.5; plein(x, tapis(7), ton(HERBE, -0.5)); x.globalAlpha = 1; plein(x, tapis(0), ton(TERRE, -0.22))
  dans(x, tapis(0), () => { for (let i = 0; i < taches.length * 5; i++) { const [a, b] = taches[Math.floor(s() * taches.length)]; plein(x, ovale(a + (s() - 0.5) * 70, b + (s() - 0.5) * 70, 4 + s() * 18, 4 + s() * 12), ton(TERRE, (s() - 0.55) * 0.5) + '55') } brosse(x, 0.9, 0.8) }); x.restore()
  const dedans = (a: number, b: number, g: number) => taches.some(([m, n, r]) => Math.hypot(m - a, n - b * 2) < r + g)
  if (A.dalle) {
    // Des pavés de grès posés dans l'axe de la grille, disjoints, usés au milieu.
    const pas = 11; for (let i = -80; i < 190; i++) for (let j = -80; j < 190; j++) {
      const a = (i - j) * pas * 0.72 + 200, b = (i + j) * pas * 0.36 - 100; if (a < X || a > X + L || b < Y || b > Y + H || !dedans(a, b, -3 - s() * 9) || s() < 0.09) continue
      const w = pas * (0.56 + s() * 0.1), h = w * 0.5, q = () => (s() - 0.5) * 1.8, d = `M${a + q()} ${b - h} L${a + w} ${b + q()} L${a + q()} ${b + h} L${a - w} ${b + q()} Z`, t = ton(TERRE, (s() - 0.5) * 0.36 + 0.02)
      x.save(); x.translate(0.5, 1.5); plein(x, d, ton(TERRE, -0.66)); x.restore(); plein(x, d, t); trait(x, `M${a - w * 0.8} ${b} L${a} ${b - h * 0.8}`, ton(t, 0.26), 0.7)
      if (s() < 0.002) { plein(x, `M${a} ${b - 4} l3 3 l-3 4 l-3 -4 Z`, '#ffae3c') }
    }
  } else for (let i = 0; i < taches.length * 9; i++) { const [a, b, r] = taches[Math.floor(s() * taches.length)], u = a + (s() - 0.5) * r * 1.8, w = (b + (s() - 0.5) * r * 1.8) / 2, e = 0.8 + s() * 2.4; plein(x, ovale(u + 0.5, w + e * 0.5, e * 1.2, e * 0.7), ton(TERRE, -0.6)); plein(x, ovale(u, w, e, e * 0.62), ton(TERRE, (s() - 0.4) * 0.5)) }
  mouiller(x, c, s, TERRE)
  if (taches.length && A.brin !== 0) brins(taches.length * 60, () => { for (let i = 0; i < 6; i++) { const [a, b, r] = taches[Math.floor(s() * taches.length)], w = s() * 6.28, u = a + Math.cos(w) * (r + 2), v = (b + Math.sin(w) * (r + 2)) / 2; if (!dedans(u, v, -5)) return [u, v] } return [X, Y] })
}
/** L'eau : une berge, un fond, puis des nappes plus claires et quelques reflets d'ambre. */
function mouiller(x: Ctx, c: Carte, s: () => number, terre: string) {
  const l = flaques(c), bleu = c.theme === 'mousse' ? '#2f4c50' : c.theme === 'mare' ? '#3a5c68' : '#35586c'
  if (!l.length) return
  const rive = l.flatMap(([a, b, r]) => Array.from({ length: 14 }, () => { const w = s() * 6.283, q = r * (0.86 + s() * 0.26); return [a + Math.cos(w) * q, b + Math.sin(w) * q, 4 + s() * 9] as [number, number, number] })), nappe = (g: number, dy = 0) => touffe([...l.map(([a, b, r]) => [a, b + dy, r + g] as [number, number, number]), ...rive.map(([a, b, r]) => [a, b + dy, Math.max(0.5, r + g * 0.6)] as [number, number, number])])
  x.save(); x.scale(1, 0.5)
  plein(x, nappe(15), ton(terre, -0.3)); plein(x, nappe(11), ton(terre, 0.14)); plein(x, nappe(1, -5), ton(bleu, -0.42)); plein(x, nappe(-1, 5), bleu)
  dans(x, nappe(-1, 5), () => {
    plein(x, nappe(-14, 12), ton(bleu, 0.1)); plein(x, nappe(-30, 16), ton(bleu, 0.2))
    for (let i = 0; i < l.length * 1.6; i++) { const [a, b] = l[Math.floor(s() * l.length)], u = a + (s() - 0.5) * 60, w = b + (s() - 0.5) * 60, m = 9 + s() * 14; trait(x, `M${u - m} ${w} h${m * 1.6}`, ton(bleu, i % 9 ? (i % 2 ? 0.3 : -0.3) : 0.6) + '99', 1.8) }
  })
  x.restore()
}
