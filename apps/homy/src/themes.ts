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
export const theme = (id: string) => THEMES[id] ?? THEMES.autres
export const couleurTheme = (id: string) => `var(--t-${id in THEMES ? id : 'autres'})`

const rang = (id: string) => Object.keys(THEMES).indexOf(id in THEMES ? id : 'autres')
export const parOrdre = <T extends { theme: string }>(l: T[]) => [...l].sort((a, b) => rang(a.theme) - rang(b.theme))
