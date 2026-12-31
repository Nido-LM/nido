import * as T from 'three'
import type { Allure } from '../allure'
import { OBJET } from '../objets'
import { boite, boule, cone, decoupe, Forge, galet, rouleau, tournee, tube } from './forge'
import { cle, membre, phase, type Os, type Patron, type Pose3D } from './pantin'

const FER = '#8d93a6', CUIVRE = '#d08a45', NOIR = '#38242a', AMBRE = '#ff9d2e', TAU = Math.PI * 2
const fonce = (c: string, k: number) => '#' + new T.Color(c).lerp(new T.Color('#2b1a30'), k).getHexString()
const clair = (c: string, k: number) => '#' + new T.Color(c).lerp(new T.Color('#fff0d0'), k).getHexString()

/** Héros et habitants : même squelette, costume selon la classe. */
export function humain(a: Allure): Patron {
  const os: Os = {}, racine = new T.Group(), [C1, C2, CUIR] = a.c, CUIRC = clair(CUIR, 0.28), PEAU = a.peau, POIL = a.cheveux, POILC = clair(POIL, 0.16)
  const k = a.classe, fem = a.corps === 1, L = k === 'cabosseur' ? 1.06 : fem ? 0.84 : 0.93, barbe = !fem && (k === 'cabosseur' || a.age === 'ancien' || a.coiffe === 4), blanc = a.age === 'ancien'
  const JAMBE = k === 'cabosseur' ? '#5c4a66' : k === 'plumette' ? fonce(CUIR, 0.15) : k === 'tintemps' ? fonce(C1, 0.45) : k === 'sevine' ? fonce(C1, 0.3) : fonce(CUIR, 0.1)

  const bassin = membre(racine, 'bassin', os, [0, 0.86, 0], (f) => {
    f.pose(tournee([[0.15, -0.12], [0.19, -0.04], [0.185, 0.07], [0.165, 0.12]], 14), JAMBE, { s: [1.02 * L, 1, 0.8] })
    f.pose(tournee([[0.192, 0.03], [0.205, 0.045], [0.205, 0.1], [0.192, 0.12]], 14), CUIR, { s: [1.02 * L, 1, 0.82] }); f.pose(boite(0.1, 0.09, 0.03, 0.015), CUIVRE, { p: [0, 0.075, 0.172] })
    const pan = (w: number, h: number, c: string, z: number, r: number, x = 0) => f.pose(decoupe((s) => { s.moveTo(-w, 0.05); s.lineTo(w, 0.05); s.lineTo(w * 1.2, -h); s.quadraticCurveTo(0, -h - 0.09, -w * 1.2, -h); s.closePath() }, 0.02, 0.005), c, { p: [x, 0.02, z], r: [-0.08, r, 0] }, { bas: 0.42 })
    if (k === 'cabosseur') {
      pan(0.14, 0.36, CUIRC, 0.16, 0); for (const s of [-1, 1]) { pan(0.1, 0.27, C1, -0.02, s * 1.45, s * 0.19); f.pose(boite(0.012, 0.3, 0.012), CUIR, { p: [s * 0.07, -0.14, 0.19], r: [-0.08, 0, 0] }) }
      f.pose(boite(0.12, 0.14, 0.08, 0.025), CUIRC, { p: [-0.21, -0.02, 0.06], r: [0, -0.5, 0.08] })
    } else if (k === 'plumette') {
      // Jupe de cuir en lanières, carquois à la hanche droite
      for (let i = 0; i < 11; i++) { const w = (i / 11) * TAU; f.pose(boite(0.095, 0.27, 0.022, 0.008), i % 2 ? C1 : CUIRC, { p: [Math.sin(w) * 0.2 * L, -0.1, Math.cos(w) * 0.16], r: [-0.22 * Math.cos(w), 0, 0.22 * Math.sin(w)] }, { bas: 0.3 }) }
      f.pose(boite(0.09, 0.11, 0.06, 0.02), CUIR, { p: [0.19, -0.03, 0.08], r: [0, 0.6, 0] })
    } else if (k === 'sevine' || (!k && fem)) {
      // Robe : grandes feuilles qui se recouvrent, ou jupe de village
      f.pose(tournee([[0.36, -0.62], [0.33, -0.5], [0.255, -0.2], [0.19, 0.06]], 18), k ? fonce(C1, 0.12) : C1, { s: [L, 1, 0.92] }, { bas: 0.42 })
      if (k) for (let j = 0; j < 3; j++) for (let i = 0; i < 11; i++) { const w = ((i + (j % 2) * 0.5) / 11) * TAU, R = 0.36 - j * 0.07; f.pose(decoupe((s) => { s.moveTo(0, 0.12); s.quadraticCurveTo(0.1, 0, 0, -0.17); s.quadraticCurveTo(-0.1, 0, 0, 0.12) }, 0.012, 0.004), j % 2 ? C1 : j ? clair(C1, 0.12) : C2, { p: [Math.sin(w) * R * L, -0.5 + j * 0.18, Math.cos(w) * R * 0.92], r: [-0.22, w, 0] }, { bas: 0.35 }) }
      else { pan(0.14, 0.46, C2, 0.2, 0); f.pose(new T.TorusGeometry(0.36, 0.014, 5, 22), C2, { p: [0, -0.6, 0], r: [1.571, 0, 0], s: [L, 0.92, 1] }) }
    } else if (k === 'tintemps') {
      // Pans d'un long manteau fendu, chaîne et grosse montre
      for (const s of [-1, 1]) f.pose(decoupe((q) => { q.moveTo(-0.13, 0.08); q.lineTo(0.12, 0.08); q.lineTo(0.17, -0.55); q.lineTo(0.02, -0.48); q.lineTo(-0.18, -0.6); q.closePath() }, 0.024, 0.006), C1, { p: [s * 0.15 * L, 0.02, -0.06], r: [0.1, s * 1.9, 0] }, { bas: 0.38 })
      pan(0.16, 0.5, C1, -0.17, Math.PI); f.pose(tube([[-0.14, 0.05, 0.15], [-0.04, -0.06, 0.2], [0.1, 0.03, 0.17]], () => 0.009, 5), CUIVRE)
      f.pose(rouleau(0.055, 0.055, 0.025, 14), CUIVRE, { p: [-0.05, -0.09, 0.2], r: [1.45, 0, 0] }); f.pose(rouleau(0.043, 0.043, 0.028, 14), '#fff0cf', { p: [-0.05, -0.09, 0.202], r: [1.45, 0, 0] })
    } else { pan(0.17, 0.2, C1, 0.13, 0); pan(0.17, 0.2, C1, -0.13, Math.PI); for (const s of [-1, 1]) pan(0.1, 0.2, C1, 0, s * 1.57, s * 0.18) }
  })
  if (k === 'cabosseur') membre(bassin, 'lampe', os, [0.24, 0, 0.06], (f) => {
    f.pose(rouleau(0.05, 0.055, 0.02, 8), CUIVRE, { p: [0, -0.18, 0] }); f.pose(cone(0.06, 0.05, 8, 0.02), CUIVRE, { p: [0, -0.045, 0] }); f.pose(rouleau(0.034, 0.038, 0.1, 8), '#ffb03a', { p: [0, -0.115, 0] }, { luit: 1.7, bas: 0 })
    for (let i = 0; i < 4; i++) f.pose(boite(0.01, 0.12, 0.01), CUIVRE, { p: [Math.cos(i * 1.571 + 0.78) * 0.05, -0.115, Math.sin(i * 1.571 + 0.78) * 0.05] })
  })

  const torse = membre(bassin, 'torse', os, [0, 0.1, 0], (f) => {
    const HAUT = k === 'cabosseur' ? C2 : k === 'plumette' ? C2 : C1
    f.pose(tournee(fem ? [[0.155, 0], [0.15, 0.08], [0.185, 0.2], [0.21, 0.3], [0.185, 0.39], [0.11, 0.45], [0.06, 0.48]] : [[0.165, 0], [0.18, 0.08], [0.215, 0.2], [0.245, 0.31], [0.225, 0.4], [0.13, 0.46], [0.07, 0.48]], 18), HAUT, { s: [1.03 * L, 1, 0.76] }, { bas: 0.3 })
    if (k === 'cabosseur') {
      f.pose(decoupe((s) => { s.moveTo(-0.13, 0); s.lineTo(0.13, 0); s.lineTo(0.17, 0.24); s.quadraticCurveTo(0.1, 0.36, 0.09, 0.39); s.quadraticCurveTo(0, 0.31, -0.09, 0.39); s.quadraticCurveTo(-0.1, 0.36, -0.17, 0.24); s.closePath() }, 0.03, 0.008), CUIRC, { p: [0, 0, 0.15], r: [0.1, 0, 0] }, { bas: 0.3 })
      for (let i = 0; i < 4; i++) f.pose(boule(0.011, 6), CUIVRE, { p: [i % 2 ? 0.1 : -0.1, 0.07 + Math.floor(i / 2) * 0.13, 0.2 + Math.floor(i / 2) * 0.012] })
      f.pose(tube([[-0.23, 0.36, 0.02], [-0.12, 0.31, 0.19], [0.06, 0.15, 0.222], [0.2, 0.02, 0.12]], () => 0.022, 6), CUIR); f.pose(tube([[-0.23, 0.36, 0], [-0.1, 0.28, -0.18], [0.1, 0.12, -0.18], [0.2, 0.02, -0.08]], () => 0.022, 6), CUIR)
      f.pose(new T.TorusGeometry(0.105, 0.05, 8, 18), C1, { p: [0, 0.455, 0.01], r: [1.45, 0, 0], s: [1.15, 1, 1] }, { bas: 0.35 }); f.pose(new T.TorusGeometry(0.1, 0.036, 8, 18), clair(C1, 0.12), { p: [0, 0.495, 0], r: [1.7, 0.1, 0], s: [1.1, 1, 1] })
    } else if (k === 'plumette') {
      // Corselet lacé, mantelet de plumes sur une épaule, carquois dans le dos
      f.pose(tournee([[0.162, 0], [0.158, 0.08], [0.193, 0.2], [0.21, 0.27]], 16), CUIRC, { s: [1.03 * L, 1, 0.78] }, { bas: 0.35 }); for (let i = 0; i < 4; i++) f.pose(boite(0.075, 0.01, 0.01), C2, { p: [0, 0.05 + i * 0.055, 0.14 + i * 0.008], r: [0, 0, i % 2 ? 0.35 : -0.35] })
      for (let j = 0; j < 3; j++) for (let i = 0; i < 12; i++) { const w = (i / 12) * TAU + j * 0.25, R = 0.115 + j * 0.052; f.pose(new T.OctahedronGeometry(0.07, 0), j === 1 ? C2 : j ? C1 : clair(C1, 0.18), { p: [Math.sin(w) * R * 1.35 * L, 0.45 - j * 0.045, Math.cos(w) * R], r: [0.5 * Math.cos(w), w, 0], s: [0.55, 1.15, 0.22] }) }
      f.dans({ p: [-0.07, 0.22, -0.19], r: [0.12, 0, 0.42] }, () => { f.pose(rouleau(0.062, 0.05, 0.42, 9), CUIR); f.pose(new T.TorusGeometry(0.063, 0.012, 5, 12), CUIVRE, { p: [0, 0.2, 0], r: [1.571, 0, 0] }); for (let i = 0; i < 5; i++) { const x = Math.cos(i * 1.3) * 0.03, z = Math.sin(i * 1.3) * 0.03; f.pose(rouleau(0.006, 0.006, 0.2, 4), '#d8b078', { p: [x, 0.27, z] }); f.pose(boite(0.034, 0.075, 0.008), i % 2 ? '#f3e2c4' : C1, { p: [x, 0.34, z], r: [0, i, 0] }) } })
    } else if (k === 'sevine') {
      // Col de pétales et liane fleurie
      for (let i = 0; i < 12; i++) { const w = (i / 12) * TAU; f.pose(decoupe((s) => { s.moveTo(0, 0); s.quadraticCurveTo(0.065, 0.08, 0, 0.18); s.quadraticCurveTo(-0.065, 0.08, 0, 0) }, 0.01, 0.003), i % 2 ? C2 : clair(C2, 0.25), { p: [Math.sin(w) * 0.09 * L, 0.42, Math.cos(w) * 0.075], r: [1.15, w, 0] }) }
      f.pose(tube([[-0.17, 0.34, 0.08], [-0.06, 0.2, 0.17], [0.08, 0.12, 0.155], [0.17, 0.02, 0.04]], () => 0.014, 5), '#5f8a3a'); for (const [x, y, z, c] of [[-0.1, 0.25, 0.165, '#ffd9ea'], [0.04, 0.14, 0.17, '#fff0a8'], [0.14, 0.06, 0.12, '#ffd9ea']] as const) for (let i = 0; i < 5; i++) f.pose(boule(0.017, 6), c, { p: [x + Math.cos(i * 1.257) * 0.022, y + Math.sin(i * 1.257) * 0.022, z + 0.015] }, { bas: 0 })
    } else if (k === 'tintemps') {
      // Revers, boutons, et une demi-couronne de clochettes sur les épaules
      f.pose(decoupe((s) => { s.moveTo(0, 0); s.lineTo(0.09, 0.36); s.lineTo(-0.09, 0.36); s.closePath() }, 0.02, 0.004), C2, { p: [0, 0.05, 0.158], r: [0.06, 0, 0] }); for (const s of [-1, 1]) f.pose(decoupe((q) => { q.moveTo(0, 0); q.lineTo(s * 0.09, 0.32); q.lineTo(s * 0.02, 0.4); q.closePath() }, 0.024, 0.006), clair(C1, 0.16), { p: [s * 0.015, 0.05, 0.17], r: [0.05, s * 0.25, 0] })
      f.pose(tournee([[0.2, 0.3], [0.235, 0.33], [0.2, 0.42], [0.1, 0.48]], 16), CUIR, { s: [1.12 * L, 1, 0.86] }); for (let i = 0; i < 7; i++) { const w = -1.3 + i * 0.433; f.pose(tournee([[0.032, 0], [0.026, 0.02], [0.018, 0.045], [0.002, 0.055]], 8), CUIVRE, { p: [Math.sin(w) * 0.25 * L, 0.26, Math.cos(w) * 0.195] }, { haut: 0.4 }) }
      f.pose(tournee([[0.085, 0.44], [0.12, 0.56], [0.1, 0.56], [0.07, 0.46]], 14), C1, { s: [1.1, 1, 1] })
    } else {
      f.pose(new T.TorusGeometry(0.075, 0.02, 6, 16), C2, { p: [0, 0.455, 0.01], r: [1.45, 0, 0], s: [1.2, 1, 1] }); f.pose(decoupe((s) => { s.moveTo(-0.11, 0); s.lineTo(0.11, 0); s.lineTo(0.13, 0.3); s.lineTo(-0.13, 0.3); s.closePath() }, 0.02, 0.005), C2, { p: [0, 0, 0.15], r: [0.08, 0, 0] }, { bas: 0.3 })
      for (const s of [-1, 1]) f.pose(tube([[s * 0.1, 0.28, 0.185], [s * 0.13, 0.42, 0.08], [s * 0.1, 0.36, -0.13]], () => 0.014, 5), CUIRC)
    }
  })
  const etoffe = OBJET[a.cape ?? '']?.ico, ruban = k === 'cabosseur' ? C1 : null
  if (etoffe || ruban) membre(torse, 'echarpe', os, [0, 0.44, -0.12], (f) => {
    if (etoffe) {
      f.pose(decoupe((s) => { s.moveTo(-0.15, 0.03); s.lineTo(0.15, 0.03); s.quadraticCurveTo(0.24, -0.4, 0.27, -0.88); s.lineTo(0.13, -0.82); s.lineTo(0, -0.92); s.lineTo(-0.13, -0.82); s.lineTo(-0.27, -0.88); s.quadraticCurveTo(-0.24, -0.4, -0.15, 0.03) }, 0.022, 0.008), etoffe[1], { p: [0, 0, -0.04] }, { bas: 0.4 })
      f.pose(boite(0.5, 0.04, 0.034, 0.012), etoffe[2], { p: [0, -0.8, -0.03] }); f.pose(new T.TorusGeometry(0.13, 0.045, 7, 16), etoffe[2], { p: [0, 0.03, 0.12], r: [1.45, 0, 0], s: [1.25, 1.05, 1] })
    } else for (const [x, c, e] of [[-0.08, ruban!, 0.045], [-0.02, clair(ruban!, 0.12), 0.035]] as const) f.pose(tube([[x, 0.02, 0], [x - 0.02, -0.12, -0.1], [x + (e < 0.04 ? 0.05 : 0), -0.28, -0.13], [x, -0.42, -0.19]], (q) => e + q * 0.012, 5), c, { s: [1.2, 1, 0.45] }, { bas: 0.4 })
  })

  membre(torse, 'tete', os, [0, 0.5, 0.01], (f) => tete(f, a, { PEAU, POIL: blanc ? '#e8e0d6' : POIL, POILC: blanc ? '#fffaf0' : POILC, barbe, fem, CUIR, C1 }))

  const nue = k === 'cabosseur' || k === 'plumette', MANCHE = k === 'cabosseur' || k === 'plumette' ? C2 : C1
  for (const s of [-1, 1]) {
    const n = s < 0 ? 'G' : 'D', e = fem ? 0.82 : k === 'cabosseur' ? 1.08 : 0.92
    const bras = membre(torse, `bras${n}`, os, [s * 0.235 * L, 0.385, 0], (f) => {
      f.pose(tube([[0, 0.02, 0], [s * 0.035, -0.11, 0], [s * 0.02, -0.25, 0]], (q) => (0.076 - q * 0.02 + Math.sin(q * 3.1) * 0.01) * e, 10), MANCHE, {}, { bas: 0.35 })
      f.pose(boule(0.077 * e, 10), MANCHE, { p: [0, 0.005, 0] }); if (nue) f.pose(new T.TorusGeometry(0.058 * e, 0.016, 6, 12), MANCHE, { p: [s * 0.022, -0.235, 0], r: [1.57, 0, 0] })
      if (k === 'cabosseur' && s < 0) {
        f.pose(new T.SphereGeometry(0.115, 14, 8, 0, 6.3, 0, 1.5), FER, { p: [s * 0.02, 0, 0], s: [1.05, 0.95, 1.05] }, { haut: 0.4 }); f.pose(new T.TorusGeometry(0.118, 0.014, 6, 18), CUIVRE, { p: [s * 0.02, 0.005, 0], r: [1.57, 0, 0], s: [1.05, 1.05, 1] }); f.pose(cone(0.022, 0.07, 6), CUIVRE, { p: [s * 0.03, 0.125, 0] })
      }
    })
    const avant = membre(bras, `avant${n}`, os, [s * 0.02, -0.25, 0], (f) => {
      f.pose(tube([[0, 0.02, 0], [0, -0.1, 0.005], [0, -0.215, 0.01]], (q) => (0.053 - q * 0.016 + Math.sin(q * 2.6) * 0.012) * e, 10), nue ? PEAU : MANCHE)
      if (k === 'sevine' || k === 'tintemps') f.pose(tournee([[0.1, -0.22], [0.105, -0.2], [0.055, -0.03], [0.05, -0.02]], 12), k === 'sevine' ? C1 : clair(C1, 0.14), {}, { bas: 0.35 })
      else { f.pose(tournee([[0.048, -0.2], [0.056, -0.19], [0.066, -0.07], [0.058, -0.06]], 12), CUIR, { s: [e, 1, e] }); f.pose(new T.TorusGeometry(0.062 * e, 0.008, 5, 12), CUIVRE, { p: [0, -0.09, 0], r: [1.57, 0, 0] }) }
    })
    membre(avant, `main${n}`, os, [0, -0.245, 0.01], (f) => {
      f.pose(boite(0.068, 0.08, 0.08, 0.026), k === 'cabosseur' || k === 'plumette' ? CUIRC : PEAU, { p: [0, -0.01, 0.005] })
      for (let i = 0; i < 4; i++) f.pose(tube([[-0.027 + i * 0.018, -0.04, 0.032], [-0.027 + i * 0.018, -0.058, 0.018], [-0.027 + i * 0.018, -0.05, -0.012]], () => 0.012, 5, 4), PEAU)
      f.pose(tube([[-s * 0.033, 0, 0.03], [-s * 0.042, -0.035, 0.043], [-s * 0.018, -0.052, 0.043]], () => 0.013, 5, 4), PEAU)
    })
    const cuisse = membre(bassin, `cuisse${n}`, os, [s * 0.095 * L, -0.05, 0], (f) => f.pose(tube([[0, 0.02, 0], [s * 0.012, -0.17, 0.012], [0, -0.35, 0.005]], (q) => (0.095 - q * 0.032) * (fem ? 0.92 : 1), 10), JAMBE, {}, { bas: 0.35 }))
    membre(cuisse, `tibia${n}`, os, [0, -0.36, 0], (f) => {
      const rev = etoffeBotte(a, C2)
      f.pose(boule(0.063, 10), JAMBE, { p: [0, 0.01, 0.01] })
      f.pose(tournee([[0.055, -0.4], [0.06, -0.34], [0.06, -0.22], [0.074, -0.11], [0.08, -0.09]], 12), CUIR); f.pose(tournee([[0.078, -0.15], [0.094, -0.135], [0.097, -0.085], [0.08, -0.07]], 12), rev)
      f.pose(new T.TorusGeometry(0.064, 0.01, 5, 12), CUIRC, { p: [0, -0.25, 0], r: [1.57, 0, 0] }); f.pose(boite(0.028, 0.028, 0.014), CUIVRE, { p: [s * 0.04, -0.25, 0.052], r: [0, s * 0.6, 0] })
      f.pose(boite(0.108, 0.085, 0.215, 0.036), CUIR, { p: [0, -0.4, 0.048] }); f.pose(boite(0.113, 0.026, 0.23, 0.01), NOIR, { p: [0, -0.438, 0.048] }); if (k === 'cabosseur') f.pose(boite(0.108, 0.058, 0.08, 0.026), FER, { p: [0, -0.397, 0.13] }, { haut: 0.3 })
    })
  }
  if (k) membre(k === 'plumette' ? os.mainG : os.mainD, 'arme', os, [0, -0.03, 0.02], (f) => arme(f, a.arme ?? { cabosseur: 'maillet', plumette: 'arc_noisetier', sevine: 'baton_saule', tintemps: 'cloche_fele' }[k]))
  os.tete.scale.setScalar(1.42)
  for (const n of ['mainG', 'mainD']) os[n].scale.setScalar(1.2)
  if (a.age === 'enfant') { racine.scale.setScalar(0.72); os.tete.scale.setScalar(1.6) }
  const gr = new T.Group(); gr.add(racine)
  return { racine: gr, animer: (o, t, p) => bouger(o, t, p, a.arme === 'pelle_royale' ? 'marteau' : k === 'cabosseur' ? 'marteau' : k === 'plumette' ? 'arc' : k === 'sevine' ? 'baton' : k ? 'cloche' : 'rien', fem || k === 'sevine') }
}
const etoffeBotte = (a: Allure, c: string) => (a.classe === 'plumette' || a.classe === 'tintemps' ? a.c[0] : c)

