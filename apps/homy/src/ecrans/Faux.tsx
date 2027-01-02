// Un montant illisible se voit sur sa ligne, pas seulement en bas de l'écran.
export const Faux = ({ si }: { si: boolean }) => (si ? <span className="sous faux">Montant illisible</span> : null)
/** Amène la personne sur la ligne à corriger, une fois l'écran redessiné. */
export const montrerFaux = (id: string) => setTimeout(() => {
  const champ = document.getElementById(`montant-${id}`) as HTMLInputElement | null
  champ?.scrollIntoView({ block: 'center' })
  champ?.focus({ preventScroll: true })
}, 50)
