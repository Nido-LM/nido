import * as T from 'three'
import { boite, boule, cone, contour, decoupe, Forge, galet, halo3, lueur, peinte, rouleau, tournee, tube } from './forge'

/** Un personnage articulé. Hauteur environ 1,75 case. Il regarde vers +z ; l'appelant tourne `racine`. */
export type Pantin = { racine: T.Group; os: Record<string, T.Group>; animer: (t: number, p: { pas?: number; coup?: number; touche?: number; vers?: number }) => void }
const MAT = () => peinte({ liseré: 0.75, grain: 0.05 })
let mat: T.Material | null = null, trait: T.Material | null = null
export function membre(parent: T.Object3D, nom: string, os: Record<string, T.Group>, p: [number, number, number], f?: (g: Forge) => void, ombre = true) {
  const g = new T.Group()
  g.position.set(...p)
  parent.add(g)
  os[nom] = g
  if (f) {
    const F = new Forge(nom.length * 31 + 5)
    f(F)
    const geo = F.souder()
    mat ??= MAT(); trait ??= contour()
    const m = new T.Mesh(geo, mat); m.castShadow = ombre; m.receiveShadow = true
    g.add(m, new T.Mesh(geo, trait))
  }
  return g
}

export function cabosseur(): Pantin {
  const os: Record<string, T.Group> = {}, racine = new T.Group()
  const PEAU = '#eab088', CUIR = '#7d4a2e', CUIRC = '#bb7a45', LIN = '#efdcb4', ROUGE = '#c8402f', FER = '#8d93a6', CUIVRE = '#d08a45', POIL = '#8a3f1e', NOIR = '#38242a'
  const bassin = membre(racine, 'bassin', os, [0, 0.86, 0], (f) => {
    f.pose(tournee([[0.15, -0.12], [0.19, -0.04], [0.185, 0.07], [0.165, 0.12]], 14), NOIR, { s: [1.08, 1, 0.82] })
    // Ceinture large, boucle, sacoche
    f.pose(tournee([[0.196, 0.02], [0.212, 0.04], [0.212, 0.115], [0.196, 0.135]], 16), CUIR, { s: [1.06, 1, 0.84] })
    f.pose(boite(0.13, 0.12, 0.035, 0.02), CUIVRE, { p: [0, 0.078, 0.185] }); f.pose(boite(0.065, 0.055, 0.03, 0.01), NOIR, { p: [0, 0.078, 0.2] })
    f.pose(boite(0.12, 0.14, 0.08, 0.025), CUIRC, { p: [-0.21, -0.02, 0.06], r: [0, -0.5, 0.08] }); f.pose(boite(0.13, 0.06, 0.09, 0.02), CUIR, { p: [-0.213, 0.035, 0.064], r: [0, -0.5, 0.08] })
    // Tablier de forgeron en trois pans
    f.pose(decoupe((s) => { s.moveTo(-0.14, 0.05); s.lineTo(0.14, 0.05); s.lineTo(0.165, -0.36); s.quadraticCurveTo(0, -0.45, -0.165, -0.36); s.closePath() }, 0.022, 0.006), CUIRC, { p: [0, 0.02, 0.16], r: [-0.08, 0, 0] }, { bas: 0.45 })
    for (const x of [-0.07, 0.07]) f.pose(boite(0.012, 0.3, 0.012), CUIR, { p: [x, -0.14, 0.19], r: [-0.08, 0, 0] })
    for (const s of [-1, 1]) f.pose(decoupe((q) => { q.moveTo(-0.1, 0.05); q.lineTo(0.1, 0.05); q.lineTo(0.13, -0.27); q.lineTo(0, -0.33); q.lineTo(-0.12, -0.26); q.closePath() }, 0.02, 0.005), ROUGE, { p: [s * 0.19, 0.02, -0.02], r: [0, s * 1.45, 0] }, { bas: 0.4 })
  })
  // La lanterne des Veilleurs, à la ceinture
  const lampe = membre(bassin, 'lampe', os, [0.24, 0.0, 0.06], (f) => {
    f.pose(rouleau(0.05, 0.055, 0.02, 8), CUIVRE, { p: [0, -0.18, 0] }); f.pose(cone(0.06, 0.05, 8, 0.02), CUIVRE, { p: [0, -0.045, 0] })
    for (let i = 0; i < 4; i++) f.pose(boite(0.01, 0.12, 0.01), CUIVRE, { p: [Math.cos(i * 1.571 + 0.78) * 0.05, -0.115, Math.sin(i * 1.571 + 0.78) * 0.05] })
    f.pose(new T.TorusGeometry(0.022, 0.006, 5, 10), CUIVRE, { p: [0, 0, 0] })
  })
  const verre = new T.Mesh(rouleau(0.034, 0.038, 0.1, 8), lueur('#ffb03a', 1.8)); verre.position.y = -0.115
  const h = halo3('#ffab40', 0.62, 0.75); h.position.y = -0.11
  lampe.add(verre, h)

  const torse = membre(bassin, 'torse', os, [0, 0.1, 0], (f) => {
    f.pose(tournee([[0.165, 0], [0.18, 0.08], [0.215, 0.2], [0.245, 0.31], [0.225, 0.4], [0.13, 0.46], [0.07, 0.48]], 18), LIN, { s: [1.08, 1, 0.76] }, { bas: 0.3 })
    // Plastron de cuir, coutures et sangle
    f.pose(decoupe((s) => { s.moveTo(-0.13, 0); s.lineTo(0.13, 0); s.lineTo(0.17, 0.24); s.quadraticCurveTo(0.1, 0.36, 0.09, 0.39); s.quadraticCurveTo(0, 0.31, -0.09, 0.39); s.quadraticCurveTo(-0.1, 0.36, -0.17, 0.24); s.closePath() }, 0.03, 0.008), CUIRC, { p: [0, 0.0, 0.15], r: [0.1, 0, 0] }, { bas: 0.3 })
    for (let i = 0; i < 4; i++) f.pose(boule(0.011, 6), CUIVRE, { p: [i % 2 ? 0.1 : -0.1, 0.07 + Math.floor(i / 2) * 0.13, 0.2 + Math.floor(i / 2) * 0.012] })
    f.pose(tube([[-0.23, 0.36, 0.02], [-0.12, 0.31, 0.19], [0.06, 0.15, 0.222], [0.2, 0.02, 0.12]], () => 0.022, 6), CUIR); f.pose(tube([[-0.23, 0.36, 0], [-0.1, 0.28, -0.18], [0.1, 0.12, -0.18], [0.2, 0.02, -0.08]], () => 0.022, 6), CUIR)
    f.pose(boite(0.05, 0.06, 0.02, 0.008), CUIVRE, { p: [-0.02, 0.215, 0.235], r: [0, 0, 0.85] })
    // Écharpe rouge
    f.pose(new T.TorusGeometry(0.105, 0.05, 8, 18), ROUGE, { p: [0, 0.455, 0.01], r: [1.45, 0, 0], s: [1.15, 1, 1] }, { bas: 0.35 }); f.pose(new T.TorusGeometry(0.1, 0.036, 8, 18), '#c04a36', { p: [0, 0.495, 0.0], r: [1.7, 0.1, 0], s: [1.1, 1, 1] })
  })
  const pan = membre(torse, 'echarpe', os, [-0.08, 0.45, -0.11], (f) => {
    f.pose(tube([[0, 0, 0], [-0.03, -0.12, -0.1], [-0.02, -0.28, -0.13], [-0.05, -0.42, -0.2]], (k) => 0.045 + k * 0.012, 5), ROUGE, { s: [1.3, 1, 0.45] }, { bas: 0.4 })
    f.pose(tube([[0.05, 0, 0], [0.06, -0.12, -0.09], [0.09, -0.26, -0.1], [0.08, -0.34, -0.16]], (k) => 0.035 + k * 0.01, 5), '#c04a36', { s: [1.3, 1, 0.45] }, { bas: 0.4 })
  })

  const tete = membre(torse, 'tete', os, [0, 0.5, 0.01], (f) => {
    f.pose(rouleau(0.058, 0.068, 0.1, 10), PEAU, { p: [0, 0.01, 0] })
    // Crâne, mâchoire, pommettes, nez
    f.pose(boule(0.132, 18), PEAU, { p: [0, 0.165, 0], s: [0.94, 1.08, 1] }, { bas: 0.1 }); f.pose(boite(0.17, 0.12, 0.17, 0.055), PEAU, { p: [0, 0.085, 0.032] }, { bas: 0.12 })
    f.pose(cone(0.028, 0.075, 6, 0.012), '#e0a077', { p: [0, 0.145, 0.14], r: [-0.28, 0, 0] }); f.pose(boule(0.022, 8), '#d98a64', { p: [0, 0.116, 0.152] })
    for (const s of [-1, 1]) {
      f.pose(boule(0.03, 8), PEAU, { p: [s * 0.128, 0.145, 0.0], s: [0.5, 1.1, 0.8] })
      f.pose(boule(0.027, 10), '#fdf4e4', { p: [s * 0.05, 0.175, 0.112], s: [1.05, 0.86, 0.6] }, { bas: 0, haut: 0, varie: 0 })
      f.pose(boule(0.0145, 8), '#3a2018', { p: [s * 0.049, 0.174, 0.1275], s: [1, 1.15, 0.5] }, { bas: 0, haut: 0, varie: 0 })
      f.pose(boule(0.0045, 5), '#ffffff', { p: [s * 0.049 + 0.006, 0.181, 0.135] }, { bas: 0, haut: 0, varie: 0 })
      // Sourcils épais, froncés
      f.pose(boite(0.072, 0.02, 0.026, 0.008), POIL, { p: [s * 0.052, 0.213, 0.127], r: [0.1, s * 0.25, s * 0.2] })
      // Favoris
      f.pose(galet(0.045), POIL, { p: [s * 0.115, 0.095, 0.035], s: [0.5, 1.2, 0.9] }, { facettes: true })
    }
    // Barbe tressée, en mèches
    for (let i = -3; i <= 3; i++) f.pose(tube([[i * 0.026, 0.09, 0.125 - Math.abs(i) * 0.014], [i * 0.028, 0.035, 0.15 - Math.abs(i) * 0.02], [i * 0.014, -0.045 + Math.abs(i) * 0.02, 0.155 - Math.abs(i) * 0.02]], (k) => 0.03 * (1 - k * 0.75), 6), i % 2 ? POIL : '#a04e26')
    for (const s of [-1, 1]) f.pose(tube([[s * 0.006, 0.106, 0.156], [s * 0.05, 0.1, 0.15], [s * 0.092, 0.068, 0.108]], (k) => 0.02 * (1 - k * 0.8), 6), '#a9552a')
    f.pose(rouleau(0.017, 0.015, 0.024, 8), CUIVRE, { p: [0, -0.03, 0.156] })
    // Cheveux : mèches rejetées vers l'arrière, tempes courtes
    f.pose(boule(0.138, 16), POIL, { p: [0, 0.193, -0.028], s: [0.98, 0.98, 0.98] })
    const r = f.r
    for (let i = 0; i < 19; i++) { const a = (i / 19 - 0.5) * 2.5, n = i % 3; f.pose(tube([[Math.sin(a) * 0.1, 0.25 + Math.cos(a) * 0.03, 0.075 - n * 0.07], [Math.sin(a) * 0.13, 0.315 + r() * 0.03 - Math.abs(a) * 0.035, 0.0 - n * 0.075], [Math.sin(a) * 0.155, 0.285 + r() * 0.05 - Math.abs(a) * 0.06, -0.11 - n * 0.07]], (k) => 0.034 * (1 - k * 0.92), 5, 7), i % 2 ? POIL : '#a9552a') }
    // Lunettes de forge relevées sur le front
    f.pose(new T.TorusGeometry(0.139, 0.011, 5, 22), CUIR, { p: [0, 0.232, -0.005], r: [1.42, 0, 0] })
    for (const s of [-1, 1]) { f.pose(rouleau(0.036, 0.04, 0.035, 12), CUIVRE, { p: [s * 0.047, 0.257, 0.118], r: [1.2, 0, 0] }); f.pose(rouleau(0.027, 0.027, 0.038, 12), '#f0b050', { p: [s * 0.047, 0.259, 0.122], r: [1.2, 0, 0] }, { bas: 0, haut: 0.5 }) }
  })

  for (const s of [-1, 1]) {
    const n = s < 0 ? 'G' : 'D'
    const bras = membre(torse, `bras${n}`, os, [s * 0.245, 0.385, 0], (f) => {
      f.pose(tube([[0, 0.02, 0], [s * 0.035, -0.11, 0], [s * 0.02, -0.25, 0]], (k) => 0.078 - k * 0.018 + Math.sin(k * 3.1) * 0.012, 10), LIN, {}, { bas: 0.35 })
      f.pose(new T.TorusGeometry(0.062, 0.018, 6, 12), LIN, { p: [s * 0.022, -0.235, 0], r: [1.57, 0, 0] })
      if (s < 0) { // Épaulière de fer, d'un seul côté
        f.pose(new T.SphereGeometry(0.115, 14, 8, 0, 6.3, 0, 1.5), FER, { p: [s * 0.02, 0.0, 0], s: [1.05, 0.95, 1.05] }, { haut: 0.4 }); f.pose(new T.TorusGeometry(0.118, 0.014, 6, 18), CUIVRE, { p: [s * 0.02, 0.005, 0], r: [1.57, 0, 0], s: [1.05, 1.05, 1] })
        f.pose(new T.SphereGeometry(0.1, 12, 6, 0, 6.3, 0.6, 0.95), '#747a90', { p: [s * 0.035, -0.065, 0] }, { haut: 0.3 }); f.pose(cone(0.022, 0.07, 6), CUIVRE, { p: [s * 0.03, 0.125, 0] })
      }
    })
    const avant = membre(bras, `avant${n}`, os, [s * 0.02, -0.25, 0], (f) => {
      f.pose(tube([[0, 0.02, 0], [0, -0.1, 0.005], [0, -0.215, 0.01]], (k) => 0.056 - k * 0.016 + Math.sin(k * 2.6) * 0.012, 10), PEAU)
      f.pose(tournee([[0.048, -0.2], [0.056, -0.19], [0.068, -0.07], [0.06, -0.06]], 12), CUIR); for (const y of [-0.09, -0.165]) f.pose(new T.TorusGeometry(0.064 - (y < -0.1 ? 0.007 : 0), 0.008, 5, 12), CUIVRE, { p: [0, y, 0], r: [1.57, 0, 0] })
    })
    membre(avant, `main${n}`, os, [0, -0.245, 0.01], (f) => {
      f.pose(boite(0.075, 0.085, 0.085, 0.028), CUIRC, { p: [0, -0.01, 0.005] })
      for (let i = 0; i < 4; i++) f.pose(tube([[(-0.03 + i * 0.02), -0.04, 0.035], [(-0.03 + i * 0.02), -0.06, 0.02], [(-0.03 + i * 0.02), -0.052, -0.015]], () => 0.013, 5, 5), PEAU)
      f.pose(tube([[-s * 0.035, 0, 0.03], [-s * 0.045, -0.035, 0.045], [-s * 0.02, -0.055, 0.045]], () => 0.014, 5, 5), PEAU)
    })
    const cuisse = membre(bassin, `cuisse${n}`, os, [s * 0.098, -0.05, 0], (f) => f.pose(tube([[0, 0.02, 0], [s * 0.012, -0.17, 0.012], [0, -0.35, 0.005]], (k) => 0.098 - k * 0.032, 10), '#5c4a66', {}, { bas: 0.35 }))
    membre(cuisse, `tibia${n}`, os, [0, -0.36, 0], (f) => {
      f.pose(boule(0.066, 10), '#5c4a66', { p: [0, 0.01, 0.01] }); f.pose(boite(0.1, 0.1, 0.04, 0.02), CUIR, { p: [0, -0.005, 0.062], r: [-0.08, 0, 0] })
      // Bottes à revers, sanglées
      f.pose(tournee([[0.055, -0.4], [0.062, -0.34], [0.062, -0.22], [0.078, -0.11], [0.084, -0.09]], 12), CUIR); f.pose(tournee([[0.082, -0.15], [0.1, -0.135], [0.103, -0.075], [0.085, -0.06]], 12), LIN)
      for (const y of [-0.2, -0.3]) { f.pose(new T.TorusGeometry(0.066, 0.011, 5, 12), CUIRC, { p: [0, y, 0], r: [1.57, 0, 0] }); f.pose(boite(0.03, 0.03, 0.014), CUIVRE, { p: [s * 0.04, y, 0.054], r: [0, s * 0.6, 0] }) }
      f.pose(boite(0.115, 0.085, 0.225, 0.036), CUIR, { p: [0, -0.4, 0.05] }); f.pose(boite(0.12, 0.028, 0.24, 0.01), NOIR, { p: [0, -0.438, 0.05] }); f.pose(boite(0.108, 0.058, 0.08, 0.026), FER, { p: [0, -0.397, 0.135] }, { haut: 0.3 })
    })
  }
  // Le marteau : manche ferré, tête fendue d'ambre
  const arme = membre(os.mainD, 'arme', os, [0, -0.03, 0.02], (f) => {
    f.pose(rouleau(0.02, 0.024, 1.02, 8), '#7a4c2c', { p: [0, 0.2, 0] }); for (const y of [-0.3, 0.02, 0.48]) f.pose(rouleau(0.029, 0.029, 0.045, 8), CUIVRE, { p: [0, y, 0] }); f.pose(cone(0.03, 0.07, 6), CUIVRE, { p: [0, -0.34, 0], r: [3.14, 0, 0] })
    f.dans({ p: [0, 0.71, 0] }, () => {
      f.pose(boite(0.24, 0.235, 0.36, 0.035), '#767c92', {}, { haut: 0.3 }); for (const z of [-0.21, 0.21]) { f.pose(boite(0.285, 0.28, 0.085, 0.025), FER, { p: [0, 0, z] }, { haut: 0.4 }); for (const a of [-1, 1]) for (const b of [-1, 1]) f.pose(boule(0.018, 6), CUIVRE, { p: [a * 0.108, b * 0.105, z * 1.21] }) }
      f.pose(boite(0.26, 0.055, 0.3, 0.012), CUIVRE, { p: [0, 0.1, 0] }); f.pose(cone(0.05, 0.1, 6), CUIVRE, { p: [0, 0.165, 0] })
    })
  })
  const ambre = new T.Mesh(boite(0.256, 0.07, 0.17, 0.02), lueur('#ff9d2e', 1.7)); ambre.position.y = 0.7; ambre.rotation.z = 0.12
  const ha = halo3('#ff9a3a', 0.95, 0.5); ha.position.y = 0.7
  arme.add(ambre, ha)

  return {
    racine, os,
    animer(t, { pas, coup = 0, touche = 0, vers = 0 }) {
      const R = (n: string, x: number, y = 0, z = 0) => os[n].rotation.set(x, y, z)
      const b = Math.sin(t * 2.1), m = pas === undefined ? 0 : Math.sin(pas)
      bassin.position.y = 0.86 + b * 0.006 + (pas === undefined ? -0.03 : Math.abs(Math.cos(pas)) * 0.05 - 0.02)
      R('bassin', 0, pas === undefined ? -0.35 : m * 0.15); R('torse', 0.06 + b * 0.012 - touche * 0.4, pas === undefined ? 0.2 : -m * 0.3); R('tete', 0.02 - b * 0.015, 0.16, 0); R('echarpe', 0.25 + Math.sin(t * 1.7) * 0.12 + Math.abs(m) * 0.5, 0, Math.sin(t * 1.3) * 0.08); R('lampe', -m * 0.4 + b * 0.04, 0, 0.08)
      if (pas === undefined) {
        // Garde : jambes écartées, marteau sur l'épaule, l'autre poing prêt.
        R('cuisseG', -0.42, 0.25, -0.17); R('tibiaG', 0.44); R('cuisseD', 0.22, -0.2, 0.2); R('tibiaD', 0.3)
        R('brasD', 0.35 + b * 0.02, 0, 0.42); R('avantD', -1.75, 0, -0.12); R('mainD', 0.35, 0, 0); R('arme', -0.1, 0.5, -0.28)
        R('brasG', -0.35 + b * 0.03, 0, -0.38); R('avantG', -1.25, 0.3, 0)
      } else {
        R('cuisseG', -m * 0.75); R('tibiaG', Math.max(0, Math.cos(pas)) * 0.9 + 0.1); R('cuisseD', m * 0.75); R('tibiaD', Math.max(0, -Math.cos(pas)) * 0.9 + 0.1)
        R('brasD', 0.3, 0, 0.35); R('avantD', -2.0); R('mainD', 0.35); R('arme', -0.35, 0, 0.05); R('brasG', m * 0.7, 0, -0.15); R('avantG', -0.6)
      }
      bassin.position.x = bassin.position.z = 0
      if (coup > 0) {
        // Garde, armé au-dessus de la tête, écrasement, puis retour en garde.
        const doux = (k: number) => k * k * (3 - 2 * k), k = coup < 0.4 ? doux(coup / 0.4) : coup < 0.5 ? 1 + ((coup - 0.4) / 0.1) ** 2 : coup < 0.68 ? 2 : 2 + doux((coup - 0.68) / 0.32)
        const cle = (...v: [number, number, number]) => { const l = [...v, v[0]], a = Math.min(2, Math.floor(k)); return l[a] + (l[a + 1] - l[a]) * (k - a) }
        const el = cle(0, 0.25, 1)
        bassin.position.x = Math.sin(vers) * 0.42 * el; bassin.position.z = Math.cos(vers) * 0.42 * el; bassin.position.y += cle(0, 0.05, -0.12)
        R('bassin', 0, cle(-0.35, vers - 0.3, vers + 0.15)); R('torse', cle(0.06, -0.3, 0.55), cle(0.2, -0.1, 0.1)); R('tete', cle(0, 0.2, -0.25), 0)
        R('brasD', cle(0.35, -2.5, -1.15), 0, cle(0.42, 0.15, -0.1)); R('avantD', cle(-1.75, -0.7, -0.2)); R('mainD', cle(0.35, 0.4, 0.4)); R('arme', cle(-0.1, 1.9, 2.35), cle(0.5, 0, 0), cle(-0.28, 0, 0))
        R('brasG', cle(-0.35, -2.4, -1.05), 0, cle(-0.38, 0.35, 0.45)); R('avantG', cle(-1.25, -0.8, -0.35))
        R('cuisseG', cle(-0.42, -0.6, -0.95), 0.1, -0.1); R('tibiaG', cle(0.44, 0.7, 0.75)); R('cuisseD', cle(0.22, 0.2, 0.6), 0, 0.12); R('tibiaD', cle(0.3, 0.3, 0.35))
      }
      h.material.opacity = 0.65 + Math.sin(t * 7) * 0.06; ha.material.opacity = 0.42 + Math.sin(t * 3) * 0.12
    },
  }
}
void galet
