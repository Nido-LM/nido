import type { Zone } from './grille'
import { MONSTRE } from './monstres'
import { NOM_ELT, NOMS, type Cle, type Effet, type Sort, type Stats } from './sorts'

/** Les phrases de l'interface : ce que fait un sort, ce que donne un objet. */
const tours = (n: number) => `${n} tour${n > 1 ? 's' : ''}`
const signe = (v: number) => (v > 0 ? `+${v}` : `−${-v}`)
const fourche = ([a, b]: [number, number]) => (a === b ? `${a}` : `${a} à ${b}`)
export const nomZone = (z?: Zone) => (z ? `Zone : ${{ cercle: 'cercle', croix: 'croix', ligne: 'ligne', front: 'front', anneau: 'anneau' }[z.f]} de ${z.n}` : null)
export function texteEffet(e: Effet): string {
  const sur = 'q' in e && e.q ? { soi: ' (soi)', allies: ' (alliés)', ennemis: ' (ennemis)' }[e.q] : ''
  switch (e.t) {
    case 'degats': return `${fourche(e.v)} dégâts ${NOM_ELT[e.e]}${sur}`
    case 'vol': return `${fourche(e.v)} dégâts ${NOM_ELT[e.e]}, la moitié rendue en PV`
    case 'soin': return `Rend ${fourche(e.v)} PV${sur}`
    case 'pousse': return `Repousse de ${e.n} case${e.n > 1 ? 's' : ''}`
    case 'attire': return `Attire de ${e.n} case${e.n > 1 ? 's' : ''}`
    case 'recul': return `Recule de ${e.n} case${e.n > 1 ? 's' : ''}`
    case 'bonus': return `${signe(e.v)} ${NOMS[e.k]} pendant ${tours(e.d)}${sur}`
    case 'poison': return `${e.v} dégâts ${NOM_ELT[e.e]} par tour, ${tours(e.d)}`
    case 'bouclier': return `Bouclier de ${e.v} pendant ${tours(e.d)}${sur}`
    case 'saut': return 'Se déplace sur la case visée'
    case 'echange': return 'Échange de place avec la cible'
    case 'invoque': return `Appelle : ${MONSTRE[e.m].nom}`
    case 'glyphe': return `Marque au sol : ${e.v} dégâts ${NOM_ELT[e.e]}, ${tours(e.d)}`
  }
}
export const portee = (s: Sort) => (s.portee[1] === 0 ? 'Sur soi' : s.portee[0] === s.portee[1] ? `${s.portee[0]} case${s.portee[0] > 1 ? 's' : ''}` : `${s.portee[0]} à ${s.portee[1]} cases`)
export function regles(s: Sort): string[] {
  return [s.ligne && 'En ligne droite', s.sansVue && 'Par-dessus les obstacles', s.vide && 'Case vide', nomZone(s.zone), s.parTour && `${s.parTour} fois par tour`, s.parCible && `${s.parCible} par cible`, s.recharge && `Recharge : ${tours(s.recharge)}`, s.crit ? `${s.crit} % critique` : false].filter((x): x is string => !!x)
}
export const lignes = (s: Stats) => (Object.entries(s) as [Cle, number][]).filter(([, v]) => v).map(([k, v]) => `${signe(v)} ${NOMS[k]}`)
