import type { Alea } from '../../noyau/alea'
import { ATOUT, EXCUSE, PETIT, TOUTES, VINGT_ET_UN, estAtout, estRoi, famille, valeur, type Carte } from './cartes'
import { campDe, type Action, type Vue } from './partie'
import { CARTES_CHIEN, CARTES_MAIN, appelables, compter, ecartValide, ecartables, jouables, maitre, taillePoignee, type Pli, type Pose } from './regles'

/**
 * Joueurs ordinateur. Ils ne reçoivent que ce que verrait une personne à leur place (`Vue`) : ils ne trichent jamais.
 * Les plus forts imaginent des donnes possibles d'après les cartes tombées, les jouent jusqu'au bout, et gardent la
 * carte qui rapporte le plus en moyenne.
 */
export type Force = { nom: string; emoji: string; note: string; /** Donnes imaginées par décision ; 0 = au jugé. */ mondes: number; ms: number; bevue: number; flou: number }
export const FORCES: Force[] = [
  { nom: 'Oisillon', emoji: '🐣', note: 'pour apprendre', mondes: 0, ms: 0, bevue: 0.1, flou: 2 },
  { nom: 'Moineau', emoji: '🐦', note: 'facile', mondes: 3, ms: 400, bevue: 0.02, flou: 1 },
  { nom: 'Corbeau', emoji: '🐦‍⬛', note: 'moyen', mondes: 14, ms: 700, bevue: 0, flou: 0 },
  { nom: 'Hibou', emoji: '🦉', note: 'difficile', mondes: 400, ms: 1300, bevue: 0, flou: 0 },
]

/* ---------- Jouer une carte au jugé ---------- */
/** Goûts du joueur au jugé, en demi-points, réglés en le faisant jouer des dizaines de milliers de donnes contre lui-même. */
export const REGLES = { prudence: 0.7, points: 0.5, atoutsPreneur: 1.5 }
export const POIDS = {
  petit: 12.67, prix: 0.12, prix21: 2, prixHaut: 1.5, passe: 1.36, espoir: 0.32, espoirPente: 0.17, defausse: 0, garde: 0, excuse: 1, excuseTard: 3.9, allie: 0.08, bas: 0.02,
  // Entames : le camp qui prend.
  aChasse: 1.6, aAvance: 3.22, aHaut: 2.38, aAtout: 3, aLongue: 2.65, aFigure: 0, aReprise: 3.3, aVide: -3.3,
  pAtout: -1.5, pReprise: 0,
  // Entames : la défense.
  dAtout: 2, dUsee: 0.95, dLongue: 1.38, dSeche: -0.88, dCoupe: 5.28, dReprise: 2.25, dContre: 1.5, dFigure: 3.3, dDernier: 1.88,
}
export type Table = { n: number; attaque: boolean[]; preneur: number; tombees: Uint8Array; /** Couleurs dont chacun a montré qu'il n'avait plus (joueur × 5). */ vides: Uint8Array; /** Couleurs déjà entamées par l'attaque (0 à 3) et par la défense (4 à 7). */ menees: Uint8Array; /** Le Petit a été montré dans une poignée : tout le monde sait où il est. */ petitMontre?: boolean; /** Ce que je sais des camps, si je ne sais pas tout. */ camp?: (k: number) => boolean | null }

/* Vue des cartes au moment de décider, refaite à chaque décision. Tableaux réutilisés : des millions de décisions par partie. */
/** 0 = cachée, 1 = tombée ou sur la table, 2 = dans ma main. */
const VUES = new Uint8Array(78)
/** Cartes cachées plus fortes, dans la même famille. */
const AU_DESSUS = new Uint8Array(78)
/** Cartes cachées de chaque famille. */
const CACHEES = new Uint8Array(6)
function regarder(main: readonly Carte[], pli: readonly Pose[], tombees: Uint8Array) {
  VUES.set(tombees)
  for (const p of pli) VUES[p.c] = 1
  for (const c of main) VUES[c] = 2
  CACHEES.fill(0)
  for (let c = EXCUSE; c >= 0; c--) { const f = FAMILLES[c]; AU_DESSUS[c] = CACHEES[f]; if (!VUES[c]) CACHEES[f]++ }
}
const FAMILLES = Uint8Array.from(TOUTES, famille)
/** AUCUNE[n][k] : chances qu'un joueur donné n'ait aucune de k cartes cachées. */
const AUCUNE = [0, 1, 2, 3, 4, 5].map((n) => Float64Array.from({ length: 79 }, (_, k) => (n > 2 ? (1 - 1 / (n - 1)) ** k : 0)))
/** Le pli irait-il à `c`, contre la carte maîtresse `m` ? */
const bat = (c: Carte, m: Carte) => c !== EXCUSE && (m === EXCUSE || (c >= PETIT ? c > m : FAMILLES[c] === FAMILLES[m] && c > m))

