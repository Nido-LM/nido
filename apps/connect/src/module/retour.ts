export const CLE_RETOUR = 'nido.connect.daikin'
export const CLE_BOX = 'nido.connect.box'

/**
 * Retour de Daikin, ou code scanné sur la box TV (« #box=… ») : à appeler par l'appli au démarrage, avant d'afficher quoi que ce soit.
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
  const box = /^#box=([\w-]{22})$/.exec(adresse.hash)
  if (box) {
    sessionStorage.setItem(CLE_BOX, box[1])
    history.replaceState(null, '', adresse.pathname)
  }
  return sessionStorage.getItem(CLE_RETOUR) !== null || sessionStorage.getItem(CLE_BOX) !== null
}
