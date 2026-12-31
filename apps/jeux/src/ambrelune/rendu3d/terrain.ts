import * as T from 'three'
import { CASES, caseUV, U, V, VOISINES } from '../grille'
import type { Carte, Theme } from '../monde'
import { ailes, moule, recolte, VARIANTES, type Genre } from './decors'
import { AMBIANCE, hasard, peinte, textureHalo, type Halo } from './forge'

export type Qualite = 'haute' | 'moyenne' | 'legere'
/** Le climat d'une carte : sols, lumière, brume. Tout le « look » d'un lieu se règle ici. */
type Climat = { a: string; b: string; terre: string; brin: [string, string]; herbe: number; brume: string; soleil: string; force: number; ciel: string; bas: string; bord: Genre; lisiere: Genre[]; haut: number }
const PRE: Climat = { a: '#7f9a3c', b: '#9db04a', terre: '#b98d5c', brin: ['#7f9a3c', '#c2b850'], herbe: 1, brume: '#54406a', soleil: '#ffd49a', force: 3.3, ciel: '#c4beff', bas: '#8a5a46', bord: 'mur', lisiere: ['arbre', 'arbre', 'buisson'], haut: 1.2 }
export const CLIMATS: Record<Theme, Climat> = {
  village: PRE, pre: { ...PRE, a: '#76a040', b: '#9cba50', brin: ['#7aa63c', '#ccc458'], soleil: '#ffe0a8', brume: '#5a5a80' },
  champs: { ...PRE, a: '#b09a3c', b: '#ccb24e', terre: '#b07c48', brin: ['#c0a03c', '#ecd070'], soleil: '#ffcf84', brume: '#6a4a5c' },
  mare: { ...PRE, a: '#5a9450', b: '#7aac58', brin: ['#5c9a50', '#a8c060'], soleil: '#ffe6c0', ciel: '#bcd8ff', brume: '#3f5a74', bord: 'falaise' },
  verger: { ...PRE, a: '#86a03a', b: '#a8b84a', lisiere: ['fruitier', 'arbre', 'buisson'], brume: '#62506a' },
  pins: { ...PRE, a: '#567f48', b: '#6c9450', terre: '#a07c54', brin: ['#4f8248', '#94a84c'], soleil: '#ffdca8', brume: '#34506a', bord: 'falaise', lisiere: ['pin', 'pin', 'rocher'] },
  mousse: { ...PRE, a: '#3f7a50', b: '#58905a', terre: '#80684c', brin: ['#3f8052', '#8ab45a'], soleil: '#e8e0b0', force: 2.6, ciel: '#a8c8ff', bas: '#4a5a58', brume: '#23405a', bord: 'falaise', lisiere: ['arbre', 'arbre', 'champi'] },
  carriere: { ...PRE, a: '#b8925e', b: '#cca674', terre: '#d8b888', brin: ['#a89a4c', '#ccb860'], herbe: 0.08, soleil: '#ffcf90', brume: '#6a4450', bord: 'falaise', lisiere: ['rocher', 'falaise', 'cristal'], haut: 1.5 },
  eboulis: { ...PRE, a: '#8c7a7c', b: '#a08c88', terre: '#b8a294', brin: ['#7f8a4c', '#a8a45c'], herbe: 0.12, soleil: '#ffc894', brume: '#4a3458', bord: 'falaise', lisiere: ['rocher', 'falaise', 'cristal'], haut: 1.6 },
  falaise: { ...PRE, a: '#88a04c', b: '#a4b45c', terre: '#cbb488', brin: ['#8aa648', '#d0cc70'], soleil: '#fff0cc', ciel: '#bcdcff', brume: '#6a88b0', bord: 'falaise', lisiere: ['rocher', 'pin', 'buisson'], haut: 1.6 },
  ponton: { ...PRE, a: '#ccae72', b: '#dcc28a', terre: '#c49a60', brin: ['#a8a44c', '#d8c870'], herbe: 0.2, soleil: '#fff0cc', ciel: '#bcdcff', brume: '#5a86ac', bord: 'falaise', lisiere: ['rocher', 'buisson'] },
  terrier: { ...PRE, a: '#56455c', b: '#665268', terre: '#7e6670', brin: ['#5f7f5c', '#7f9a68'], herbe: 0, soleil: '#ffbe84', force: 1.9, ciel: '#a898e8', bas: '#8a4a3a', brume: '#170f22', bord: 'falaise', lisiere: ['rocher', 'falaise', 'cristal'], haut: 1.7 },
}
const bruit = (x: number, z: number) => Math.sin(x * 1.3 + Math.sin(z * 0.9) * 1.4) * 0.5 + Math.sin(z * 1.7 + x * 0.6) * 0.5
/** Case la plus proche, même hors de la grille : les chemins et l'eau se prolongent au-delà du bord. */
const caseProche = (u: number, v: number) => { let X = Math.max(0, Math.min(26.9, u - v)), Y = Math.max(0, Math.min(27, u + v)); X = Math.round(X); Y = Math.round(Y); if ((X + Y) & 1) { if (X < 26) X++; else Y = Y > 0 ? Y - 1 : 1 } return caseUV((X + Y) / 2, (Y - X) / 2) }
const champ = (l: boolean[]) => (x: number, z: number) => { const a = Math.floor(x), b = Math.floor(z), p = x - a, q = z - b, g = (i: number, j: number) => (l[caseProche(a + i, b + j)] ? 1 : 0); return (g(0, 0) * (1 - p) + g(1, 0) * p) * (1 - q) + (g(0, 1) * (1 - p) + g(1, 1) * p) * q }
const doux = (a: number, b: number, x: number) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k) }

