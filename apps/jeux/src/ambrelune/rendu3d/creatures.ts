import * as T from 'three'
import { boite, boule, cone, decoupe, galet, rouleau, tournee, tube, type Forge } from './forge'
import { cle, membre, phase, type Os, type Patron, type Pose3D } from './pantin'

/** Les créatures du Val-Berceau. Chacune : un corps, des pattes p0…, des bras a0…, des ailes w0…, une tête. */
const net = { bas: 0, haut: 0, varie: 0, fin: true }, AMBRE = '#ff9d2e', TAU = Math.PI * 2
function oeil(f: Forge, x: number, y: number, z: number, r: number, iris = '#2a1018', blanc = '#fff4dc') {
  f.pose(boule(r, 10), blanc, { p: [x, y, z], s: [0.95, 1.05, 0.6] }, net); f.pose(boule(r * 0.58, 8), iris, { p: [x, y - r * 0.05, z + r * 0.42], s: [0.9, 1.2, 0.45] }, net); f.pose(boule(r * 0.2, 5), '#fff', { p: [x + r * 0.25, y + r * 0.3, z + r * 0.68] }, net)
}
const sourcil = (f: Forge, x: number, y: number, z: number, w: number, c: string, a: number) => f.pose(boite(w, w * 0.28, w * 0.4, w * 0.1), c, { p: [x, y, z], r: [0.2, 0, a] })
const vers = (x: number, y: number, z: number): [number, number, number] => { const e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(x, y, z).normalize())); return [e.x, e.y, e.z] }
/** Pelage : des mèches couchées sur une boule. */
function poils(f: Forge, R: number, n: number, cs: string[], l: number, o: { y?: number; s?: [number, number, number]; couche?: number; garde?: (x: number, y: number, z: number) => boolean } = {}) {
  const s = o.s ?? [1, 1, 1]
  for (let i = 0; i < n; i++) { const y = 1 - ((i + 0.5) / n) * 2, a = i * 2.39996, q = Math.sqrt(1 - y * y), x = Math.cos(a) * q, z = Math.sin(a) * q; if (o.garde && !o.garde(x, y, z)) continue; f.pose(cone(l * 0.32, l, 4), cs[i % cs.length], { p: [x * R * s[0], (o.y ?? 0) + y * R * s[1], z * R * s[2]], r: vers(x, y - (o.couche ?? 0.7), z) }, { bas: 0.25, haut: 0.12 }) }
}
type Plan = (os: Os, r: T.Group) => { vol?: number; saute?: boolean; tourne?: boolean; lent?: number }
const patte = (corps: T.Object3D, os: Os, i: number, x: number, y: number, z: number, h: number, e: number, c: string, pied: string, l = 1.5) => membre(corps, `p${i}`, os, [x, y, z], (f) => { f.pose(tube([[0, 0.03, 0], [0, -h * 0.55, 0.012], [0, -h, 0]], (k) => e * (1 - k * 0.3), 7), c); f.pose(boule(e * 1.15, 8), pied, { p: [0, -h, e * 0.5], s: [1, 0.62, l] }) })

