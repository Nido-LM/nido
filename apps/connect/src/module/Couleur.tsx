import { useEffect, useRef, useState, type KeyboardEvent as Clavier, type PointerEvent as Pointeur, type ReactNode } from 'react'
import { cssTeinte, direct, placeDe, type Teinte, teinteAu } from './direct'

type Props = { nom: string; valeur: Teinte; envoyer: (t: Teinte) => Promise<boolean>; fermer: () => void; children: ReactNode }

/** Le cercle chromatique, en feuille : la lampe suit le doigt. `children` : le réglage de luminosité. */
export function Couleur({ nom, valeur, envoyer, fermer, children }: Props) {
  const boite = useRef<HTMLDialogElement>(null)
  const roue = useRef<HTMLDivElement>(null)
  const [choix, setChoix] = useState(valeur)
  const [tient, setTient] = useState(false)
  const [refus, setRefus] = useState(false)
  const dernier = useRef(envoyer)
  dernier.current = envoyer
  // Gardé d'un rendu à l'autre : il finit d'envoyer la dernière couleur même si on ferme aussitôt.
  const [suivre] = useState(() => direct<Teinte>(async (t) => { const ok = await dernier.current(t); setRefus(!ok); return ok }))
  useEffect(() => { boite.current?.showModal() }, [])

  const choisir = (t: Teinte) => {
    if (t.teinte === choix.teinte && t.saturation === choix.saturation) return
    setChoix(t)
    void suivre(t)
  }
  const auDoigt = (e: Pointeur) => {
    const r = roue.current!.getBoundingClientRect()
    choisir(teinteAu(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1))
  }
  const auClavier = (e: Clavier) => {
    const [dt, ds] = ({ ArrowRight: [5, 0], ArrowLeft: [-5, 0], ArrowUp: [0, 0.05], ArrowDown: [0, -0.05] } as Record<string, number[]>)[e.key] ?? []
    if (dt === undefined) return
    e.preventDefault()
    choisir({ teinte: (choix.teinte + dt + 360) % 360, saturation: Math.min(1, Math.max(0, Math.round((choix.saturation + ds) * 100) / 100)) })
  }

  return (
    <dialog ref={boite} className="nc-feuille nc-couleur" aria-label={`Couleur de ${nom}`} onClose={fermer} onClick={(e) => e.target === boite.current && boite.current?.close()}>
      <div className="nc-feuille-corps">
        <div className="nc-titre"><h2>{nom}</h2><button className="nc-rond" aria-label="Fermer" onClick={() => boite.current?.close()}>✕</button></div>
        <div className="nc-halo" style={{ background: cssTeinte(choix) }} />
        <div ref={roue} className="nc-roue" role="slider" tabIndex={0} aria-label="Couleur" aria-valuemin={0} aria-valuemax={359} aria-valuenow={choix.teinte}
          aria-valuetext={`Teinte ${choix.teinte} degrés, intensité ${Math.round(choix.saturation * 100)} %`} onKeyDown={auClavier}
          onPointerDown={(e) => { if (!e.isPrimary) return; e.currentTarget.setPointerCapture(e.pointerId); setTient(true); auDoigt(e) }}
          onPointerMove={(e) => tient && e.isPrimary && auDoigt(e)} onPointerUp={() => setTient(false)} onPointerCancel={() => setTient(false)}>
          <i className={tient ? 'nc-tenu' : ''} style={{ ...placeDe(choix), background: cssTeinte(choix) }} />
        </div>
        {refus && <p className="nc-erreur" role="alert">La lampe n’a pas suivi. Réessaie dans un instant.</p>}
        {children}
      </div>
    </dialog>
  )
}
