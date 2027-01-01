import type { Ligne } from './transports'

/** L'indice de la ligne dans sa couleur officielle : rond pour train, RER et métro, carré pour le tram. */
export const Pastille = ({ ligne: l }: { ligne: Ligne }) => (
  <span className={`t-pastille t-${l.mode}${l.code.length > 2 ? ' t-long' : ''}`} style={{ background: l.couleur, color: l.encre }} aria-hidden>{l.code}</span>
)