/** Chances que `c`, posée par `j`, tienne le pli face aux adversaires qui parlent encore. */
function tient(c: Carte, j: number, pli: readonly Pose[], t: Table, deja: number): number {
  if (t.n - deja < 1) return 1
  let premier = c
  for (const x of pli) if (x.c !== EXCUSE) { premier = x.c; break }
  const f = FAMILLES[premier]
  const aucune = AUCUNE[t.n]
  const atouts = CACHEES[ATOUT], plusForts = c >= PETIT ? AU_DESSUS[c] : atouts
  const couleur = CACHEES[f], dessus = AU_DESSUS[c]
  let p = 1
  for (let i = deja; i < t.n; i++) {
    const k = (j + i) % t.n
    if (t.attaque[k] === t.attaque[j]) continue
    let parle = false
    for (const x of pli) if (x.j === k) parle = true
    if (parle) continue
    const sansAtout = !!t.vides[k * 5 + ATOUT]
    const prendAtout = sansAtout ? 0 : 1 - aucune[plusForts]
    if (f === ATOUT) { p *= 1 - prendAtout; continue }
    const sec = t.vides[k * 5 + f] ? 1 : aucune[couleur]
    // S'il a la couleur, il doit fournir ; sinon il coupe, au-dessus s'il le peut.
    p *= estAtout(c) ? 1 - sec * prendAtout : 1 - sec * (sansAtout ? 0 : 1 - aucune[atouts]) - (1 - sec) * POIDS.passe * (1 - aucune[dessus])
  }
  return Math.max(0, p)
}
/** Chances de sauver le Petit plus tard : bonnes si j'ai plus d'atouts que les autres, minces si je suis court. */
const espoirPetit = (miens: number, dehors: number, n: number) => (dehors ? Math.min(0.97, Math.max(0.08, POIDS.espoir + POIDS.espoirPente * (miens - dehors / (n - 1)))) : 1)

/** Rang que doit garder un atout fort : le jouer pour rien coûte plus que le poser à temps. Le 21 ne se perd jamais, il ne rapporte donc rien de plus. */
const prixAtout = (c: Carte) => (c - PETIT) * POIDS.prix + (c === VINGT_ET_UN ? POIDS.prix21 : c >= VINGT_ET_UN - 3 ? POIDS.prixHaut : 0)

/**
 * Écarte les coups que personne de sensé ne jouerait, quel que soit le niveau : couper du 21 quand le 5 suffit,
 * offrir le Petit, une figure ou l'Excuse. Il reste toujours au moins une carte.
 * `camp(k)` : vrai pour un allié sûr, faux pour un adversaire sûr, null si je l'ignore (à cinq).
 */
