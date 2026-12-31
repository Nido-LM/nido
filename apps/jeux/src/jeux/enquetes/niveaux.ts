/** Les cinq difficultés : taille de la grille, effort de raisonnement accepté, nombre d'essais poussés permis. */
export const NIVEAUX = [
  { nom: 'Débutant', emoji: '🔍', note: 'Grille de 5, pour apprendre', n: 5, effort: [0, 4], forts: 0 },
  { nom: 'Facile', emoji: '🕯️', note: 'Grille de 6, tout se déduit pas à pas', n: 6, effort: [2, 7], forts: 0 },
  { nom: 'Moyen', emoji: '🗝️', note: 'Grille de 7, il faut croiser les indices', n: 7, effort: [5, 14], forts: 0 },
  { nom: 'Difficile', emoji: '🩸', note: 'Grille de 8, quelques vrais nœuds', n: 8, effort: [9, 26], forts: 2 },
  { nom: 'Expert', emoji: '💀', note: 'Grille de 9, pour les longues soirées', n: 9, effort: [15, 60], forts: 6 },
] as const