function tete(f: Forge, a: Allure, { PEAU, POIL, POILC, barbe, fem, CUIR, C1 }: { PEAU: string; POIL: string; POILC: string; barbe: boolean; fem: boolean; CUIR: string; C1: string }) {
  const net = { bas: 0, haut: 0, varie: 0, fin: true }, r = f.r, couvert = !!a.chapeau, m = fem ? 0.82 : 1
  f.pose(rouleau(0.054 * m, 0.064 * m, 0.1, 10), PEAU, { p: [0, 0.01, 0] })
  f.pose(boule(0.132, 18), PEAU, { p: [0, 0.165, 0], s: [0.94, 1.08, 1] }, { bas: 0.1 }); f.pose(boite(0.17 * (fem ? 0.84 : 1), 0.12, 0.17 * (fem ? 0.92 : 1), 0.055), PEAU, { p: [0, fem ? 0.092 : 0.085, 0.032] }, { bas: 0.12 })
  f.pose(cone(0.026 * m, 0.07 * m, 6, 0.012 * m), clair(PEAU, 0.12), { p: [0, 0.145, 0.137], r: [-0.28, 0, 0] }); f.pose(boule(0.02 * m, 8), fonce(PEAU, 0.08), { p: [0, 0.118, 0.148] })
  for (const s of [-1, 1]) {
    f.pose(boule(0.03, 8), PEAU, { p: [s * 0.128, 0.145, 0], s: [0.5, 1.1, 0.8] })
    f.pose(boule(fem ? 0.043 : 0.039, 12), '#fffaf0', { p: [s * 0.053, 0.172, 0.108], s: [0.92, 1.12, 0.62] }, net); f.pose(boule(fem ? 0.027 : 0.023, 10), fem ? '#35583a' : '#3a2018', { p: [s * 0.048, 0.17, 0.127], s: [0.9, 1.25, 0.5] }, net); f.pose(boule(0.0095, 6), '#ffffff', { p: [s * 0.048 + 0.008, 0.184, 0.138] }, net)
    if (fem) f.pose(boite(0.066, 0.011, 0.02, 0.004), '#3a2018', { p: [s * 0.058, 0.214, 0.119], r: [0, s * 0.3, -s * 0.22] }, net)
    f.pose(boite(fem ? 0.06 : 0.082, fem ? 0.016 : 0.028, 0.03, 0.007), POIL, { p: [s * 0.055, fem ? 0.24 : 0.234, 0.122], r: [0.1, s * 0.25, s * (a.classe === 'cabosseur' ? 0.2 : fem ? -0.06 : 0.06)] })
    f.pose(boule(0.026, 7), '#f08a70', { p: [s * 0.078, 0.118, 0.1], s: [1, 0.6, 0.3] }, net)
  }
  if (!barbe) f.pose(tube([[-0.03, 0.083, 0.112], [0, 0.074, 0.12], [0.034, 0.087, 0.11]], () => 0.0095, 5), '#8a2f30', {}, net)
  else {
    const long = a.classe === 'cabosseur' || a.age === 'ancien'
    for (let i = -3; i <= 3; i++) f.pose(tube([[i * 0.026, 0.09, 0.125 - Math.abs(i) * 0.014], [i * 0.028, 0.035, 0.15 - Math.abs(i) * 0.02], [i * 0.014, (long ? -0.045 : 0.01) + Math.abs(i) * 0.02, 0.155 - Math.abs(i) * 0.02]], (q) => 0.03 * (1 - q * 0.75), 6), i % 2 ? POIL : POILC)
    for (const s of [-1, 1]) { f.pose(tube([[s * 0.006, 0.106, 0.156], [s * 0.05, 0.1, 0.15], [s * 0.092, 0.068, 0.108]], (q) => 0.02 * (1 - q * 0.8), 6), POILC); f.pose(galet(0.045), POIL, { p: [s * 0.115, 0.095, 0.035], s: [0.5, 1.2, 0.9] }, { facettes: true }) }
  }
  // Six coiffures
  const c = a.coiffe, meche = (p: [number, number, number][], e = 0.034, q = r() < 0.5) => f.pose(tube(p, (u) => e * (1 - u * 0.9), 5, 6), q ? POIL : POILC)
  f.pose(boule(0.139, 16), POIL, { p: [0, 0.19, -0.026] }, { bas: 0.15 })
  if (couvert) { for (const s of [-1, 1]) for (let i = 0; i < 3; i++) meche([[s * 0.12, 0.2, 0.03 - i * 0.05], [s * 0.145, 0.12, 0.02 - i * 0.05], [s * 0.13, c === 3 || c === 5 || fem ? -0.06 : 0.07, 0.01 - i * 0.05]], 0.03) }
  else if (c === 0) for (let i = 0; i < 19; i++) { const w = (i / 19 - 0.5) * 2.5, n = i % 3; meche([[Math.sin(w) * 0.1, 0.25 + Math.cos(w) * 0.03, 0.075 - n * 0.07], [Math.sin(w) * 0.13, 0.315 + r() * 0.03 - Math.abs(w) * 0.035, -n * 0.075], [Math.sin(w) * 0.155, 0.285 + r() * 0.05 - Math.abs(w) * 0.06, -0.11 - n * 0.07]]) }
  else if (c === 1) for (let i = 0; i < 26; i++) { const w = i * 2.4, u = Math.sqrt(i / 26); f.pose(galet(0.048, 1), i % 2 ? POIL : POILC, { p: [Math.sin(w) * u * 0.13, 0.2 + Math.sqrt(1 - u * u) * 0.13, Math.cos(w) * u * 0.115 - 0.03] }, { bosse: 0.02 }) }
  else if (c === 2) { for (let i = 0; i < 9; i++) { const w = -1.2 + i * 0.3; meche([[Math.sin(w) * 0.09, 0.3, 0.06], [Math.sin(w) * 0.14, 0.27, 0.1 * Math.cos(w)], [Math.sin(w) * 0.15, 0.21, 0.115 * Math.cos(w)]], 0.03) } for (const s of [-1, 1]) { f.pose(tube([[s * 0.12, 0.2, -0.05], [s * 0.17, 0.08, -0.06], [s * 0.16, -0.08, -0.02], [s * 0.15, -0.2, 0.03]], (u) => 0.034 + Math.sin(u * 19) * 0.007 - u * 0.012, 7, 18), POILC); f.pose(new T.TorusGeometry(0.02, 0.009, 5, 10), C1, { p: [s * 0.15, -0.18, 0.02], r: [1.3, 0, 0] }) } }
  else if (c === 3) { f.pose(boule(0.075, 12), POILC, { p: [0, 0.33, -0.07] }, { bosse: 0.012 }); for (let i = 0; i < 8; i++) { const w = -1.25 + i * 0.36; meche([[0, 0.325, -0.03], [Math.sin(w) * 0.12, 0.28, 0.06 * Math.cos(w)], [Math.sin(w) * 0.145, 0.2, 0.1 * Math.cos(w)]], 0.032) } }
  else if (c === 4) for (let i = 0; i < 15; i++) { const w = -1.9 + i * 0.27; meche([[0.03, 0.325, 0], [Math.sin(w) * 0.13, 0.28, Math.cos(w) * 0.105], [Math.sin(w) * 0.155, 0.185, Math.cos(w) * 0.105 - 0.02]], 0.036) }
  else { for (let i = 0; i < 17; i++) { const w = 0.95 + i * 0.27; meche([[0, 0.32, -0.02], [Math.sin(w) * 0.15, 0.2, Math.cos(w) * 0.13], [Math.sin(w) * 0.175, 0.02, Math.cos(w) * 0.14 - 0.02], [Math.sin(w) * 0.15, -0.16 - r() * 0.05, Math.cos(w) * 0.13 - 0.03]], 0.042) } for (let i = 0; i < 5; i++) { const w = -0.9 + i * 0.35; meche([[0.05, 0.32, 0.03], [Math.sin(w) * 0.1, 0.29, 0.1], [Math.sin(w) * 0.13, 0.22, 0.12]], 0.03) } }
  if (a.classe === 'cabosseur' && !couvert) {
    f.pose(new T.TorusGeometry(0.139, 0.011, 5, 22), CUIR, { p: [0, 0.232, -0.005], r: [1.42, 0, 0] })
    for (const s of [-1, 1]) { f.pose(rouleau(0.036, 0.04, 0.035, 12), CUIVRE, { p: [s * 0.047, 0.257, 0.118], r: [1.2, 0, 0] }); f.pose(rouleau(0.027, 0.027, 0.038, 12), '#f0b050', { p: [s * 0.047, 0.259, 0.122], r: [1.2, 0, 0] }, { bas: 0, haut: 0.5 }) }
  } else if (a.classe === 'plumette' && !couvert) for (const [x, w, col] of [[0.1, 0.5, C1], [0.12, 0.85, '#f3e2c4']] as const) f.pose(new T.OctahedronGeometry(0.1, 0), col, { p: [x, 0.33, -0.07], r: [-0.7, 0, -w], s: [0.24, 1.35, 0.1] })
  else if (a.classe === 'sevine' && !couvert) for (let i = 0; i < 11; i++) { const w = i * 0.571; f.pose(new T.OctahedronGeometry(0.045, 0), i % 3 ? '#7fae4a' : '#ffc4dc', { p: [Math.sin(w) * 0.137, 0.262, Math.cos(w) * 0.13 - 0.01], r: [0.4, w, 0.5], s: [0.7, 1.2, 0.35] }) }
  else if (a.classe === 'tintemps' && !couvert) { f.pose(new T.TorusGeometry(0.03, 0.007, 6, 16), CUIVRE, { p: [0.05, 0.175, 0.133] }); f.pose(tube([[0.08, 0.17, 0.128], [0.115, 0.08, 0.08], [0.1, 0, 0.06]], () => 0.004, 4), CUIVRE) }
  // Chapeaux
  const o = OBJET[a.chapeau ?? '']?.ico
  if (!o) return
  const [forme, A, B] = o
  if (forme === 'bonnet') { f.pose(tournee([[0.162, 0.2], [0.158, 0.27], [0.12, 0.34], [0.07, 0.4], [0.02, 0.44]], 16), A, { p: [0, 0, -0.012] }); f.pose(new T.TorusGeometry(0.157, 0.032, 8, 20), B, { p: [0, 0.222, -0.01], r: [1.5, 0, 0] }); f.pose(tube([[0, 0.42, -0.02], [0.07, 0.47, -0.06], [0.15, 0.4, -0.1], [0.17, 0.3, -0.11]], (u) => 0.042 * (1 - u * 0.6), 7), A); f.pose(boule(0.036, 10), '#f7c544', { p: [0.172, 0.27, -0.11] }, { haut: 0.4 }) }
  else if (forme === 'paille') { f.pose(tournee([[0.33, 0.235], [0.325, 0.25], [0.16, 0.272], [0.15, 0.36], [0.11, 0.4], [0.01, 0.41]], 20), A, { r: [-0.1, 0, 0.05] }, { bosse: 0.012 }); f.pose(new T.TorusGeometry(0.153, 0.02, 6, 20), B, { p: [0, 0.29, 0], r: [1.47, 0, 0] }); for (let i = 0; i < 3; i++) f.pose(tube([[0.13, 0.29, 0.06], [0.19, 0.36 + i * 0.02, 0.05 - i * 0.03], [0.22, 0.44, 0.02 - i * 0.05]], (u) => (u > 0.6 ? 0.017 : 0.005), 5), '#f0c25a') }
  else { f.pose(tournee([[0.15, 0.235], [0.156, 0.245], [0.156, 0.3], [0.15, 0.31]], 18), A, {}, { haut: 0.4 }); for (let i = 0; i < 7; i++) { const w = i * 0.898; f.pose(cone(0.034, i ? 0.12 : 0.17, 4), i ? A : AMBRE, { p: [Math.sin(w) * 0.148, i ? 0.35 : 0.37, Math.cos(w) * 0.148] }, i ? {} : { luit: 1.5 }); f.pose(boule(0.014, 6), B, { p: [Math.sin(w) * 0.16, 0.272, Math.cos(w) * 0.16] }) } }
}

