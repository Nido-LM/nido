// Thèmes de la répartition annuelle (l'id est rangé en base, dans homy_categories.theme).
// L'ordre est celui du camembert : les verts, puis les violets, puis les neutres. Chaque thème garde sa couleur (--t-… dans homy.css).
export const THEMES: Record<string, { nom: string; couleur: string }> = {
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
export const ICONES_THEME: Record<string, string> = {
  logement: 'home', alimentation: 'fork-knife', animaux: 'cat', energie: 'bolt', banque: 'building-bank', abonnements: 'device-mobile',
  loisirs: 'rocket', transport: 'car', epargne: 'pig-money', autres: 'folder',
}
// Toutes les couleurs des catégories, dans l'ordre du camembert : verts, violets, puis tons chauds et neutres.
// achats, sante, impots, scolarite et revenus ne servent qu'au suivi des comptes (lib/rubriques.ts).
export const TEINTES = ['logement', 'alimentation', 'animaux', 'energie', 'scolarite', 'sante', 'banque', 'abonnements', 'loisirs', 'transport', 'achats', 'impots', 'epargne', 'autres', 'revenus']
const teinte = (id: string) => (TEINTES.includes(id) ? id : 'autres')
export const theme = (id: string) => THEMES[id] ?? THEMES.autres
export const couleurTheme = (id: string) => `var(--t-${teinte(id)})`
// Icône ton sur ton : case pâle à la couleur du thème, dessin de la même couleur en plus soutenu (--ti-… dans homy.css).
export const caseTheme = (id: string) => ({ background: `color-mix(in srgb, ${couleurTheme(id)} 32%, var(--h-surface))`, color: `var(--ti-${teinte(id)})` })
// Même idée sur une part du camembert, qui garde sa couleur pleine.
export const iconePart = (id: string) => `var(--tp-${teinte(id)})`

const rang = (id: string) => Object.keys(THEMES).indexOf(id in THEMES ? id : 'autres')
export const parOrdre = <T extends { theme: string }>(l: T[]) => [...l].sort((a, b) => rang(a.theme) - rang(b.theme))
