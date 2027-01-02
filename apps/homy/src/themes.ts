import type { Apparence } from './lib/rubriques'

// Thèmes de la répartition annuelle (l'id est rangé en base, dans homy_categories.theme).
// L'ordre est celui du camembert : les verts, puis les violets, puis les neutres. Chaque thème garde sa couleur (--t-… dans homy.css).
const THEMES: Record<string, { nom: string; couleur: string }> = {
  logement: { nom: 'Logement', couleur: 'sable' },
  alimentation: { nom: 'Alimentation', couleur: 'peche' },
  animaux: { nom: 'Animaux', couleur: 'menthe' },
  energie: { nom: 'Énergie', couleur: 'citron' },
  banque: { nom: 'Banque et crédits', couleur: 'sauge' },
  abonnements: { nom: 'Abonnements', couleur: 'lilas' },
  loisirs: { nom: 'Loisirs', couleur: 'rose' },
  transport: { nom: 'Transport', couleur: 'glacier' },
  epargne: { nom: 'Épargne', couleur: 'sauge' },
  autres: { nom: 'Autres', couleur: 'gris' },
}
// Les mêmes icônes que dans le suivi des comptes (lib/rubriques.ts), pour le camembert et la liste de l'onglet Commun.
const ICONES_THEME: Record<string, string> = {
  logement: 'home', alimentation: 'fork-knife', animaux: 'cat', energie: 'bolt', banque: 'building-bank', abonnements: 'device-mobile',
  loisirs: 'rocket', transport: 'car', epargne: 'pig-money', autres: 'folder',
}
// Les catégories créées par le foyer en rangeant une dépense (table homy_themes) ; App les pose ici à chaque lecture du budget.
export type ThemePerso = { id: string; nom: string; icone: string; teinte: string }
let persos: Record<string, ThemePerso> = {}
// Et l'apparence choisie dans les réglages (table homy_apparences), qui passe devant.
let choisies: Record<string, Apparence> = {}
export const poserThemes = (l: ThemePerso[] = [], apparences: Apparence[] = []) => {
  persos = Object.fromEntries(l.map((t) => [t.id, t]))
  choisies = Object.fromEntries(apparences.filter((a) => a.qui === 'commun').map((a) => [a.cible, a]))
}
export const estPerso = (id: string) => id in persos
/** Tous les thèmes : ceux de Homy, puis ceux du foyer. */
export const tousThemes = (): [id: string, nom: string][] => [...Object.keys(THEMES), ...Object.keys(persos)].map((id) => [id, theme(id).nom])
export const iconeTheme = (id: string) => choisies[id]?.icone ?? persos[id]?.icone ?? ICONES_THEME[id] ?? ICONES_THEME.autres

// Toutes les couleurs des catégories, dans l'ordre du camembert : verts, violets, puis tons chauds et neutres.
// achats, sante, impots, scolarite et revenus ne servent qu'au suivi des comptes (lib/rubriques.ts).
export const TEINTES = ['logement', 'alimentation', 'animaux', 'energie', 'scolarite', 'sante', 'banque', 'abonnements', 'loisirs', 'transport', 'achats', 'impots', 'epargne', 'autres', 'revenus']
// Les entrées d'argent sont toutes en vert (choix de Léa) : les quatre verts ci-dessus, puis ces trois-là. L'ordre alterne foncé et clair.
export const VERTS = ['logement', 'alimentation', 'animaux', 'energie', 'foret', 'sauge', 'tilleul']
/** La place d'une couleur sur le camembert. */
export const place = (t: string) => { const i = [...VERTS, ...TEINTES].indexOf(t); return i < 0 ? 99 : i }
const bornee = (t: string) => (TEINTES.includes(t) || VERTS.includes(t) ? t : 'autres')
/** La couleur d'un thème du budget (un nom de TEINTES). */
export const teinte = (id: string) => bornee(choisies[id]?.teinte ?? persos[id]?.teinte ?? id)
export const theme = (id: string) => {
  const t = THEMES[id] ?? (persos[id] ? { nom: persos[id].nom, couleur: 'sable' } : THEMES.autres)
  return choisies[id] ? { ...t, nom: choisies[id].nom } : t
}
export const couleurTeinte = (t: string) => `var(--t-${bornee(t)})`
export const couleurTheme = (id: string) => couleurTeinte(teinte(id))
// Icône ton sur ton : case pâle à la couleur du thème, dessin de la même couleur en plus soutenu (--ti-… dans homy.css).
export const caseTeinte = (t: string) => ({ background: `color-mix(in srgb, ${couleurTeinte(t)} 32%, var(--h-surface))`, color: `var(--ti-${bornee(t)})` })
export const caseTheme = (id: string) => caseTeinte(teinte(id))
// Même idée sur une part du camembert, qui garde sa couleur pleine.
export const iconePart = (t: string) => `var(--tp-${bornee(t)})`

const rang = (id: string) => place(teinte(id))
export const parOrdre = <T extends { theme: string }>(l: T[]) => [...l].sort((a, b) => rang(a.theme) - rang(b.theme))
