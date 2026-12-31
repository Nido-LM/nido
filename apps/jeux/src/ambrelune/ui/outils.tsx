import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Modele } from '../allure'
import { OBJET } from '../objets'
import { icone, iconeSort } from '../rendu/icones'
import { portrait2D, sait2D } from '../rendu2d/pantin2d'
import { cleModele, portrait } from '../rendu3d/studio'
import { SORT } from '../sorts'

function Dessin({ t, dessin, cle }: { t: number; cle: string; dessin: (x: CanvasRenderingContext2D) => void }) {
  const r = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const x = r.current!.getContext('2d')!, d = Math.min(2, devicePixelRatio || 1)
    r.current!.width = r.current!.height = t * d
    x.setTransform((t * d) / 52, 0, 0, (t * d) / 52, (t * d) / 2, (t * d) / 2)
    dessin(x)
  }, [t, cle]) // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={r} style={{ width: t, height: t }} aria-hidden="true" />
}
export const IconeObjet = ({ o, t = 38 }: { o: string; t?: number }) => <Dessin t={t} cle={o} dessin={(x) => icone(x, ...OBJET[o].ico)} />
export const IconeSort = ({ s, t = 44 }: { s: string; t?: number }) => <Dessin t={t} cle={s} dessin={(x) => iconeSort(x, ...SORT[s].ico)} />

/** Le portrait se tire en 3D : on laisse d'abord l'écran s'afficher. */
export function Portrait({ m, cadre = 'buste', t = 64 }: { m: Modele; cadre?: 'pied' | 'buste'; t?: number }) {
  const [u, setU] = useState<string>()
  const cle = JSON.stringify(m)
  useEffect(() => { const i = setTimeout(() => { const p = Math.min(480, t * 2); setU(sait2D(m) ? portrait2D(m, cleModele(m), cadre, p) : portrait(m, cadre, p)) }, 0); return () => clearTimeout(i) }, [cle, cadre, t]) // eslint-disable-line react-hooks/exhaustive-deps
  return u ? <img src={u} alt="" width={t} height={t} draggable={false} /> : <span style={{ display: 'block', width: t, height: t }} />
}
export const Barre = ({ v, max, c, texte }: { v: number; max: number; c: string; texte?: string }) => (
  <span className="am-barre" style={{ '--c': c } as React.CSSProperties}><i style={{ width: `${Math.max(0, Math.min(100, (v / Math.max(1, max)) * 100))}%` }} /><b>{texte ?? `${v} / ${max}`}</b></span>
)
export function Panneau({ titre, fermer, children, cote }: { titre: string; fermer: () => void; children: ReactNode; cote?: boolean }) {
  return (
    <section className={`am-panneau${cote ? ' cote' : ''}`} role="dialog" aria-label={titre}>
      <header><h2>{titre}</h2><button type="button" className="am-fermer" aria-label="Fermer" onClick={fermer}>✕</button></header>
      <div className="am-corps">{children}</div>
    </section>
  )
}
export const Lunes = ({ n }: { n: number }) => <span className="am-lunes" title="Lunes">{n}</span>
