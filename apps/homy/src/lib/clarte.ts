import { kit } from './nido'

// Clair ou sombre, pour Homy seulement et sur cet appareil. « auto » : comme le reste de Nido.
// Le kit pose son thème sur <html> au chargement et à chaque changement ; on repasse derrière lui avant l'affichage.
export type Clarte = 'auto' | 'clair' | 'sombre'
const CLE = 'homy.theme'

export const clarte = (): Clarte => {
  const v = localStorage.getItem(CLE)
  return v === 'clair' || v === 'sombre' ? v : 'auto'
}

function poser() {
  const choix = clarte()
  const sombre = choix === 'auto' ? kit()?.dark() ?? false : choix === 'sombre'
  const html = document.documentElement
  const theme = sombre ? 'sombre' : 'clair'
  if (html.dataset.theme !== theme) html.dataset.theme = theme
  html.style.colorScheme = sombre ? 'dark' : 'light'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(html).getPropertyValue('--h-bg').trim())
}

export function choisirClarte(c: Clarte) {
  if (c === 'auto') localStorage.removeItem(CLE)
  else localStorage.setItem(CLE, c)
  poser()
}

export function suivreClarte() {
  poser()
  new MutationObserver(poser).observe(document.documentElement, { attributeFilter: ['data-theme'] })
  window.addEventListener('storage', (e) => { if (e.key === CLE) poser() })
}
