import { des, ENCRE, forme, halo, ligne, membre, ovale, P, ton, type Ctx } from './trait'

/** Motifs d'icônes, dans un carré de 48 centré en (0, 0). a et b : les deux couleurs de l'objet. */
const M: Record<string, (x: Ctx, a: string, b: string) => void> = {
  /* Objets */
  marteau(x, a, b) { x.rotate(0.6); membre(x, 'M0 19 L0 -8', a, 4.5); forme(x, P('M-13 -18 L13 -18 L15 -11 L13 -4 L-13 -4 L-15 -11 Z'), b, { clair: 0.35 }) },
  arc(x, a, b) { x.rotate(0.6); ligne(x, 'M-5 -19 L-5 19', b, 1.8); membre(x, 'M-5 -19 C5 -16 9 -7 7 0 C9 7 5 16 -5 19', a, 4) },
  baton(x, a, b) { x.rotate(0.5); membre(x, 'M0 20 L0 -8', a, 4); forme(x, ovale(0, -13, 7), b, { clair: 0.5 }) },
  cloche(x, a, b) { forme(x, ovale(0, 14, 4), b); forme(x, P('M-4 -15 C-12 -13 -10 2 -16 11 C-6 16 6 16 16 11 C10 2 12 -13 4 -15 Z'), a, { clair: 0.4 }); ligne(x, ovale(0, -18, 3), ENCRE, 2.4) },
  pelle(x, a, b) { x.rotate(0.6); membre(x, 'M0 20 L0 0', a, 4); forme(x, P('M-9 2 L9 2 L8 -13 C5 -20 -5 -20 -8 -13 Z'), b, { clair: 0.4 }) },
  bonnet(x, a, b) { forme(x, P('M-15 8 C-15 -12 0 -18 8 -13 C16 -8 16 2 15 8 Z'), a, { clair: 0.2 }); forme(x, P('M-18 6 C-6 2 6 2 18 6 L17 13 C6 9 -6 9 -17 13 Z'), '#f3e2b0'); forme(x, ovale(13, -14, 4.5), b) },
  paille(x, a, b) { forme(x, ovale(0, 7, 20, 8), a, { clair: 0.2 }); forme(x, P('M-11 5 C-11 -12 -5 -15 0 -15 C6 -15 11 -12 11 5 C5 8 -5 8 -11 5 Z'), a, { clair: 0.2 }); ligne(x, 'M-11 1 C-4 4 4 4 11 1', b, 4) },
  couronne(x, a, b) { forme(x, P('M-16 12 L-19 -8 L-9 0 L0 -15 L9 0 L19 -8 L16 12 C6 16 -6 16 -16 12 Z'), a, { clair: 0.35 }); for (const c of [-9, 0, 9]) forme(x, ovale(c, 8, 2.6), b, { t: 1.2, ombre: 0 }) },
  cape(x, a, b) { forme(x, P('M-9 -16 C-13 -4 -18 8 -17 16 C-6 19 6 19 17 16 C18 8 13 -4 9 -16 C4 -12 -4 -12 -9 -16 Z'), a, { clair: 0.18 }); ligne(x, 'M-15 12 C-6 15 6 15 15 12', b, 3); forme(x, ovale(0, -14, 3.4), b, { t: 1.6 }) },
  anneau(x, a, b) { x.lineWidth = 9; x.strokeStyle = ENCRE; x.beginPath(); x.arc(0, 5, 11, 0, 7); x.stroke(); x.lineWidth = 5; x.strokeStyle = a; x.stroke(); forme(x, P('M-7 -10 L0 -17 L7 -10 L0 -2 Z'), b, { clair: 0.5 }) },
  bottes(x, a, b) { for (const d of [-7, 5]) { forme(x, P(`M${d - 6} -14 L${d + 4} -14 L${d + 4} 3 C${d + 13} 5 ${d + 13} 13 ${d + 9} 13 L${d - 6} 13 Z`), a, { clair: 0.18 }); ligne(x, `M${d - 6} -11 L${d + 4} -11`, b, 3.4) } },
  ceinture(x, a, b) { forme(x, P('M-20 -5 C-8 1 8 1 20 -5 L20 5 C8 11 -8 11 -20 5 Z'), a, { clair: 0.15 }); forme(x, P('M-7 -5 L7 -5 L7 12 L-7 12 Z'), b, { clair: 0.3 }); ligne(x, 'M0 0 L0 7', ENCRE, 2) },
  amulette(x, a, b) { ligne(x, 'M-14 -16 C-14 2 -4 6 0 6 C4 6 14 2 14 -16', ENCRE, 5); ligne(x, 'M-14 -16 C-14 2 -4 6 0 6 C4 6 14 2 14 -16', a, 2.4); forme(x, P('M0 1 C7 8 7 18 0 18 C-7 18 -7 8 0 1 Z'), b, { clair: 0.5 }) },
  buche(x, a, b) { x.rotate(-0.4); forme(x, P('M-14 -9 L13 -9 L13 9 L-14 9 C-19 4 -19 -4 -14 -9 Z'), a, { clair: 0.15 }); forme(x, ovale(13, 0, 6, 9), b, { ombre: 0 }); ligne(x, ovale(13, 0, 2.6, 4.4), a, 1.6) },
  epi(x, a, b) { x.rotate(0.35); ligne(x, 'M0 20 L0 -6', b, 3); for (const y of [6, -1, -8]) for (const d of [-1, 1]) { x.save(); x.translate(d * 4.5, y); x.rotate(d * 0.5); forme(x, ovale(0, 0, 4, 6.5), a, { t: 1.6, clair: 0.3 }); x.restore() } forme(x, ovale(0, -15, 4, 6.5), a, { t: 1.6, clair: 0.3 }) },
  minerai(x, a, b) { forme(x, P('M-18 11 L-15 -7 L-4 -16 L10 -13 L18 2 L14 13 Z'), a, { clair: 0.25 }); for (const [q, w, k] of [[-6, -4, 5], [7, -3, 4.5], [1, 6, 4.5]]) forme(x, P(`M${q - k} ${w} L${q} ${w - k} L${q + k} ${w} L${q} ${w + k} Z`), b, { t: 1.4, clair: 0.5, o: [-1, -1] }) },
  poisson(x, a, b) { x.rotate(-0.25); forme(x, P('M-18 0 C-10 -13 6 -12 13 0 C6 12 -10 13 -18 0 Z M11 0 L20 -8 L18 0 L20 8 Z'), a, { clair: 0.35 }); ligne(x, 'M-6 -7 C-3 -3 -3 3 -6 7', b, 2); x.fillStyle = ENCRE; x.beginPath(); x.arc(-11, -2, 2, 0, 7); x.fill() },
  herbe(x, a, b) { for (const [r, h] of [[-0.6, 18], [0.6, 18], [0, 24]]) { x.save(); x.translate(0, 16); x.rotate(r); forme(x, P(`M0 0 C-8 -8 -6 ${-h} 0 ${-h - 4} C6 ${-h} 8 -8 0 0 Z`), a, { clair: 0.25 }); ligne(x, `M0 -2 L0 ${-h + 2}`, ton(a, -0.25), 1.6); x.restore() } forme(x, ovale(0, 14, 5, 4), b, { t: 1.6 }) },
  touffe(x, a, b) { const p = new Path2D(); for (const [q, w, r] of [[-8, 4, 9], [8, 4, 9], [0, -6, 10], [0, 7, 9]]) p.addPath(ovale(q, w, r)); x.strokeStyle = ENCRE; x.lineWidth = 4.4; x.stroke(p); x.fillStyle = a; x.fill(p); ligne(x, 'M-8 2 Q-4 -2 0 2 M2 -8 Q6 -10 8 -5 M2 8 Q7 6 9 9', b, 2.2) },
  grelot(x, a, b) { forme(x, ovale(0, 3, 14), a, { clair: 0.4 }); ligne(x, 'M-14 3 L14 3', b, 2.6); ligne(x, 'M0 9 L0 17', ENCRE, 3); forme(x, ovale(0, 9, 3), ENCRE, { ombre: 0 }); ligne(x, ovale(0, -14, 3.4), ENCRE, 2.4) },
  petale(x, a, b) { x.rotate(0.5); forme(x, P('M0 18 C-16 6 -14 -14 0 -18 C14 -14 16 6 0 18 Z'), a, { clair: 0.3 }); ligne(x, 'M0 13 L0 -8 M0 4 L-5 -3 M0 4 L5 -3', b, 2) },
  piquant(x, a, b) { for (const r of [-0.5, 0.05, 0.6]) { x.save(); x.translate(0, 15); x.rotate(r); forme(x, P('M-4 0 L0 -32 L4 0 Z'), b, { t: 1.8 }); ligne(x, 'M0 -22 L0 -30', a, 2.4); x.restore() } },
  goutte(x, a, b) { forme(x, P('M0 -18 C10 -4 15 2 14 8 C12 19 -12 19 -14 8 C-15 2 -10 -4 0 -18 Z'), a, { clair: 0.4 }); ligne(x, 'M-7 7 C-7 11 -4 13 -1 13', b, 3) },
  lettre(x, a, b) { forme(x, P('M-18 -11 L18 -12 L18 12 L-18 12 Z'), a, { clair: 0.2 }); ligne(x, 'M-17 -10 L0 4 L17 -11', b, 2.4); forme(x, ovale(0, 4, 4.5), b, { t: 1.4 }) },
  ciseaux(x, a, b) { forme(x, P('M-3 3 L9 -19 L12 -17 L3 5 Z'), a, { clair: 0.4 }); forme(x, P('M3 3 L-9 -19 L-12 -17 L-3 5 Z'), a, { clair: 0.4 }); for (const k of [-1, 1]) { x.strokeStyle = ENCRE; x.lineWidth = 7; x.beginPath(); x.arc(k * 8, 12, 5.5, 0, 7); x.stroke(); x.strokeStyle = b; x.lineWidth = 3.6; x.stroke() } },
  lampe(x, a, b) { ligne(x, 'M-9 -10 C-9 -22 9 -22 9 -10', ENCRE, 2.6); forme(x, P('M-11 -9 L11 -9 L13 11 L-13 11 Z'), '#fff3cf', { clair: 0.3 }); forme(x, P('M0 -6 C7 0 7 8 0 9 C-7 8 -7 0 0 -6 Z'), a, { t: 1.4, clair: 0.5 }); forme(x, P('M-15 10 L15 10 L15 17 L-15 17 Z'), b); forme(x, P('M-12 -13 L12 -13 L12 -8 L-12 -8 Z'), b) },
  perle(x, a, b) { forme(x, ovale(0, 1, 15), a, { clair: 0.5 }); ligne(x, 'M5 11 A11 11 0 0 0 11 4', b, 2.4); x.fillStyle = '#fff'; x.beginPath(); x.ellipse(-6, -5, 4, 3, -0.6, 0, 7); x.fill() },
  aile(x, a, b) { x.rotate(0.5); forme(x, P('M0 19 C-15 8 -13 -14 0 -19 C13 -14 15 8 0 19 Z'), a, { clair: 0.5 }); ligne(x, 'M0 17 L0 -11 M0 6 L-7 -3 M0 6 L7 -3 M0 -2 L-5 -9 M0 -2 L5 -9', b, 1.8) },
  ecorce(x, a, b) { forme(x, P('M-14 -15 L-4 -18 L9 -15 L15 -4 L12 14 L0 17 L-13 13 L-16 0 Z'), a, { clair: 0.15 }); ligne(x, 'M-8 -11 C-4 -3 -10 4 -6 11 M2 -13 C0 -4 6 2 3 12 M10 -7 L9 6', b, 2.2) },
  plume(x, a, b) { x.rotate(0.7); forme(x, P('M0 14 C-13 4 -9 -14 0 -20 C9 -14 13 4 0 14 Z'), a, { clair: 0.25 }); ligne(x, 'M0 21 L0 -12 M0 6 L-6 0 M0 0 L6 -6', b, 2.2) },
  bec(x, a, b) { forme(x, P('M-15 -12 C2 -15 16 -3 17 5 C6 3 -4 3 -15 5 Z'), a, { clair: 0.35 }); forme(x, P('M-15 6 C-4 4 4 6 10 7 C4 15 -8 15 -15 11 Z'), b) },
  griffe(x, a, b) { for (const d of [-10, 0, 10]) forme(x, P(`M${d - 5} 13 C${d - 6} -4 ${d} -14 ${d + 7} -17 C${d + 4} -6 ${d + 6} 4 ${d + 4} 13 Z`), a, { clair: 0.35 }); ligne(x, 'M-15 13 L15 13', b, 5) },
  lune(x, a, b) { halo(x, 0, 0, 23, a.length === 7 ? a : '#f7c544', 0.6); forme(x, P('M6 -17 C-14 -17 -20 6 -5 15 C4 19 13 14 16 8 C3 11 -7 -3 6 -17 Z'), a, { clair: 0.5 }); forme(x, ovale(10, -6, 2.6), b, { t: 1.2, ombre: 0 }) },
  pain(x, a, b) { x.rotate(-0.3); forme(x, P('M-19 5 C-20 -9 -8 -12 0 -12 C9 -12 20 -9 19 5 C15 13 -15 13 -19 5 Z'), a, { clair: 0.3 }); ligne(x, 'M-9 -7 L-5 2 M0 -8 L3 2 M9 -7 L12 1', b, 3) },
  fiole(x, a, b) { forme(x, P('M-5 -12 L5 -12 L5 -4 C17 2 15 18 0 18 C-15 18 -17 2 -5 -4 Z'), '#e6f3f0', { ombre: -0.08 }); forme(x, P('M-12 5 C-4 2 4 8 12 5 C13 15 6 17 0 17 C-6 17 -13 15 -12 5 Z'), a, { t: 1.4, clair: 0.3 }); forme(x, P('M-6 -18 L6 -18 L6 -11 L-6 -11 Z'), '#a87646', { t: 1.8 }); x.fillStyle = b; x.beginPath(); x.arc(-4, 9, 2, 0, 7); x.fill() },
  assiette(x, a, b) { forme(x, ovale(0, 6, 20, 10), a, { clair: 0.2 }); forme(x, ovale(0, 5, 13, 6), ton(a, -0.08), { t: 1.2, ombre: 0 }); forme(x, P('M-13 0 C-7 -9 5 -9 10 0 C5 8 -7 8 -13 0 Z M9 0 L17 -6 L15 0 L17 6 Z'), b, { t: 1.8, clair: 0.3 }) },
  cle(x, a) { x.rotate(0.7); ligne(x, 'M0 -4 L0 18 M0 17 L7 17 M0 10 L6 10', ENCRE, 7); ligne(x, 'M0 -4 L0 18 M0 17 L7 17 M0 10 L6 10', a, 3.4); ligne(x, ovale(0, -10, 7), ENCRE, 7); ligne(x, ovale(0, -10, 7), a, 3.4) },
  /* Sorts */
  marteaufeu(x) { flammes(x, 4); M.marteau(x, '#4c3a38', '#ffd980') },
  pousse(x) { ligne(x, 'M-17 -8 L-8 -8 M-19 0 L-9 0 M-17 8 L-8 8', '#fff3cf', 3); forme(x, P('M-5 -6 L4 -6 L4 -14 L19 0 L4 14 L4 6 L-5 6 Z'), '#fff3cf') },
  attire(x) { for (const d of [-1, 1]) { x.save(); x.scale(d, 1); forme(x, P('M-20 -5 L-12 -5 L-12 -11 L-2 0 L-12 11 L-12 5 L-20 5 Z'), '#fff3cf'); x.restore() } },
  saut(x) { ligne(x, 'M-15 13 C-12 -17 9 -19 13 3', ENCRE, 7); ligne(x, 'M-15 13 C-12 -17 9 -19 13 3', '#fff3cf', 3.6); forme(x, P('M4 1 L21 -1 L14 13 Z'), '#fff3cf') },
  cri(x) { forme(x, ovale(-9, 2, 9, 10), '#fff3cf'); forme(x, ovale(-5, 4, 4, 5), '#7a2f3a', { t: 1.6, ombre: 0 }); for (const r of [9, 15, 21]) { x.strokeStyle = '#fff3cf'; x.lineWidth = 3; x.lineCap = 'round'; x.beginPath(); x.arc(-7, 3, r, -0.65, 0.65); x.stroke() } },
  seisme(x) { forme(x, P('M-20 6 L-10 0 L-5 7 L1 -2 L7 6 L13 0 L20 6 L20 17 L-20 17 Z'), '#e6c79a'); for (const [a, b] of [[-11, -10], [2, -15], [12, -9]]) forme(x, P(`M${a - 5} ${b} L${a} ${b - 5} L${a + 5} ${b} L${a} ${b + 5} Z`), '#fff3cf') },
  bouclier(x) { forme(x, P('M-15 -14 C-6 -14 -3 -17 0 -19 C3 -17 6 -14 15 -14 C17 4 10 14 0 19 C-10 14 -17 4 -15 -14 Z'), '#fff3cf', { clair: 0 }); ligne(x, 'M0 -13 L0 13 M-10 -3 L10 -3', '#b98a5a', 3.4) },
  comete(x) { x.save(); x.rotate(0.7); forme(x, P('M-9 4 L0 -24 L9 4 Z'), '#ffcf5e', { ombre: 0 }); forme(x, P('M-15 5 L-9 -14 L0 5 Z M0 5 L9 -14 L15 5 Z'), '#ff9a3c', { ombre: 0 }); x.restore(); forme(x, ovale(-6, 7, 11), '#fff3cf') },
  coeur(x) { forme(x, P('M0 17 C-24 2 -17 -17 -7 -15 C-3 -15 0 -11 0 -8 C0 -11 3 -15 7 -15 C17 -17 24 2 0 17 Z'), '#ff8fa3', { clair: 0.35 }); ligne(x, 'M0 -4 L0 8 M-6 2 L6 2', '#fff', 3.6) },
  fleche(x) { x.rotate(0.8); ligne(x, 'M0 19 L0 -10', ENCRE, 7); ligne(x, 'M0 19 L0 -10', '#c99a66', 3.4); forme(x, P('M-7 -8 L0 -21 L7 -8 Z'), '#f0f4f6'); forme(x, P('M0 12 L-7 18 L-7 10 L0 5 L7 10 L7 18 Z'), '#fff3cf', { t: 1.8 }) },
  vase(x) { M.goutte(x, '#a88a5a', '#d9c08a') },
  oeil(x) { forme(x, P('M-21 0 C-10 -15 10 -15 21 0 C10 15 -10 15 -21 0 Z'), '#fff3cf'); forme(x, ovale(0, 0, 9), '#e07b45', { t: 1.8 }); forme(x, ovale(0, 0, 4), ENCRE, { ombre: 0, t: 1 }) },
  pluie(x) { for (const [a, b] of [[-12, -8], [0, -13], [12, -8], [-6, 6], [7, 6]]) { x.save(); x.translate(a, b); x.scale(0.52, 0.52); M.goutte(x, '#e6f6ff', '#8ec8ea'); x.restore() } },
  soleil(x) { for (let i = 0; i < 8; i++) { x.rotate(Math.PI / 4); forme(x, P('M-4 -11 L0 -21 L4 -11 Z'), '#fff3cf', { t: 1.6, ombre: 0 }) } forme(x, ovale(0, 0, 10), '#ffe08a', { clair: 0.5 }) },
  ronce(x) { ligne(x, 'M-17 15 C-20 -6 0 2 -2 -8 C-4 -18 14 -20 17 -8', ENCRE, 8); ligne(x, 'M-17 15 C-20 -6 0 2 -2 -8 C-4 -18 14 -20 17 -8', '#cdeb9a', 4); for (const [a, b, r] of [[-17, 4, -1.4], [-7, -2, 0.2], [2, -14, -0.6], [13, -15, 0.7]]) { x.save(); x.translate(a, b); x.rotate(r); forme(x, P('M-3 0 L0 -9 L3 0 Z'), '#fff3cf', { t: 1.6, ombre: 0 }); x.restore() } },
  pousseplante(x) { ligne(x, 'M0 17 L0 -2', ENCRE, 7); ligne(x, 'M0 17 L0 -2', '#5f8f3f', 3.4); forme(x, P('M0 0 C-19 1 -20 -14 -16 -17 C-4 -17 0 -8 0 0 Z'), '#e8f7c8'); forme(x, P('M0 0 C17 1 20 -10 17 -14 C6 -15 0 -8 0 0 Z'), '#d3efa0') },
  epines(x) { for (const [a, h] of [[-13, 17], [0, 26], [13, 17], [-6, 13], [7, 13]]) forme(x, P(`M${a - 5} 14 L${a} ${14 - h} L${a + 5} 14 Z`), '#fff3cf', { t: 1.8 }) },
  fleur(x) { for (let i = 0; i < 6; i++) { x.rotate(Math.PI / 3); forme(x, ovale(0, -11, 6, 9), '#fff0f6', { t: 1.8 }) } forme(x, ovale(0, 0, 6.5), '#ffd96e') },
  echange(x) { for (const d of [0, Math.PI]) { x.save(); x.rotate(d); ligne(x, 'M-15 -3 C-13 -17 6 -18 12 -8', ENCRE, 7); ligne(x, 'M-15 -3 C-13 -17 6 -18 12 -8', '#fff3cf', 3.4); forme(x, P('M5 -7 L19 -11 L15 3 Z'), '#fff3cf', { t: 1.8 }); x.restore() } },
  sablier(x) { forme(x, P('M-11 -14 L11 -14 C11 -4 4 -2 3 0 C4 2 11 4 11 14 L-11 14 C-11 4 -4 2 -3 0 C-4 -2 -11 -4 -11 -14 Z'), '#e6f3f8', { ombre: -0.08 }); x.fillStyle = '#ffcf5e'; x.fill(P('M-7 -8 L7 -8 C6 -4 2 -2 0 0 C-2 -2 -6 -4 -7 -8 Z M-9 13 C-7 7 7 7 9 13 Z')); ligne(x, 'M-14 -16 L14 -16 M-14 16 L14 16', ENCRE, 7); ligne(x, 'M-14 -16 L14 -16 M-14 16 L14 16', '#d98a4a', 3.4) },
  avance(x) { forme(x, ovale(0, 0, 16), '#fff3cf'); forme(x, P('M0 0 L0 -11 A11 11 0 0 1 9.500 5.500 Z'), '#e07b45', { t: 1.6, ombre: 0 }); ligne(x, 'M0 0 L0 -11 M0 0 L9 5', ENCRE, 2.6); ligne(x, 'M12 -17 L18 -17 M15 -20 L15 -14', '#fff', 3.4) },
  echo(x) { for (const r of [18, 12, 6]) { x.lineWidth = 6; x.strokeStyle = ENCRE; x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke(); x.lineWidth = 2.8; x.strokeStyle = r === 6 ? '#fff' : '#ffd98a'; x.stroke() } },
}
function flammes(x: Ctx, n: number) { const r = des(n); for (let i = 0; i < 5; i++) { const a = -14 + i * 7, h = 14 + r() * 12; forme(x, P(`M${a - 5} 4 C${a - 7} -6 ${a} ${-h + 4} ${a + 1} ${-h} C${a + 7} -8 ${a + 6} 0 ${a + 5} 4 Z`), i % 2 ? '#ff9a3c' : '#ffcf5e', { t: 1.4, ombre: 0 }) } }

