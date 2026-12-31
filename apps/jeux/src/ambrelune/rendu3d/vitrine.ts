import * as T from 'three'
import { gerbeux } from './betes3d'
import { arbre, buisson, caisse, cristaux, lampadaire, maison, rocher, tonneau } from './decor3d'
import { boite, Forge, galet, halo3, hasard, peinte, rouleau, tube } from './forge'
import { cabosseur } from './heros3d'

/** La scène témoin : un coin du Berceau, pour juger du style avant de refaire les cartes. */
export function vitrine(toile: HTMLCanvasElement) {
  const R = new T.WebGLRenderer({ canvas: toile, antialias: true, powerPreference: 'high-performance' })
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap
  R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.12
  const S = new T.Scene(); S.background = new T.Color('#3a2850'); S.fog = new T.Fog('#6d4a6e', 24, 39)
  const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 80), cible = new T.Vector3(-0.35, 0.95, -0.75)
  cam.position.copy(cible).add(new T.Vector3(0.612, 0.5, 0.612).multiplyScalar(25)); cam.lookAt(cible)
  S.add(new T.HemisphereLight('#b9b4ff', '#7a4a3a', 1.25))
  const soleil = new T.DirectionalLight('#ffd49a', 3.3); soleil.position.set(-6, 11, 7.5); soleil.castShadow = true
  soleil.shadow.mapSize.set(2048, 2048); Object.assign(soleil.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 34 }); soleil.shadow.bias = -0.0006; soleil.shadow.normalBias = 0.03; soleil.shadow.radius = 4
  S.add(soleil)
  const contre = new T.DirectionalLight('#8a7bff', 0.75); contre.position.set(6, 4, -8); S.add(contre)

  const G = new T.Group(); S.add(G)
  const f = new Forge(11), r = f.r, TER = 1.25
  /** Relief : une terrasse en équerre au fond, la place au milieu, un ruisseau à droite. */
  const haut = (x: number, z: number) => (z < -3 || x < -4 ? TER : x > 4.05 && x < 5.75 ? -0.75 : 0)
  // ---- Sols
  const n2 = (x: number, z: number) => Math.sin(x * 1.3 + Math.sin(z * 0.9) * 1.4) * 0.5 + Math.sin(z * 1.7 + x * 0.6) * 0.5
  const sol = (x0: number, x1: number, z0: number, z1: number, y: number, terre: (x: number, z: number) => number) => {
    const nx = Math.round((x1 - x0) * 5), nz = Math.round((z1 - z0) * 5), g = new T.PlaneGeometry(x1 - x0, z1 - z0, nx, nz); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2)
    const p = g.attributes.position, c = new Float32Array(p.count * 3), a = new T.Color('#7f9a3c'), b = new T.Color('#9db04a'), t = new T.Color('#b98d5c'), d = new T.Color()
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), k = n2(x, z); p.setY(i, y + (Math.abs(k) * 0.02)); d.copy(a).lerp(b, k * 0.5 + 0.5).lerp(t, Math.min(1, Math.max(0, terre(x, z)))); d.multiplyScalar(0.94 + r() * 0.1); d.toArray(c, i * 3) }
    g.setAttribute('color', new T.BufferAttribute(c, 3)); g.computeVertexNormals()
    const m = new T.Mesh(g, peinte({ grain: 0.22, liseré: 0 })); m.receiveShadow = true; G.add(m)
  }
  const place = (x: number, z: number) => 1.35 - Math.hypot((x + 0.3) / 4.1, (z - 0.4) / 3.3) + n2(x * 2, z * 2) * 0.1
  sol(-4, 4.1, -3, 12, 0, (x, z) => place(x, z) * 2.2); sol(5.7, 13, -3, 12, 0, (_x, z) => (0.95 - Math.abs(z - 0.6)) * 1.7)
  sol(-14, 14, -13, -3, TER, (x, z) => (1 - Math.abs(x - 2.05) * 0.8) * 1.6 + (z > -4.3 && x > -4 && x < 2 ? 0.5 : 0)); sol(-14, -4, -3, 12, TER, () => 0)
  // ---- Murets de soutènement, pierre par pierre
  const mur = (l: number, o: { p: [number, number, number]; r: [number, number, number] }, trou?: [number, number], h = TER, c = '#a3949a') => f.dans(o, () => {
    const n = Math.round(h / 0.25)
    for (let j = 0; j < n; j++) for (let x = -r() * 0.2; x < l;) { const w = 0.3 + r() * 0.36; if (!trou || x + w < trou[0] || x > trou[1]) f.pose(boite(w - 0.025, h / n - 0.018, 0.26, 0.05), c, { p: [x + w / 2, (j + 0.5) * h / n, (r() - 0.5) * 0.05 - 0.04 + (n - j) * 0.014], r: [0, (r() - 0.5) * 0.06, 0] }, { varie: 0.08, bosse: 0.035, bas: 0.3 }); x += w }
    for (let x = 0; x < l;) { const w = 0.5 + r() * 0.3; if (!trou || x + w < trou[0] || x > trou[1]) { f.pose(boite(w - 0.02, 0.11, 0.42, 0.035), '#bfb0ac', { p: [x + w / 2, h + 0.03, -0.06] }, { varie: 0.05, bosse: 0.02 }); if (r() < 0.6) f.pose(galet(0.12, 1), '#71903c', { p: [x + r() * w, h + 0.07, 0.08], s: [1.7, 0.45, 0.9] }, { bosse: 0.05 }) } x += w }
    for (let i = 0; i < l * 1.6; i++) { const x = r() * l; if (trou && x > trou[0] - 0.2 && x < trou[1] + 0.2) continue; const k = 0.25 + r() * 0.65; for (let q = 0; q < 6; q++) f.pose(new T.OctahedronGeometry(0.07, 0), q % 2 ? '#6b8b36' : '#86a344', { p: [x + (r() - 0.5) * 0.16, h - q * k / 6, 0.16 + r() * 0.04], r: [0.6, r() * 3, 0], s: [1, 0.35, 1.3] }, { facettes: true }) }
  })
  mur(8.2, { p: [-4, 0, -2.96], r: [0, 0, 0] }, [4.95, 7.2]); mur(15, { p: [-3.96, 0, 12], r: [0, 1.571, 0] }); mur(9, { p: [5.7, 0, -2.96], r: [0, 0, 0] })
  mur(9, { p: [4.1, -0.75, 6], r: [0, -1.571 + 3.1416, 0] }, undefined, 0.75, '#93868e')
  for (let i = 0; i < 26; i++) f.pose(boite(0.4 + r() * 0.1, 0.12, 0.3, 0.04), '#b3a5a4', { p: [r() < 0.5 ? 4.02 : 5.8, 0.02, -3 + r() * 9], r: [0, 1.571 + (r() - 0.5) * 0.3, 0] }, { bosse: 0.03, varie: 0.08 })
  // ---- Escalier
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) f.pose(boite(0.52, 0.215, 0.36, 0.035), '#c2b2a6', { p: [1.27 + j * 0.53, TER - 0.1 - i * 0.21, -2.98 + i * 0.3] }, { varie: 0.06, bosse: 0.025, bas: 0.32 })
  for (const x of [0.86, 3.24]) { for (let i = 0; i < 4; i++) f.pose(boite(0.34, 0.36, 0.5, 0.05), '#a3949a', { p: [x, 0.16 + (3 - i) * 0.27, -2.75 + i * 0.44] }, { bosse: 0.03 }); f.pose(boite(0.42, 0.62, 0.42, 0.05), '#a3949a', { p: [x, 0.31, -1.05] }, { bosse: 0.03 }); f.pose(boite(0.5, 0.12, 0.5, 0.04), '#cbbcb0', { p: [x, 0.66, -1.05] }) }
  // ---- Place pavée : grandes dalles irrégulières
  for (let x = -3.9; x < 4; x += 0.5) for (let z = -2.7; z < 5.2; z += 0.5) { const a = x + (r() - 0.5) * 0.12 + (Math.round(z * 2) % 2) * 0.24, b = z + (r() - 0.5) * 0.12, k = place(a, b); if (k < 0.32 + r() * 0.2) continue; f.pose(boite(0.4 + r() * 0.08, 0.09, 0.4 + r() * 0.08, 0.035), '#cdb08c', { p: [a, 0.012 + r() * 0.014, b], r: [0, (r() - 0.5) * 0.4, 0] }, { varie: 0.075, bosse: 0.03, bas: 0.1, haut: 0.1 }) }
  // ---- Pont de bois en dos d'âne
  for (let i = 0; i < 15; i++) { const k = i / 14, x = 3.75 + k * 2.3; f.pose(boite(0.145, 0.075, 1.75, 0.018), '#a5744a', { p: [x, 0.09 + Math.sin(k * 3.14) * 0.32, 0.6], r: [0, (r() - 0.5) * 0.04, Math.cos(k * 3.14) * 0.42] }, { varie: 0.09, bosse: 0.012 }) }
  for (const s of [-0.85, 0.85]) { f.pose(tube([[3.7, 0.5, 0.6 + s], [4.3, 0.83, 0.6 + s], [4.9, 0.95, 0.6 + s], [5.5, 0.83, 0.6 + s], [6.1, 0.5, 0.6 + s]], () => 0.045, 7), '#8a5a38'); for (let i = 0; i < 5; i++) { const k = i / 4; f.pose(rouleau(0.045, 0.06, 0.62, 7), '#7d5233', { p: [3.72 + k * 2.36, 0.28 + Math.sin(k * 3.14) * 0.38, 0.6 + s] }) } }
  // ---- Végétation
  arbre(f, -5.6, TER, 0.3, 2.3, '#6fa03c'); arbre(f, -6.6, TER, -5.4, 2.8, '#4f9150', 12); arbre(f, 7.7, 0, -1.7, 2.0, '#7fae3e'); arbre(f, 7.6, TER, -5.6, 2.7, '#5c9a46', 12); arbre(f, 4.4, TER, -7.4, 2.6, '#4f9150')
  for (const [x, z, s, q] of [[-3.45, 2.5, 0.38, '#e0567a'], [-3.4, -2.45, 0.34, ''], [3.55, -2.4, 0.36, '#f2c14a'], [-4.7, 3.6, 0.42, ''], [6.6, -1.6, 0.42, '#e0567a'], [-2.9, -4.4, 0.4, '#f5ead8'], [3.6, -4.2, 0.36, ''], [3.4, 3.9, 0.36, '#e0567a'], [-0.6, 5.6, 0.5, ''], [7, 0.0 + 2, 0.34, '']] as const) buisson(f, x, haut(x, z), z, s, r() < 0.5 ? '#5f9a42' : '#74a840', q || undefined)
  for (let i = 0; i < 20; i++) { const x = -4 + r() * 12, z = -2.6 + r() * 8; if (place(x, z) > 0.1 || (x > 3.8 && x < 6)) continue; rocher(f, x, haut(x, z) + 0.02, z, 0.09 + r() * 0.13) }
  for (let i = 0; i < 16; i++) rocher(f, 4.2 + r() * 1.4, -0.7, -2.8 + r() * 9, 0.14 + r() * 0.2, '#7f7888')
  // ---- Vie de la place
  lampadaire(f, G, -3.2, 0, -2.2); lampadaire(f, G, -3.0, 0, 4.6); lampadaire(f, G, 0.35, TER, -3.5, false)
  tonneau(f, -2.5, 0, -2.45); tonneau(f, -1.95, 0, -2.5, 0.85); caisse(f, -1.3, 0, -2.45, 0.52, 0.25); caisse(f, -1.33, 0.52, -2.45, 0.36, -0.4); cristaux(f, G, 3.5, 0, 2.9, 1.0, 5); cristaux(f, G, 6.3, 0, -2.3, 1.1, 8); cristaux(f, G, -4.8, TER, -1.6, 0.8, 3)
  // Guirlande de fanions et de lampions entre l'arbre et la maison
  const fil: [number, number, number][] = [[-4.9, 3.6, 0.3], [-3.2, 3.05, -0.9], [-1.5, 3.0, -2.3], [-0.6, 3.3, -3.9]]; f.pose(tube(fil, () => 0.008, 4, 30), '#4d3a40'); const crv = new T.CatmullRomCurve3(fil.map((p) => new T.Vector3(...p)))
  for (let i = 1; i < 13; i++) { const p = crv.getPointAt(i / 13); if (i % 3) f.pose(new T.ConeGeometry(0.115, 0.26, 3), ['#c04a36', '#e3b04a', '#3f7f86'][i % 3 + (i % 2 ? 0 : -1)] ?? '#e3b04a', { p: [p.x, p.y - 0.13, p.z], r: [3.14, 0.5, 0], s: [1, 1, 0.25] }); else { const m = new T.Mesh(new T.SphereGeometry(0.09, 10, 8), new T.MeshBasicMaterial({ color: '#ffc46a' })); m.position.set(p.x, p.y - 0.12, p.z); const h = halo3('#ff9f3a', 0.95, 0.6); h.position.copy(m.position); G.add(m, h) } }
  const mm = peinte({ liseré: 0.45, grain: 0.13 })
  const fixe = (F: Forge, o?: { p: [number, number, number]; r?: number }) => { const m = new T.Mesh(F.souder(), mm); m.castShadow = m.receiveShadow = true; if (o) { m.position.set(...o.p); m.rotation.y = o.r ?? 0 } G.add(m) }
  fixe(f)
  const gm = new T.Group(); gm.position.set(-1.7, TER, -5.15); G.add(gm); const M = maison(gm); const mh = new T.Mesh(M.souder(), mm); mh.castShadow = mh.receiveShadow = true; gm.add(mh)

  // ---- Herbe : des milliers de brins qui ondulent
  const brin = new T.BufferGeometry(); { const p: number[] = [], c: number[] = [], n: number[] = []; for (let i = 0; i < 4; i++) { const a = i * 1.7, x = Math.cos(a) * 0.05, z = Math.sin(a) * 0.05, w = 0.016, h = 0.13 + (i % 3) * 0.05; p.push(x - w, 0, z + w, x + w, 0, z - w, x + Math.cos(a) * 0.05, h, z + Math.sin(a) * 0.05); c.push(0.5, 0.52, 0.42, 0.5, 0.52, 0.42, 1.2, 1.15, 0.85); for (let j = 0; j < 3; j++) n.push(0, 1, 0) } brin.setAttribute('position', new T.Float32BufferAttribute(p, 3)); brin.setAttribute('color', new T.Float32BufferAttribute(c, 3)); brin.setAttribute('normal', new T.Float32BufferAttribute(n, 3)) }
  const herbeM = peinte({ vent: 0.35, liseré: 0, grain: 0.1 }); herbeM.side = T.DoubleSide
  const N = 9000, H = new T.InstancedMesh(brin, herbeM, N), o3 = new T.Object3D(), hr = hasard(99); let k = 0
  for (let i = 0; i < 40000 && k < N; i++) { const x = -9 + hr() * 19, z = -9 + hr() * 17; if (x > 3.95 && x < 5.85 && z > -3) continue; const y = haut(x, z); if (y === 0 && place(x, z) > 0.12 + hr() * 0.25) continue; if (y && Math.abs(x - 2.05) < 0.9 && z < -2.9) continue; if (x > 5.7 && z > -3 && Math.abs(z - 0.6) < 0.8) continue; if (x > -3.7 && x < 0.3 && z > -6.6 && z < -3.6) continue; o3.position.set(x, y, z); o3.rotation.y = hr() * 6; o3.scale.setScalar(0.75 + hr() * 0.9); o3.updateMatrix(); H.setMatrixAt(k, o3.matrix); H.setColorAt(k, new T.Color('#7f9a3c').lerp(new T.Color('#c2b850'), hr() * 0.75)); k++ }
  H.count = k; H.receiveShadow = true; G.add(H)
  // Fleurs
  const pet = new Forge(4); for (let i = 0; i < 5; i++) pet.pose(new T.OctahedronGeometry(0.045, 0), '#ffffff', { p: [Math.cos(i * 1.257) * 0.045, 0.24, Math.sin(i * 1.257) * 0.045], s: [1, 0.3, 1] }, { bas: 0, haut: 0, varie: 0 }); pet.pose(new T.OctahedronGeometry(0.03, 0), '#ffce5a', { p: [0, 0.255, 0] }, { varie: 0, bas: 0 }); pet.pose(rouleau(0.008, 0.01, 0.24, 4), '#9ab060', { p: [0, 0.12, 0] })
  const Fl = new T.InstancedMesh(pet.souder(), peinte({ vent: 0.3, liseré: 0.2 }), 170); k = 0
  for (let i = 0; i < 4000 && k < 170; i++) { const x = -8 + hr() * 17, z = -8 + hr() * 15; if (n2(x * 1.5 + 2, z * 1.5) < 0.25 || (x > 3.9 && x < 5.9 && z > -3)) continue; const y = haut(x, z); if ((!y && place(x, z) > 0.05) || (x > -3.8 && x < 0.4 && z > -6.7 && z < -3.5)) continue; o3.position.set(x, y, z); o3.rotation.y = hr() * 6; o3.scale.setScalar(0.8 + hr() * 0.6); o3.updateMatrix(); Fl.setMatrixAt(k, o3.matrix); Fl.setColorAt(k, new T.Color(['#f07a9a', '#fff0dc', '#f7c04a', '#b79af0'][Math.floor(hr() * 4)])); k++ }
  Fl.count = k; G.add(Fl)

  // ---- Eau : ruisseau et cascade
  const eauM = new T.ShaderMaterial({ transparent: true, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec2 q; void main(){ vec4 m = modelMatrix * vec4(position,1.); q = vec2(m.x, m.z - m.y); gl_Position = projectionMatrix * viewMatrix * m; }',
    fragmentShader: `varying vec2 q; uniform float t; float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){ float a=n(vec2(q.x*2.6,q.y*1.1-t*1.5)), b=n(vec2(q.x*6.+3.,q.y*2.2-t*2.4)); float bord=smoothstep(.5,.95,abs(q.x-4.9)/.86); vec3 c=mix(vec3(.05,.27,.36),vec3(.12,.5,.55),a); c=mix(c,vec3(.95,.93,.84),smoothstep(.62,.72,a*.55+b*.5+bord*.24)); c+=vec3(1.,.55,.2)*smoothstep(.7,.95,b)*.18; float ch=smoothstep(-2.45,-3.1,q.y); c=mix(c,vec3(.93,.95,.93),ch*.35+ch*smoothstep(.45,.65,b)*.6); gl_FragColor=vec4(c,.93);
#include <colorspace_fragment>
      }` })
  const eau = new T.Mesh(new T.PlaneGeometry(1.7, 14), eauM); eau.rotation.x = -Math.PI / 2; eau.position.set(4.9, -0.36, 4); G.add(eau)
  const chute = new T.Mesh(new T.PlaneGeometry(1.35, 1.75), eauM); chute.position.set(4.9, 0.44, -2.78); chute.rotation.x = -0.1; G.add(chute)
  const amont = new T.Mesh(new T.PlaneGeometry(1.35, 6), eauM); amont.rotation.x = -Math.PI / 2; amont.position.set(4.9, TER + 0.04, -5.85); G.add(amont)
  const fr = new Forge(77); for (let i = 0; i < 26; i++) rocher(fr, 4.9 + (i % 2 ? 0.78 : -0.78) + (fr.r() - 0.5) * 0.12, TER + 0.02, -3 - i * 0.17, 0.17 + fr.r() * 0.1, '#8f8490'); fixe(fr)
  for (let i = 0; i < 5; i++) { const h = halo3('#fff6e6', 0.9, 0.32); h.position.set(4.45 + i * 0.22, -0.25, -2.5); G.add(h) }

  // ---- La grille : losanges posés au sol, clairs et fins
  const cadre = (u: number, v: number, c: string, a: number, plein: number) => { const g = new T.Group(); const s = new T.Shape(); const e = 0.465, q = 0.1; s.moveTo(-e + q, -e); s.lineTo(e - q, -e); s.quadraticCurveTo(e, -e, e, -e + q); s.lineTo(e, e - q); s.quadraticCurveTo(e, e, e - q, e); s.lineTo(-e + q, e); s.quadraticCurveTo(-e, e, -e, e - q); s.lineTo(-e, -e + q); s.quadraticCurveTo(-e, -e, -e + q, -e)
    const F = new T.Mesh(new T.ShapeGeometry(s, 3), new T.MeshBasicMaterial({ color: c, transparent: true, opacity: plein, depthWrite: false })), i = new T.Path(); const d = e - 0.05; i.moveTo(-d, -d); i.lineTo(d, -d); i.lineTo(d, d); i.lineTo(-d, d); i.closePath(); const b = s.clone(); b.holes.push(i); const B = new T.Mesh(new T.ShapeGeometry(b, 3), new T.MeshBasicMaterial({ color: c, transparent: true, opacity: a, depthWrite: false })); g.add(F, B); g.rotation.x = -Math.PI / 2; g.position.set(u, 0.125, v); g.renderOrder = 2; G.add(g) }
  const h0: [number, number] = [-0.5, 1.5], b0: [number, number] = [1.5, -0.5 + 1]
  for (let u = -3.5; u < 4; u++) for (let v = -1.5; v < 5; v++) { if (place(u, v) < 0.05) continue; const d = Math.abs(u - h0[0]) + Math.abs(v - h0[1]); if (u === b0[0] && v === b0[1]) cadre(u, v, '#ff5a38', 0.95, 0.4); else if (d && d <= 3) cadre(u, v, '#ff9d1e', 1, 0.36); else cadre(u, v, '#fff2d6', 0.5, 0.05) }
  const anneau = (x: number, z: number, c: string) => { const m = new T.Mesh(new T.RingGeometry(0.4, 0.455, 40), new T.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.95, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.135, z); G.add(m) }
  anneau(...h0, '#ffd27a'); anneau(...b0, '#ff5a38')

  const H1 = cabosseur(), B1 = gerbeux()
  H1.racine.position.set(h0[0], 0.07, h0[1]); H1.racine.rotation.y = 1.2; B1.racine.position.set(b0[0], 0.06, b0[1]); B1.racine.rotation.y = -0.4; B1.racine.scale.setScalar(1.12)
  H1.racine.scale.setScalar(1.12)
  G.add(H1.racine, B1.racine)
  const face = new T.PointLight('#ffe2bd', 7, 5, 1.4); face.position.set(1.6, 2.6, 3.2); G.add(face)

  const choc = new T.Group(); choc.position.set(1.0, 0.05, 0.75); G.add(choc)
  for (let i = 0; i < 9; i++) { const m = i % 3 ? new T.Mesh(new T.IcosahedronGeometry(0.07 + (i % 4) * 0.02, 0), new T.MeshLambertMaterial({ color: i % 2 ? '#cdb08c' : '#a3949a', flatShading: true })) : halo3('#ffa63a', 1, 0.8); m.userData.halo = !(i % 3); choc.add(m) }

  // ---- Poussières d'ambre et premier plan
  const pous: T.Sprite[] = []; for (let i = 0; i < 26; i++) { const h = halo3(i % 3 ? '#ffb84a' : '#fff0c0', 0.1 + (i % 4) * 0.05, 0.9); h.userData = { x: -7 + hr() * 14, y: 0.3 + hr() * 3, z: -5 + hr() * 11, s: hr() * 6 }; S.add(h); pous.push(h) }
  const dev = new Forge(5); for (const [x, z, s] of [[5.3, 8.6, 0.8], [8.6, 5.9, 0.9], [4.2, 9.2, 0.6]]) buisson(dev, x, 0.4, z, s, '#5f9a42'); buisson(dev, -1.8, 0.2, 8.6, 0.8, '#5f9a42'); fixe(dev)

  const mesurer = () => { const w = toile.clientWidth, h = toile.clientHeight; R.setPixelRatio(Math.min(2, devicePixelRatio)); R.setSize(w, h, false); const e = Math.min(h / 6.6, w / 6.2); cam.left = -w / 2 / e; cam.right = w / 2 / e; cam.top = h / 2 / e; cam.bottom = -h / 2 / e; cam.updateProjectionMatrix() }
  mesurer(); addEventListener('resize', mesurer)
  let images = 0, t0 = performance.now()
  const boucle = (ms: number) => {
    const fige = new URLSearchParams(location.search).get('t'), t = fige ? Number(fige) : ms / 1000
    ;(herbeM.userData.temps as { value: number }).value = t; (Fl.material as T.Material).userData.temps.value = t; eauM.uniforms.t.value = t
    const cy = t % 4.2, coup = cy > 3.2 && cy < 4.2 ? (cy - 3.2) / 1 : 0
    H1.animer(t, { coup: new URLSearchParams(location.search).has('fixe') ? 0 : coup, vers: 0.83 }); B1.animer(t, { touche: coup > 0.49 && coup < 0.85 ? (0.85 - coup) * 2.8 : 0 })
    for (const p of pous) { const q = p.userData; p.position.set(q.x + Math.sin(t * 0.4 + q.s) * 0.7, q.y + Math.sin(t * 0.7 + q.s * 2) * 0.4, q.z + Math.cos(t * 0.3 + q.s) * 0.7); (p.material as T.SpriteMaterial).opacity = 0.45 + Math.sin(t * 2 + q.s) * 0.4 }
    // L'impact : la terre saute et la caméra tremble un peu.
    const imp = coup > 0.5 && coup < 0.85 ? (coup - 0.5) / 0.35 : 0
    choc.visible = imp > 0
    if (imp) choc.children.forEach((m, i) => { const a = i * 0.7; m.position.set(Math.cos(a) * (0.25 + imp * 0.75), 0.1 + Math.sin(imp * 3.14) * (0.35 + (i % 3) * 0.22), Math.sin(a) * (0.25 + imp * 0.75)); m.rotation.set(imp * 6 + i, imp * 4, 0); m.scale.setScalar(m.userData.halo ? 0.6 + imp : 1 - imp * 0.8) })
    const tr = imp ? Math.sin(imp * 40) * 0.05 * (1 - imp) : 0; cam.position.set(cible.x + 15.3, cible.y + 12.5 + tr, cible.z + 15.3)
    R.render(S, cam)
    images++
  }
  R.setAnimationLoop(boucle)
  return { infos: () => ({ triangles: R.info.render.triangles, appels: R.info.render.calls, ips: images / ((performance.now() - t0) / 1000) }), detruire: () => { R.setAnimationLoop(null); R.dispose() } }
}
