import * as T from 'three'
import { contour, Forge, peinte } from './forge'

/** Un modèle articulé : des os nommés, chacun portant un volume soudé. Tourné vers +z. Le jeu n'en connaît que `Pose3D`. */
export type Pose3D = { t: number; pas: number | null; coup: number; geste?: 'frappe' | 'tir' | 'magie'; touche: number; joie?: boolean; assis?: boolean }
export type Os = Record<string, T.Group>
export type Patron = { racine: T.Group; animer: (os: Os, t: number, p: Pose3D) => void }
export type Pantin = { racine: T.Group; animer: (t: number, p: Pose3D) => void }

export const MAT = peinte({ lisere: 0.6, grain: 0.04, brume: false, clair: true })
export const TRAIT = contour()
export function membre(parent: T.Object3D, nom: string, os: Os, p: [number, number, number], f?: (g: Forge) => void) {
  const g = new T.Group()
  g.position.set(...p); g.name = nom
  parent.add(g); os[nom] = g
  if (f) {
    const F = new Forge(nom.length * 31 + 5)
    f(F)
    const geo = F.souder(), m = new T.Mesh(geo, MAT), c = new T.Mesh(geo, TRAIT)
    m.castShadow = true; c.name = 'trait'
    g.add(m, c)
  }
  return g
}
/** Une copie d'un patron : les volumes sont partagés, seuls les os sont neufs. */
export function copier(p: Patron): Pantin {
  const racine = p.racine.clone(true), os: Os = {}
  racine.traverse((o) => { if (o.name && o.name !== 'trait') os[o.name] = o as T.Group })
  return { racine, animer: (t, q) => p.animer(os, t, q) }
}
export const doux = (k: number) => k * k * (3 - 2 * k)
/** Position dans un coup : 0 garde, 1 armé, 2 frappé, 3 retour en garde. */
export const phase = (c: number) => (c <= 0 ? 0 : c < 0.38 ? doux(c / 0.38) : c < 0.5 ? 1 + ((c - 0.38) / 0.12) ** 2 : c < 0.66 ? 2 : 2 + doux(Math.min(1, (c - 0.66) / 0.34)))
export const cle = (k: number, a: number, b: number, c: number) => { const l = [a, b, c, a], i = Math.min(2, Math.floor(k)); return l[i] + (l[i + 1] - l[i]) * (k - i) }