/** Icône d'objet : motif sur fond clair. */
export function icone(x: Ctx, motif: string, a: string, b: string) { x.save(); M[motif]?.(x, a, b); x.restore() }
/** Icône de sort : médaillon carré aux coins ronds, motif clair. */
export function iconeSort(x: Ctx, fond: string, motif: string) {
  const g = x.createLinearGradient(-24, -24, 20, 24); g.addColorStop(0, ton(fond, 0.28)); g.addColorStop(1, ton(fond, -0.32))
  const p = new Path2D(); p.roundRect(-23, -23, 46, 46, 11)
  x.fillStyle = g; x.fill(p)
  x.save(); x.clip(p); halo(x, -10, -14, 30, '#fff3cf', 0.35); x.scale(0.86, 0.86); M[motif]?.(x, '#d98a4a', '#fff3cf'); x.restore()
  ligne(x, p, ENCRE, 2.4)
}
function arme(x: Ctx, id: string) {
  // Dessinée main en (0, 0), manche vers le haut.
  const manche = (c: string, h = -34, b = 12) => membre(x, `M0 ${b} L0 ${h}`, c, 4)
  switch (id) {
    case 'maillet': manche('#a87646'); forme(x, P('M-12 -46 L12 -46 C15 -46 15 -30 12 -30 L-12 -30 C-15 -30 -15 -46 -12 -46 Z'), '#c79a62', { clair: 0.2 }); ligne(x, 'M-7 -45 L-7 -31 M7 -45 L7 -31', '#7a4f30', 2.4); break
    case 'masse_cuivre': manche('#7a4f30', -36); forme(x, P('M-15 -50 L13 -50 L18 -40 L13 -30 L-15 -30 L-11 -40 Z'), '#d98a4a', { clair: 0.35 }); ligne(x, 'M-4 -49 L-4 -31', '#8a4a28', 2.4); break
    case 'masse_ambre': manche('#4c3a38', -38); forme(x, P('M-15 -52 L-3 -58 L15 -53 L21 -41 L13 -29 L-10 -28 L-19 -40 Z'), '#f2a52c', { clair: 0.5 }); ligne(x, 'M-3 -57 L1 -42 L13 -30 M1 -42 L-18 -40', '#ffd980', 1.6); halo(x, 0, -42, 30, '#ffb84a', 0.35); break
    case 'pelle_royale': manche('#5a3a2e', -32); forme(x, P('M-13 -30 L13 -30 L12 -50 C8 -60 -8 -60 -12 -50 Z'), '#f7c544', { clair: 0.4 }); ligne(x, 'M0 -34 L0 -52', '#b5762a', 2.4); break
    case 'arc_noisetier': case 'arc_cuivre': case 'arc_ambre': {
      const c = id === 'arc_noisetier' ? '#a87646' : id === 'arc_cuivre' ? '#d98a4a' : '#f2a52c'
      ligne(x, 'M-3 -34 L-3 34', '#efe6cf', 1.6)
      membre(x, 'M-3 -34 C6 -30 10 -14 7 0 C10 14 6 30 -3 34', c, 4)
      if (id !== 'arc_noisetier') { forme(x, ovale(-1, -33, 4.5), ton(c, 0.3), { t: 1.8 }); forme(x, ovale(-1, 33, 4.5), ton(c, 0.3), { t: 1.8 }) }
      if (id === 'arc_ambre') halo(x, 6, 0, 26, '#ffb84a', 0.35)
      break
    }
    case 'baton_saule': case 'baton_perle': case 'baton_ambre': {
      membre(x, 'M0 26 C-2 4 2 -20 0 -38 C-1 -48 10 -52 12 -44 C13 -39 7 -37 5 -40', id === 'baton_ambre' ? '#4c3a38' : '#8d6a44', 4)
      const c = id === 'baton_saule' ? '#a7d46f' : id === 'baton_perle' ? '#9adcf2' : '#f2a52c'
      if (id === 'baton_saule') forme(x, P('M1 -30 C-10 -34 -14 -28 -14 -22 C-6 -20 0 -22 1 -30 Z'), c, { t: 1.8 })
      else { forme(x, ovale(4, -45, 6), c, { clair: 0.5, t: 1.8 }); halo(x, 4, -45, 20, c, 0.5) }
      break
    }
    case 'cloche_fele': case 'cloche_cuivre': case 'cloche_ambre': {
      const c = id === 'cloche_ambre' ? '#f2a52c' : id === 'cloche_cuivre' ? '#d98a4a' : '#b58a5a'
      membre(x, 'M0 10 L0 -14', '#5a3a2e', 4)
      forme(x, ovale(0, -14, 4), '#5a3a2e')
      membre(x, 'M0 -14 C8 -20 14 -18 16 -12', '#5a3a2e', 3)
      x.save(); x.translate(16, -12)
      forme(x, ovale(0, 17, 3.4), '#4c3a38', { t: 1.6 })
      forme(x, P('M-4 0 C-8 1 -8 9 -11 14 C-4 17 4 17 11 14 C8 9 8 1 4 0 Z'), c, { clair: 0.4 })
      if (id === 'cloche_fele') ligne(x, 'M3 14 L1 9 L4 6', ENCRE, 1.4)
      if (id === 'cloche_ambre') halo(x, 0, 8, 24, '#ffb84a', 0.4)
      x.restore()
    }
  }
}

