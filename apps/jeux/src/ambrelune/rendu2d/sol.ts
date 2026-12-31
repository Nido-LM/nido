import { CASES, COLS, HAUTEUR, HC, LARGEUR, LC, px, py, RANGS } from '../grille'
import { voisineDe, type Carte, type TypeDecor } from '../monde'
import { des, ovale, ton, type Ctx } from '../rendu/trait'
import { BRUN, dans, plein, touffe, trait } from './pinceau'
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
  const [X, Y, L, H] = BORD, s = des(77 + c.x * 13 + c.y * 5), chemins = [...Array(CASES).keys()].filter((k) => c.chemin[k]), A = AMBIANCES[c.theme], HERBE = A.sol, TERRE = A.terre
  plein(x, `M${X} ${Y} h${L} v${H} h${-L} Z`, HERBE)
  // De grandes nappes douces : moins contrastées que tout ce qui se tient debout.
  for (let i = 0; i < 90; i++) plein(x, ovale(X + s() * L, Y + s() * H, 60 + s() * 130, 22 + s() * 46, (s() - 0.5) * 0.3), i % 2 ? ton(HERBE, 0.075) : ton(HERBE, -0.055))
  for (let i = 0; i < 900 * (A.brin ?? 1); i++) { const a = X + s() * L, b = Y + s() * H; trait(x, `M${a} ${b} q1 -5 -1 -8 M${a + 4} ${b + 1} q1 -4 3 -7`, ton(HERBE, i % 3 ? -0.14 : 0.2), 1.6) }
  for (let i = 0; i < 160; i++) plein(x, ovale(X + s() * L, Y + s() * H, 1.8), A.semis[i % A.semis.length])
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
  if (A.dalle) for (const k of chemins) {
    if (s() < 0.2) continue
    for (const [u, v] of [[0, -0.25], [0.25, 0], [0, 0.25], [-0.25, 0]]) {
      if (s() < 0.3) continue
      const a = px(k) + u * LC + (s() - 0.5) * 5, b = py(k) + v * HC + (s() - 0.5) * 3, e = 0.17 + s() * 0.05, w = LC * e, h = HC * e, q = () => (s() - 0.5) * 4
      const d = `M${a + q()} ${b - h} Q${a + w * 0.6} ${b - h * 0.7} ${a + w} ${b + q() * 0.5} Q${a + w * 0.6} ${b + h * 0.7} ${a + q()} ${b + h} Q${a - w * 0.6} ${b + h * 0.7} ${a - w} ${b + q() * 0.5} Q${a - w * 0.6} ${b - h * 0.7} ${a} ${b - h} Z`
      x.save(); x.translate(1, 2.2); plein(x, d, ton(TERRE, -0.3)); x.restore(); plein(x, d, s() < 0.35 ? '#e9d2a4' : s() < 0.5 ? '#d8c2a6' : '#e2c898'); trait(x, `M${a - w * 0.7} ${b - 1} Q${a - w * 0.4} ${b - h * 0.7} ${a} ${b - h * 0.86}`, '#f6e8c4', 1.4)
      if (s() < 0.03) { plein(x, `M${a} ${b - 6} l6 4 l-5 6 l-6 -5 Z`, BRUN); plein(x, `M${a} ${b - 4.4} l4 2.6 l-3.600 4.2 l-4 -3.4 Z`, '#ffbf45') }
    }
  }
  if (!A.dalle) for (let i = 0; i < chemins.length * 3; i++) { const [a, b, r] = taches[Math.floor(s() * taches.length)], u = a + (s() - 0.5) * r, w = (b + (s() - 0.5) * r) / 2; plein(x, ovale(u, w + 1.4, 3.4 + s() * 3, 2.2), ton(TERRE, -0.26)); plein(x, ovale(u, w, 3 + s() * 3, 2), ton(TERRE, 0.2)) }
  mouiller(x, c, s, TERRE)
  for (let i = 0; i < 160 * (A.brin ?? 1) && taches.length; i++) { const [a, b, r] = taches[Math.floor(s() * taches.length)], w = s() * 6.28, A = a + Math.cos(w) * (r + 4), B = (b + Math.sin(w) * (r + 4)) / 2; if (taches.some(([m, n, z]) => Math.hypot(m - A, n - B * 2) < z - 2)) continue; trait(x, `M${A - 5} ${B + 2} q-1 -6 -4 -9 M${A} ${B + 2} v-11 M${A + 5} ${B + 2} q1 -5 4 -8`, ton(HERBE, i % 2 ? -0.2 : 0.06), 2.4) }
}
/** L'eau : une berge, un fond, puis des nappes plus claires et quelques reflets d'ambre. */
function mouiller(x: Ctx, c: Carte, s: () => number, terre: string) {
  const l = flaques(c), bleu = c.theme === 'mousse' ? '#3f8a96' : c.theme === 'mare' ? '#4a9cb8' : '#3f93c4'
  if (!l.length) return
  const nappe = (g: number, dy = 0) => touffe(l.map(([a, b, r]) => [a, b + dy, r + g]))
  x.save(); x.scale(1, 0.5)
  plein(x, nappe(15), ton(terre, -0.3)); plein(x, nappe(11), ton(terre, 0.14)); plein(x, nappe(1, -5), ton(bleu, -0.42)); plein(x, nappe(-1, 5), bleu)
  dans(x, nappe(-1, 5), () => {
    plein(x, nappe(-14, 12), ton(bleu, 0.1)); plein(x, nappe(-30, 16), ton(bleu, 0.2))
    for (let i = 0; i < l.length * 1.6; i++) { const [a, b] = l[Math.floor(s() * l.length)], u = a + (s() - 0.5) * 60, w = b + (s() - 0.5) * 60, m = 9 + s() * 14; trait(x, `M${u - m} ${w} q${m / 2} -9 ${m} 0 t${m} 0`, i % 9 ? ton(bleu, i % 2 ? 0.42 : -0.16) : '#ffdc8a', 3.2) }
  })
  x.restore()
}
