import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

/**
 * L'atelier 3D d'Ambrelune : on assemble des volumes simples, on les peint sommet par sommet, puis on soude tout en un seul objet.
 * Aucun fichier de modèle ni d'image.
 */
export const hasard = (g: number) => { let s = (g * 7919 + 17) | 0; return () => { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; return s / 0x7fffffff } }
export type Pose3 = { p?: [number, number, number]; r?: [number, number, number]; s?: number | [number, number, number] }
export type Peinture = {
  /** Assombrit le bas de la pièce (0 à 1) et éclaircit le haut. */
  bas?: number; haut?: number
  /** Écart de teinte d'une pièce à l'autre. */
  varie?: number
  /** Bosselle la surface. */
  bosse?: number
  facettes?: boolean
  /** La pièce éclaire par elle-même (verre de lanterne, ambre) : force de sa lumière. */
  luit?: number
  /** Petit détail sans contour (œil, joue). */
  fin?: boolean
}
export type Halo = [x: number, y: number, z: number, taille: number, couleur: string, force: number]
const NUIT = new T.Color('#2b1a45'), AMBRE = new T.Color('#ffd9a0')
const bruit3 = (x: number, y: number, z: number) => { const n = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return n - Math.floor(n) }

export class Forge {
  private l: T.BufferGeometry[] = []
  private pile: T.Matrix4[] = [new T.Matrix4()]
  r: () => number
  halos: Halo[] = []
  constructor(g = 1) { this.r = hasard(g) }
  get vide() { return !this.l.length }
  /** Tout ce qui est posé dans `f` est déplacé d'un bloc. */
  dans(o: Pose3, f: () => void) { this.pile.push(this.pile[this.pile.length - 1].clone().multiply(matrice(o))); f(); this.pile.pop() }
  pose(geo: T.BufferGeometry, couleur: string | T.Color, o: Pose3 = {}, { bas = 0.22, haut = 0.08, varie = 0.05, bosse = 0, facettes = false, luit = 0, fin = false }: Peinture = {}) {
    // Dessin animé : des aplats, à peine nuancés de bas en haut.
    bas *= 0.4; haut *= 0.4; varie *= 0.6
    let g = geo.index ? geo.toNonIndexed() : geo.clone()
    const p = g.attributes.position as T.BufferAttribute
    if (bosse) for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = Math.round(x * 50) / 50, m = Math.round(y * 50) / 50, n = Math.round(z * 50) / 50
      p.setXYZ(i, x + (bruit3(k, m, n) - 0.5) * bosse, y + (bruit3(m, n, k) - 0.5) * bosse, z + (bruit3(n, k, m) - 0.5) * bosse)
    }
    if (facettes || bosse) g.computeVertexNormals()
    if (bosse && !facettes) g = lisser(g)
    const c = new T.Color(couleur), v = (this.r() - 0.5) * 2 * varie
    c.offsetHSL(v * 0.25, v * 0.4, v)
    g.computeBoundingBox()
    const b = g.boundingBox!, h = Math.max(0.0001, b.max.y - b.min.y), q = g.attributes.position as T.BufferAttribute, col = new Float32Array(q.count * 3), d = new T.Color()
    for (let i = 0; i < q.count; i++) {
      const k = (q.getY(i) - b.min.y) / h
      d.copy(c).lerp(NUIT, bas * (1 - k) ** 1.6).lerp(AMBRE, haut * k * k)
      d.toArray(col, i * 3)
    }
    const f = new T.BufferGeometry()
    f.setAttribute('position', g.attributes.position); f.setAttribute('normal', g.attributes.normal); f.setAttribute('color', new T.BufferAttribute(col, 3))
    f.setAttribute('brille', new T.BufferAttribute(new Float32Array(q.count).fill(fin ? -1 : luit), 1))
    f.applyMatrix4(this.pile[this.pile.length - 1].clone().multiply(matrice(o)))
    this.l.push(f)
    return this
  }
  /** Une tache de lumière, posée au même endroit que les pièces. */
  halo(x: number, y: number, z: number, taille: number, couleur = '#ff9f3a', force = 0.6) { const v = new T.Vector3(x, y, z).applyMatrix4(this.pile[this.pile.length - 1]); this.halos.push([v.x, v.y, v.z, taille, couleur, force]) }
  souder(): T.BufferGeometry { const g = mergeGeometries(this.l)!; this.l = []; return g }
}
const matrice = ({ p = [0, 0, 0], r = [0, 0, 0], s = 1 }: Pose3) => new T.Matrix4().compose(new T.Vector3(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)), typeof s === 'number' ? new T.Vector3(s, s, s) : new T.Vector3(...s))
/** Normales moyennées par position, pour qu'une forme bosselée reste douce. */
function lisser(g: T.BufferGeometry) {
  const p = g.attributes.position, n = g.attributes.normal, m = new Map<string, T.Vector3>(), cle = (i: number) => `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`
  for (let i = 0; i < p.count; i++) { const k = cle(i), v = m.get(k) ?? new T.Vector3(); v.x += n.getX(i); v.y += n.getY(i); v.z += n.getZ(i); m.set(k, v) }
  m.forEach((v) => v.normalize())
  for (let i = 0; i < p.count; i++) { const v = m.get(cle(i))!; n.setXYZ(i, v.x, v.y, v.z) }
  return g
}