export function sensees(j: number, main: readonly Carte[], ok: readonly Carte[], pli: readonly Pose[], t: Table, camp: (k: number) => boolean | null): Carte[] {
  const { n } = t
  if (ok.length < 2) return [...ok]
  regarder(main, pli, t.tombees)
  let miens = 0
  for (const c of main) if (FAMILLES[c] === ATOUT) miens++
  const reste = main.length
  const apres = n - pli.length - 1
  const m = pli.length ? maitre(pli) : null
  // L'Excuse se perd au dernier pli : c'est maintenant ou jamais.
  if (reste === 2 && ok.includes(EXCUSE)) return [EXCUSE]
  const prend = (c: Carte) => (m ? bat(c, m.c) : c !== EXCUSE)
  const passees = (x: Carte) => VUES[x] > 0
  const dehors = CACHEES[ATOUT] // atouts encore chez les autres
  let fort = 0
  for (let a = PETIT; a < EXCUSE; a++) if (!VUES[a]) fort = a
  let enjeu = 0
  for (const p of pli) if (p.c !== EXCUSE) enjeu += valeur(p.c)
  const sur = (c: Carte) => prend(c) && (!apres || (estAtout(c) && c > fort))
  // Le pli est déjà à un allié, et personne ne peut plus le lui prendre.
  const allieSur = !!m && m.c !== EXCUSE && camp(m.j) === true && (!apres || (estAtout(m.c) && m.c > fort))
  const perdu = !!m && m.c !== EXCUSE && camp(m.j) === false && (!apres || (estAtout(m.c) && m.c > fort))

  const garder = (l: Carte[], f: (c: Carte) => boolean) => { const x = l.filter(f); return x.length ? x : l }
  let l = [...ok]
  // Où est le Petit ? Inconnu tant qu'il n'est ni tombé, ni dans ma main, ni montré.
  const petitInconnu = !passees(PETIT) && !t.petitMontre
  if (!m && petitInconnu) {
    const autres = t.attaque.map((_, k) => k).filter((k) => k !== j)
    // Le 21 part dès que j'ai la main, pour faire tomber le Petit adverse : toujours en attaque, et en défense dès que
    // je sais avec qui je joue. Inutile si seuls mes alliés peuvent encore avoir de l'atout.
    const campsConnus = t.attaque[j] || autres.every((k) => camp(k) !== null)
    if (ok.includes(VINGT_ET_UN) && campsConnus && autres.some((k) => camp(k) !== true && !t.vides[k * 5 + ATOUT])) return [VINGT_ET_UN]
    // En défense, on n'entame pas atout à l'aveugle, sauf si l'on en a assez pour prendre le Petit au preneur.
    if (!t.attaque[j] && miens * (n - 1) < dehors * 1.3) l = garder(l, (c) => !estAtout(c))
  }
  // En défense, on n'ouvre pas une couleur par son roi, sauf s'il est seul ou accompagné d'une seule carte.
  if (!m && !t.attaque[j]) l = garder(l, (c) => !estRoi(c) || t.menees[FAMILLES[c]] > 0 || t.menees[4 + FAMILLES[c]] > 0 || main.filter((x) => FAMILLES[x] === FAMILLES[c]).length <= 2)
  // L'Excuse n'entame pas, sauf en fin de donne.
  if (!m) l = garder(l, (c) => c !== EXCUSE || reste <= 4)
  // Le Petit part s'il est à l'abri, ou s'il a plus de chances maintenant que plus tard ; jamais en entame tant qu'il reste des atouts.
  const plusTard = espoirPetit(miens - 1, dehors, n)
  const petitMaintenant = ok.includes(PETIT) && (allieSur || (m ? prend(PETIT) && tient(PETIT, j, pli, t, 1) > Math.max(0.3, plusTard) : !dehors))
  l = garder(l, (c) => c !== PETIT || petitMaintenant || sur(c))
  // Dernier à parler : le plus petit atout qui prend suffit. De même quand deux atouts ont exactement la même force.
  l = garder(l, (c) => {
    if (!estAtout(c) || c === PETIT) return true
    return !l.some((d) => {
      if (!estAtout(d) || d === PETIT || d >= c || prend(d) !== prend(c)) return false
      if (!apres || !prend(c)) return true
      for (let x = d + 1; x < c; x++) if (!passees(x)) return false
      return true
    })
  })
  // Le 21 attend un pli qui vaut la peine, ou la chasse au Petit.
  if (reste > 3) l = garder(l, (c) => c !== VINGT_ET_UN || (m ? enjeu >= 10 : !passees(PETIT) && miens >= 5))
  // On ne donne ni figure ni bout à un pli perdu.
  if (perdu) {
    const min = Math.min(...l.filter((c) => !prend(c) && c !== EXCUSE).map(valeur))
    l = garder(l, (c) => prend(c) || c === EXCUSE || valeur(c) === min)
  }
  return l
}

