import { px, py } from '../grille'
import { COULEUR_ELT, SORT, type Elt } from '../sorts'
import type { Etre, Scene } from './scene'
import { ENCRE, forme, halo, ligne, ovale, P, ton, type Ctx } from './trait'

const eltDe = (id: string): Elt | null => { for (const e of SORT[id].effets) if ('e' in e) return e.e; return null }
/** Une couleur par élément ; les sorts sans élément prennent celle de leur icône. */
export const couleurDe = (id: string) => { const e = eltDe(id); return e ? COULEUR_ELT[e] : SORT[id].ico[0] }

function eclats(s: Scene, x: number, y: number, c: string, n = 12, force = 1) {
  const l = Array.from({ length: n }, (_, i) => ({ a: (i / n) * 6.28 + Math.random() * 0.5, v: (24 + Math.random() * 34) * force, r: 2.5 + Math.random() * 4 }))
  s.effet(460, (g, k) => { for (const p of l) { const d = p.v * (1 - (1 - k) ** 3); g.fillStyle = ton(c, 0.3); g.globalAlpha = 1 - k; g.beginPath(); g.arc(x + Math.cos(p.a) * d, y + Math.sin(p.a) * d * 0.7 + k * k * 20, p.r * (1 - k * 0.6), 0, 7); g.fill() } })
}
const PROJ: Record<string, (x: Ctx, t: number, c: string) => void> = {
  fleche: (x, _t, c) => { ligne(x, 'M-22 0 L10 0', ENCRE, 6); ligne(x, 'M-22 0 L10 0', '#e8d0a8', 3); forme(x, P('M9 -6 L22 0 L9 6 Z'), ton(c, 0.4), { t: 1.8 }); forme(x, P('M-24 0 L-32 -6 L-20 -5 L-14 0 L-20 5 L-32 6 Z'), c, { t: 1.6 }) },
  boule: (x, t, c) => { halo(x, 0, 0, 34, ton(c, 0.3), 0.8); forme(x, P('M12 0 C10 11 -6 12 -24 2 C-14 0 -20 -6 -26 -8 C-8 -12 10 -11 12 0 Z'), c, { ombre: 0, t: 2 }); forme(x, ovale(2, 0, 7 + Math.sin(t / 40)), ton(c, 0.65), { ombre: 0, encre: null }) },
  goutte: (x, _t, c) => { x.rotate(1.57); forme(x, P('M0 14 C10 4 11 -8 0 -10 C-11 -8 -10 4 0 14 Z'), c, { clair: 0.5 }) },
  note: (x, t, c) => { for (let i = 0; i < 3; i++) { x.globalAlpha = 1 - i * 0.28; x.strokeStyle = i ? c : ton(c, 0.5); x.lineWidth = 4; x.beginPath(); x.ellipse(-i * 11, 0, 5 + i * 3, 12 + i * 5 + Math.sin(t / 50) * 2, 0, -1.3, 1.3); x.stroke() } },
  caillou: (x, t, c) => { x.rotate(t / 60); forme(x, P('M-10 -4 L-3 -10 L8 -6 L10 4 L2 10 L-8 6 Z'), ton(c, 0.15), { clair: 0.3 }) },
}
const projDe = (id: string) => (/^trait|^ruade|^source|^aube/.test(id) ? 'fleche' : /^tintement|^battant|^echo|^minuit|^ralenti/.test(id) ? 'note' : ['jet', 'racinade', 'eboulis'].includes(id) ? 'caillou' : eltDe(id) === 'eau' ? 'goutte' : 'boule')
export const gesteDe = (id: string, corps: string) => (SORT[id].portee[1] <= 2 && SORT[id].effets.some((e) => e.t === 'degats') ? 'frappe' : corps === 'plumette' && !['oeil', 'esquive'].includes(id) ? 'tir' : 'magie') as 'frappe' | 'tir' | 'magie'