/* ---------- Volumes ---------- */
export const boite = (w: number, h: number, d: number, r = 0) => (r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d))
export const boule = (r: number, d = 12) => new T.SphereGeometry(r, d, Math.ceil(d * 0.7))
export const galet = (r: number, d = 1) => new T.IcosahedronGeometry(r, d)
export const cone = (r: number, h: number, n = 8, haut = 0) => new T.CylinderGeometry(haut, r, h, n)
export const rouleau = (a: number, b: number, h: number, n = 10) => new T.CylinderGeometry(a, b, h, n)
/** Pièce tournée : liste de [rayon, hauteur], du bas vers le haut. */
export const tournee = (l: [number, number][], n = 16) => new T.LatheGeometry(l.map(([a, b]) => new T.Vector2(Math.max(0.0001, a), b)), n)
/** Tube le long de points, d'épaisseur variable. */
export function tube(pts: [number, number, number][], rayon: (k: number) => number, n = 8, seg = pts.length * 4) {
  const c = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), g = new T.TubeGeometry(c, seg, 1, n), p = g.attributes.position, m = g.attributes.normal
  for (let i = 0; i <= seg; i++) { const o = c.getPointAt(i / seg), r = rayon(i / seg); for (let j = 0; j <= n; j++) { const q = i * (n + 1) + j; p.setXYZ(q, o.x + m.getX(q) * r, o.y + m.getY(q) * r, o.z + m.getZ(q) * r) } }
  g.computeVertexNormals()
  return g
}
export function decoupe(f: (s: T.Shape) => void, e: number, biseau = 0) { const s = new T.Shape(); f(s); return new T.ExtrudeGeometry(s, { depth: e, bevelEnabled: biseau > 0, bevelSize: biseau, bevelThickness: biseau, bevelSegments: 1, curveSegments: 6 }) }

/* ---------- Matières ---------- */
/** Ambiance commune à toutes les matières : changer de carte, c'est changer ces valeurs. */
export const AMBIANCE = { lisere: { value: new T.Color('#ffb45e') }, brume: { value: new T.Color('#3a2850') }, temps: { value: 0 }, fondBrume: { value: 5 }, jour: { value: new T.Color(1.16, 1.08, 0.94) }, ombre: { value: new T.Color(0.6, 0.5, 0.8) }, seuil: { value: 0.3 } }
/**
 * La matière dessinée : un aplat au jour, un aplat à l'ombre, une limite nette entre les deux, et la brume au-delà de la carte.
 * `fondu` : chaque copie peut devenir à demi transparente (décor qui cache quelqu'un).
 */
