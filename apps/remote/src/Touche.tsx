import { type ReactNode, useEffect, useRef } from 'react'
import type { Message } from './box'

export type Envoyer = (m: Message) => void

/** Part dès qu'on pose le doigt. Avec `repete`, continue tant qu'on reste appuyé. */
export function Touche({ code, nom, envoyer, repete, classe = '', children }: { code: number; nom: string; envoyer: Envoyer; repete?: boolean; classe?: string; children: ReactNode }) {
  const minuteur = useRef<ReturnType<typeof setTimeout>>(undefined)
  const lacher = () => clearTimeout(minuteur.current)
  useEffect(() => lacher, [])
  const appuyer = () => envoyer({ q: 'touche', v: code })
  const encore = () => { appuyer(); minuteur.current = setTimeout(encore, 140) }
  return (
    <button className={`r-touche ${classe}`} aria-label={nom} onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => { if (e.button) return; navigator.vibrate?.(8); appuyer(); if (repete) minuteur.current = setTimeout(encore, 420) }}
      onPointerUp={lacher} onPointerCancel={lacher} onPointerLeave={lacher}
      onClick={(e) => { if (e.detail === 0) appuyer() }}>{children}</button>
  )
}
