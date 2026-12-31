import * as T from 'three'
import { boite, boule, cone, decoupe, Forge, galet, halo3, hasard, lueur, rouleau, tournee, tube } from './forge'

const BOIS = '#7d5233', BOISC = '#a8774a', PIERRE = '#a89a9c'
export const VITRE = lueur('#ffb14a', 1.35)
/** Maison à colombages : soubassement de pierres, planches, tuiles posées une à une, cheminée qui penche. L'entrée regarde +z. */
export function maison(G: T.Group, teinte = '#3f6f78', g = 3) {
  const f = new Forge(g), r = f.r, W = 3.5, D = 2.5, H = 1.75, v = new T.Group()
  for (let c = 0; c < 2; c++) for (const [L, F] of [[W, 0], [D, 1]] as const) for (const s of [-1, 1]) for (let i = 0, x = -L / 2; x < L / 2 - 0.05; i++) {
    const w = Math.min(0.24 + r() * 0.24, L / 2 - x); f.pose(boite(w - 0.02, 0.215, 0.17, 0.045), PIERRE, F ? { p: [s * (W / 2 + 0.02), 0.11 + c * 0.22, x + w / 2], r: [0, 1.571, 0] } : { p: [x + w / 2, 0.11 + c * 0.22, s * (D / 2 + 0.02)] }, { varie: 0.09, bosse: 0.03 }); x += w; void i
  }
  const MUR = '#e3c79a'
  f.pose(boite(W - 0.08, H, D - 0.08), MUR, { p: [0, 0.44 + H / 2, 0] }, { bas: 0.35, haut: 0.12 })
  // Colombages : poteaux, traverses, écharpes, légèrement de travers
  const poutre = (x: number, y: number, z: number, l: number, a: number, cote: 0 | 1, e = 0.13) => f.pose(boite(e, l, 0.08, 0.018), BOIS, cote ? { p: [x, y, z], r: [a, 1.571, 0] } : { p: [x, y, z], r: [0, 0, a] }, { varie: 0.07, bosse: 0.015 })
  for (const x of [-W / 2 + 0.06, -0.62, 0.5, W / 2 - 0.06]) poutre(x, 0.44 + H / 2, D / 2 - 0.01, H, (r() - 0.5) * 0.02, 0, 0.15)
  for (const z of [-D / 2 + 0.06, 0, D / 2 - 0.06]) poutre(W / 2 - 0.01, 0.44 + H / 2, z, H, 0, 1, 0.15)
  for (const y of [0.5, 1.36, 2.17]) { f.pose(boite(W + 0.06, 0.13, 0.1, 0.02), BOIS, { p: [0, y, D / 2 - 0.005] }); f.pose(boite(0.1, 0.13, D + 0.06, 0.02), BOIS, { p: [W / 2 - 0.005, y, 0] }) }
  poutre(-1.16, 1.76, D / 2, 0.95, 0.75, 0, 0.1); poutre(1.12, 0.93, D / 2, 1.05, -0.8, 0, 0.1); poutre(W / 2, 1.76, -0.6, 1.0, 0.78, 1, 0.1); poutre(W / 2, 0.93, 0.6, 1.0, -0.78, 1, 0.1)
  // Pignons
  for (const s of [-1, 1]) f.pose(decoupe((q) => { q.moveTo(-D / 2, 0); q.lineTo(D / 2, 0); q.lineTo(0, 1.6); q.closePath() }, 0.08), MUR, { p: [s * (W / 2 - 0.06) - 0.04, 2.19, 0], r: [0, 1.571, 0] }, { bas: 0.1 })
  poutre(W / 2 + 0.03, 2.9, 0, 1.35, 0, 1, 0.13); for (const s of [-1, 1]) poutre(W / 2 + 0.03, 2.5, s * 0.42, 0.75, s * 0.7, 1, 0.09)
  // Porte cintrée, marche, auvent
  f.pose(boite(0.98, 1.36, 0.08, 0.02), '#5d3a28', { p: [-0.06, 0.8, D / 2 + 0.03] }); for (let i = 0; i < 5; i++) f.pose(boite(0.15, 1.16, 0.06, 0.012), '#8f4a30', { p: [-0.38 + i * 0.16, 0.76, D / 2 + 0.07] }, { varie: 0.08 })
  for (const y of [0.5, 1.05]) f.pose(boite(0.72, 0.05, 0.03), '#4a4552', { p: [-0.06, y, D / 2 + 0.11] }); f.pose(new T.TorusGeometry(0.05, 0.012, 6, 12), '#d9a04a', { p: [0.18, 0.78, D / 2 + 0.12] })
  f.pose(boite(1.25, 0.14, 0.5, 0.04), PIERRE, { p: [-0.06, 0.07, D / 2 + 0.32] }, { bosse: 0.02 })
  for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) f.pose(boite(0.21, 0.04, 0.32, 0.012), teinte, { p: [-0.61 + i * 0.22 + (j % 2) * 0.05, 1.62 - j * 0.115, D / 2 + 0.16 + j * 0.24], r: [0.42, 0, (r() - 0.5) * 0.05] }, { varie: 0.09 })
  for (const s of [-1, 1]) f.pose(boite(0.07, 0.5, 0.07), BOIS, { p: [-0.06 + s * 0.56, 1.4, D / 2 + 0.22], r: [0.7, 0, 0] })
  // Fenêtres et jardinières fleuries
  const vitre = (p: [number, number, number], q: 0 | 1, l = 0.6) => {
    const o = { p, r: [0, q ? 1.571 : 0, 0] as [number, number, number] }
    f.dans(o, () => {
      for (const s of [-1, 1]) { f.pose(boite(0.07, 0.62, 0.09, 0.015), BOISC, { p: [s * l / 2, 0, 0] }); f.pose(boite(0.24, 0.6, 0.045, 0.015), teinte, { p: [s * (l / 2 + 0.18), 0, 0.03], r: [0, -s * 0.35, 0] }, { varie: 0.06 }) }
      for (const y of [-0.3, 0, 0.3]) f.pose(boite(l + 0.08, y ? 0.07 : 0.035, 0.09, 0.012), BOISC, { p: [0, y, 0] }); f.pose(boite(0.035, 0.6, 0.08), BOISC)
      f.pose(boite(l + 0.16, 0.15, 0.19, 0.02), BOIS, { p: [0, -0.42, 0.11] })
      for (let i = 0; i < 15; i++) f.pose(galet(0.05 + r() * 0.025, 0), i % 3 ? '#5b8a3a' : ['#e0567a', '#f2b23c', '#f5ead8'][i % 9 / 3], { p: [-l / 2 + r() * l, -0.33 + r() * 0.09, 0.09 + r() * 0.12] }, { facettes: true })
    })
    const m = new T.Mesh(new T.PlaneGeometry(l, 0.6), VITRE); m.position.set(...p); m.rotation.y = q ? 1.571 : 0; m.translateZ(-0.01); v.add(m)
    const h = halo3('#ff9a3a', 1.7, 0.28); h.position.set(...p); h.translateZ(0.2); v.add(h)
  }
  vitre([-1.17, 1.02, D / 2 + 0.02], 0, 0.52); vitre([1.1, 1.72, D / 2 + 0.02], 0, 0.56); vitre([W / 2 + 0.02, 1.02, -0.55], 1, 0.56); vitre([W / 2 + 0.02, 1.76, 0.58], 1, 0.5)
  // Toit : rangs de tuiles sur une charpente qui creuse un peu
  const pente = Math.atan2(1.72, D / 2 + 0.36), long = Math.hypot(1.72, D / 2 + 0.36)
  for (const s of [-1, 1]) {
    f.pose(boite(W + 0.5, 0.07, long), BOIS, { p: [0, 2.0 + 0.92, s * (D / 2 + 0.36) / 2], r: [s * pente, 0, 0] })
    for (let j = 0; j < 10; j++) for (let i = 0; i < 15; i++) {
      const k = j / 10, x = -W / 2 - 0.27 + i * 0.283 + (j % 2) * 0.1, creux = Math.sin((x / W + 0.5) * 3.14) * 0.06
      if (x > W / 2 + 0.36) continue
      f.pose(boite(0.268, 0.05, 0.29, 0.016), teinte, { p: [x, 2.19 + k * 1.75 - creux, s * (D / 2 + 0.33 - k * (D / 2 + 0.36))], r: [s * (pente - 0.1), (r() - 0.5) * 0.06, (r() - 0.5) * 0.05] }, { varie: 0.085, bas: 0.12 })
    }
  }
  for (let i = 0; i < 12; i++) f.pose(rouleau(0.1, 0.11, 0.36, 7), teinte, { p: [-W / 2 - 0.15 + i * 0.35, 3.9 - Math.sin(i / 11 * 3.14) * 0.06, 0], r: [0, 0, 1.571 + 0.06] }, { varie: 0.08 })
  for (const s of [-1, 1]) f.pose(boite(0.09, 0.16, long + 0.1, 0.02), BOISC, { p: [W / 2 + 0.28, 2.9, s * (D / 2 + 0.36) / 2], r: [s * pente, 0, 0] })
  // Mousse sur le toit, cheminée
  for (let i = 0; i < 24; i++) { const k = r() * 0.85; f.pose(galet(0.09 + r() * 0.08, 1), '#6f8f3f', { p: [-W / 2 + r() * W, 2.27 + k * 1.72, D / 2 + 0.33 - k * (D / 2 + 0.36)], s: [1.5, 0.4, 1] }, { bosse: 0.04 }) }
  f.dans({ p: [-1.0, 3.1, -0.42], r: [0, 0, 0.05] }, () => { for (let j = 0; j < 6; j++) for (let i = 0; i < 4; i++) f.pose(boite(0.3, 0.17, 0.2, 0.03), '#9c8484', { p: [i % 2 ? (i - 2) * 0.15 : 0, j * 0.18, i % 2 ? 0 : (i - 1) * 0.15], r: [0, i % 2 ? 1.571 : 0, 0] }, { varie: 0.1, bosse: 0.02 }); f.pose(boite(0.6, 0.09, 0.6, 0.03), PIERRE, { p: [0, 1.08, 0] }); f.pose(rouleau(0.12, 0.14, 0.24, 8), '#b0603a', { p: [0, 1.22, 0] }) })
  G.add(v)
  return f
}
/** Une feuille couchée sur la surface d'une touffe, tournée au hasard. */
const couchee = (x: number, y: number, z: number, a: number): [number, number, number] => { const e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(x, y + 0.25, z).normalize()).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), a))); return [e.x + 0.25, e.y, e.z] }
/** Grand arbre : tronc noueux, racines, feuillage en touffes de feuilles. */
export function arbre(f: Forge, x: number, y: number, z: number, h = 2.3, c = '#7d9a3a', n = 11) {
  const r = f.r
  f.dans({ p: [x, y, z], r: [0, r() * 6, 0] }, () => {
    f.pose(tube([[0, -0.1, 0], [0.08, h * 0.35, 0.03], [-0.05, h * 0.7, 0], [0.04, h, 0.04]], (k) => 0.24 * (1 - k * 0.6) + (k < 0.12 ? 0.14 : 0), 9), '#6a4533', {}, { bosse: 0.05, bas: 0.4 })
    for (let i = 0; i < 5; i++) { const a = i * 1.26 + r(); f.pose(tube([[Math.cos(a) * 0.12, 0.26, Math.sin(a) * 0.12], [Math.cos(a) * 0.34, 0.07, Math.sin(a) * 0.34], [Math.cos(a) * 0.6, -0.08, Math.sin(a) * 0.6]], (k) => 0.1 * (1 - k * 0.7), 6), '#5e3c2d') }
    for (let i = 0; i < 4; i++) { const a = i * 1.6 + 0.5; f.pose(tube([[0, h * 0.62, 0], [Math.cos(a) * 0.4, h * 0.85, Math.sin(a) * 0.4], [Math.cos(a) * 0.75, h * 1.02, Math.sin(a) * 0.75]], (k) => 0.085 * (1 - k * 0.6), 6), '#6a4533') }
    const touffes: [number, number, number, number][] = [[0, h * 1.32, 0, 0.85]]
    for (let i = 0; i < n; i++) { const a = i * 2.4, q = 0.5 + r() * 0.55; touffes.push([Math.cos(a) * q, h * (0.98 + r() * 0.5), Math.sin(a) * q, 0.42 + r() * 0.26]) }
    const col = new T.Color(c)
    for (const [a, b, d, R] of touffes) {
      const k = (b / h - 0.95) / 0.6
      f.pose(galet(R * 0.86, 2), col.clone().lerp(new T.Color('#2f5a3a'), 0.5), { p: [a, b, d], s: [1, 0.82, 1] }, { bosse: 0.12, bas: 0.5 })
      const N = Math.round(330 * R)
      for (let i = 0; i < N; i++) { // les feuilles, posées en écailles
        const u = r() * 2 - 0.75, w = r() * 6.28, s = Math.sqrt(Math.max(0, 1 - Math.min(1, u * u))), nx = Math.cos(w) * s, ny = Math.min(1, u), nz = Math.sin(w) * s
        f.pose(new T.OctahedronGeometry(0.078, 0), col.clone().lerp(new T.Color('#f3c052'), Math.max(0, ny * 0.2 + k * 0.1 + r() * 0.1)), { p: [a + nx * R, b + ny * R * 0.82, d + nz * R], r: couchee(nx, ny, nz, r() * 6.28), s: [0.9, 0.4, 1.4] }, { varie: 0.05, bas: 0.1 })
      }
    }
  })
}
export function rocher(f: Forge, x: number, y: number, z: number, s = 0.4, c = '#9a8d94') { f.pose(galet(s, 1), c, { p: [x, y, z], r: [f.r() * 3, f.r() * 3, 0], s: [1.15, 0.8, 1] }, { bosse: s * 0.35, facettes: true, bas: 0.35, haut: 0.15 }) }
export function buisson(f: Forge, x: number, y: number, z: number, s = 0.4, c = '#6f8f3a', fleur?: string) {
  const r = f.r, col = new T.Color(c)
  f.pose(galet(s * 0.85, 1), col.clone().lerp(new T.Color('#2f5a3a'), 0.5), { p: [x, y + s * 0.45, z], s: [1.2, 0.8, 1.1] }, { bosse: 0.08, bas: 0.5 })
  for (let i = 0; i < 420 * s; i++) { const w = r() * 6.28, u = r(), q = Math.sqrt(1 - u * u); f.pose(new T.OctahedronGeometry(0.055, 0), fleur && r() < 0.2 ? fleur : col.clone().lerp(new T.Color('#f3c052'), u * 0.2), { p: [x + Math.cos(w) * q * s, y + s * 0.42 + u * s * 0.7, z + Math.sin(w) * q * s * 0.95], r: couchee(Math.cos(w) * q, u, Math.sin(w) * q, r() * 6.28), s: [0.9, 0.4, 1.3] }, { facettes: true }) }
}
/** Lampadaire de fer, lanterne d'ambre. */
export function lampadaire(f: Forge, G: T.Group, x: number, y: number, z: number, lumiere = true) {
  f.dans({ p: [x, y, z] }, () => {
    f.pose(boite(0.3, 0.16, 0.3, 0.03), PIERRE, { p: [0, 0.08, 0] }); f.pose(tournee([[0.07, 0.1], [0.05, 0.3], [0.03, 0.4], [0.03, 1.75], [0.045, 1.8]], 8), '#4d4252')
    f.pose(tube([[0, 1.72, 0], [0.05, 2.02, 0.05], [0.24, 2.08, 0.24], [0.3, 1.93, 0.3]], () => 0.022, 6), '#4d4252'); f.pose(new T.TorusGeometry(0.08, 0.014, 6, 14, 5), '#4d4252', { p: [0.1, 1.85, 0.1], r: [0, -0.78, 0] })
    f.pose(cone(0.16, 0.12, 6, 0.03), '#c98a45', { p: [0.3, 1.87, 0.3] }); f.pose(rouleau(0.12, 0.1, 0.03, 6), '#c98a45', { p: [0.3, 1.55, 0.3] }); for (let i = 0; i < 6; i++) f.pose(boite(0.016, 0.27, 0.016), '#4d4252', { p: [0.3 + Math.cos(i * 1.047) * 0.108, 1.69, 0.3 + Math.sin(i * 1.047) * 0.108] })
  })
  const m = new T.Mesh(rouleau(0.088, 0.08, 0.24, 6), lueur('#ffb03a', 1.9)); m.position.set(x + 0.3, y + 1.69, z + 0.3)
  const h = halo3('#ff9f3a', 2.6, 0.62); h.position.copy(m.position); G.add(m, h)
  if (lumiere) { const l = new T.PointLight('#ff9a3c', 5, 4.5, 1.7); l.position.copy(m.position); G.add(l) }
}
export function cristaux(f: Forge, G: T.Group, x: number, y: number, z: number, s = 1, g = 1) {
  const r = hasard(g), m = lueur('#ffa02e', 1.25)
  rocher(f, x, y + 0.04, z, 0.3 * s)
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + r(), h = (0.35 + r() * 0.5) * s, c = new T.Mesh(new T.CylinderGeometry(0.0, 0.075 * s, h, 5, 1), m); c.position.set(x + Math.cos(a) * 0.13 * s, y + h * 0.42, z + Math.sin(a) * 0.13 * s); c.rotation.set(Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45); G.add(c) }
  const h = halo3('#ff9a30', 2.1 * s, 0.6); h.position.set(x, y + 0.35 * s, z); G.add(h)
}
export function tonneau(f: Forge, x: number, y: number, z: number, s = 1) { f.dans({ p: [x, y, z], s }, () => { for (let i = 0; i < 12; i++) { const a = i * 0.5236; f.pose(tube([[Math.cos(a) * 0.19, 0, Math.sin(a) * 0.19], [Math.cos(a) * 0.245, 0.3, Math.sin(a) * 0.245], [Math.cos(a) * 0.19, 0.6, Math.sin(a) * 0.19]], () => 0.062, 5, 6), BOISC, {}, { varie: 0.09 }) } for (const [q, R] of [[0.12, 0.275], [0.48, 0.275]]) f.pose(new T.TorusGeometry(R, 0.022, 5, 20), '#5a5262', { p: [0, q, 0], r: [1.571, 0, 0] }); f.pose(rouleau(0.2, 0.2, 0.03, 14), BOIS, { p: [0, 0.57, 0] }) }) }
export function caisse(f: Forge, x: number, y: number, z: number, s = 0.5, a = 0.2) { f.dans({ p: [x, y + s / 2, z], r: [0, a, 0], s }, () => { for (let i = 0; i < 4; i++) { const q = -0.36 + i * 0.24; f.pose(boite(0.22, 0.98, 0.05), BOISC, { p: [q, 0, 0.47] }, { varie: 0.09 }); f.pose(boite(0.05, 0.98, 0.22), BOISC, { p: [0.47, 0, q] }, { varie: 0.09 }); f.pose(boite(0.22, 0.05, 0.98), BOISC, { p: [q, 0.47, 0] }, { varie: 0.09 }) } for (const q of [-0.44, 0.44]) { f.pose(boite(1.04, 0.12, 0.09), BOIS, { p: [0, q, 0.49] }); f.pose(boite(0.09, 0.12, 1.04), BOIS, { p: [0.49, q, 0] }) } f.pose(boite(0.1, 1.15, 0.06), BOIS, { p: [0, 0, 0.5], r: [0, 0, 0.75] }) }) }
export { boule }