export function peinte(o: { lisere?: number; grain?: number; vent?: number; fondu?: boolean; brume?: boolean; doux?: boolean; clair?: boolean; sansEncre?: boolean } = {}) {
  const m = new T.MeshLambertMaterial({ vertexColors: true }), brume = o.brume !== false
  m.onBeforeCompile = (s) => {
    s.uniforms.uTemps = AMBIANCE.temps; s.uniforms.uCol = AMBIANCE.lisere; s.uniforms.uBrume = AMBIANCE.brume; s.uniforms.uFond = AMBIANCE.fondBrume
    s.uniforms.uJour = AMBIANCE.jour; s.uniforms.uOmbre = AMBIANCE.ombre; s.uniforms.uSeuil = AMBIANCE.seuil
    s.uniforms.uLisere = { value: o.lisere ?? 0.35 }; s.uniforms.uGrain = { value: o.grain ?? 0.1 }; s.uniforms.uVent = { value: o.vent ?? 0 }
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vMonde; varying vec3 vNorm; varying float vBrille; varying float vFondu; attribute float brille; ${o.fondu ? 'attribute float fondu;' : ''} uniform float uTemps; uniform float uVent;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec4 mo = modelMatrix * instanceMatrix * vec4(position, 1.0); vNorm = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        #else
          vec4 mo = modelMatrix * vec4(position, 1.0); vNorm = normalize(mat3(modelMatrix) * normal);
        #endif
        vMonde = mo.xyz; vBrille = brille; vFondu = ${o.fondu ? 'fondu' : '0.0'};
        if (uVent > 0.0) { float f = uVent * max(0.0, position.y); transformed.x += sin(uTemps * 1.6 + mo.x * 0.9 + mo.z * 0.6) * f; transformed.z += cos(uTemps * 1.3 + mo.x * 0.5 - mo.z) * f * 0.7; }`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vMonde; varying vec3 vNorm; varying float vBrille; varying float vFondu; uniform float uLisere; uniform float uGrain; uniform vec3 uCol; uniform vec3 uBrume; uniform float uFond; uniform vec3 uJour; uniform vec3 uOmbre; uniform float uSeuil;
      float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
      .replace('#include <color_fragment>', `
        ${o.fondu ? 'if (vFondu > 0.01) { vec2 q = mod(gl_FragCoord.xy, 2.0); float seuil = (q.x < 1.0 ? (q.y < 1.0 ? 0.2 : 0.7) : (q.y < 1.0 ? 0.95 : 0.45)); if (vFondu > seuil) discard; }' : ''}
        #include <color_fragment>
        ${o.clair ? 'diffuseColor.rgb = pow(diffuseColor.rgb, vec3(0.9));' : ''}
        ${o.grain === 0 ? '' : 'diffuseColor.rgb *= 1.0 + uGrain * ((n3(vMonde * vec3(7.0, 3.5, 7.0)) - 0.5) * 1.7 + (n3(vMonde * vec3(22.0, 9.0, 22.0) + 7.0) - 0.5));'}`)
      .replace('#include <opaque_fragment>', `
        vec3 oeil = vec3(0.612, 0.5, 0.612);
        float bord = pow(1.0 - clamp(dot(normalize(vNorm), oeil), 0.0, 1.0), 3.0) * clamp(vNorm.y * 0.6 + 0.5 - vNorm.x * 0.2, 0.0, 1.0);
        float jour = dot(reflectedLight.directDiffuse, vec3(0.333)) / max(dot(diffuseColor.rgb, vec3(0.333)), 0.004);
        ${o.clair ? '// Les personnages ont leur propre lumière, de face : leur visage reste toujours lisible.\n jour = dot(normalize(vNorm), vec3(0.3, 0.55, 0.78)) + uSeuil - 0.12;' : ''}
        outgoingLight = diffuseColor.rgb * mix(uOmbre${o.clair ? ' * 1.18' : ''}, uJour, smoothstep(uSeuil - 0.03, uSeuil + 0.03, jour));
        outgoingLight += uCol * step(0.34, bord) * uLisere * 0.3 * (diffuseColor.rgb + 0.1);
        if (vBrille > 0.0) outgoingLight = diffuseColor.rgb * vBrille;
        ${brume ? 'float ex = max(max(-1.0 - (vMonde.x - vMonde.z), (vMonde.x - vMonde.z) - 28.0), 0.0), ey = max(max(-1.0 - (vMonde.x + vMonde.z), (vMonde.x + vMonde.z) - 28.0), 0.0); outgoingLight = mix(outgoingLight, uBrume, smoothstep(0.6, uFond, length(vec2(ex, ey))) * 0.96);' : ''}
        #include <opaque_fragment>
        ${o.sansEncre ? 'gl_FragColor.a = 0.0;' : o.fondu ? 'if (vFondu > 0.01) gl_FragColor.a = 0.0;' : ''}`)
    // Herbe et feuilles se voient des deux côtés : on garde la normale vers le ciel.
    if (o.vent || o.doux) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
  }
  if (o.vent || o.doux) m.side = T.DoubleSide
  m.customProgramCacheKey = () => `peinte${o.fondu ? 1 : 0}${brume ? 1 : 0}${o.vent || o.doux ? 1 : 0}${o.grain === 0 ? 1 : 0}${o.clair ? 1 : 0}${o.sansEncre ? 1 : 0}`
  return m
}
/** Contour très fin, seulement sur les personnages : le même volume, gonflé et retourné. */
export function contour(e = 0.0115) {
  const m = new T.MeshBasicMaterial({ color: '#2a1420', side: T.BackSide })
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float brille;').replace('#include <begin_vertex>', `vec3 transformed = brille < 0.0 ? vec3(0.0) : position + normal * ${e.toFixed(4)};`) }
  m.customProgramCacheKey = () => `contour${e}`
  return m
}
export function textureHalo() {
  const q = document.createElement('canvas'); q.width = q.height = 64
  const x = q.getContext('2d')!, g = x.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,.42)'); g.addColorStop(1, 'rgba(255,255,255,0)')
  x.fillStyle = g; x.fillRect(0, 0, 64, 64)
  return new T.CanvasTexture(q)
}
