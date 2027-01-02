// Chercher une catégorie par son nom, sans se soucier des accents ni des majuscules.
export const simple = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/gi, 'oe').toLowerCase()

/** Chaque mot tapé est dans l'un des noms. Rien de tapé : tout correspond. */
export const trouve = (q: string, ...noms: string[]) => {
  const texte = simple(noms.join(' '))
  return simple(q).split(/\s+/).every((mot) => texte.includes(mot))
}
