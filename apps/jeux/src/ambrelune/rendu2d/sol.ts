import { CASES, COLS, HAUTEUR, HC, LARGEUR, LC, px, py, RANGS } from '../grille'
import type { Carte } from '../monde'
import { des, ovale, ton, type Ctx } from '../rendu/trait'
import { BRUN, dans, plein, touffe, trait } from './pinceau'

/** Le sol dépasse largement de la grille : les écrans larges voient de l'herbe et des arbres, jamais une bande vide. */
export const BORD: [number, number, number, number] = [-420, -300, LARGEUR + 840, HAUTEUR + 600]
const HERBE = '#8fb552', TERRE = '#dcb878'
/** Les abords : du décor qui prolonge la carte, sans jamais compter pour le jeu. */
export function abords(c: Carte): { t: 'arbre' | 'buisson' | 'herbes' | 'fleurs'; x: number; y: number; g: number }[] {
  const s = des(c.x * 71 + c.y * 37 + 9), l: ReturnType<typeof abords> = [], [X, Y, L, H] = BORD
  for (let y = Y + 30; y < Y + H - 10; y += 46) for (let x = X + 20; x < X + L; x += 74) {
    const a = x + s() * 54, b = y + s() * 30, loin = Math.max(-a, a - LARGEUR, -b, b - HAUTEUR), q = s(), g = Math.floor(s() * 1e6)
    if (loin < 26) continue
    // Un passage reste ouvert en face de chaque sortie.
    if ((Math.abs(b - HAUTEUR / 2) < 76 && (a < 0 || a > LARGEUR)) || (Math.abs(a - LARGEUR / 2) < 110 && (b < 0 || b > HAUTEUR))) continue
    if (loin > 48 && q < 0.6 && !(b > HAUTEUR && loin < 130)) l.push({ t: 'arbre', x: a, y: b, g }); else l.push({ t: q < 0.4 ? 'buisson' : q < 0.8 ? 'herbes' : 'fleurs', x: a, y: b, g })
  }
  return l
}
export function peindreSol(x: Ctx, c: Carte) {
  const [X, Y, L, H] = BORD, s = des(77 + c.x * 13 + c.y * 5), chemins = [...Array(CASES).keys()].filter((k) => c.chemin[k])
  plein(x, `M${X} ${Y} h${L} v${H} h${-L} Z`, HERBE)
  // De grandes nappes douces : moins contrastées que tout ce qui se tient debout.
  for (let i = 0; i < 90; i++) plein(x, ovale(X + s() * L, Y + s() * H, 60 + s() * 130, 22 + s() * 46, (s() - 0.5) * 0.3), i % 2 ? ton(HERBE, 0.075) : ton(HERBE, -0.055))
  for (let i = 0; i < 900; i++) { const a = X + s() * L, b = Y + s() * H; trait(x, `M${a} ${b} q1 -5 -1 -8 M${a + 4} ${b + 1} q1 -4 3 -7`, ton(HERBE, i % 3 ? -0.14 : 0.2), 1.6) }
  for (let i = 0; i < 160; i++) plein(x, ovale(X + s() * L, Y + s() * H, 1.8), ['#fff3d0', '#ffd9a0', '#e8c8f4'][i % 3])
  // La place et les chemins : un seul tapis de terre claire, sans bord droit.
  const taches: [number, number, number][] = []
  for (const k of chemins) { taches.push([px(k), py(k) * 2, 39 + s() * 7]); for (const d of [-1, 1]) if (chemins.includes(k + 2 * COLS) && s() < 0.7) taches.push([px(k) + d * 5, (py(k) + HC / 2) * 2, 34]) }
  const col = (k: number) => k % COLS, bouts: [number, number, number][] = []
  for (const k of chemins) { const r = Math.floor(k / COLS), sens = col(k) === 0 ? [-1, 0] : col(k) === COLS - 1 ? [1, 0] : r < 2 ? [0, -1] : r >= RANGS - 2 ? [0, 1] : null; if (sens) for (let i = 1; i < 14; i++) bouts.push([px(k) + sens[0] * i * 32 + (s() - 0.5) * 12, (py(k) + sens[1] * i * 22) * 2 + (s() - 0.5) * 20, 40 + s() * 10]) }
  const tapis = (g: number, dx = 0, dy = 0) => touffe([...taches, ...bouts].map(([a, b, r]) => [a + dx, b + dy, r + g]))
  x.save(); x.scale(1, 0.5)
  plein(x, tapis(9), ton(HERBE, -0.2)); plein(x, tapis(3), ton(TERRE, -0.3)); plein(x, tapis(0, -1, -5), TERRE); dans(x, tapis(0, -1, -5), () => { for (let i = 0; i < 90; i++) { const [a, b] = taches[Math.floor(s() * taches.length)] ?? [0, 0]; plein(x, ovale(a + (s() - 0.5) * 60, b + (s() - 0.5) * 60, 20 + s() * 22), ton(TERRE, i % 2 ? 0.13 : -0.06)) } })
  x.restore()
  // Des dalles usées, posées en losange comme la grille ; quelques-unes gardent un éclat d'ambre.
  for (const k of chemins) {
    if (s() < 0.2) continue
    for (const [u, v] of [[0, -0.25], [0.25, 0], [0, 0.25], [-0.25, 0]]) {
      if (s() < 0.3) continue
      const a = px(k) + u * LC + (s() - 0.5) * 5, b = py(k) + v * HC + (s() - 0.5) * 3, e = 0.17 + s() * 0.05, w = LC * e, h = HC * e, q = () => (s() - 0.5) * 4
      const d = `M${a + q()} ${b - h} Q${a + w * 0.6} ${b - h * 0.7} ${a + w} ${b + q() * 0.5} Q${a + w * 0.6} ${b + h * 0.7} ${a + q()} ${b + h} Q${a - w * 0.6} ${b + h * 0.7} ${a - w} ${b + q() * 0.5} Q${a - w * 0.6} ${b - h * 0.7} ${a} ${b - h} Z`
      x.save(); x.translate(1, 2.2); plein(x, d, ton(TERRE, -0.3)); x.restore(); plein(x, d, s() < 0.35 ? '#e9d2a4' : s() < 0.5 ? '#d8c2a6' : '#e2c898'); trait(x, `M${a - w * 0.7} ${b - 1} Q${a - w * 0.4} ${b - h * 0.7} ${a} ${b - h * 0.86}`, '#f6e8c4', 1.4)
      if (s() < 0.03) { plein(x, `M${a} ${b - 6} l6 4 l-5 6 l-6 -5 Z`, BRUN); plein(x, `M${a} ${b - 4.4} l4 2.6 l-3.600 4.2 l-4 -3.4 Z`, '#ffbf45') }
    }
  }
  for (let i = 0; i < 160 && taches.length; i++) { const [a, b, r] = taches[Math.floor(s() * taches.length)], w = s() * 6.28, A = a + Math.cos(w) * (r + 4), B = (b + Math.sin(w) * (r + 4)) / 2; if (taches.some(([m, n, z]) => Math.hypot(m - A, n - B * 2) < z - 2)) continue; trait(x, `M${A - 5} ${B + 2} q-1 -6 -4 -9 M${A} ${B + 2} v-11 M${A + 5} ${B + 2} q1 -5 4 -8`, ton(HERBE, i % 2 ? -0.2 : 0.06), 2.4) }
}