function auJuge(j: number, main: readonly Carte[], ok: readonly Carte[], pli: readonly Pose[], t: Table, bruit?: () => number): Carte {
  if (ok.length > 1) ok = sensees(j, main, ok, pli, t, t.camp ?? ((k) => t.attaque[k] === t.attaque[j]))
  if (ok.length === 1) return ok[0]
  regarder(main, pli, t.tombees)
  const W = POIDS
  const reste = main.length
  const moi = t.attaque[j]
  let mieux = ok[0]
  let max = -Infinity
  const m = pli.length ? maitre(pli) : null
  let enjeu = 0
  for (const p of pli) if (p.c !== EXCUSE) enjeu += valeur(p.c)
  // Alliés qui parlent encore après moi.
  let avec = 0
  for (let k = 1; k < t.n - pli.length; k++) if (t.attaque[(j + k) % t.n] === moi) avec++
  const campTient = !!m && m.c !== EXCUSE && t.attaque[m.j] === moi
  const siRien = campTient ? tient(m!.c, m!.j, pli, t, pli.length) : avec ? Math.min(0.9, W.allie * avec) : 0.02
  const dehors = CACHEES[ATOUT]
  let atouts = 0
  for (const c of main) if (FAMILLES[c] === ATOUT) atouts++
  const enAvance = atouts * (t.n - 1) > dehors * W.aAvance
  for (const c of ok) {
    let s: number
    if (c === EXCUSE) s = (2 * siRien - 1) * enjeu + (reste <= 2 ? 30 : reste <= 5 ? W.excuseTard : m ? -W.excuse : -7)
    else {
      const v = c === VINGT_ET_UN ? 1 : valeur(c)
      const prend = !m || bat(c, m.c)
      const p = prend ? tient(c, j, pli, t, 1) : siRien
      s = (2 * p - 1) * (enjeu + v)
      if (estAtout(c)) {
        s -= prixAtout(c)
        if (c === PETIT) s -= (2 * espoirPetit(atouts - 1, dehors, t.n) - 1) * W.petit - (reste === 1 ? 6 : 0)
      } else {
        s -= (c % 14) * W.bas
        if (m && !prend && famille(c) !== famille(pli.find((x) => x.c !== EXCUSE)!.c)) {
          // Défausse : vider une couleur courte, mais ne pas dénuder un roi ou une dame.
          const f = famille(c)
          let longue = 0, noble = false
          for (const x of main) if (famille(x) === f) { longue++; if (x !== c && x % 14 >= 12) noble = true }
          s += W.defausse / longue - (noble && longue <= 3 ? W.garde : 0)
        }
      }
      if (!m) {
        if (estAtout(c)) {
          // Le preneur long à l'atout fait tomber ceux des autres ; la défense évite de le faire à sa place.
          if (j === t.preneur) s += enAvance ? W.aChasse + (c > PETIT + 9 ? W.aHaut : 0) : -W.aAtout
          else s += moi ? W.pAtout : dehors ? -W.dAtout : W.dAtout / 2
        } else {
          const f = famille(c)
          let longue = 0
          for (let x = f * 14; x < f * 14 + 14; x++) if (VUES[x] === 2) longue++
          const usee = 14 - longue - CACHEES[f]
          const figure = valeur(c) >= 3 && AU_DESSUS[c] ? 1 : 0
          if (moi) {
            s += longue * W.aLongue - figure * W.aFigure + (t.menees[f] ? (j === t.preneur ? W.aReprise : W.pReprise) : 0)
            for (let k = 0; k < t.n; k++) if (!t.attaque[k] && t.vides[k * 5 + f] && !t.vides[k * 5 + ATOUT]) s -= W.aVide
          } else {
            // Faire couper le preneur, et revenir dans la couleur ouverte par son camp plutôt que d'en ouvrir une autre.
            s += usee * W.dUsee + (longue > 3 ? W.dLongue : 0) + (longue === 1 && !estRoi(c) ? W.dSeche : 0) - figure * W.dFigure
            if (t.vides[t.preneur * 5 + f] && !t.vides[t.preneur * 5 + ATOUT]) s += W.dCoupe
            if (t.menees[4 + f]) s += W.dReprise
            if (t.menees[f]) s -= W.dContre
            // Entamer juste avant le preneur l'oblige à parler tout de suite : les suivants s'adaptent.
            if ((j + 1) % t.n === t.preneur) s += longue * W.dDernier
          }
        }
      }
    }
    if (bruit) s += bruit()
    if (s > max) { max = s; mieux = c }
  }
  return mieux
}

/* ---------- Imaginer les mains cachées ---------- */
type Monde = { mains: Carte[][]; ecart: Carte[]; chien: Carte[]; partenaire: number | null }

/** `j` pose `c` sur `pli` : s'il ne fournit pas, on sait qu'il n'a plus la couleur. */
function noterVide(vides: Uint8Array, pli: readonly Pose[], j: number, c: Carte) {
  const premier = pli.find((p) => p.c !== EXCUSE)
  if (!premier || c === EXCUSE) return
  const f = famille(premier.c), g = famille(c)
  if (f === g) return
  vides[j * 5 + f] = 1
  if (g !== ATOUT) vides[j * 5 + ATOUT] = 1
}

