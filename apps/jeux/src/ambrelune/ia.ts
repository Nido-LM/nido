import { aPortee, ciblable, courant, empeche, estimer, libre, sortDe, stat, sur, tacle, vivants, type Action, type Combat, type Combattant } from './combat'
import { cases, chemin, distance, portee } from './grille'
import { MONSTRE } from './monstres'
import type { Sort } from './sorts'

/** Intérêt d'un sort lancé depuis `de` sur `k`. Négatif ou nul : inutile. */
function valeur(c: Combat, g: Combattant, s: Sort, k: number, de: number): number {
  const zone = cases(s.zone, de, k)
  let v = 0
  const vus = vivants(c).map((x) => ({ x, ou: x.id === g.id ? de : x.case })).filter((p) => zone.includes(p.ou))
  for (const e of s.effets) {
    const q = 'q' in e ? e.q : undefined
    if (e.t === 'invoque') { v += 26; continue }
    if (e.t === 'glyphe') {
      const z = cases(e.z, k, k)
      for (const x of vivants(c)) if (z.includes(x.case)) v += x.camp !== g.camp ? e.v * 0.8 : 0
      continue
    }
    if (e.t === 'saut' || e.t === 'echange' || e.t === 'recul') continue
    for (const { x } of q === 'soi' ? [{ x: g }] : vus) {
      const ami = x.camp === g.camp
      if ((q === 'allies' && !ami) || (q === 'ennemis' && ami)) continue
      const sens = ami ? -1.6 : 1
      if (e.t === 'degats' || e.t === 'vol') {
        const d = estimer(g, x, (e.v[0] + e.v[1]) / 2, e.e)
        v += sens * (Math.min(d, x.pv) + (d >= x.pv ? (x.pere ? 6 : 25) : 0) + (1 - x.pv / x.pvMax) * 4 + (x.heros ? 2 : 0))
        if (e.t === 'vol') v += Math.min(d / 2, g.pvMax - g.pv) * 0.6
      } else if (e.t === 'soin') v += (ami ? 1 : -1) * Math.min((e.v[0] + e.v[1]) / 2, x.pvMax - x.pv) * (x.pv < x.pvMax * 0.7 ? 1.2 : 0.1)
      else if (e.t === 'bouclier') v += ami && vivants(c).some((y) => y.camp !== x.camp && distance(y.case, x.case) < 7) ? e.v * 0.45 : 0
      else if (e.t === 'poison') v += sens * e.v * e.d * 0.6
      else if (e.t === 'bonus') v += e.v > 0 === ami ? Math.min(7, 2 + Math.abs(e.v)) : -6
      else if (e.t === 'pousse') v += sens * (MONSTRE[g.modele]?.loin && distance(de, x.case) < 3 ? 4 : 0.5)
      else if (e.t === 'attire') v += sens * (distance(de, x.case) > 1 ? 1.5 : -1)
    }
  }
  return v
}
/** Prochaine action de l'ordinateur pour le combattant dont c'est le tour. */
export function penser(c: Combat): Action {
  const g = courant(c)!
  const passe: Action = { t: 'passe', id: g.id }
  const ennemis = vivants(c).filter((x) => x.camp !== g.camp)
  if (!ennemis.length) return passe
  const loin = !!MONSTRE[g.modele]?.loin || (g.heros && ['plumette', 'tintemps', 'sevine'].includes(g.modele))
  const perte = tacle(c, g)
  const reste = g.pm - perte
  const ouvert = libre(c)
  const atteint = reste > 0 ? portee(g.case, reste, ouvert) : new Map([[g.case, 0]])
  const sorts = g.sorts.map((x) => sortDe(g, x.id)!).filter((s) => !empeche(c, g, s))
  const danger = (k: number) => {
    const d = Math.min(...ennemis.map((x) => distance(x.case, k)))
    return loin ? (d < 2 ? -7 : d < 4 ? -2 : 0) : -d * 0.05
  }
  let mieux: Action | null = null, note = 1.5
  const cibles = [...new Set([...vivants(c).map((x) => x.case), g.case])]
  for (const s of sorts) {
    const invoque = s.vide
    for (const [de, pas] of atteint) {
      const vises = invoque ? [...portee(de, s.portee[1], (k) => c.sol[k] === 0).keys()].filter((k) => !sur(c, k) && k !== de) : cibles.map((k) => (k === g.case ? de : k))
      for (const k of new Set(vises)) {
        if (!aPortee(g, s, de, k) || !ciblable(c, g, s, k, de)) continue
        if (invoque && s.effets[0].t === 'saut') continue
        let v = valeur(c, g, s, k, de)
        if (v <= 0) continue
        if (invoque) v -= Math.min(...ennemis.map((x) => distance(x.case, k))) * 0.4
        // Un sort plus cher doit valoir son prix ; bouger pour rien aussi.
        v = v * (4 / (s.pa + 1)) + danger(de) - pas * 0.15 - (de !== g.case && perte ? 2 : 0)
        if (v > note) { note = v; mieux = de === g.case ? { t: 'sort', id: g.id, sort: s.id, case: k } : { t: 'bouge', id: g.id, case: de } }
      }
    }
  }
  if (mieux) return mieux
  if (reste <= 0) return passe
  // Plus rien à lancer : le tireur s'éloigne, les autres se rapprochent du plus proche.
  const but = [...ennemis].sort((a, b) => distance(a.case, g.case) - distance(b.case, g.case))[0]
  const peut = (k: number) => c.sol[k] === 0 && (k === but.case || !sur(c, k))
  if (loin && distance(but.case, g.case) < 6) {
    if (g.pm < stat(g, 'pm') && distance(but.case, g.case) > 3) return passe
    let ou = g.case, d = distance(but.case, g.case)
    for (const [k] of atteint) { const x = Math.min(...ennemis.map((e) => distance(e.case, k))); if (x > d && x <= 6) { d = x; ou = k } }
    return ou === g.case ? passe : { t: 'bouge', id: g.id, case: ou }
  }
  const l = chemin(g.case, but.case, peut) ?? chemin(g.case, but.case, (k) => c.sol[k] === 0)
  if (!l || l.length <= 1) return passe
  const arrivee = l.slice(0, Math.min(reste, l.length - 1)).reverse().find((k) => atteint.has(k))
  return arrivee === undefined ? passe : { t: 'bouge', id: g.id, case: arrivee }
}
