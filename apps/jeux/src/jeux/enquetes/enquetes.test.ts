import { EXEMPLE } from './Regles'
import { describe, expect, it } from 'vitest'
import { alea } from '../../noyau/alea'
import { ajouter, lirePalmares, VIDE } from '../../lib/huisclos'
import { DOSSIERS } from './dossiers'
import { duJour } from './fabrique'
import { nouvelleEnquete } from './generateur'
import { GENS, lettre, PAR_NOM } from './gens'
import { phrase, type Enquete, type Indice } from './indices'
import { direct, autreSolution, coupable, raisonner } from './logique'
import { NIVEAUX } from './niveaux'
import { accuser, aide, croiser, fermees, noter, nouvelle, placer, type Partie } from './partie'
import { MEUBLES } from './plan'
import { lireReponse, recitMaison } from './recit'
import { THEMES } from './themes'

/** Vérificateur écrit à part, sans aucune fonction du jeu : ce que veut dire chaque indice sur une disposition complète. */
function juste(e: Enquete, i: Indice, s: number[]): boolean {
  const { n, zones: Z, meubles: M } = e.plan, c = s[i.q], x = c % n, y = Math.floor(c / n)
  const cases = [y > 0 ? c - n : -1, x < n - 1 ? c + 1 : -1, y < n - 1 ? c + n : -1, x > 0 ? c - 1 : -1]
  const mur = cases.map((d) => d < 0 || Z[d] !== Z[c]), cote = cases.filter((_, k) => !mur[k]).map((d) => M[d])
  const autres = s.map((_, q) => q).filter((q) => q !== i.q && Z[s[q]] === Z[c])
  const vers = (p: number, d: string) => ({ N: Math.floor(s[p] / n) - y, S: y - Math.floor(s[p] / n), E: x - (s[p] % n), O: (s[p] % n) - x })[d]!
  switch (i.t) {
    case 'zone': return Z[c] === i.z
    case 'ligne': return y === i.k
    case 'colonne': return x === i.k
    case 'sur': return M[c] === i.m
    case 'seulSur': return M[c] === i.m && s.filter((d) => M[d] === i.m).length === 1
    case 'cote': return cote.includes(i.m)
    case 'seulCote': return cote.includes(i.m) && s.filter((d) => [d - n, d + n, d % n ? d - 1 : -1, d % n < n - 1 ? d + 1 : -1].some((v) => Z[v] === Z[d] && M[v] === i.m)).length === 1
    case 'porte': return e.plan.portes.flat().includes(c)
    case 'seulPorte': return e.plan.portes.flat().includes(c) && s.filter((d) => e.plan.portes.flat().includes(d)).length === 1
    case 'pasCote': return !cote.includes(i.m)
    case 'mur': return mur.includes(true)
    case 'pasMur': return !mur.includes(true)
    case 'coin': return (mur[0] || mur[2]) && (mur[1] || mur[3])
    case 'dir': return i.d.split('').every((d) => vers(i.p, d) > 0)
    case 'exact': return vers(i.p, i.d) === i.k
    case 'memeZone': return autres.includes(i.p)
    case 'diag': return Math.abs(vers(i.p, 'N')) === Math.abs(vers(i.p, 'E'))
    case 'seul': return autres.length === 0
    case 'duo': case 'victime': return autres.length === 1
    case 'trio': return autres.length === 2
    case 'duoGenre': return autres.length === 1 && PAR_NOM[e.gens[autres[0]]].g === i.g
    case 'duoAvec': return autres.length === 1 && autres[0] === i.p
    case 'avecSur': return autres.some((q) => M[s[q]] === i.m)
  }
}
/** Toutes les dispositions, une par une : une case par ligne, colonnes toutes différentes, chacune attribuée à quelqu'un. */
function toutes(e: Enquete): number[][] {
  const n = e.plan.n, s = new Array<number>(n).fill(-1), sols: number[][] = []
  const debout = e.plan.zones.map((z, c) => z >= 0 && (!e.plan.meubles[c] || !!MEUBLES[e.plan.meubles[c]!].dessus))
  const ligne = (y: number, cols: number) => {
    if (y === n) { if (e.indices.every((i) => juste(e, i, s))) sols.push([...s]); return }
    for (let x = 0; x < n; x++) if (!(cols & (1 << x)) && debout[y * n + x]) for (let q = 0; q < n; q++) if (s[q] < 0) {
      s[q] = y * n + x
      // On ne coupe que sur les indices qui ne parlent que de cette case.
      if (e.indices.every((i) => i.q !== q || !['zone', 'ligne', 'colonne', 'sur', 'cote', 'pasCote', 'mur', 'pasMur', 'coin', 'porte'].includes(i.t) || juste(e, i, s))) ligne(y + 1, cols | (1 << x))
      s[q] = -1
    }
  }
  ligne(0, 0)
  return sols
}
const bonne = (e: Enquete) => {
  const n = e.plan.n
  expect(new Set(e.solution.map((c) => c % n)).size).toBe(n)
  expect(new Set(e.solution.map((c) => Math.floor(c / n))).size).toBe(n)
  expect(e.indices.filter((i) => !juste(e, i, e.solution))).toEqual([])
  expect(new Set(e.gens.map(lettre)).size).toBe(n)
  expect(e.gens.every((_, q) => e.indices.some((i) => i.q === q))).toBe(true)
  // Des portes entre deux zones voisines, jamais bouchées ; chaque lit fait deux cases.
  expect(e.plan.portes.length).toBeGreaterThanOrEqual(e.plan.pieces.length - 1)
  for (const [c, d] of e.plan.portes) { expect([1, n]).toContain(d - c); expect(e.plan.zones[c]).not.toBe(e.plan.zones[d]); for (const x of [c, d]) expect(!e.plan.meubles[x] || !!MEUBLES[e.plan.meubles[x]!].dessus).toBe(true) }
  e.plan.meubles.forEach((m, c) => { if (m === 'lit') expect([c - n, c + n, c % n ? c - 1 : -1, c % n < n - 1 ? c + 1 : -1].filter((d) => e.plan.meubles[d] === 'lit' && e.plan.zones[d] === e.plan.zones[c])).toHaveLength(1) })
  // Aucun indice ne désigne le coupable tout seul.
  expect(e.indices.some((i) => 'p' in i && (i.t === 'memeZone' || i.t === 'duoAvec') && i.p === e.victime)).toBe(false)
  expect(coupable(e)).toBeGreaterThanOrEqual(0)
  expect(autreSolution(e, e.solution)).toBeNull()
  const b = raisonner(e)
  expect(b.fini).toBe(true)
  expect(b.C.map((l) => l[0])).toEqual(e.solution)
}