/** Couleurs entamées par chaque camp dans les plis déjà joués. */
function couleursMenees(plis: readonly Pli[], attaque: readonly boolean[]): Uint8Array {
  const l = new Uint8Array(8)
  for (const p of plis) noterMenee(l, p.cartes[0], attaque)
  return l
}
function noterMenee(l: Uint8Array, p: Pose, attaque: readonly boolean[]) { if (p.c < PETIT) l[(attaque[p.j] ? 0 : 4) + famille(p.c)] = 1 }

const petitMontre = (l: readonly { cartes?: readonly Carte[] }[]) => l.some((p) => p.cartes?.includes(PETIT))

/** Ce que les plis joués ont révélé : couleurs absentes, et atout le plus fort possible, pour chaque joueur. */
function indices(v: Vue) {
  const vides = Array.from({ length: v.n }, () => [false, false, false, false, false])
  const plafond = Array<number>(v.n).fill(EXCUSE)
  for (const cartes of [...v.plis.map((p) => p.cartes), v.pli]) {
    let f: number | null = null
    let haut = 0
    for (const { j, c } of cartes) {
      if (c === EXCUSE) continue
      const g = famille(c)
      if (f === null) f = g
      else {
        if (g !== f) { vides[j][f] = true; if (g !== ATOUT) vides[j][ATOUT] = true }
        if (g === ATOUT && c < haut) plafond[j] = Math.min(plafond[j], haut)
      }
      if (g === ATOUT) haut = Math.max(haut, c)
    }
  }
  return { vides, plafond }
}

export function imaginer(v: Vue, a: Alea, ind = indices(v)): Monde {
  const enJeu = v.phase === 'jeu'
  const vus = new Set<Carte>([...v.main, ...v.plis.flatMap((p) => p.cartes.map((x) => x.c)), ...v.pli.map((x) => x.c), ...v.ecart])
  const inconnues = TOUTES.filter((c) => !vus.has(c))
  const chienVu = new Set(v.chien)
  const montrees = new Map<Carte, number>()
  for (const p of v.poignees) for (const c of p.cartes) montrees.set(c, p.j)
  // Dernière case : l'écart du preneur, ou le chien resté fermé.
  const X = v.n
  const ecarte = enJeu && v.contrat <= 2
  const caches = v.moi === v.preneur && (v.contrat <= 2) && v.phase !== 'appel' ? 0 : ecarte ? CARTES_CHIEN[v.n] - v.ecart.length : CARTES_CHIEN[v.n]
  const permis = (c: Carte, j: number, strict: boolean): boolean => {
    if (montrees.has(c)) return montrees.get(c) === j
    if (chienVu.has(c)) return j === v.preneur || (j === X && ecarte && c < 56 && !estRoi(c))
    if (j === X) return !ecarte || (c < 56 && !estRoi(c) && c !== v.appelee)
    if (!strict) return true
    if (c === v.appelee && j === v.preneur) return false
    const f = famille(c)
    return c === EXCUSE || (!ind.vides[j][f] && (f !== ATOUT || c < ind.plafond[j]))
  }
  for (let essai = 0; ; essai++) {
    const strict = essai < 12
    const places = v.tailles.map((t, j) => (j === v.moi ? 0 : t))
    places.push(caches)
    const mains: Carte[][] = Array.from({ length: v.n + 1 }, () => [])
    const cartes = a.melange(inconnues).map((c) => ({ c, l: places.map((_, j) => j).filter((j) => places[j] > 0 && (essai > 24 || permis(c, j, strict))) })).sort((x, y) => x.l.length - y.l.length)
    let rate = false
    for (const { c, l } of cartes) {
      let total = 0
      const poids = l.map((j) => { const p = places[j] * (j === v.preneur && c >= 56 ? REGLES.atoutsPreneur : 1); total += p; return p })
      if (!total) { rate = true; break }
      let t = a.n() * total
      let i = 0
      while (i < l.length - 1 && (t -= poids[i]) >= 0) i++
      while (!places[l[i]]) i = (i + 1) % l.length
      mains[l[i]].push(c)
      places[l[i]]--
    }
    if (rate) { if (essai > 40) throw new Error('main impossible'); continue }
    mains[v.moi] = [...v.main]
    const x = mains.pop()!
    const p = v.appelee === null ? -1 : mains.findIndex((m) => m.includes(v.appelee!))
    return {
      mains, ecart: ecarte ? [...v.ecart, ...x] : v.ecart, chien: ecarte || caches === 0 ? v.chien : x,
      partenaire: v.partenaire ?? (p < 0 || p === v.preneur ? null : p),
    }
  }
}