export type Terrain = { groupe: T.Group; fondre: (f: (c: number, large: boolean) => number) => void; animer: (t: number) => void; recoltes: (pret: (id: string) => boolean) => void; climat: Climat; vider: () => void }
export function batirTerrain(c: Carte, q: Qualite): Terrain {
  const G = new T.Group(), K = CLIMATS[c.theme], r = hasard(c.id.length * 91 + c.x * 7 + c.y * 13 + 400), jeter: { dispose: () => void }[] = []
  const eau = champ(c.eau), route = champ(c.chemin)
  /** Hauteur du sol : plat où l'on marche, creusé sous l'eau, relevé derrière la carte. */
  const haut = (x: number, z: number) => {
    const X = x - z, Y = x + z, e = eau(x, z), ouvert = route(x, z) > 0.3 || e > 0.3 ? 0 : 1
    return -0.62 * doux(0.3, 0.62, e) + (Y < -1 ? K.haut * doux(-1.25, -1.6, Y) * ouvert + doux(-3, -9, Y) * 0.9 * ouvert : 0) + (X < -2 || X > 29 ? doux(2, 6, Math.max(-X, X - 27)) * 0.5 * ouvert : 0)
  }
  // ---- Le sol
  const pas = q === 'legere' ? 0.5 : 0.36, x0 = -12, x1 = 39, y0 = -11, y1 = 39, nx = Math.round((x1 - x0) / pas), ny = Math.round((y1 - y0) / pas), P = new Float32Array((nx + 1) * (ny + 1) * 3), C = new Float32Array(P.length), I: number[] = []
  const a = new T.Color(K.a), b = new T.Color(K.b), te = new T.Color(K.terre), vase = new T.Color('#4a5a4c'), d = new T.Color()
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const X = x0 + (i / nx) * (x1 - x0), Y = y0 + (j / ny) * (y1 - y0), x = (X + Y) / 2, z = (Y - X) / 2, o = (j * (nx + 1) + i) * 3, h = haut(x, z), n = bruit(x, z)
    P[o] = x; P[o + 1] = h; P[o + 2] = z
    d.copy(a).lerp(b, doux(-0.08, 0.08, n)).lerp(te, doux(0.4, 0.5, route(x, z) + bruit(x * 2.3, z * 2.3) * 0.08)).lerp(te, doux(0.12, 0.34, eau(x, z)) * 0.6).lerp(vase, doux(-0.05, -0.5, h) * 0.8)
    d.toArray(C, o)
    if (i < nx && j < ny) { const k = j * (nx + 1) + i; I.push(k, k + nx + 1, k + 1, k + 1, k + nx + 1, k + nx + 2) }
  }
  const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(P, 3)); sg.setAttribute('color', new T.BufferAttribute(C, 3)); sg.setAttribute('brille', new T.BufferAttribute(new Float32Array(P.length / 3), 1)); sg.setIndex(I); sg.computeVertexNormals()
  const sm = peinte({ grain: 0, lisere: 0 }), sol = new T.Mesh(sg, sm); sol.receiveShadow = true; G.add(sol); jeter.push(sg, sm)

  // ---- Les décors, regroupés par moule
  type Copie = { m: T.Matrix4; c: number; large: boolean }
  const lots = new Map<string, { geo: T.BufferGeometry; copies: Copie[]; ombre: boolean; menu: boolean }>(), halos: Halo[] = [], O = new T.Object3D(), vec = new T.Vector3()
  const poser = (g: Genre, x: number, z: number, ry: number, s: number, o: { x?: string; c?: number; y?: number; v?: number } = {}) => {
    const v = o.v ?? Math.floor(r() * (VARIANTES[g] ?? 1)), mo = moule(g, c.theme, v, o.x), k = `${g}/${v}/${o.x ?? ''}`
    O.position.set(x, o.y ?? haut(x, z), z); O.rotation.set(0, ry, 0); O.scale.setScalar(s); O.updateMatrix()
    const l = lots.get(k) ?? { geo: mo.geo, copies: [], menu: ['fleurs', 'herbes', 'cailloux', 'os', 'roseaux', 'dalle', 'planche'].includes(g), ombre: !['dalle', 'planche', 'fleurs', 'herbes', 'cailloux', 'nenuphar', 'os'].includes(g) }
    l.copies.push({ m: O.matrix.clone(), c: o.c ?? -1, large: ['maison', 'moulin', 'gueule', 'phare'].includes(g) }); lots.set(k, l)
    for (const h of mo.halos) { vec.set(h[0], h[1], h[2]).applyMatrix4(O.matrix); halos.push([vec.x, vec.y, vec.z, h[3] * s, h[4], h[5]]) }
  }
  let moulin: T.Mesh | null = null
  for (const e of c.decor) {
    // Là où rien ne pousse, les touffes d'herbe du bord deviennent des pierres.
    const x = U[e.c], z = V[e.c], j = hasard(e.g + 7), g = e.t === 'herbes' && K.herbe < 0.15 ? (c.sol[e.c] === 0 ? 'cailloux' : 'rocher') : e.t, eauIci = c.eau[e.c]
    const fixe = ['maison', 'moulin', 'phare', 'etal', 'atelier', 'gueule', 'lampion', 'puits', 'bateau', 'epouvantail'].includes(g)
    // Bâtiments et étals se présentent de face ; le reste est tourné au hasard.
    const ry = g === 'maison' ? 0 : g === 'gueule' ? 0.785 : g === 'etal' || g === 'atelier' || g === 'epouvantail' || g === 'puits' ? 0.785 : g === 'barriere' ? (e.g % 2 ? 0 : 1.571) : fixe ? 0 : j() * 6.283
    poser(g, x, z, ry, fixe ? 1 : 0.86 + j() * 0.26, { x: e.x, c: e.c, y: g === 'nenuphar' ? -0.2 : g === 'bateau' ? -0.08 : eauIci ? -0.12 : 0 })
    if (g === 'moulin') { const am = peinte(), ag = ailes(); moulin = new T.Mesh(ag, am); moulin.position.set(x + 0.98, 2.35, z + 0.98); moulin.rotation.y = 0.785; moulin.castShadow = false; G.add(moulin); jeter.push(ag, am) }
  }
  // Chemins : dalles au village, planches au ponton, petites pierres ailleurs
  for (let k = 0; k < CASES; k++) if (c.chemin[k]) { if (c.theme === 'village') poser('dalle', U[k], V[k], Math.floor(r() * 4) * 1.571, 1, { y: 0 }); else if (c.theme === 'ponton') poser('planche', U[k], V[k], 0, 1, { y: 0 }); else if (r() < 0.22) poser('cailloux', U[k], V[k], r() * 6, 0.7) }
  // Le relief du fond : murs ou parois, avec un passage là où sort le chemin
  for (let X = -9; X < 38; X += 1.36) { const Y = -1.42, x = (X + Y) / 2, z = (Y - X) / 2; if (route(x, z) > 0.12 || eau(x, z) > 0.2) continue; poser(K.bord, x, z, 0.785, K.bord === 'mur' ? 0.98 : K.haut / 1.35, { y: 0 }) }
  // La lisière : au-delà du bord, le pays continue
  for (let i = 0, n = q === 'legere' ? 70 : 130; i < n; i++) {
    const cote = i % 4, X = cote === 0 ? -9 + r() * 46 : cote === 1 ? -8 + r() * 5.5 : cote === 2 ? 29.6 + r() * 6 : -8 + r() * 44, Y = cote === 0 ? -8 + r() * 5.6 : cote === 3 ? 30.5 + r() * 5 : -2 + r() * 34
    const x = (X + Y) / 2, z = (Y - X) / 2; if (route(x, z) > 0.05 || eau(x, z) > 0.05) continue
    const g = cote === 3 ? (K.lisiere.includes('buisson') ? 'buisson' : 'rocher') : K.lisiere[Math.floor(r() * K.lisiere.length)]
    poser(g, x, z, r() * 6, 0.95 + r() * 0.4)
  }
  if (c.theme === 'terrier' && c.porte !== undefined) halos.push([U[c.porte], 0.4, V[c.porte], 4.5, '#ffd890', 0.6])
  const dm = peinte({ grain: 0, lisere: 0.45, fondu: true, doux: true }), fm = peinte({ grain: 0, lisere: 0, fondu: true, doux: true, sansEncre: true }); jeter.push(dm, fm)
  const inst: { im: T.InstancedMesh; f: T.InstancedBufferAttribute; copies: Copie[] }[] = []
  for (const l of lots.values()) {
    const g = new T.BufferGeometry(); for (const n of ['position', 'normal', 'color', 'brille']) g.setAttribute(n, l.geo.attributes[n]); const f = new T.InstancedBufferAttribute(new Float32Array(l.copies.length), 1); g.setAttribute('fondu', f)
    const im = new T.InstancedMesh(g, l.menu ? fm : dm, l.copies.length); l.copies.forEach((k, i) => im.setMatrixAt(i, k.m)); im.castShadow = l.ombre; im.receiveShadow = true; im.frustumCulled = false; G.add(im); inst.push({ im, f, copies: l.copies }); jeter.push(im)
  }
  // ---- Récoltes
  const rm = peinte({ grain: 0, lisere: 0.45 }), rec = c.recoltes.map((e) => { const m = new T.Mesh(recolte(e.o, true).geo, rm); m.position.set(U[e.c], c.eau[e.c] ? -0.2 : 0, V[e.c]); m.rotation.y = (e.c * 7) % 6; m.castShadow = m.receiveShadow = true; G.add(m); for (const h of recolte(e.o, true).halos) halos.push([U[e.c] + h[0], h[1], V[e.c] + h[2], h[3], h[4], h[5]]); return { e, m, pret: true } }); jeter.push(rm)

  // ---- Herbe
  const N = Math.round((q === 'haute' ? 5000 : q === 'moyenne' ? 2600 : 0) * K.herbe)
  if (N > 20) {
    const p: number[] = [], co: number[] = [], n: number[] = []
    for (let i = 0; i < 4; i++) { const w = i * 1.7, x = Math.cos(w) * 0.05, z = Math.sin(w) * 0.05, l = 0.018, h = 0.13 + (i % 3) * 0.05; p.push(x - l, 0, z + l, x + l, 0, z - l, x + Math.cos(w) * 0.05, h, z + Math.sin(w) * 0.05); co.push(0.8, 0.84, 0.7, 0.8, 0.84, 0.7, 1.08, 1.06, 0.9); for (let j = 0; j < 3; j++) n.push(0, 1, 0) }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(co, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('brille', new T.Float32BufferAttribute(new Float32Array(12), 1))
    const hm = peinte({ vent: 0.35, lisere: 0, grain: 0, sansEncre: true }), H = new T.InstancedMesh(g, hm, N), c1 = new T.Color(K.brin[0]), c2 = new T.Color(K.brin[1]); let k = 0
    for (let i = 0; i < N * 4 && k < N; i++) { const X = -5 + r() * 37, Y = -5 + r() * 37, x = (X + Y) / 2, z = (Y - X) / 2; if (route(x, z) > 0.3 + r() * 0.15 || eau(x, z) > 0.2 || bruit(x * 0.9, z * 0.9) < -0.75 + r() * 0.5) continue; O.position.set(x, haut(x, z), z); O.rotation.set(0, r() * 6, 0); O.scale.setScalar(0.75 + r() * 0.8); O.updateMatrix(); H.setMatrixAt(k, O.matrix); H.setColorAt(k, d.copy(c1).lerp(c2, r() * 0.8)); k++ }
    H.count = k; H.receiveShadow = true; H.frustumCulled = false; G.add(H); jeter.push(g, hm, H)
  }
  // ---- Eau
  let em: T.ShaderMaterial | null = null
  if (c.eau.some(Boolean)) {
    // Distance à la rive, écrite dans la géométrie : l'écume suit les berges.
    const n = 110, g = new T.PlaneGeometry(1, 1, n, n), p = g.attributes.position as T.BufferAttribute, riv = new Float32Array(p.count)
    for (let i = 0; i < p.count; i++) { const X = -11 + (p.getX(i) + 0.5) * 49, Y = -10 + (0.5 - p.getY(i)) * 48, x = (X + Y) / 2, z = (Y - X) / 2; p.setXYZ(i, x, -0.2, z); riv[i] = eau(x, z) }
    g.setAttribute('rive', new T.BufferAttribute(riv, 1))
    em = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { t: { value: 0 }, brume: { value: new T.Color(K.brume) } },
      vertexShader: 'attribute float rive; varying float r; varying vec2 q; void main(){ q = position.xz; r = rive; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position,1.); }',
      fragmentShader: `varying vec2 q; varying float r; uniform float t; uniform vec3 brume; float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        void main(){ float a=n(q*1.3+vec2(t*.25,-t*.2)), b=n(q*3.2+vec2(-t*.35,t*.3)); vec3 c=mix(vec3(.05,.3,.5),vec3(.1,.46,.62),smoothstep(.5,.54,a*.6+(1.-smoothstep(.5,1.,r))*.6)); c+=vec3(.6,.75,.75)*smoothstep(.68,.7,a*.5+b*.5)*.6; float e=smoothstep(.57,.54,r+sin(t*1.2+q.x*2.+q.y*1.5)*.03+b*.1); c=mix(c,vec3(.88,.93,.86),e*.75); 
          vec2 s=vec2(q.x-q.y,q.x+q.y); vec2 o=max(max(-1.-s,s-28.),0.); c=mix(c,brume,smoothstep(.6,5.,length(o))*.96); gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }` })
    const m = new T.Mesh(g, em); m.frustumCulled = false; G.add(m); jeter.push(g, em)
  }
  // ---- Lueurs : la caméra ne tourne jamais, des panneaux fixes suffisent
  let hi: T.InstancedMesh | null = null
  if (halos.length) {
    const g = new T.PlaneGeometry(1, 1), tx = textureHalo(), m = new T.MeshBasicMaterial({ map: tx, blending: T.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }); hi = new T.InstancedMesh(g, m, halos.length)
    O.rotation.set(0, 0, 0); O.lookAt(O.position.clone().add(new T.Vector3(0.612, 0.5, 0.612)))
    halos.forEach((h, i) => { O.position.set(h[0], h[1], h[2]); O.scale.setScalar(h[3]); O.updateMatrix(); hi!.setMatrixAt(i, O.matrix); hi!.setColorAt(i, d.set(h[4]).multiplyScalar(h[5] * 0.5)) })
    hi.frustumCulled = false; hi.renderOrder = 5; G.add(hi); jeter.push(g, m, tx, hi)
  }
  void VOISINES
  const nuit = c.theme === 'terrier'
  AMBIANCE.jour.value.set(1, 1, 1).lerp(d.set(K.soleil), 0.35).multiplyScalar(nuit ? 1.05 : 1.2); AMBIANCE.ombre.value.set(K.ciel).multiply(d.setRGB(0.78, 0.68, 0.86)).multiplyScalar(nuit ? 0.75 : 0.95); AMBIANCE.seuil.value = K.force * 0.09
  AMBIANCE.brume.value.set(K.brume); AMBIANCE.fondBrume.value = c.theme === 'terrier' ? 3 : 6
  return {
    groupe: G, climat: K,
    fondre(f) { for (const l of inst) { let change = false; l.copies.forEach((k, i) => { if (k.c < 0) return; const v = f(k.c, k.large), av = l.f.getX(i), n = Math.abs(v - av) < 0.02 ? v : av + (v - av) * 0.2; if (n !== av) { l.f.setX(i, n); change = true } }); if (change) l.f.needsUpdate = true } },
    animer(t) { if (em) em.uniforms.t.value = t; if (moulin) moulin.rotation.z = -t * 0.5; for (const x of rec) if (c.eau[x.e.c]) { x.m.rotation.y = t * 0.5 + x.e.c; x.m.position.y = -0.17 + Math.sin(t * 1.3 + x.e.c) * 0.03 } },
    recoltes(pret) { for (const x of rec) { const p = pret(x.e.id); if (p !== x.pret) { x.pret = p; x.m.geometry = recolte(x.e.o, p).geo } } },
    vider() { G.removeFromParent(); jeter.forEach((x) => x.dispose()) },
  }
}
