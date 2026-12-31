import { useEffect, useState } from 'react'

/** Ce qui fait d'Ambrelune une appli plutôt qu'une page : gestes du navigateur coupés, veille, plein écran, écran d'accueil. */
const CHAMP = 'input, textarea, select, [contenteditable]', TOUCHABLE = `button, a, summary, label, ${CHAMP}`
const el = (e: Event) => (e.target instanceof Element ? e.target : null)
/** Le panneau défilant qui contient cet endroit, s'il a vraiment de quoi défiler. */
function defilant(x: Element | null, racine: Element): Element | null {
  for (let n = x; n && n !== racine; n = n.parentElement) if (n.scrollHeight > n.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(n).overflowY)) return n
  return null
}
export function couperGestes(racine: HTMLElement): () => void {
  const non = (e: Event) => { if (e.cancelable) e.preventDefault() }
  // Sur un bouton, refuser le toucher annulerait son clic : là, le CSS et « gesturestart » suffisent.
  const touche = (e: TouchEvent) => { const x = el(e); if (!x?.closest(TOUCHABLE) && !defilant(x, racine)) non(e) }
  const glisse = (e: TouchEvent) => { if (e.touches.length > 1 || (!el(e)?.closest('input[type=range]') && !defilant(el(e), racine))) non(e) }
  const horsChamp = (e: Event) => { const n = e.target as Node, x = n instanceof Element ? n : n.parentElement; if (!x?.closest(CHAMP)) non(e) }
  const roue = (e: WheelEvent) => { if (!defilant(el(e), racine) || e.ctrlKey) non(e) }
  const clavier = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || el(e)?.closest(CHAMP)) return
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End'].includes(e.key) && !el(e)?.closest('.am-corps')) non(e)
    if (e.key === ' ' && !el(e)?.closest(TOUCHABLE)) non(e)
  }
  const dur = { passive: false } as const, l: [EventTarget, string, (e: never) => void][] = [
    [racine, 'touchstart', touche], [racine, 'touchend', touche], [racine, 'touchmove', glisse], [racine, 'wheel', roue], [racine, 'contextmenu', horsChamp], [racine, 'dragstart', non], [racine, 'selectstart', horsChamp],
    [document, 'gesturestart', non], [document, 'gesturechange', non], [document, 'keydown', clavier],
  ]
  l.forEach(([c, n, f]) => c.addEventListener(n, f as EventListener, dur))
  return () => l.forEach(([c, n, f]) => c.removeEventListener(n, f as EventListener))
}

/** L'écran ne s'éteint pas pendant la partie, quand le navigateur le permet. */
function garderEveille(): () => void {
  let v: WakeLockSentinel | null = null, fini = false
  const prendre = () => { if (!document.hidden && !fini) void navigator.wakeLock?.request('screen').then((x) => { if (fini) void x.release(); else v = x }, () => {}) }
  prendre(); document.addEventListener('visibilitychange', prendre)
  return () => { fini = true; document.removeEventListener('visibilitychange', prendre); void v?.release().catch(() => {}) }
}

const enAppli = () => matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || !!(navigator as { standalone?: boolean }).standalone
const iphone = () => /iPhone|iPod/.test(navigator.userAgent) || (/iPad|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)

/** Le temps de la partie : la page passe sous l'encoche et propose Ambrelune à l'écran d'accueil. Tout est rendu en partant. */
function habiller(): () => void {
  const vue = document.querySelector<HTMLMetaElement>('meta[name=viewport]'), avant = vue?.content ?? ''
  if (vue && !avant.includes('viewport-fit')) vue.content = `${avant}, viewport-fit=cover`
  const base = import.meta.env.BASE_URL, titre = document.title, mis: Element[] = [], caches: [HTMLLinkElement, string][] = []
  document.querySelectorAll<HTMLLinkElement>('link[rel=manifest]').forEach((x) => { caches.push([x, x.href]); x.remove() })
  const poser = (t: string, a: Record<string, string>) => { const x = document.createElement(t); Object.entries(a).forEach(([k, v]) => x.setAttribute(k, v)); document.head.append(x); mis.push(x) }
  poser('link', { rel: 'manifest', href: `${base}ambrelune.webmanifest` }); poser('link', { rel: 'apple-touch-icon', href: `${base}ambrelune-192.png` })
  for (const [name, content] of [['apple-mobile-web-app-capable', 'yes'], ['mobile-web-app-capable', 'yes'], ['apple-mobile-web-app-title', 'Ambrelune'], ['apple-mobile-web-app-status-bar-style', 'black-translucent'], ['theme-color', '#241732']]) poser('meta', { name, content })
  document.title = 'Ambrelune'
  return () => { if (vue) vue.content = avant; mis.forEach((x) => x.remove()); caches.forEach(([x]) => document.head.append(x)); document.title = titre }
}

export const pleinEcranPossible = () => !!document.fullscreenEnabled && !enAppli()
export async function pleinEcran() {
  if (document.fullscreenElement) { await document.exitFullscreen().catch(() => {}); return }
  await document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {})
  await (screen.orientation as { lock?: (x: string) => Promise<void> } | undefined)?.lock?.('landscape').catch(() => {})
}

const VU = 'nido.ambrelune.accueil'
export function useAppli(racine: React.RefObject<HTMLElement | null>) {
  const [tuto, setTuto] = useState(() => { try { return iphone() && !enAppli() && !localStorage.getItem(VU) } catch { return false } })
  useEffect(() => {
    const fins = [habiller(), garderEveille(), couperGestes(racine.current!)]
    return () => fins.forEach((f) => f())
  }, [racine])
  return { tuto, fermerTuto: () => { try { localStorage.setItem(VU, '1') } catch { /* sans stockage */ } setTuto(false) } }
}
/** Dernière entrée utilisée, et non le type d'appareil : certains PC sont tactiles. */
export function useDoigt(): boolean {
  const [d, setD] = useState(() => matchMedia('(pointer: coarse)').matches)
  useEffect(() => { const f = (e: PointerEvent) => setD(e.pointerType !== 'mouse'); addEventListener('pointerdown', f, true); addEventListener('pointermove', f, true); return () => { removeEventListener('pointerdown', f, true); removeEventListener('pointermove', f, true) } }, [])
  return d
}