/* ---------- Jouer une donne imaginée jusqu'au bout ---------- */
type Suite = { n: 3 | 4 | 5; preneur: number; contrat: number; appelee: Carte | null; plis: Pli[]; pli: Pose[]; tour: number; poignees: { taille: number; cartes?: readonly Carte[] }[]; chelem: boolean; vides: Uint8Array }

/** Rend le compte final. `premiere` : la carte à essayer d'abord. */
function finir(s: Suite, monde: Monde, premiere: Carte | null) {
  const mains = monde.mains.map((m) => [...m])
  const attaque = mains.map((_, j) => j === s.preneur || j === monde.partenaire)
  const plis = [...s.plis]
  let pli = [...s.pli]
  let tour = s.tour
  const tombees = new Uint8Array(78)
  for (const p of plis) for (const x of p.cartes) tombees[x.c] = 1
  const table: Table = { n: s.n, attaque, preneur: s.preneur, tombees, vides: Uint8Array.from(s.vides), menees: couleursMenees(s.plis, attaque), petitMontre: petitMontre(s.poignees) }
  const total = CARTES_MAIN[s.n]
  while (plis.length < total) {
    const main = mains[tour]
    const ok = jouables(main, pli, !plis.length && !pli.length ? s.appelee : null)
    const c = premiere ?? auJuge(tour, main, ok, pli, table)
    premiere = null
    main.splice(main.indexOf(c), 1)
    noterVide(table.vides, pli, tour, c)
    pli.push({ j: tour, c })
    if (pli.length < s.n) { tour = (tour + 1) % s.n; continue }
    const x = pli.find((p) => p.c === EXCUSE)
    const g = x && plis.length === total - 1 && plis.every((p) => attaque[p.g] === attaque[x.j]) ? x.j : maitre(pli).j
    plis.push({ cartes: pli, g })
    for (const p of pli) tombees[p.c] = 1
    noterMenee(table.menees, pli[0], attaque)
    pli = []
    tour = g
  }
  return compter({ n: s.n, preneur: s.preneur, partenaire: monde.partenaire, contrat: s.contrat, plis, ecart: monde.ecart, chien: monde.chien, poignees: s.poignees, chelemAnnonce: s.chelem })
}

/* ---------- Décisions ---------- */
/** Écarts raisonnables : on vide des couleurs, dans tous les ordres possibles. */
function ecartsPossibles(main: readonly Carte[], combien: number, appelee: Carte | null): Carte[][] {
  const { libres, atouts, atoutsRequis } = ecartables(main, combien, appelee)
  const force = atouts.sort((a, b) => a - b).slice(0, atoutsRequis)
  const vus = new Map<string, Carte[]>()
  const ordre = (reste: number[], pris: Carte[]) => {
    if (pris.length >= combien || !reste.length) {
      const l = pris.slice(0, combien)
      if (l.length === combien) vus.set([...l].sort((a, b) => a - b).join(), l)
      return
    }
    // Dans la dernière couleur, entamée sans être vidée, on met à l'abri les figures.
    for (const f of reste) ordre(reste.filter((x) => x !== f), [...pris, ...libres.filter((c) => famille(c) === f).sort((a, b) => b - a)])
  }
  ordre([0, 1, 2, 3], force)
  const note = (l: Carte[]) => {
    let s = 0
    for (const c of l) s += valeur(c) * 0.9
    for (let f = 0; f < 4; f++) {
      const reste = main.filter((c) => famille(c) === f && !l.includes(c))
      if (!reste.length) s += 5
      else if (reste.length === 1) s += 1
      if (reste.length && reste.length < 3 && !reste.some(estRoi) && reste.some((c) => valeur(c) >= 5)) s -= 4
    }
    return s
  }
  return [...vus.values()].map((l) => ({ l, s: note(l) })).sort((a, b) => b.s - a.s).map((x) => x.l)
}

