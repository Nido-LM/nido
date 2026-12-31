import * as T from 'three'
import { boite, boule, cone, contour, Forge, halo3, lueur, peinte, tube } from './forge'
import { membre, type Pantin } from './heros3d'

/** Le Gerbeux : un porc-épic des moissons. Ses piquants sont des épis, et de l'ambre a poussé entre eux. */
export function gerbeux(): Pantin {
  const os: Record<string, T.Group> = {}, racine = new T.Group()
  const POIL = '#6e4631', VENTRE = '#c79a6a', PAILLE = '#c98f2e', EPI = '#f0c25a'
  const corps = membre(racine, 'corps', os, [0, 0.42, 0], (f) => {
    f.pose(boule(0.34, 20), POIL, { s: [0.92, 0.86, 1.22] }, { bas: 0.35 }); f.pose(boule(0.29, 16), VENTRE, { p: [0, -0.075, 0.06], s: [0.88, 0.82, 1.18] })
    const r = f.r
    // Les épis, couchés vers l'arrière, plus longs sur le dos.
    for (let i = 0; i < 150; i++) {
      const k = (i + 0.5) / 150, a = i * 2.39996, y = k, s = Math.sqrt(1 - y * y), nx = Math.cos(a) * s, nz = Math.sin(a) * s
      if (nz > 0.62 || (y < 0.08 && nz > 0.2)) continue
      const l = 0.3 + y * 0.22 + r() * 0.12 - Math.max(0, nz) * 0.22
      const d = new T.Vector3(nx * 0.9, y * 0.9 + 0.12, nz - 0.62).normalize(), q = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d))
      f.dans({ p: [nx * 0.29, y * 0.27, nz * 0.38], r: [q.x, q.y, q.z] }, () => {
        f.pose(cone(0.017, l, 4, 0.008), PAILLE, { p: [0, l / 2, 0] }, { bas: 0.5 })
        for (let j = 0; j < 3; j++) f.pose(cone(0.03 - j * 0.006, 0.09, 5), j % 2 ? EPI : '#e0a93c', { p: [0, l - 0.02 + j * 0.052, 0] }, { bas: 0.3, haut: 0.35 })
      })
    }
  })
  // Éclats d'ambre entre les piquants
  const am = lueur('#ff9d2e', 1.6)
  for (const [x, y, z, s, a] of [[0.1, 0.3, -0.08, 1, 0.4], [-0.12, 0.28, -0.2, 0.8, -0.5], [0.02, 0.27, -0.34, 1.1, 0.1]]) { const c = new T.Mesh(new T.ConeGeometry(0.05 * s, 0.34 * s, 5), am); c.position.set(x, y + 0.12, z); c.rotation.set(-0.7, 0, -a); corps.add(c) }
  const lum = halo3('#ff9a3a', 1.2, 0.5); lum.position.set(0, 0.45, -0.2); corps.add(lum)
  membre(corps, 'tete', os, [0, 0.0, 0.33], (f) => {
    f.pose(boule(0.2, 16), POIL, { p: [0, 0.02, 0.03], s: [1, 0.95, 1] }); f.pose(tube([[0, 0.0, 0.1], [0, -0.03, 0.24], [0, -0.02, 0.36]], (k) => 0.135 * (1 - k * 0.68), 12), VENTRE)
    f.pose(boule(0.047, 10), '#2a1620', { p: [0, 0.0, 0.375], s: [1.1, 0.85, 0.8] }, { haut: 0.3 })
    for (const s of [-1, 1]) {
      f.pose(boule(0.044, 10), '#ffd27a', { p: [s * 0.094, 0.075, 0.18], s: [0.8, 1, 0.7] }, { bas: 0, haut: 0, varie: 0 }); f.pose(boule(0.024, 8), '#2a1018', { p: [s * 0.1, 0.073, 0.208], s: [0.6, 1.2, 0.5] }, { bas: 0, haut: 0, varie: 0 })
      f.pose(boite(0.11, 0.032, 0.05, 0.012), '#4a2c20', { p: [s * 0.093, 0.122, 0.185], r: [0.2, s * 0.3, s * 0.42] })
      f.pose(cone(0.058, 0.12, 6), POIL, { p: [s * 0.145, 0.175, -0.01], r: [-0.2, 0, -s * 0.5] }); f.pose(cone(0.034, 0.085, 6), '#d98a64', { p: [s * 0.143, 0.17, 0.02], r: [-0.2, 0, -s * 0.5] })
      f.pose(cone(0.02, 0.095, 6), '#fbf0da', { p: [s * 0.055, -0.1, 0.25], r: [0.25, 0, s * 0.15] }, { bas: 0 })
      for (let i = 0; i < 2; i++) f.pose(tube([[s * 0.05, -0.02 - i * 0.02, 0.32], [s * 0.15, 0.0 - i * 0.05, 0.34], [s * 0.23, 0.03 - i * 0.08, 0.31]], (k) => 0.005 * (1 - k * 0.6), 4, 6), '#f3dcae')
    }
  })
  for (const [n, x, z] of [['a', -0.19, 0.24], ['b', 0.19, 0.24], ['c', -0.2, -0.22], ['d', 0.2, -0.22]] as const) membre(corps, n, os, [x, -0.16, z], (f) => {
    f.pose(tube([[0, 0.05, 0], [0, -0.1, 0.02], [0, -0.21, 0.0]], (k) => 0.085 - k * 0.03, 8), '#573526'); f.pose(boule(0.066, 8), '#573526', { p: [0, -0.225, 0.03], s: [1, 0.55, 1.35] }); for (const q of [-0.035, 0, 0.035]) f.pose(cone(0.015, 0.06, 5), '#f0d9b0', { p: [q, -0.235, 0.125], r: [1.5, 0, 0] })
  })
  void contour; void peinte
  return { racine, os, animer(t, { pas, coup = 0, touche = 0 }) {
    const b = Math.sin(t * 2.6), m = pas === undefined ? 0 : Math.sin(pas)
    corps.position.y = 0.42 + b * 0.01 + Math.abs(m) * 0.05; corps.rotation.set(-touche * 0.35 + (coup > 0 ? Math.sin(coup * 3.14) * 0.3 : 0), 0, m * 0.05); corps.position.z = coup > 0 ? Math.sin(coup * 3.14) * 0.4 : 0
    os.tete.rotation.set(0.1 + b * 0.04, Math.sin(t * 0.8) * 0.16, 0); os.a.rotation.x = m * 0.7; os.d.rotation.x = m * 0.7; os.b.rotation.x = -m * 0.7; os.c.rotation.x = -m * 0.7
    const s = 1 + (coup > 0 ? Math.sin(coup * 3.14) * 0.1 : b * 0.008); corps.scale.set(s, s, s); lum.material.opacity = 0.42 + Math.sin(t * 2.3) * 0.12
  } }
}