const BETES: Record<string, Plan> = {
  /** L'Épouvantail : un sac de grain planté sur un piquet, une cible peinte sur le ventre, une marmite en guise de casque. */
  mannequin(os, r) {
    membre(r, 'pied', os, [0, 0, 0], (f) => { f.pose(rouleau(0.05, 0.065, 0.6, 8), '#8a5a38', { p: [0, 0.3, 0] }); for (const a of [0, 1.571]) f.pose(boite(0.62, 0.08, 0.1, 0.02), '#7a4c30', { p: [0, 0.05, 0], r: [0, a + 0.785, 0] }) })
    const c = membre(r, 'corps', os, [0, 0.78, 0], (f) => {
      f.pose(tournee([[0.02, -0.34], [0.2, -0.32], [0.29, -0.12], [0.27, 0.12], [0.17, 0.3], [0.06, 0.35]], 16), '#d9b676', {}, { bosse: 0.02 }); f.pose(new T.TorusGeometry(0.285, 0.022, 6, 22), '#8a5a38', { p: [0, -0.1, 0], r: [1.571, 0, 0] })
      for (const [q, col] of [[0.17, '#d9452f'], [0.115, '#fff0cc'], [0.055, '#d9452f']] as const) f.pose(rouleau(q, q, 0.03, 18), col, { p: [0, 0.0, 0.265 + (0.18 - q) * 0.14], r: [1.571, 0, 0] }, net)
      f.pose(rouleau(0.035, 0.035, 1.05, 7), '#8a5a38', { p: [0, 0.2, 0], r: [0, 0, 1.571] })
      for (const s of [-1, 1]) { f.pose(boule(0.1, 9), '#d9b676', { p: [s * 0.5, 0.2, 0], s: [1.1, 0.9, 0.9] }); for (let i = 0; i < 5; i++) f.pose(cone(0.02, 0.17, 4), '#f0cf6a', { p: [s * 0.63, 0.2 + (i - 2) * 0.03, (i % 2) * 0.04 - 0.02], r: [0, 0, -s * (1.571 + (i - 2) * 0.25)] }) }
    })
    membre(c, 'tete', os, [0, 0.5, 0], (f) => {
      f.pose(boule(0.2, 14), '#ecd29a', { s: [1, 0.95, 0.95] }, { bosse: 0.015 }); for (const s of [-1, 1]) for (const a of [0.785, -0.785]) f.pose(boite(0.09, 0.02, 0.02, 0.004), '#4a2a20', { p: [s * 0.075, 0.0, 0.185], r: [0, 0, a] }, net)
      f.pose(tube([[-0.09, -0.09, 0.17], [-0.03, -0.075, 0.19], [0.03, -0.095, 0.19], [0.09, -0.08, 0.17]], () => 0.01, 5), '#4a2a20'); f.pose(tournee([[0.215, 0.05], [0.23, 0.07], [0.225, 0.2], [0.15, 0.27], [0.01, 0.28]], 16), '#7a8698', { r: [0, 0, 0.1] }); f.pose(rouleau(0.022, 0.022, 0.24, 6), '#5a6478', { p: [0.32, 0.12, 0], r: [0, 0, 1.45] })
    })
    return { lent: 0.6 }
  },
  /** Toupin : une touffe rousse montée sur un pied de toupie, sanglée de cuir. */
  toupin(os, r) {
    const c = membre(r, 'corps', os, [0, 0.52, 0], (f) => {
      f.pose(boule(0.3, 16), '#c9703f', { s: [1, 0.9, 1] }, { bas: 0.4 }); poils(f, 0.29, 130, ['#e08a4e', '#cf7440', '#f0a668'], 0.17, { s: [1, 0.9, 1], garde: (x, y, z) => !(z > 0.72 && Math.abs(x) < 0.55 && y < 0.55 && y > -0.35) && y > -0.6 })
      f.pose(boule(0.2, 14), '#f7dcb4', { p: [0, 0.02, 0.15], s: [1.05, 0.92, 0.85] }); f.pose(new T.TorusGeometry(0.29, 0.03, 6, 22), '#7a4a30', { p: [0, -0.13, 0], r: [1.571, 0, 0] }); f.pose(boite(0.09, 0.08, 0.03, 0.01), '#e0a040', { p: [0, -0.13, 0.31] })
      f.pose(tournee([[0.012, -0.44], [0.04, -0.4], [0.06, -0.33], [0.2, -0.22], [0.25, -0.16]], 14), '#a8653a'); f.pose(new T.TorusGeometry(0.13, 0.014, 5, 16), '#f0c060', { p: [0, -0.28, 0], r: [1.571, 0, 0] })
      for (const s of [-1, 1]) { oeil(f, s * 0.085, 0.06, 0.3, 0.05); sourcil(f, s * 0.09, 0.135, 0.31, 0.09, '#8a4522', s * 0.35); f.pose(tube([[s * 0.13, 0.2, 0], [s * 0.22, 0.38, -0.02], [s * 0.36, 0.36, -0.03]], (k) => 0.055 * (1 - k * 0.75), 6), '#cf7440') }
      f.pose(boule(0.026, 8), '#5a2c20', { p: [0, 0.0, 0.325] }); f.pose(cone(0.02, 0.06, 5), '#fff6e0', { p: [0.045, -0.075, 0.31], r: [3.14, 0, 0] })
    })
    for (const s of [-1, 1]) membre(c, `a${s < 0 ? 0 : 1}`, os, [s * 0.28, 0, 0.05], (f) => { f.pose(tube([[0, 0, 0], [s * 0.1, -0.05, 0.05], [s * 0.15, -0.02, 0.12]], () => 0.036, 6), '#cf7440'); f.pose(boule(0.05, 7), '#f0a668', { p: [s * 0.16, -0.01, 0.14] }) })
    return { tourne: true }
  },
  /** Pollinette : une corolle inquiète sur deux échasses vertes. */
  pollinette(os, r) {
    const c = membre(r, 'corps', os, [0, 0.62, 0], (f) => { f.pose(tube([[0, -0.2, 0], [0.02, 0, 0], [0, 0.2, 0.02]], (k) => 0.09 - k * 0.045, 8), '#6f9f45'); for (let i = 0; i < 5; i++) f.pose(new T.OctahedronGeometry(0.12, 0), i % 2 ? '#5f8f3a' : '#86b352', { p: [Math.sin(i * 1.257) * 0.09, -0.14, Math.cos(i * 1.257) * 0.09], r: [0.7 * Math.cos(i * 1.257), i * 1.257, -0.7 * Math.sin(i * 1.257)], s: [0.55, 1.2, 0.25] }) })
    membre(c, 'tete', os, [0, 0.26, 0.02], (f) => {
      for (let j = 0; j < 2; j++) for (let i = 0; i < 9; i++) { const w = ((i + j * 0.5) / 9) * TAU; f.pose(decoupe((s) => { s.moveTo(0, 0); s.bezierCurveTo(0.12, 0.1, 0.11, 0.27, 0, 0.32); s.bezierCurveTo(-0.11, 0.27, -0.12, 0.1, 0, 0) }, 0.018, 0.006), j ? '#f7a6c0' : '#e8648c', { p: [0, 0, -0.02 - j * 0.03], r: [0.3 + j * 0.1, 0, w] }, { bas: 0.1 }) }
      f.pose(boule(0.155, 16), '#f6c944', { p: [0, 0, 0.02], s: [1, 1, 0.7] }); for (let i = 0; i < 26; i++) { const w = i * 2.4, u = Math.sqrt(i / 26) * 0.14; if (Math.cos(w) * u < 0.07) f.pose(boule(0.014, 5), '#e09a28', { p: [Math.sin(w) * u, Math.cos(w) * u, 0.125 - u * 0.28] }) }
      for (const s of [-1, 1]) { oeil(f, s * 0.058, 0.03, 0.12, 0.036, '#4a2050'); f.pose(boule(0.02, 6), '#f08a60', { p: [s * 0.1, -0.03, 0.105], s: [1, 0.6, 0.4] }, net) } f.pose(boule(0.02, 7), '#7a3a20', { p: [0, -0.05, 0.13], s: [1.2, 0.8, 0.5] }, net)
    })
    for (const s of [-1, 1]) { patte(c, os, s < 0 ? 0 : 1, s * 0.07, -0.2, 0, 0.38, 0.026, '#7aa84c', '#d9567e', 1.7); membre(c, `a${s < 0 ? 0 : 1}`, os, [s * 0.05, 0.05, 0], (f) => f.pose(new T.OctahedronGeometry(0.16, 0), '#86b352', { p: [s * 0.15, 0.03, 0.02], r: [0, 0, s * -1.2], s: [0.42, 1.1, 0.16] })) }
    return {}
  },
  /** Gerbeux : le porc-épic des moissons. */
  epilou(os, r) {
    const POIL = '#6e4631', V = '#c79a6a'
    const c = membre(r, 'corps', os, [0, 0.42, 0], (f) => {
      f.pose(boule(0.34, 18), POIL, { s: [0.92, 0.86, 1.22] }, { bas: 0.35 }); f.pose(boule(0.29, 14), V, { p: [0, -0.075, 0.06], s: [0.88, 0.82, 1.18] })
      for (let i = 0; i < 120; i++) {
        const y = (i + 0.5) / 120, a = i * 2.39996, s = Math.sqrt(1 - y * y), nx = Math.cos(a) * s, nz = Math.sin(a) * s
        if (nz > 0.62 || (y < 0.08 && nz > 0.2)) continue
        const l = 0.3 + y * 0.22 + f.r() * 0.12 - Math.max(0, nz) * 0.22
        f.dans({ p: [nx * 0.29, y * 0.27, nz * 0.38], r: vers(nx * 0.9, y * 0.9 + 0.12, nz - 0.62) }, () => { f.pose(cone(0.018, l, 4, 0.008), '#c98f2e', { p: [0, l / 2, 0] }, { bas: 0.5 }); for (let j = 0; j < 3; j++) f.pose(cone(0.032 - j * 0.006, 0.09, 4), j % 2 ? '#f0c25a' : '#e0a93c', { p: [0, l - 0.02 + j * 0.052, 0] }, { bas: 0.3, haut: 0.35 }) })
      }
      for (const [x, y, z, s, a] of [[0.1, 0.42, -0.08, 1, 0.4], [-0.12, 0.4, -0.2, 0.8, -0.5], [0.02, 0.39, -0.34, 1.1, 0.1]]) f.pose(new T.ConeGeometry(0.05 * s, 0.34 * s, 5), AMBRE, { p: [x, y, z], r: [-0.7, 0, -a] }, { luit: 1.4 })
    })
    membre(c, 'tete', os, [0, 0, 0.33], (f) => {
      f.pose(boule(0.2, 16), POIL, { p: [0, 0.02, 0.03], s: [1, 0.95, 1] }); f.pose(tube([[0, 0, 0.1], [0, -0.03, 0.24], [0, -0.02, 0.36]], (k) => 0.135 * (1 - k * 0.68), 12), V); f.pose(boule(0.047, 10), '#2a1620', { p: [0, 0, 0.375], s: [1.1, 0.85, 0.8] }, { haut: 0.3 })
      for (const s of [-1, 1]) { oeil(f, s * 0.094, 0.075, 0.185, 0.044, '#2a1018', '#ffd27a'); sourcil(f, s * 0.093, 0.128, 0.19, 0.11, '#4a2c20', s * 0.42); f.pose(cone(0.058, 0.12, 6), POIL, { p: [s * 0.145, 0.175, -0.01], r: [-0.2, 0, -s * 0.5] }); f.pose(cone(0.02, 0.095, 6), '#fbf0da', { p: [s * 0.055, -0.1, 0.25], r: [0.25, 0, s * 0.15] }, { bas: 0 }) }
    })
    ;[[-0.19, 0.24], [0.19, 0.24], [-0.2, -0.22], [0.2, -0.22]].forEach(([x, z], i) => patte(c, os, i, x, -0.13, z, 0.24, 0.075, '#573526', '#6e4631'))
    return {}
  },
  radichef(os, r) { radis(os, r, true); return {} },
  radinette(os, r) { radis(os, r, false); return { saute: true } },
  /** Gobulle : une grenouille qui porte sa bulle comme un sac à dos. */
  gobulle(os, r) {
    const c = membre(r, 'corps', os, [0, 0.27, 0], (f) => {
      f.pose(boule(0.27, 18), '#3f9a7c', { s: [1.08, 0.78, 1.05] }, { bas: 0.35 }); f.pose(boule(0.235, 14), '#d8e6a4', { p: [0, -0.055, 0.075], s: [1.04, 0.68, 0.95] }); f.pose(tube([[-0.2, 0.03, 0.2], [-0.1, -0.025, 0.285], [0, -0.04, 0.3], [0.1, -0.025, 0.285], [0.2, 0.03, 0.2]], () => 0.011, 5), '#1f5448')
      for (const s of [-1, 1]) { f.pose(boule(0.09, 12), '#4cb08e', { p: [s * 0.14, 0.19, 0.12] }); oeil(f, s * 0.145, 0.205, 0.17, 0.06, '#2a1840', '#ffe9a0') } for (let i = 0; i < 9; i++) f.pose(boule(0.03 + (i % 3) * 0.01, 7), '#2f7c66', { p: [Math.sin(i * 2.1) * 0.17, 0.14 + (i % 2) * 0.03, -0.05 - (i % 4) * 0.05], s: [1, 0.4, 1] })
      f.pose(boule(0.2, 18), '#a6e2ec', { p: [0, 0.31, -0.13] }, { luit: 0.85, bas: 0.45, haut: 0.4 }); f.pose(boule(0.045, 8), '#ffffff', { p: [0.05, 0.42, -0.02] }, { luit: 1.3 }); f.pose(new T.TorusGeometry(0.17, 0.016, 6, 18), '#8a5a38', { p: [0, 0.17, -0.12], r: [1.4, 0, 0] })
    })
    for (const s of [-1, 1]) { membre(c, `p${s < 0 ? 0 : 1}`, os, [s * 0.22, -0.05, -0.08], (f) => { f.pose(tube([[0, 0, 0], [s * 0.13, 0.1, 0.05], [s * 0.1, -0.08, 0.02], [s * 0.12, -0.17, 0.13]], (k) => 0.085 - k * 0.045, 8), '#3f9a7c'); for (let i = -1; i < 2; i++) f.pose(tube([[s * 0.12, -0.19, 0.12], [s * 0.12 + i * 0.06, -0.2, 0.23]], () => 0.02, 5, 2), '#4cb08e') }); membre(c, `p${s < 0 ? 3 : 2}`, os, [s * 0.16, -0.08, 0.17], (f) => { f.pose(tube([[0, 0, 0], [s * 0.04, -0.09, 0.03], [s * 0.03, -0.18, 0.05]], () => 0.036, 7), '#3f9a7c'); f.pose(boule(0.05, 7), '#4cb08e', { p: [s * 0.03, -0.19, 0.08], s: [1.2, 0.4, 1.3] }) }) }
    return { saute: true }
  },
  /** Nénuflan : un dôme gélatineux coiffé d'une feuille et d'une fleur. */
  nenuflan(os, r) {
    const c = membre(r, 'corps', os, [0, 0, 0], (f) => {
      f.pose(tournee([[0.33, 0.02], [0.37, 0.07], [0.35, 0.2], [0.29, 0.36], [0.22, 0.42], [0.01, 0.45]], 22), '#7fc6a8', {}, { bas: 0.45, haut: 0.3 }); f.pose(tournee([[0.385, 0], [0.4, 0.03], [0.36, 0.08]], 22), '#a8e0c2')
      for (let i = 0; i < 7; i++) f.pose(boule(0.02 + (i % 3) * 0.012, 7), '#e4ffee', { p: [Math.sin(i * 1.9 + 1) * 0.31, 0.12 + (i % 4) * 0.06, Math.cos(i * 1.9 + 1) * 0.29] }, { luit: 0.9 })
      for (const s of [-1, 1]) { oeil(f, s * 0.11, 0.25, 0.3, 0.05, '#20303a'); f.pose(boule(0.035, 7), '#ff9fb4', { p: [s * 0.19, 0.17, 0.285], s: [1, 0.6, 0.3] }, net) } f.pose(tube([[-0.05, 0.16, 0.345], [0, 0.13, 0.355], [0.05, 0.16, 0.345]], () => 0.01, 5), '#2f6a5c')
    })
    membre(c, 'tete', os, [0, 0.43, 0], (f) => {
      f.pose(new T.CylinderGeometry(0.34, 0.3, 0.035, 22, 1, false, 0.35, 5.7), '#4f9a4a', {}, { bosse: 0.012, bas: 0.3 }); for (let i = 0; i < 8; i++) f.pose(boite(0.012, 0.008, 0.27), '#86c46a', { p: [Math.sin(0.6 + i * 0.7) * 0.15, 0.022, Math.cos(0.6 + i * 0.7) * 0.15], r: [0, 0.6 + i * 0.7, 0] })
      for (let j = 0; j < 2; j++) for (let i = 0; i < 7; i++) { const w = ((i + j * 0.5) / 7) * TAU; f.pose(new T.OctahedronGeometry(0.1, 0), j ? '#ffe0ec' : '#f7a0c4', { p: [Math.sin(w) * (0.09 - j * 0.04), 0.08 + j * 0.03, Math.cos(w) * (0.09 - j * 0.04)], r: [0.75 - j * 0.35, w, 0], s: [0.55, 1.15, 0.3] }) } f.pose(boule(0.035, 8), '#ffd257', { p: [0, 0.11, 0] }, { luit: 1.1 })
    })
    for (const s of [-1, 1]) membre(c, `a${s < 0 ? 0 : 1}`, os, [s * 0.33, 0.16, 0.06], (f) => { f.pose(tube([[0, 0, 0], [s * 0.1, 0, 0.05], [s * 0.16, 0.07, 0.1]], (k) => 0.05 - k * 0.015, 7), '#7fc6a8'); f.pose(boule(0.06, 8), '#a8e0c2', { p: [s * 0.17, 0.09, 0.11] }) })
    return { saute: true, lent: 0.8 }
  },
  /** Lumiole : son ventre est une vraie lanterne, avec ferrures. */
  lumiole(os, r) {
    const c = membre(r, 'corps', os, [0, 0.95, 0], (f) => {
      f.pose(boule(0.16, 14), '#4a3a5c', { s: [1, 0.95, 1.05] }); poils(f, 0.15, 46, ['#7a5f94', '#5f4a78'], 0.09, { garde: (_x, _y, z) => z < 0.5, couche: 0.4 }); f.pose(boule(0.13, 14), '#5f4a78', { p: [0, 0.12, 0.13] })
      f.pose(tournee([[0.02, -0.5], [0.11, -0.46], [0.16, -0.34], [0.14, -0.2], [0.07, -0.13]], 14), '#ffc24a', {}, { luit: 1.35, bas: 0.25, haut: 0.3 }); for (let i = 0; i < 6; i++) { const w = i * 1.047; f.pose(tube([[Math.sin(w) * 0.07, -0.12, Math.cos(w) * 0.07], [Math.sin(w) * 0.166, -0.32, Math.cos(w) * 0.166], [Math.sin(w) * 0.05, -0.51, Math.cos(w) * 0.05]], () => 0.01, 5), '#6a4a3a') } f.pose(tournee([[0.05, -0.17], [0.11, -0.16], [0.1, -0.1], [0.05, -0.08]], 12), '#a86a3a'); f.pose(cone(0.04, 0.08, 6), '#a86a3a', { p: [0, -0.54, 0], r: [3.14, 0, 0] })
      for (const s of [-1, 1]) { oeil(f, s * 0.065, 0.14, 0.235, 0.052, '#c25a18', '#ffeebc'); f.pose(tube([[s * 0.05, 0.22, 0.14], [s * 0.1, 0.38, 0.16], [s * 0.18, 0.42, 0.22]], () => 0.01, 5), '#3a2c48'); f.pose(boule(0.03, 7), '#ffc24a', { p: [s * 0.185, 0.42, 0.23] }, { luit: 1.6 }); for (let i = 0; i < 2; i++) f.pose(tube([[s * 0.09, -0.05, 0.09 - i * 0.08], [s * 0.19, -0.12, 0.13 - i * 0.12], [s * 0.15, -0.22, 0.15 - i * 0.14]], () => 0.013, 4), '#3a2c48') }
    })
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) membre(c, `w${(s < 0 ? 0 : 1) + i * 2}`, os, [s * 0.06, 0.08, -0.09], (f) => f.pose(decoupe((q) => { q.moveTo(0, 0); q.bezierCurveTo(s * 0.1, 0.2, s * 0.42, 0.26, s * 0.46, 0.06); q.bezierCurveTo(s * 0.44, -0.08, s * 0.15, -0.06, 0, 0) }, 0.008), i ? '#c4e2b8' : '#eef6c8', { r: [-0.4, s * 0.5, s * (i ? -0.5 : 0.1)], s: i ? 0.72 : 1 }, { luit: 0.75, bas: 0.1 }))
    return { vol: 0.09 }
  },
  /** Souchard : trois siècles de mauvaise humeur, et des champignons sur l'épaule. */
  souchard(os, r) {
    const E = '#6f4c3a', E2 = '#8a6248'
    const c = membre(r, 'corps', os, [0, 0.28, 0], (f) => {
      f.pose(tournee([[0.33, -0.08], [0.29, 0.02], [0.25, 0.25], [0.26, 0.55], [0.3, 0.72], [0.27, 0.75]], 14), E, {}, { bosse: 0.05, bas: 0.4 }); for (let i = 0; i < 16; i++) { const w = i * 0.393; f.pose(tube([[Math.sin(w) * 0.31, -0.06, Math.cos(w) * 0.31], [Math.sin(w + 0.08) * 0.265, 0.28, Math.cos(w + 0.08) * 0.265], [Math.sin(w) * 0.295, 0.74 + (i % 3) * 0.05, Math.cos(w) * 0.295]], () => 0.036, 5), i % 2 ? E2 : E, {}, { bosse: 0.015 }) }
      f.pose(rouleau(0.26, 0.26, 0.02, 16), '#d8ab74', { p: [0, 0.745, 0] }); for (const R of [0.08, 0.15, 0.21]) f.pose(new T.TorusGeometry(R, 0.007, 4, 18), '#a8744a', { p: [0, 0.758, 0], r: [1.571, 0, 0] })
      f.pose(tube([[-0.17, 0.27, 0.275], [0, 0.22, 0.3], [0.17, 0.29, 0.275]], (k) => 0.03 * Math.sin(k * 3.14) + 0.008, 6), '#2a1820'); for (const s of [-1, 1]) { f.pose(boule(0.075, 10), '#2a1820', { p: [s * 0.115, 0.47, 0.235] }); f.pose(boule(0.036, 8), '#ffbe4a', { p: [s * 0.11, 0.465, 0.3] }, { luit: 1.5 }); sourcil(f, s * 0.12, 0.565, 0.29, 0.17, E2, s * 0.4) } f.pose(tube([[0, 0.42, 0.27], [0.01, 0.38, 0.39], [-0.02, 0.35, 0.45]], (k) => 0.05 * (1 - k * 0.6), 6), E2)
      for (let i = 0; i < 16; i++) f.pose(galet(0.05 + f.r() * 0.04, 1), i % 2 ? '#6f8f3f' : '#8aa84c', { p: [Math.sin(i * 0.5 + 2.2) * 0.28, 0.72 + f.r() * 0.05, Math.cos(i * 0.5 + 2.2) * 0.28], s: [1.3, 0.5, 1.2] }); for (const [x, z, s] of [[-0.22, 0.1, 1], [-0.27, -0.03, 0.7]]) { f.pose(rouleau(0.025 * s, 0.035 * s, 0.12 * s, 7), '#f3e2c4', { p: [x, 0.8, z] }); f.pose(tournee([[0.1 * s, 0], [0.09 * s, 0.04 * s], [0.01, 0.08 * s]], 12), '#d85a4a', { p: [x, 0.84, z] }) }
      f.pose(tube([[0.12, 0.74, -0.1], [0.16, 0.95, -0.12], [0.26, 1.06, -0.1]], (k) => 0.045 * (1 - k * 0.6), 6), E); for (let i = 0; i < 5; i++) f.pose(new T.OctahedronGeometry(0.075, 0), '#9ab84c', { p: [0.24 + (i % 3) * 0.05, 1.03 + (i % 2) * 0.08, -0.12 + (i % 2) * 0.07], r: [i, i, 0], s: [0.6, 1.1, 0.25] })
    })
    for (const s of [-1, 1]) { membre(c, `a${s < 0 ? 0 : 1}`, os, [s * 0.28, 0.5, 0], (f) => { f.pose(tube([[0, 0, 0], [s * 0.16, -0.06, 0.04], [s * 0.2, -0.28, 0.12], [s * 0.18, -0.38, 0.16]], (k) => 0.07 - Math.sin(k * 3.14) * 0.015, 7), E, {}, { bosse: 0.02 }); for (let i = -1; i < 2; i++) f.pose(tube([[s * 0.18, -0.36, 0.16], [s * 0.18 + i * 0.05, -0.45, 0.19], [s * 0.18 + i * 0.05, -0.5, 0.25]], (k) => 0.028 * (1 - k * 0.6), 5), E2) }); membre(c, `p${s < 0 ? 0 : 1}`, os, [s * 0.16, -0.02, 0], (f) => { f.pose(rouleau(0.1, 0.13, 0.24, 8), E, { p: [0, -0.13, 0] }, { bosse: 0.03 }); for (let i = -1; i < 2; i++) f.pose(tube([[i * 0.05, -0.18, 0.05], [i * 0.1, -0.25, 0.2]], (k) => 0.045 * (1 - k * 0.6), 5, 3), E2) }) }
    return { lent: 0.7 }
  },
  /** Cailloutin : des pierres en suspension autour d'un cœur d'ambre. */
  cailloutin(os, r) {
    const P = ['#968a98', '#a89ca4', '#847888']
    const c = membre(r, 'corps', os, [0, 0.45, 0], (f) => {
      f.pose(galet(0.2, 1), AMBRE, {}, { luit: 1.45, facettes: true, bas: 0.2 }); for (let i = 0; i < 9; i++) { const w = i * 2.4, y = (i / 9 - 0.42) * 0.42; if (Math.cos(w) > 0.8 && Math.abs(y) < 0.1) continue; f.pose(galet(0.14 + (i % 3) * 0.025, 1), P[i % 3], { p: [Math.sin(w) * 0.2, y, Math.cos(w) * 0.18], r: [i, i * 2, 0] }, { bosse: 0.05, facettes: true, bas: 0.35, haut: 0.15 }) }
      for (const [x, y, z] of [[0.1, 0.2, 0.08], [-0.12, 0.16, -0.05]]) f.pose(galet(0.06, 1), '#7a9a48', { p: [x, y + 0.05, z], s: [1.6, 0.5, 1.3] })
    })
    membre(c, 'tete', os, [0, 0.27, 0.05], (f) => { f.pose(galet(0.2, 1), P[1], { s: [1.15, 0.85, 1] }, { bosse: 0.06, facettes: true, bas: 0.3, haut: 0.18 }); f.pose(boite(0.34, 0.07, 0.12, 0.02), P[2], { p: [0, 0.08, 0.13], r: [0.15, 0, 0.04] }, { bosse: 0.03 }); for (const s of [-1, 1]) f.pose(boule(0.034, 8), '#ffc24a', { p: [s * 0.075, 0.005, 0.185], s: [1.2, 0.8, 0.6] }, { luit: 1.8 }); f.pose(cone(0.04, 0.15, 5), AMBRE, { p: [0.08, 0.19, -0.03], r: [0, 0, -0.4] }, { luit: 1.4 }) })
    for (const s of [-1, 1]) { membre(c, `a${s < 0 ? 0 : 1}`, os, [s * 0.3, 0.08, 0], (f) => { f.pose(galet(0.075, 1), P[2], { p: [s * 0.03, 0, 0] }, { bosse: 0.02, facettes: true }); f.pose(galet(0.13, 1), P[0], { p: [s * 0.08, -0.2, 0.06] }, { bosse: 0.05, facettes: true, haut: 0.15 }) }); membre(c, `p${s < 0 ? 0 : 1}`, os, [s * 0.13, -0.2, 0], (f) => { f.pose(galet(0.08, 1), P[2], { p: [0, -0.04, 0] }, { facettes: true }); f.pose(galet(0.11, 1), P[1], { p: [0, -0.17, 0.03], s: [1, 0.7, 1.25] }, { facettes: true, bosse: 0.03 }) }) }
    return { lent: 0.85 }
  },
  /** Ventrillon : une outre à plumes, noble et parfaitement ronde. */
  ventrillon(os, r) {
    const c = membre(r, 'corps', os, [0, 0.53, 0], (f) => {
      f.pose(boule(0.33, 20), '#3f6796', { s: [1, 0.98, 1] }, { bas: 0.35 }); f.pose(boule(0.285, 18), '#f4e4c6', { p: [0, -0.045, 0.085], s: [0.95, 0.95, 0.95] })
      for (let j = 0; j < 4; j++) for (let i = 0; i < 9; i++) { const w = (i / 8 - 0.5) * 1.9, y = 0.08 - j * 0.085; f.pose(decoupe((q) => { q.moveTo(-0.035, 0); q.quadraticCurveTo(0, -0.07, 0.035, 0) }, 0.006), '#dcb98c', { p: [Math.sin(w) * 0.31 * Math.cos(y * 2.4), y - 0.04, 0.055 + Math.cos(w) * 0.31 * Math.cos(y * 2.4)], r: [-y * 1.5, w, 0] }, net) }
      for (const s of [-1, 1]) { oeil(f, s * 0.1, 0.15, 0.275, 0.05, '#2a1830'); f.pose(tube([[s * 0.04, 0.215, 0.29], [s * 0.15, 0.25, 0.25], [s * 0.28, 0.36, 0.1]], (k) => 0.04 * (1 - k * 0.8), 5), '#f0b040') } f.pose(cone(0.065, 0.19, 6), '#ef9a34', { p: [0, 0.08, 0.41], r: [1.75, 0, 0] }); f.pose(cone(0.045, 0.1, 6), '#c87424', { p: [0, 0.03, 0.375], r: [1.95, 0, 0] })
      for (let i = 0; i < 5; i++) { f.pose(tube([[0, 0.31, -0.02], [(i - 2) * 0.05, 0.45, -0.07], [(i - 2) * 0.1, 0.49, -0.19]], (k) => 0.026 * (1 - k * 0.7), 5), i % 2 ? '#f0b040' : '#5f8abc'); f.pose(new T.OctahedronGeometry(0.17, 0), i % 2 ? '#2f4f78' : '#4f7cac', { p: [(i - 2) * 0.07, -0.06, -0.39], r: [2.1, 0, (i - 2) * 0.2], s: [0.35, 1.15, 0.14] }) }
    })
    for (const s of [-1, 1]) { membre(c, `w${s < 0 ? 0 : 1}`, os, [s * 0.31, 0.1, -0.02], (f) => { for (let i = 0; i < 5; i++) f.pose(new T.OctahedronGeometry(0.16, 0), i % 2 ? '#5f8abc' : '#3f6796', { p: [s * (0.04 + i * 0.018), -0.07 - i * 0.035, -0.02 - i * 0.045], r: [0.35 + i * 0.12, 0, s * (0.35 - i * 0.03)], s: [0.26, 1.15, 0.5] }) }); patte(c, os, s < 0 ? 0 : 1, s * 0.12, -0.3, 0.02, 0.2, 0.02, '#e08a2c', '#ef9a34', 2.4) }
    return {}
  },
  taupinot(os, r) { taupe(os, r, false); return {} },
  avalelune(os, r) { taupe(os, r, true); return { lent: 0.65 } },
  /** Bourgeon : l'allié de Sévine, un poing végétal plein de bonne volonté. */
  bourgeon(os, r) {
    const c = membre(r, 'corps', os, [0, 0.36, 0], (f) => {
      f.pose(boule(0.21, 16), '#8fbe4a', { s: [1, 1.1, 1] }, { bas: 0.35 }); f.pose(boule(0.15, 12), '#e4ecb0', { p: [0, -0.04, 0.09] }); for (let i = 0; i < 6; i++) { const w = i * 1.047; f.pose(new T.OctahedronGeometry(0.17, 0), i % 2 ? '#d9649a' : '#f09ac0', { p: [Math.sin(w) * 0.09, 0.27, Math.cos(w) * 0.09], r: [0.35 * Math.cos(w), w, -0.35 * Math.sin(w)], s: [0.6, 1.15, 0.4] }) }
      for (const s of [-1, 1]) { oeil(f, s * 0.075, 0.07, 0.19, 0.042, '#38502a'); sourcil(f, s * 0.078, 0.13, 0.195, 0.07, '#4f7a2c', s * 0.25); f.pose(new T.OctahedronGeometry(0.12, 0), '#6f9a3a', { p: [s * 0.2, 0.17, -0.04], r: [0, 0, s * -1], s: [0.5, 1.2, 0.2] }) } f.pose(tube([[-0.045, -0.01, 0.22], [0, -0.03, 0.23], [0.045, -0.005, 0.22]], () => 0.009, 4), '#4a6a24')
    })
    for (const s of [-1, 1]) { patte(c, os, s < 0 ? 0 : 1, s * 0.09, -0.17, 0, 0.16, 0.04, '#6f9a3a', '#8a6040'); membre(c, `a${s < 0 ? 0 : 1}`, os, [s * 0.19, 0, 0.04], (f) => { f.pose(tube([[0, 0, 0], [s * 0.1, -0.03, 0.05], [s * 0.13, 0.04, 0.12]], () => 0.028, 6), '#6f9a3a'); f.pose(galet(0.075, 1), '#a8d060', { p: [s * 0.14, 0.06, 0.14] }) }) }
    return { saute: true }
  },
}
function radis(os: Os, r: T.Group, chef: boolean) {
  const ROSE = '#d8456e'
  const c = membre(r, 'corps', os, [0, 0.45, 0], (f) => {
    f.pose(tournee([[0.012, -0.34], [0.05, -0.27], [0.17, -0.16], [0.25, 0.02], [0.24, 0.17], [0.14, 0.28], [0.03, 0.3]], 18), ROSE, {}, { bas: 0, haut: 0.12 }); f.pose(tournee([[0.013, -0.345], [0.052, -0.272], [0.173, -0.163], [0.215, -0.08], [0.2, -0.07]], 18), '#fff0ec'); for (let i = 0; i < 6; i++) f.pose(new T.TorusGeometry(0.235 - Math.abs(i - 3) * 0.013, 0.005, 4, 20, 1.3), '#b02f56', { p: [0, 0.16 - i * 0.05, 0], r: [1.571, 0, i * 1.7] })
    for (const s of [-1, 1]) { oeil(f, s * 0.085, 0.1, 0.21, 0.05); sourcil(f, s * 0.088, 0.175, 0.215, 0.095, '#8a1f42', s * (chef ? 0.4 : 0.15)) }
    if (chef) { for (const s of [-1, 1]) f.pose(tube([[0, 0.015, 0.265], [s * 0.07, 0.03, 0.26], [s * 0.14, 0.09, 0.22]], (k) => 0.03 * (1 - k * 0.8), 6), '#f4f0d8'); f.pose(new T.TorusGeometry(0.235, 0.034, 6, 20), '#5f9a4a', { p: [0, -0.045, 0], r: [1.571, 0, 0] }); f.pose(boite(0.1, 0.07, 0.05, 0.02), '#f0b43c', { p: [0.08, -0.05, 0.24], r: [0, 0.3, 0] }) } else f.pose(boule(0.026, 7), '#7a1836', { p: [0, 0, 0.25], s: [1.3, 0.8, 0.5] }, net)
    f.pose(boule(0.027, 7), '#ff9ab4', { p: [0, 0.055, 0.268] })
  })
  membre(c, 'tete', os, [0, 0.28, 0], (f) => { const n = chef ? 9 : 5; for (let i = 0; i < n; i++) { const w = i * 2.4, e = i ? 0.13 + (i % 3) * 0.05 : 0.02, h = 0.42 + (i % 3) * 0.07; f.pose(tube([[0, 0, 0], [Math.sin(w) * e * 0.5, h * 0.5, Math.cos(w) * e * 0.5], [Math.sin(w) * e * 1.5, h, Math.cos(w) * e * 1.5]], (k) => 0.018 + Math.sin(k * 3) * 0.05 * (k > 0.35 ? 1 : 0.2), 5, 9), i % 2 ? '#5f9a3a' : '#7fb84c', {}, { bosse: 0.01, bas: 0.35 }) } })
  for (const s of [-1, 1]) { patte(c, os, s < 0 ? 0 : 1, s * 0.1, -0.2, 0, 0.2, 0.026, '#fff0ec', '#e8a0b4'); membre(c, `a${s < 0 ? 0 : 1}`, os, [s * 0.22, 0.02, 0.03], (f) => { f.pose(tube([[0, 0, 0], [s * 0.1, -0.06, 0.05], [s * 0.13, 0.02, 0.12]], () => 0.022, 6), '#fff0ec'); f.pose(boule(0.036, 7), '#e8a0b4', { p: [s * 0.135, 0.03, 0.13] }); if (chef && s > 0) { f.pose(rouleau(0.014, 0.016, 0.62, 6), '#8a5a34', { p: [0.14, 0.12, 0.14] }); f.pose(boite(0.2, 0.03, 0.035, 0.01), '#9aa0b0', { p: [0.14, 0.43, 0.14] }); for (let i = 0; i < 4; i++) f.pose(cone(0.012, 0.09, 4), '#9aa0b0', { p: [0.06 + i * 0.053, 0.4, 0.18], r: [2, 0, 0] }) } }) }
}
function taupe(os: Os, r: T.Group, roi: boolean) {
  const F = roi ? '#4a3a5a' : '#64505c', FC = roi ? '#6a527c' : '#82697a', ROSE = '#f0a08e'
  const c = membre(r, 'corps', os, [0, 0.42, 0], (f) => {
    f.pose(tournee([[0.2, -0.3], [0.33, -0.18], [0.35, 0], [0.29, 0.2], [0.2, 0.33], [0.01, 0.4]], 18), F, {}, { bas: 0.4 }); poils(f, 0.32, 120, [F, FC], 0.12, { s: [1, 0.95, 1], couche: 1.2, garde: (x, y, z) => !(z > 0.35 && y < 0.95 && Math.abs(x) < 0.75) })
    if (roi) { f.pose(boule(0.265, 18), '#ffb840', { p: [0, -0.06, 0.125], s: [1, 1, 0.92] }, { luit: 1.15, bas: 0.35, haut: 0.35 }); for (const [x, y, s] of [[0.07, -0.02, 0.05], [-0.09, 0.03, 0.035], [-0.03, -0.14, 0.045], [0.12, -0.13, 0.025]]) f.pose(boule(s, 8), '#e08a24', { p: [x, y, 0.365 - (x * x + (y + 0.06) ** 2) * 1.8], s: [1, 1, 0.25] }, { luit: 1 }) }
    else { f.pose(boule(0.25, 16), '#c4a08c', { p: [0, -0.06, 0.11], s: [0.95, 0.98, 0.95] }); for (const s of [-1, 1]) f.pose(tube([[s * 0.15, 0.26, -0.05], [s * 0.17, 0.12, 0.25], [s * 0.14, -0.12, 0.33], [s * 0.12, -0.28, 0.2]], () => 0.022, 5), '#a8663a'); f.pose(boite(0.13, 0.11, 0.04, 0.02), '#8a5030', { p: [0, -0.16, 0.345] }) }
    f.pose(tube([[0, -0.2, -0.28], [0, -0.22, -0.42], [0.08, -0.12, -0.5]], (k) => 0.03 * (1 - k * 0.5), 6), ROSE)
  })
  membre(c, 'tete', os, [0, 0.25, 0.1], (f) => {
    f.pose(boule(0.2, 16), F, { s: [1.05, 0.95, 1] }); f.pose(tube([[0, -0.02, 0.1], [0, -0.03, 0.23], [0, 0.01, 0.33]], (k) => 0.13 * (1 - k * 0.6), 10), FC); f.pose(boule(0.05, 10), ROSE, { p: [0, 0.015, 0.35], s: [1.25, 0.9, 0.8] }); for (let i = 0; i < 6; i++) { const w = i * 1.047; f.pose(cone(0.014, 0.05, 4), '#ffb8a4', { p: [Math.sin(w) * 0.045, 0.015 + Math.cos(w) * 0.035, 0.375], r: [1.571, 0, 0] }) }
    for (const s of [-1, 1]) { f.pose(boule(0.026, 8), '#1c1018', { p: [s * 0.1, 0.075, 0.17] }, { haut: 0.4 }); f.pose(boule(0.008, 5), '#fff', { p: [s * 0.1 + 0.008, 0.085, 0.192] }, net); sourcil(f, s * 0.1, 0.12, 0.175, 0.1, roi ? '#2c2038' : '#46343e', s * 0.4); f.pose(boite(0.032, 0.05, 0.016, 0.004), '#fff6e0', { p: [s * 0.018, -0.105, 0.24] }, net); for (let i = 0; i < 2; i++) f.pose(tube([[s * 0.05, -0.01 - i * 0.02, 0.29], [s * 0.2, 0.02 - i * 0.05, 0.3]], () => 0.005, 4, 3), '#e8d8c8') }
    if (roi) { f.pose(tournee([[0.155, 0.14], [0.165, 0.15], [0.165, 0.21], [0.155, 0.22]], 16), '#e8a030', {}, { haut: 0.4 }); for (let i = 0; i < 7; i++) { const w = i * 0.898; f.pose(cone(0.04, 0.13 + (i ? 0 : 0.07), 4), i % 2 ? '#f2b840' : '#e8a030', { p: [Math.sin(w) * 0.158, 0.27, Math.cos(w) * 0.158] }); f.pose(boule(0.018, 6), i % 2 ? AMBRE : '#d8486a', { p: [Math.sin(w) * 0.17, 0.18, Math.cos(w) * 0.17] }, { luit: 1.3 }) } }
    else { f.pose(tournee([[0.225, 0.1], [0.22, 0.12], [0.18, 0.14], [0.15, 0.24], [0.02, 0.28]], 16), '#d08a3c', { p: [0, 0, -0.01], r: [-0.12, 0, 0] }, { haut: 0.3 }); f.pose(rouleau(0.05, 0.055, 0.06, 10), '#5a4a58', { p: [0, 0.19, 0.17], r: [1.4, 0, 0] }); f.pose(rouleau(0.04, 0.04, 0.02, 10), '#ffd257', { p: [0, 0.195, 0.205], r: [1.4, 0, 0] }, { luit: 1.9 }) }
  })
  for (const s of [-1, 1]) {
    membre(c, `a${s < 0 ? 0 : 1}`, os, [s * 0.28, 0.08, 0.06], (f) => {
      f.pose(tube([[0, 0, 0], [s * 0.1, -0.1, 0.06], [s * 0.08, -0.2, 0.17]], (k) => 0.085 - k * 0.015, 8), F); f.pose(boule(0.085, 9), ROSE, { p: [s * 0.08, -0.21, 0.19], s: [1.15, 0.6, 1.1] }); for (let i = -1; i < 3; i++) f.pose(cone(0.022, 0.15, 5), i % 2 ? '#ffb040' : AMBRE, { p: [s * 0.08 + (i - 0.5) * 0.045, -0.22, 0.31], r: [1.7, 0, 0] }, { luit: 1.05, bas: 0.3 })
      if (roi && s > 0) { f.pose(rouleau(0.018, 0.02, 0.95, 7), '#6a4634', { p: [0.1, 0.05, 0.22] }); f.pose(decoupe((q) => { q.moveTo(-0.12, 0); q.lineTo(0.12, 0); q.lineTo(0.11, 0.18); q.quadraticCurveTo(0, 0.31, -0.11, 0.18); q.closePath() }, 0.022, 0.008), '#c8ccd8', { p: [0.1, 0.5, 0.21] }, { haut: 0.4 }) }
    })
    membre(c, `p${s < 0 ? 0 : 1}`, os, [s * 0.16, -0.26, 0.02], (f) => { f.pose(boule(0.085, 8), F, { p: [0, -0.02, 0] }); f.pose(boule(0.08, 8), ROSE, { p: [0, -0.115, 0.07], s: [1, 0.5, 1.7] }) })
  }
  if (roi) membre(c, 'echarpe', os, [0, 0.22, -0.2], (f) => { f.pose(decoupe((s) => { s.moveTo(-0.2, 0.02); s.lineTo(0.2, 0.02); s.lineTo(0.36, -0.62); s.lineTo(0.12, -0.56); s.lineTo(-0.12, -0.64); s.lineTo(-0.36, -0.58); s.closePath() }, 0.025, 0.008), '#8a2f4c', { p: [0, 0, -0.08], r: [0.3, 0, 0] }, { bas: 0.4 }); f.pose(new T.TorusGeometry(0.22, 0.06, 7, 18), '#f3e2c4', { p: [0, 0.02, 0.15], r: [1.35, 0, 0], s: [1.15, 1, 1] }, { bosse: 0.02 }) })
}