export function arme(f: Forge, id: string) {
  const o = OBJET[id], [forme, A, B] = o?.ico ?? ['marteau', '#a87646', '#8b8f98'], riche = (o?.niveau ?? 1) >= 10
  if (forme === 'marteau' || forme === 'pelle') {
    f.pose(rouleau(0.02, 0.024, 1.02, 8), forme === 'pelle' ? A : '#7a4c2c', { p: [0, 0.2, 0] }); for (const y of [-0.3, 0.02, 0.48]) f.pose(rouleau(0.029, 0.029, 0.045, 8), CUIVRE, { p: [0, y, 0] })
    if (forme === 'pelle') { f.pose(decoupe((s) => { s.moveTo(-0.15, 0); s.lineTo(0.15, 0); s.lineTo(0.14, 0.24); s.quadraticCurveTo(0, 0.42, -0.14, 0.24); s.closePath() }, 0.03, 0.01), B, { p: [0, 0.68, -0.015] }, { haut: 0.4 }); f.pose(cone(0.05, 0.16, 5), AMBRE, { p: [0, 0.78, 0.04] }, { luit: 1.4 }); return }
    const fin = (o?.niveau ?? 1) === 1, m = fin ? 0.86 : 1
    f.dans({ p: [0, 0.71, 0], s: m }, () => {
      f.pose(boite(0.24, 0.235, 0.36, 0.035), fin ? A : riche ? '#565068' : B, {}, { haut: 0.3 }); for (const z of [-0.21, 0.21]) { f.pose(boite(0.285, 0.28, 0.085, 0.025), fin ? FER : riche ? '#7a7f98' : FER, { p: [0, 0, z] }, { haut: 0.4 }); for (const x of [-1, 1]) for (const y of [-1, 1]) f.pose(boule(0.018, 6), CUIVRE, { p: [x * 0.108, y * 0.105, z * 1.21] }) }
      f.pose(boite(0.26, 0.055, 0.3, 0.012), CUIVRE, { p: [0, 0.1, 0] }); if (!fin) f.pose(cone(0.05, 0.1, 6), CUIVRE, { p: [0, 0.165, 0] })
      if (riche) { f.pose(boite(0.262, 0.07, 0.17, 0.02), AMBRE, { r: [0, 0, 0.12] }, { luit: 1.6, bas: 0 }); for (const x of [-1, 1]) f.pose(cone(0.04, 0.16, 5), AMBRE, { p: [x * 0.09, 0.17, 0.05], r: [0, 0, -x * 0.4] }, { luit: 1.3 }) }
    })
  } else if (forme === 'arc') {
    // Tenu verticalement, la corde vers l'archère
    f.pose(tube([[0, -0.62, -0.17], [0, -0.42, 0.02], [0, -0.1, 0.06], [0, 0.1, 0.06], [0, 0.42, 0.02], [0, 0.62, -0.17]], (u) => 0.026 - Math.abs(u - 0.5) * 0.028, 7, 24), A); f.pose(rouleau(0.034, 0.034, 0.17, 8), B, { p: [0, 0, 0.062] }); f.pose(tube([[0, -0.61, -0.17], [0, 0, -0.18], [0, 0.61, -0.17]], () => 0.005, 4, 6), '#f6ecd6')
    for (const s of [-1, 1]) { if (riche) f.pose(cone(0.032, 0.14, 5), AMBRE, { p: [0, s * 0.63, -0.19], r: [s > 0 ? -0.5 : 3.64, 0, 0] }, { luit: 1.4 }); else if ((o?.niveau ?? 1) > 1) f.pose(rouleau(0.045, 0.045, 0.02, 12), CUIVRE, { p: [0, s * 0.5, -0.04], r: [0, 0, 1.571] }) }
  } else if (forme === 'baton') {
    f.pose(tube([[0, -0.72, 0], [0.015, -0.2, 0.01], [-0.012, 0.3, 0], [0.03, 0.62, 0], [0.12, 0.78, 0], [0.08, 0.92, 0], [-0.03, 0.88, 0], [-0.03, 0.78, 0]], (u) => 0.026 * (1 - u * 0.35), 7, 40), A, {}, { bosse: 0.008 })
    f.pose(boule(0.058, 12), B, { p: [0.03, 0.81, 0] }, { luit: 1.2, bas: 0.2, haut: 0.4 }); for (const [y, s] of [[0.5, 1], [0.64, -1], [0.28, -1]]) f.pose(new T.OctahedronGeometry(0.06, 0), '#8fc04f', { p: [s * 0.05, y, 0], r: [0, 0, -s * 0.9], s: [0.5, 1.2, 0.25] })
  } else {
    // La cloche : un manche court, une robe de métal, un battant
    f.pose(rouleau(0.02, 0.024, 0.4, 8), '#6a4634', { p: [0, 0.05, 0] }); f.pose(new T.TorusGeometry(0.035, 0.011, 6, 12), CUIVRE, { p: [0, -0.17, 0] })
    const g = riche ? 1.3 : (o?.niveau ?? 1) > 1 ? 1.12 : 1
    f.dans({ p: [0, 0.27, 0], s: g }, () => { f.pose(tournee([[0.012, 0], [0.06, 0.012], [0.085, 0.06], [0.095, 0.16], [0.15, 0.27], [0.155, 0.285], [0.135, 0.285], [0.08, 0.16], [0.01, 0.05]], 18), A, {}, { haut: 0.4 }); f.pose(new T.TorusGeometry(0.098, 0.01, 5, 18), B, { p: [0, 0.165, 0], r: [1.571, 0, 0] }); f.pose(boule(0.04, 9), riche ? AMBRE : B, { p: [0, 0.27, 0] }, riche ? { luit: 1.6 } : {}) })
  }
}

