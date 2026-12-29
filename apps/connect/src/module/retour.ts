export const CLE_RETOUR = 'nido.connect.daikin'

/**
 * Retour de Daikin : à appeler par l'appli au démarrage, avant d'afficher quoi que ce soit.
 * Le code est retiré de l'adresse tout de suite, et survit à un passage par la connexion Nido.
 * Répond vrai s'il y a une connexion à finir : l'appli ouvre alors l'écran du module, qui s'en charge.
 */
export function capterRetour(): boolean {
  const adresse = new URL(location.href)
  const q = adresse.searchParams
  if (q.has('state') && (q.has('code') || q.has('error'))) {
    sessionStorage.setItem(CLE_RETOUR, JSON.stringify({ code: q.get('code'), etat: q.get('state') }))
    history.replaceState(null, '', adresse.pathname)
  }
  return sessionStorage.getItem(CLE_RETOUR) !== null
}