describe('les enquêtes', () => {
  it('trente dossiers justes, tous différents, qui se résolvent par déduction', () => {
    expect(DOSSIERS).toHaveLength(30)
    expect(new Set(DOSSIERS.map((d) => d.recit.titre)).size).toBe(30)
    for (const d of DOSSIERS) { bonne(d.e); expect(d.recit.aveu).toContain(d.e.gens[coupable(d.e)]) }
  })
  it('solution unique, vérifiée en essayant toutes les dispositions', () => {
    for (const d of DOSSIERS.filter((x) => x.e.plan.n <= 7)) expect(toutes(d.e), d.id).toEqual([d.e.solution])
  }, 60_000)
  it('le générateur : juste, rejouable, et unique par essais complets', () => {
    for (let g = 1; g <= 40; g++) {
      const e = nouvelleEnquete(g * 31, g % 5)
      expect(e.plan.n).toBe(NIVEAUX[g % 5].n)
      bonne(e)
      if (e.plan.n <= 6) expect(toutes(e)).toEqual([e.solution])
    }
    expect(nouvelleEnquete(77, 2)).toEqual(nouvelleEnquete(77, 2))
  }, 60_000)
  it('l’exemple des règles est juste et n’a qu’une solution', () => {
    expect(EXEMPLE.indices.filter((i) => !juste(EXEMPLE, i, EXEMPLE.solution))).toEqual([])
    expect(toutes(EXEMPLE)).toEqual([EXEMPLE.solution])
    expect(EXEMPLE.gens[coupable(EXEMPLE)]).toBe('Basile')
  })
  it('les premiers niveaux ont des indices clairs et se résolvent une personne à la fois', () => {
    const pre = [...DOSSIERS.map((d) => d.e), ...[...Array(20).keys()].map((g) => nouvelleEnquete(g * 53 + 5, g % 2))]
    for (const e of pre) {
      const N = NIVEAUX[e.niveau], types = e.indices.map((i) => i.t).filter((t) => t !== 'victime')
      if (N.types) expect(types.filter((t) => !N.types!.includes(t))).toEqual([])
      if (N.vagues) for (let q = 0; q < e.gens.length; q++) expect(e.indices.filter((i) => i.q === q).every((i) => N.vagues!.includes(i.t))).toBe(false)
      const s = direct(e)
      if (N.direct) expect(s.fini).toBe(true)
      if (e.niveau === 0) {
        expect(e.indices.some((i) => 'p' in i)).toBe(false)
        e.gens.forEach((_, q) => { if (q !== e.victime) { expect(s.cases[q]).toBeLessThanOrEqual(4); expect(e.indices.some((i) => i.q === q && ['zone', 'ligne', 'colonne'].includes(i.t))).toBe(true) } })
      }
    }
  })
  it('chaque phrase est complète', () => {
    for (const d of DOSSIERS) for (const i of d.e.indices) {
      const t = phrase(d.e, i)
      expect(t).not.toMatch(/undefined|null|NaN| {2}/)
      expect(t.split('*').length % 2).toBe(1)
      expect(t.endsWith('.')).toBe(true)
    }
  })
  it('l’enquête du jour est la même toute la journée et change le lendemain', () => {
    expect(duJour(new Date(2027, 0, 1, 0, 5))).toEqual(duJour(new Date(2027, 0, 1, 23, 50)))
    expect(duJour(new Date(2027, 0, 1)).id).toBe('jour:2027-01-01')
    expect(duJour(new Date(2027, 0, 2)).graine).not.toBe(duJour(new Date(2027, 0, 1)).graine)
  })
  it('il y a de quoi remplir les lieux et assez d’initiales', () => {
    for (const t of THEMES) { expect(t.pieces.length).toBeGreaterThanOrEqual(8); expect(t.histoires).toHaveLength(2) }
    expect(new Set(GENS.map((g) => lettre(g.nom))).size).toBeGreaterThanOrEqual(14)
  })
})