type Arme = 'marteau' | 'arc' | 'baton' | 'cloche' | 'rien'
function bouger(os: Os, t: number, p: Pose3D, ar: Arme, robe: boolean) {
  const R = (n: string, x: number, y = 0, z = 0) => os[n]?.rotation.set(x, y, z)
  const b = Math.sin(t * 2.1), marche = p.pas !== null, m = marche ? Math.sin(p.pas!) : 0, mc = marche ? Math.cos(p.pas!) : 0, amp = robe ? 0.5 : 0.75, k = phase(p.coup)
  os.bassin.position.set(0, 0.86 + b * 0.006 + (marche ? Math.abs(mc) * 0.05 - 0.02 : -0.015), 0)
  R('bassin', 0, marche ? m * 0.15 : ar === 'rien' ? 0 : -0.3); R('torse', 0.05 + b * 0.012 - p.touche * 0.45 + (marche ? 0.1 : 0), marche ? -m * 0.3 : ar === 'rien' ? 0 : 0.18); R('tete', 0.02 - b * 0.015, marche || ar === 'rien' ? Math.sin(t * 0.6) * 0.12 : 0.14)
  R('echarpe', 0.12 + Math.sin(t * 1.7) * 0.06 + Math.abs(m) * 0.45 + (marche ? 0.2 : 0), 0, Math.sin(t * 1.3) * 0.05); R('lampe', -m * 0.4 + b * 0.04, 0, 0.08)
  if (marche) { R('cuisseG', -m * amp); R('tibiaG', Math.max(0, mc) * 0.9 + 0.1); R('cuisseD', m * amp); R('tibiaD', Math.max(0, -mc) * 0.9 + 0.1); R('brasG', m * 0.7, 0, -0.15); R('avantG', -0.6); R('brasD', -m * 0.7, 0, 0.15); R('avantD', -0.6); R('mainD', 0); R('mainG', 0) }
  else if (ar === 'rien') { R('cuisseG', 0, 0.1, -0.05); R('tibiaG', 0.05); R('cuisseD', 0, -0.1, 0.05); R('tibiaD', 0.05); R('brasG', 0.05, 0, -0.16 + b * 0.02); R('avantG', -0.3); R('brasD', 0.05, 0, 0.16 - b * 0.02); R('avantD', -0.3) }
  else { R('cuisseG', -0.32, 0.2, -0.12); R('tibiaG', 0.34); R('cuisseD', 0.16, -0.2, 0.15); R('tibiaD', 0.2); R('brasG', -0.3 + b * 0.03, 0, -0.32); R('avantG', -1.1, 0.3) }
  // L'arme au repos
  if (ar === 'marteau') { R('brasD', 0.35 + b * 0.02 + m * 0.1, 0, 0.42); R('avantD', -1.75, 0, -0.12); R('mainD', 0.35); R('arme', -0.1, 0.5, -0.28) }
  else if (ar === 'baton') { R('brasD', -0.55 - m * 0.2, 0, 0.28); R('avantD', -0.75); R('mainD', 0); R('arme', 1.3, 0, 0.02) }
  else if (ar === 'cloche') { R('brasD', -0.5 - m * 0.3, 0, 0.3); R('avantD', -1.35 + b * 0.04); R('mainD', 0); R('arme', 1.85 + Math.sin(t * 2.1 + 1) * 0.08) }
  else if (ar === 'arc') { R('brasG', -0.5 + m * 0.3, 0, -0.35); R('avantG', -0.7); R('mainG', 0); R('arme', 1.2, 0, 0.15); if (!marche) { R('brasD', 0.1, 0, 0.25); R('avantD', -0.8) } }
  if (p.joie) { const s = Math.abs(Math.sin(t * 7)); os.bassin.position.y += s * 0.28; R('bassin', 0, 0); R('torse', -0.12); R('brasG', -2.8, 0, -0.25); R('avantG', -0.2); R('brasD', -2.8, 0, 0.25); R('avantD', -0.2); R('cuisseG', -0.3 - s * 0.5); R('tibiaG', s * 1.1); R('cuisseD', -s * 0.3); R('tibiaD', s * 0.9); if (ar === 'marteau') R('arme', 2.6) }
  else if (p.assis) { os.bassin.position.y = 0.2; R('bassin', 0, 0); R('torse', 0.12 + b * 0.02); R('cuisseG', -1.5, 0.35); R('tibiaG', 1.25); R('cuisseD', -1.45, -0.35); R('tibiaD', 1.1); R('brasG', -0.55, 0, -0.15); R('avantG', -0.5); if (ar !== 'arc') { R('brasD', -0.35, 0, 0.35); R('avantD', -0.5) } if (ar === 'marteau') R('arme', 1.5, 0, 0) }
  if (!k) return
  if (p.geste === 'tir') {
    const u = p.coup < 0.45 ? Math.min(1, p.coup / 0.34) : Math.max(0, 1 - (p.coup - 0.45) * 2)
    R('bassin', 0, -0.9 * u); R('torse', 0, -0.35 * u); R('tete', 0, 1.2 * u); R('brasG', -1.55 * u, 0.25 * u, -0.9 * u); R('avantG', -0.1); R('arme', 1.6 * u + 1.2 * (1 - u), 0, 0); R('brasD', -1.5 * u, 0, 0.9 * u); R('avantD', p.coup < 0.45 ? -2.1 * u : -0.8, 0, 0)
    return
  }
  if (p.geste === 'magie') {
    os.bassin.position.y += cle(k, 0, 0.1, 0.02); R('bassin', 0, cle(k, -0.3, -0.2, 0.1)); R('torse', cle(k, 0.05, -0.25, 0.25)); R('brasG', cle(k, -0.3, -2.5, -1.4), 0, cle(k, -0.3, -0.5, -0.5)); R('avantG', cle(k, -1.1, -0.4, -0.15))
    if (ar === 'arc') { R('arme', 1.2); return }
    R('brasD', cle(k, -0.5, -2.7, -1.5), 0, cle(k, 0.3, 0.4, 0.2)); R('avantD', cle(k, -1, -0.3, -0.1)); R('mainD', 0); R('arme', ar === 'marteau' ? cle(k, -0.1, 3, 2.9) : cle(k, 1.6, 2.9, ar === 'cloche' ? 1.7 + Math.sin(t * 40) * 0.35 : 1.9))
    return
  }
  // Frappe : fente avant, coup qui part de haut.
  const el = cle(k, 0, 0.25, 1); os.bassin.position.z = 0.42 * el; os.bassin.position.y += cle(k, 0, 0.05, -0.12)
  R('bassin', 0, cle(k, -0.3, -0.3, 0.15)); R('torse', cle(k, 0.06, -0.3, 0.55), cle(k, 0.2, -0.1, 0.1)); R('tete', cle(k, 0, 0.2, -0.25))
  R('cuisseG', cle(k, -0.42, -0.6, -0.95), 0.1, -0.1); R('tibiaG', cle(k, 0.44, 0.7, 0.75)); R('cuisseD', cle(k, 0.22, 0.2, 0.6), 0, 0.12); R('tibiaD', cle(k, 0.3, 0.3, 0.35))
  R('brasD', cle(k, 0.35, -2.5, -1.15), 0, cle(k, 0.42, 0.15, -0.1)); R('avantD', cle(k, -1.75, -0.7, -0.2)); R('mainD', cle(k, 0.35, 0.4, 0.4)); if (ar !== 'arc') R('arme', cle(k, -0.1, 1.9, 2.35), cle(k, 0.5, 0, 0), cle(k, -0.28, 0, 0))
  R('brasG', cle(k, -0.35, -2.4, -1.05), 0, cle(k, -0.38, 0.35, 0.45)); R('avantG', cle(k, -1.25, -0.8, -0.35))
}
