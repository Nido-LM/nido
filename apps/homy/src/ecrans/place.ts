import { useLayoutEffect, useRef, useState } from 'react'

const HAUT = 88 // la barre des onglets, qui reste en haut de l'écran (même valeur que .panneau dans homy.css)

// Ouvrir un détail (catégorie, sous-catégorie) sans que la page remonte toute seule : elle reste où elle est, et le retour remet au même endroit.
// Si le haut du panneau est passé au-dessus de l'écran : sur ordinateur, le détail se place à hauteur des yeux, à côté du camembert ; sur téléphone,
// où tout est l'un sous l'autre, la page bouge juste assez pour montrer son titre. `panneau` : là où le détail s'affiche.
export function useDetail<P extends object>() {
  const [pile, setPile] = useState<{ page: P; y: number }[]>([])
  const panneau = useRef<HTMLDivElement>(null)
  const retourA = useRef<number | null>(null)
  const bouge = useRef(false)
  useLayoutEffect(() => {
    const p = panneau.current
    if (p) p.style.paddingTop = ''
    if (!bouge.current) return
    bouge.current = false
    const cache = p && pile.length ? HAUT - p.getBoundingClientRect().top : 0
    if (p && cache > 0 && window.matchMedia('(min-width: 720px)').matches) p.style.paddingTop = `${cache}px`
    else if (retourA.current !== null) window.scrollTo(0, retourA.current)
    else if (p && cache > HAUT) p.scrollIntoView({ block: 'start' })
    retourA.current = null
  }, [pile])
  return {
    page: pile.at(-1)?.page ?? ({} as P),
    panneau,
    ouvrir: (page: P) => { bouge.current = true; setPile([...pile, { page, y: window.scrollY }]) },
    /** Changer de détail en touchant le camembert : le retour ramène toujours aux catégories. */
    remplacer: (page: P) => { bouge.current = true; setPile([{ page, y: pile[0]?.y ?? window.scrollY }]) },
    retour: () => { bouge.current = true; retourA.current = pile.at(-1)?.y ?? null; setPile(pile.slice(0, -1)) },
    fermer: () => setPile([]),
  }
}
