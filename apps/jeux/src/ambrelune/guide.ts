import { combien, niveauMetier, type Heros } from './heros'
import { CARTE, CARTES, voisineDe, type Carte, type Cote } from './monde'
import { MONSTRE, MONSTRES } from './monstres'
import { METIERS, OBJET, RECETTES, type MetierId } from './objets'
import { cible, HABITANTS, QUETE, type But, type Quete } from './quetes'

/** La boussole : où aller pour la prochaine étape d'une quête. Aucune dépendance au dessin. */
export type Lieu = { quoi: 'pnj' | 'bete' | 'recolte' | 'atelier' | 'porte' | 'carte'; id: string; cartes: string[]; texte: string }
export type Etape = { lieu: Lieu | null; texte: string }

const dehors = CARTES.filter((c) => !c.salle)
const ou = (f: (c: Carte) => boolean) => dehors.filter(f).map((c) => c.id)
const pnj = (id: string, texte: string): Etape => ({ texte, lieu: { quoi: 'pnj', id, cartes: ou((c) => c.pnj.some((p) => p.id === id)), texte } })
const atelier = (m: MetierId, texte: string): Etape => ({ texte, lieu: { quoi: 'atelier', id: m, cartes: ou((c) => c.ateliers.some((a) => a.metier === m)), texte } })

function bete(h: Heros, m: string, texte = `Affronte : ${MONSTRE[m].nom}`): Etape {
  const cartes = ou((c) => c.faune.includes(m))
  if (cartes.length) return { texte, lieu: { quoi: 'bete', id: m, cartes, texte } }
  // Seul le Terrier l'abrite : il faut une clé pour y entrer.
  if (!combien(h, 'cle_terrier')) return objet(h, 'cle_terrier')
  const t = 'Entre dans le Terrier'
  return { texte: t, lieu: { quoi: 'porte', id: 'terrier', cartes: ou((c) => c.porte !== undefined), texte: t } }
}
/** Comment se procurer un objet : le cueillir, le fabriquer, ou le prendre à une créature. */
function objet(h: Heros, o: string, vus: string[] = []): Etape {
  const metier = (Object.keys(METIERS) as MetierId[]).find((m) => METIERS[m].recolte.some((r) => r.o === o && r.niveau <= niveauMetier(h.metiers[m])))
  const cartes = metier ? ou((c) => c.recoltes.some((r) => r.o === o)) : []
  if (cartes.length) { const texte = `Récolte : ${OBJET[o].nom}`; return { texte, lieu: { quoi: 'recolte', id: o, cartes, texte } } }
  const r = RECETTES.find((x) => x.o === o)
  if (r && !vus.includes(o)) {
    if (niveauMetier(h.metiers[r.metier]) < r.niveau) return progresser(h, r.metier, r.niveau)
    return fabriquer(h, r, [...vus, o])
  }
  const proies = MONSTRES.filter((m) => m.butin.some(([x]) => x === o)).sort((a, b) => b.butin.find(([x]) => x === o)![1] - a.butin.find(([x]) => x === o)![1])
  if (proies.length) return bete(h, proies[0].id, `Affronte : ${MONSTRE[proies[0].id].nom}, pour ${OBJET[o].nom}`)
  // Il se récolte, mais le métier n'est pas encore assez avancé.
  for (const m of Object.keys(METIERS) as MetierId[]) { const x = METIERS[m].recolte.find((y) => y.o === o); if (x) return progresser(h, m, x.niveau) }
  return { texte: `Trouve : ${OBJET[o].nom}`, lieu: null }
}
function fabriquer(h: Heros, r: (typeof RECETTES)[number], vus: string[] = []): Etape {
  const manque = r.avec.find(([i, n]) => combien(h, i) < n)
  return manque ? objet(h, manque[0], vus) : atelier(r.metier, `Fabrique : ${OBJET[r.o].nom} (${METIERS[r.metier].atelier})`)
}
/** Un métier trop bas : on s'entraîne sur ce qu'on sait déjà récolter. */
function progresser(h: Heros, m: MetierId, n: number): Etape {
  const l = METIERS[m].recolte.filter((r) => r.niveau <= niveauMetier(h.metiers[m])).map((r) => r.o)
  const texte = `Récolte pour atteindre ${METIERS[m].nom} niveau ${n}`
  for (const o of l) { const cartes = ou((c) => c.recoltes.some((r) => r.o === o)); if (cartes.length) return { texte, lieu: { quoi: 'recolte', id: o, cartes, texte } } }
  return { texte, lieu: null }
}
const fait = (h: Heros, q: Quete, b: But, i: number) => (b.t === 'donner' ? Math.min(b.n, combien(h, b.o)) : h.quetes[q.id]?.[i] ?? 0)

export function etape(h: Heros, id: string): Etape | null {
  const q = QUETE[id]
  if (!q || !h.quetes[id]) return null
  const i = q.buts.findIndex((b, n) => fait(h, q, b, n) < cible(b))
  if (i < 0) return pnj(q.rend, `Retourne voir ${HABITANTS[q.rend].nom}`)
  const b = q.buts[i]
  switch (b.t) {
    case 'parler': return pnj(b.a, `Parle à ${HABITANTS[b.a].nom}`)
    case 'tuer': return bete(h, b.m)
    case 'donner': return objet(h, b.o)
    case 'recolter': return objet(h, b.o)
    case 'voir': return { texte: `Trouve : ${CARTE[b.carte].nom}`, lieu: { quoi: 'carte', id: b.carte, cartes: [b.carte], texte: '' } }
    case 'fabriquer': {
      const l = RECETTES.filter((r) => (!b.o || r.o === b.o) && niveauMetier(h.metiers[r.metier]) >= r.niveau)
      const r = l.find((x) => x.avec.every(([o, n]) => combien(h, o) >= n)) ?? l[0]
      return r ? fabriquer(h, r) : b.o ? objet(h, b.o) : null
    }
    case 'porter': return { texte: 'Ouvre ton Sac et porte deux pièces d’équipement', lieu: null }
  }
}

/** Le chemin le plus court entre cartes : quelle sortie prendre, et combien de cartes à traverser. */
export function versCarte(de: string, buts: string[]): { carte: string; cote: Cote | null; suivante: Carte | null; pas: number } | null {
  if (buts.includes(de)) return { carte: de, cote: null, suivante: null, pas: 0 }
  const vus = new Set([de])
  let file: { c: Carte; cote: Cote; suivante: Carte }[] = [], pas = 1
  const autour = (c: Carte) => (['d', 'g', 'h', 'b'] as Cote[]).map((cote) => ({ cote, v: voisineDe(c, cote) })).filter((x): x is { cote: Cote; v: Carte } => !!x.v && !vus.has(x.v.id))
  for (const { cote, v } of autour(CARTE[de])) { vus.add(v.id); file.push({ c: v, cote, suivante: v }) }
  for (; file.length; pas++) {
    const la = file.find((x) => buts.includes(x.c.id))
    if (la) return { carte: la.c.id, cote: la.cote, suivante: la.suivante, pas }
    file = file.flatMap((x) => autour(x.c).map(({ v }) => { vus.add(v.id); return { ...x, c: v } }))
  }
  return null
}