function appel(v: Vue): Carte {
  const l = appelables(v.main).filter((c) => !v.main.includes(c))
  const note = (r: Carte) => v.main.filter((c) => famille(c) === famille(r)).reduce((s, c) => s + 1 + (valeur(c) >= 5 ? 1.5 : 0), 0)
  return l.sort((a, b) => note(b) - note(a))[0]
}

/** Simule la prise : part des donnes imaginées où chaque contrat passerait. */
function chances(v: Vue, a: Alea, essais: number, fin: number): { ouvert: number; sans: number; contre: number } {
  const base = { ...v, preneur: null, contrat: 0, partenaire: null, appelee: null }
  const r = { ouvert: 0, sans: 0, contre: 0 }
  const appelee = v.n === 5 ? appel(v) : null
  let k = 0
  for (; k < essais && (k < 8 || Date.now() < fin); k++) {
    const m = imaginer(base, a)
    const p = appelee === null ? -1 : m.mains.findIndex((x) => x.includes(appelee))
    const partenaire = p < 0 ? null : p
    const tour = (v.donneur + 1) % v.n
    const s: Suite = { n: v.n, preneur: v.moi, contrat: 2, appelee, plis: [], pli: [], tour, poignees: [], chelem: false, vides: new Uint8Array(v.n * 5) }
    const main = [...v.main, ...m.chien]
    const ecart = ecartsPossibles(main, m.chien.length, appelee)[0]
    if (finir(s, { ...m, partenaire, ecart, mains: m.mains.map((x, j) => (j === v.moi ? main.filter((c) => !ecart.includes(c)) : x)) }, null).reussi) r.ouvert++
    const ferme = finir({ ...s, contrat: 3 }, { ...m, partenaire, ecart: [] }, null)
    if (ferme.reussi) r.sans++
    if (finir({ ...s, contrat: 4 }, { ...m, partenaire, ecart: [] }, null).reussi) r.contre++
  }
  return { ouvert: r.ouvert / k, sans: r.sans / k, contre: r.contre / k }
}

function encherir(v: Vue, f: Force, a: Alea): number {
  const c = chances(v, a, f.mondes ? Math.max(24, f.mondes / 2) : 24, Date.now() + Math.max(250, f.ms))
  const flou = f.flou ? (a.n() - 0.5) * f.flou * 0.03 : 0
  // À cinq, le partenaire rend la prise tentante : on y demande une main un peu plus sûre.
  const garde = v.n === 5 ? 0.56 : 0.5
  const voulu = c.contre + flou > 0.86 ? 4 : c.sans + flou > 0.74 ? 3 : c.ouvert + flou > garde ? 2 : c.ouvert + flou > garde - 0.13 ? 1 : 0
  if (voulu > v.contrat) return voulu
  return 0
}

function ecarter(v: Vue, f: Force, a: Alea): Action {
  if (v.contrat > 2) return { type: 'ecarter', cartes: [] }
  const l = ecartsPossibles(v.main, v.chien.length, v.appelee)
  if (f.bevue > 0.2) return { type: 'ecarter', cartes: l[Math.min(l.length - 1, a.entier(6))] }
  if (!f.mondes) return { type: 'ecarter', cartes: l[0] }
  const essais = l.slice(0, 10).map((cartes) => ({ cartes, s: 0, chelems: 0 }))
  const fin = Date.now() + f.ms * 1.3
  const vide = { ...v, chien: [] } // tout le chien est dans ma main
  let k = 0
  for (; k < f.mondes / 2 && (k < 6 || Date.now() < fin); k++) {
    const m = imaginer(vide, a)
    for (const e of essais) {
      const s: Suite = { n: v.n, preneur: v.moi, contrat: v.contrat, appelee: v.appelee, plis: [], pli: [], tour: (v.donneur + 1) % v.n, poignees: [], chelem: false, vides: new Uint8Array(v.n * 5) }
      const r = finir(s, { ...m, ecart: e.cartes, mains: m.mains.map((x, j) => (j === v.moi ? v.main.filter((c) => !e.cartes.includes(c)) : x)) }, null)
      e.s += r.gains[v.moi]
      if (r.chelem > 0) e.chelems++
    }
  }
  essais.sort((x, y) => y.s - x.s)
  return { type: 'ecarter', cartes: essais[0].cartes, chelem: k >= 20 && essais[0].chelems / k > 0.95 }
}