describe('la partie', () => {
  const { e, recit } = DOSSIERS[6]
  const p0 = nouvelle('d7', e, recit)
  const placee = (s: number[]): Partie => s.reduce((p, c, q) => placer(p, q, c), p0)
  it('placer, déplacer, enlever, noter, barrer', () => {
    const [a, b] = e.solution
    let p = placer(p0, 0, a)
    expect(p.poses[0]).toBe(a)
    expect(placer(p, 1, a)).toBe(p)
    expect(fermees(p).has(a)).toBe(false)
    expect(placer(p, 0, a).poses[0]).toBeNull()
    p = noter(croiser(p, b, true), 1, b)
    expect(p.croix).toEqual([])
    expect(p.notes[b]).toEqual([1])
    expect(noter(p, 1, b).notes).toEqual({})
    const mur = e.plan.meubles.findIndex((m) => m && !MEUBLES[m].dessus)
    if (mur >= 0) expect(placer(p, 1, mur)).toBe(p)
  })
  it('l’accusation : indices contredits, mauvaise personne, puis la bonne', () => {
    const c = coupable(e), innocent = e.gens.findIndex((_, q) => q !== c && q !== e.victime)
    const s = [...e.solution]; [s[0], s[1]] = [s[1], s[0]]
    const r = accuser(placee(s), c)
    expect(r.v.t).toBe('indices')
    const r2 = accuser(placee(e.solution), innocent)
    expect(r2.v.t).toBe('innocent')
    expect(r2.p.fautes).toBe(1)
    expect(accuser(r2.p, c).v).toEqual({ t: 'gagne', etoiles: 2 })
    expect(accuser(placee(e.solution), c).v).toEqual({ t: 'gagne', etoiles: 3 })
  })
  it('les coups de pouce mènent à la solution de tous les dossiers', () => {
    for (const d of DOSSIERS) {
      let p = nouvelle(d.id, d.e, d.recit)
      for (let k = 0; k < d.e.plan.n; k++) {
        const a = aide(p)
        expect(a?.t, `${d.id} ${k}`).toBe('suite')
        if (a?.t !== 'suite') return
        expect(a.case).toBe(d.e.solution[a.q])
        p = placer(p, a.q, a.case)
      }
      expect(p.poses).toEqual(d.e.solution)
      expect(aide(p)).toBeNull()
    }
    expect(aide(placer(p0, 0, e.solution[1]))).toEqual({ t: 'erreur', q: 0 })
  })
})

describe('l’histoire écrite par une IA', () => {
  const { e } = DOSSIERS[10], secours = recitMaison(e, alea(1)), c = e.gens[coupable(e)]
  const rep = (x: object) => '```json\n' + JSON.stringify({ titre: 'Le dernier quai', accroche: 'La nuit était longue.', aveu: `${c} avoue.`, metiers: { [e.gens[0]]: 'chef de gare', [e.gens[1]]: 'le coupable' }, ...x }) + '\n```'
  it('est lue, et les mots qui trahissent sont écartés', () => {
    const r = lireReponse(rep({}), e, secours)!
    expect(r.titre).toBe('Le dernier quai')
    expect(r.metiers[0]).toBe('chef de gare')
    expect(r.metiers[1]).toBe(secours.metiers[1])
  })
  it('est refusée si elle vend la mèche, déborde ou n’a pas la bonne forme', () => {
    expect(lireReponse(rep({ accroche: `${c} avait l’air louche.` }), e, secours)).toBeNull()
    expect(lireReponse(rep({ titre: 'x'.repeat(80) }), e, secours)).toBeNull()
    expect(lireReponse(rep({ aveu: 'Personne n’avoue.' }), e, secours)).toBeNull()
    expect(lireReponse('Désolé, je ne peux pas.', e, secours)).toBeNull()
  })
})

it('les étoiles : le meilleur résultat reste, une valeur abîmée est ignorée', () => {
  let p = ajouter(ajouter(VIDE, 'd1', 3), 'd1', 1)
  p = ajouter(ajouter(p, 'jour:2027-01-01', 2), 'libre:12', 3)
  expect(p).toEqual({ d: { d1: 3 }, j: { '2027-01-01': 2 }, n: 1 })
  expect(lirePalmares({ d: { a: 9, b: 2 }, j: null, n: 'x' })).toEqual({ d: { b: 2 }, j: {}, n: 0 })
})
