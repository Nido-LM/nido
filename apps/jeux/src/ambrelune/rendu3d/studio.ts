import * as T from 'three'
import { AMBIANCE } from './forge'
import type { Modele } from '../allure'
import { copier, type Pantin, type Patron } from './pantin'
import { creature } from './creatures'
import { humain } from './humains'

/** Les patrons déjà sculptés : une même allure n'est construite qu'une fois. */
const patrons = new Map<string, Patron>()
export function sculpter(m: Modele): Pantin {
  const k = m.g === 'bete' ? m.id : JSON.stringify(m.a)
  let p = patrons.get(k)
  if (!p) { p = m.g === 'bete' ? creature(m.id) : humain(m.a); if (patrons.size > 60) patrons.delete(patrons.keys().next().value!); patrons.set(k, p) }
  return copier(p)
}
export const cleModele = (m: Modele) => (m.g === 'bete' ? m.id : JSON.stringify(m.a))

export function eclairer(S: T.Scene, ombres = 0) {
  const ciel = new T.HemisphereLight('#c4beff', '#8a5a46', 1.5), soleil = new T.DirectionalLight('#ffd49a', 3.3), contre = new T.DirectionalLight('#8a7bff', 0.75)
  soleil.position.set(-6, 11, 7.5); contre.position.set(6, 4, -8)
  if (ombres) { soleil.castShadow = true; soleil.shadow.mapSize.set(ombres, ombres); soleil.shadow.bias = -0.0006; soleil.shadow.normalBias = 0.03; soleil.shadow.radius = 3 }
  S.add(ciel, soleil, soleil.target, contre)
  return { ciel, soleil, contre }
}
export function rendeur(toile: HTMLCanvasElement, clair = false) {
  const R = new T.WebGLRenderer({ canvas: toile, antialias: true, alpha: clair, powerPreference: 'high-performance', preserveDrawingBuffer: clair })
  R.toneMapping = T.NoToneMapping
  if (clair) R.setClearColor(0, 0)
  return R
}

/** Le photographe : un seul rendeur caché qui tire les portraits de l'interface. */
let photo: { R: T.WebGLRenderer; S: T.Scene; C: T.OrthographicCamera } | null = null
const tirages = new Map<string, string>()
export function portrait(m: Modele, cadre: 'pied' | 'buste', taille = 220): string {
  const k = `${cadre}${taille}${cleModele(m)}`, deja = tirages.get(k)
  if (deja) return deja
  if (!photo) { const S = new T.Scene(); eclairer(S); S.add(new T.PointLight('#ffe2bd', 6, 8, 1.2).translateX(1.5).translateY(1.8).translateZ(2.5)); photo = { R: rendeur(document.createElement('canvas'), true), S, C: new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 30) } }
  const { R, S, C } = photo, p = sculpter(m), b = new T.Box3()
  p.animer(0.4, { t: 0.4, pas: null, coup: 0, touche: 0 })
  p.racine.rotation.y = 0.42
  S.add(p.racine)
  b.setFromObject(p.racine)
  const h = b.max.y - b.min.y, w = Math.max(b.max.x - b.min.x, b.max.z - b.min.z), tete = p.racine.getObjectByName('tete')?.getWorldPosition(new T.Vector3())
  const buste = cadre === 'buste', e = buste ? (m.g === 'perso' ? 0.36 : Math.max(h, w) * 0.42) : Math.max(h, w) * 0.56, y = buste ? (m.g === 'perso' ? (tete?.y ?? 1.5) + 0.12 : b.min.y + h * 0.58) : (b.min.y + b.max.y) / 2
  C.left = C.bottom = -e; C.right = C.top = e; C.position.set(0, y + 2.2, 9); C.lookAt(0, y, 0); C.updateProjectionMatrix()
  // Les portraits se tirent toujours en plein jour, même depuis une grotte.
  const A = AMBIANCE, avant = [A.jour.value, A.ombre.value, A.seuil.value] as const
  A.jour.value = new T.Color(1.16, 1.08, 0.94); A.ombre.value = new T.Color(0.6, 0.5, 0.8); A.seuil.value = 0.3
  R.setSize(taille, taille, false); R.render(S, C)
  ;[A.jour.value, A.ombre.value, A.seuil.value] = avant
  const url = R.domElement.toDataURL('image/png')
  S.remove(p.racine)
  if (tirages.size > 90) tirages.delete(tirages.keys().next().value!)
  tirages.set(k, url)
  return url
}