function jouer(v: Vue, f: Force, a: Alea): Carte {
  if (v.ok.length === 1) return v.ok[0]
  const tombees = new Uint8Array(78)
  for (const p of v.plis) for (const x of p.cartes) tombees[x.c] = 1
  const vides = new Uint8Array(v.n * 5)
  for (const x of [...v.plis.map((p) => p.cartes), v.pli]) x.forEach((p, i) => noterVide(vides, x.slice(0, i), p.j, p.c))
  const camp = (k: number) => { const x = campDe(v, k), moi = campDe(v, v.moi); return k === v.moi ? true : x === null ? null : x === moi }
  // Tant que l'appel n'est pas tombé, un défenseur ne sait pas avec qui il joue : il se fie au preneur seul.
  const attaque = v.tailles.map((_, j) => j === v.preneur || j === v.partenaire)
  const table: Table = { n: v.n, attaque, preneur: v.preneur!, tombees, vides, menees: couleursMenees(v.plis, attaque), petitMontre: petitMontre(v.poignees), camp }
  const ok = sensees(v.moi, v.main, v.ok, v.pli, table, camp)
  // Une bévue reste une carte qu'un débutant pourrait jouer.
  if (ok.length === 1 || a.n() < f.bevue) return a.choix(ok)
  if (!f.mondes) return auJuge(v.moi, v.main, ok, v.pli, table, () => (a.n() - 0.5) * f.flou * 2)
  // Deux cartes voisines et de même valeur se valent : inutile d'essayer les deux.
  const libres = new Set([...v.main, ...v.plis.flatMap((p) => p.cartes.map((x) => x.c))])
  const essais = [...ok].sort((x, y) => x - y).filter((c, i, l) => {
    const d = l[i - 1]
    if (d === undefined || c === EXCUSE || d === PETIT || famille(c) !== famille(d) || valeur(c) !== valeur(d)) return true
    for (let x = d + 1; x < c; x++) if (!libres.has(x)) return true
    return false
  }).map((c) => ({ c, s: 0, t: 0, g: 0 }))
  if (essais.length === 1) return essais[0].c
  // Le premier réflexe reste le choix tant qu'une autre carte n'est pas nettement meilleure : sur deux coups qui se
  // valent, une personne joue le plus naturel, elle ne tire pas au sort.
  const naturel = auJuge(v.moi, v.main, ok, v.pli, table, () => (a.n() - 0.5) * f.flou)
  const n0 = essais.reduce((x, y) => (Math.abs(y.c - naturel) < Math.abs(x.c - naturel) ? y : x))
  const s: Suite = { n: v.n, preneur: v.preneur!, contrat: v.contrat, appelee: v.appelee, plis: v.plis, pli: v.pli, tour: v.moi, poignees: v.poignees, chelem: v.chelem, vides }
  const ind = indices(v)
  const fin = Date.now() + f.ms
  let k = 0
  for (; k < f.mondes && (k < 5 || Date.now() < fin); k++) {
    const m = imaginer(v, a, ind)
    for (const e of essais) { const r = finir(s, m, e.c); e.g = r.gains[v.moi] + (r.demis - 2 * r.seuil) * (v.moi === v.preneur || v.moi === m.partenaire ? 1 : -1) * REGLES.points }
    for (const e of essais) { const d = e.g - n0.g; e.s += d; e.t += d * d }
  }
  const prudent = (e: { s: number; t: number }) => e.s / k - REGLES.prudence * Math.sqrt(Math.max(0, e.t / k - (e.s / k) ** 2) / k)
  return essais.reduce((x, y) => (prudent(y) > prudent(x) ? y : x)).c
}

/** Décision du joueur `v.moi`, dont c'est le tour. */
export function decider(v: Vue, force: number, a: Alea): Action {
  const f = FORCES[force] ?? FORCES[1]
  if (v.phase === 'encheres') return { type: 'encherir', e: encherir(v, f, a) }
  if (v.phase === 'appel') return { type: 'appeler', c: appel(v) }
  if (v.phase === 'ecart') {
    const e = ecarter(v, f, a)
    return e.type === 'ecarter' && v.contrat <= 2 && !ecartValide(v.main, e.cartes, v.chien.length, v.appelee) ? { type: 'ecarter', cartes: ecartsPossibles(v.main, v.chien.length, v.appelee)[0] } : e
  }
  return { type: 'jouer', c: jouer(v, f, a), poignee: !v.plis.length && taillePoignee(v.main, v.n) > 0 }
}