/** Anime un sort du geste jusqu'à l'impact. Rend la main au moment où les dégâts doivent s'afficher. */
export async function lancerSort(s: Scene, de: Etre, id: string, cible: number, zone: number[], crit: boolean, corps: string, attendre: (ms: number) => Promise<void>) {
  const sort = SORT[id], c = couleurDe(id), X = px(cible), Y = py(cible)
  const geste = gesteDe(id, corps), duree = crit ? 560 : 470
  if (cible !== undefined && (X !== de.x || Y !== de.y)) s.tourner(de, X, Y)
  de.coup = { t0: performance.now(), duree, geste }
  if (geste === 'magie') s.effet(duree, (x, k) => { halo(x, de.x, de.y - 46, 40 + 30 * Math.sin(k * 3.14), c, 0.7 * Math.sin(k * 3.14)); x.strokeStyle = ton(c, 0.3); x.globalAlpha = 1 - k; x.lineWidth = 3; x.beginPath(); x.ellipse(de.x, de.y, 14 + k * 30, 7 + k * 15, 0, 0, 7); x.stroke() }, false)
  await attendre(duree * 0.5)
  const effet = sort.effets[0].t
  const loin = Math.hypot(X - de.x, Y - de.y)
  if (loin > 100 && !['saut', 'invoque', 'glyphe', 'soin', 'bouclier', 'bonus', 'echange'].includes(effet)) {
    const cloche = !!sort.sansVue, x0 = de.x + (de.gauche ? -24 : 24), y0 = de.y - 42, d = Math.min(430, 110 + loin * 0.55), p = projDe(id)
    const trace: [number, number][] = []
    s.effet(d, (g, k, t) => {
      const x = x0 + (X - x0) * k, y = y0 + (Y - 30 - y0) * k - (cloche ? Math.sin(k * Math.PI) * 150 : Math.sin(k * Math.PI) * loin * 0.05)
      trace.push([x, y]); if (trace.length > 9) trace.shift()
      g.globalAlpha = 0.5; g.strokeStyle = ton(c, 0.4); g.lineCap = 'round'
      trace.forEach((q, i) => { if (i) { g.lineWidth = i * 0.9; g.beginPath(); g.moveTo(...trace[i - 1]); g.lineTo(...q); g.stroke() } })
      g.globalAlpha = 1
      const dx = X - x0, dy = Y - 30 - y0 - (cloche ? Math.cos(k * Math.PI) * 150 * Math.PI : 0)
      g.translate(x, y); g.rotate(Math.atan2(dy, dx)); if (crit) g.scale(1.35, 1.35); PROJ[p](g, t, c)
    })
    await attendre(d)
  }
  // L'impact dépend de ce que fait le sort.
  if (zone.length > 1) zone.forEach((k, i) => s.effet(420, (g, q) => { g.globalAlpha = (1 - q) * 0.75; g.fillStyle = ton(c, 0.25); g.beginPath(); g.moveTo(px(k), py(k) - 19); g.lineTo(px(k) + 38, py(k)); g.lineTo(px(k), py(k) + 19); g.lineTo(px(k) - 38, py(k)); g.fill() }, false, i * 14))
  if (effet === 'soin' || (effet === 'bonus' && sort.effets[0].t === 'bonus' && sort.effets[0].v > 0)) {
    for (const k of zone.length > 1 ? [cible] : zone) for (let i = 0; i < 9; i++) { const a = px(k) - 26 + Math.random() * 52; s.effet(760, (g, q) => { g.globalAlpha = 1 - q; ligne(g, `M${a - 4} ${py(k) - q * 70} L${a + 4} ${py(k) - q * 70} M${a} ${py(k) - 4 - q * 70} L${a} ${py(k) + 4 - q * 70}`, effet === 'soin' ? '#8df0a0' : '#ffe08a', 3.4) }, true, i * 45) }
  } else if (effet === 'bouclier') s.effet(620, (g, q) => { halo(g, X, Y - 40, 60, '#9fd8ff', 0.7 * (1 - q)); g.globalAlpha = 1 - q; g.strokeStyle = '#d8f0ff'; g.lineWidth = 4; g.beginPath(); g.ellipse(X, Y - 40, 34 + q * 8, 50 + q * 6, 0, 0, 7); g.stroke() })
  else if (['saut', 'echange'].includes(effet)) for (const [a, b] of [[de.x, de.y], [X, Y]]) s.effet(480, (g, q) => { g.globalAlpha = 1 - q; for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#fff3cf' : ton(c, 0.4); g.beginPath(); g.arc(a + Math.cos(i * 1.05) * (8 + q * 34), b - 12 + Math.sin(i * 1.05) * (5 + q * 16), 12 * (1 - q * 0.6), 0, 7); g.fill() } })
  else {
    const gros = crit || zone.length > 3 || sort.pa >= 5
    if (sort.id !== 'bourgeon') s.effet(gros ? 460 : 330, (g, q) => { const r = (gros ? 74 : 46) * (0.35 + q * 0.65); halo(g, X, Y - 26, r * 1.3, ton(c, 0.35), 0.9 * (1 - q)); g.globalAlpha = 1 - q; g.strokeStyle = '#fff8e0'; g.lineWidth = 5 * (1 - q) + 1; g.beginPath(); g.ellipse(X, Y - 26, r, r * 0.8, 0, 0, 7); g.stroke(); g.translate(X, Y - 26); g.rotate(q); for (let i = 0; i < 6; i++) { g.rotate(1.047); g.beginPath(); g.moveTo(r * 0.4, 0); g.lineTo(r * 1.05, 0); g.stroke() } })
    if (['seisme', 'avalanche', 'boulet', 'eboulis', 'pelle'].includes(id)) zone.forEach((k, i) => { eclats(s, px(k), py(k) - 6, '#b98a5a', 6); s.effet(520, (g, q) => { g.translate(px(k), py(k) + 6); g.globalAlpha = 1 - q; const h = Math.sin(q * 3.14) * 34; forme(g, P(`M-20 0 L-10 ${-h} L0 -4 L9 ${-h * 0.8} L20 0 Z`), '#c79a62') }, true, i * 22) })
    eclats(s, X, Y - 26, c, gros ? 18 : 10, gros ? 1.4 : 1)
    if (gros) s.secouer(crit ? 9 : 6)
  }
  if (crit) s.texte(de.x, de.y - 112, 'Critique !', '#ffcf5e', 22)
}
export function disparaitre(s: Scene, e: Etre) {
  eclats(s, e.x, e.y - 30, '#ffcf5e', 16, 1.2)
  s.effet(560, (g, q) => { g.globalAlpha = 1 - q; halo(g, e.x, e.y - 30 - q * 40, 40, '#ffcf5e', 0.8 * (1 - q)) })
}
