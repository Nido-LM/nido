const CLE = 'nido.remote.box'

/**
 * Le code scanné sur la box (« #box=… »), à lire au démarrage avant d'afficher quoi que ce soit : il est retiré de l'adresse
 * tout de suite, et survit à un passage par la connexion Nido.
 */
export function capterCode() {
  const code = /^#box=([\w-]{22})$/.exec(location.hash)
  if (!code) return
  sessionStorage.setItem(CLE, code[1])
  history.replaceState(null, '', location.pathname)
}
export function prendreCode(): string | null {
  const code = sessionStorage.getItem(CLE)
  sessionStorage.removeItem(CLE)
  return code
}