export const CONNUES = Object.keys(BETES)
export function creature(id: string): Patron {
  const os: Os = {}, racine = new T.Group(), o = (BETES[id] ?? BETES.toupin)(os, racine), y0 = os.corps.position.y, vit = o.lent ?? 1
  return { racine, animer: (q, t, p) => {
    const b = Math.sin(t * 2.6 * vit), marche = p.pas !== null, m = marche ? Math.sin(p.pas!) : 0, k = phase(p.coup), loin = p.geste !== 'frappe' && p.coup > 0
    const c = q.corps, el = loin ? cle(k, 0, -0.12, 0.1) : cle(k, 0, -0.2, 0.55), saut = o.saute && marche ? Math.abs(m) * 0.22 : Math.abs(m) * 0.05
    c.position.set(0, y0 + (o.vol ? Math.sin(t * 2.2) * o.vol : b * 0.01) + saut + (p.joie ? Math.abs(Math.sin(t * 7)) * 0.2 : 0), el)
    c.rotation.set((marche ? 0.08 : 0) - p.touche * 0.4 + cle(k, 0, -0.25, 0.35), o.tourne ? (k ? cle(k, 0, 2, TAU * 2) * (k > 2 ? 0 : 1) : marche ? t * 9 : 0) : 0, m * 0.06)
    const e = 1 + (o.saute ? m * 0.05 : b * 0.008) - p.touche * 0.08; c.scale.set(2 - e, e, 2 - e)
    q.tete?.rotation.set(b * 0.05 + cle(k, 0, -0.2, 0.15), Math.sin(t * 0.8) * 0.16, 0); q.echarpe?.rotation.set(0.1 + b * 0.05 + Math.abs(m) * 0.2, 0, 0)
    for (let i = 0; i < 4; i++) { q[`p${i}`]?.rotation.set((i === 0 || i === 3 ? m : -m) * (o.saute ? 0.35 : 0.75), 0, 0); const w = q[`w${i}`], s = i % 2 ? 1 : -1; w?.rotation.set(0, o.vol ? s * Math.sin(t * 38 + (i > 1 ? 0.6 : 0)) * 0.55 : 0, o.vol ? 0 : s * (marche || k ? Math.abs(Math.sin(t * 16)) * 1.3 : 0.05 + b * 0.04)) }
    for (let i = 0; i < 2; i++) { const s = i ? 1 : -1; q[`a${i}`]?.rotation.set((i ? m : -m) * 0.5 + (i || loin ? cle(k, 0, -2, -0.6) : 0) + (p.joie ? -2 : 0), 0, s * (b * 0.05 + 0.04)) }
  } }
}
