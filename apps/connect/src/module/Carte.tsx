import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Couleur } from './Couleur'
import { type Appareil, MODES, motsMachine, type Ordre, teinteLampe } from './connect'

/** `ordonner` répond faux si l'appareil n'a pas obéi. */
type Props = { a: Appareil; ordonner: (o: Ordre) => Promise<boolean> }

export function Carte(p: Props & { ouvrir: () => void }) {
  if (p.a.type === 'tele') return <Box a={p.a} ouvrir={p.ouvrir} />
  if (p.a.type === 'lampe') return <Lampe {...p} />
  if (p.a.type === 'clim') return <Clim {...p} />
  return <Machine a={p.a} />
}

/** Valeur qu'on règle du doigt : l'écran suit tout de suite, la commande part quand on s'arrête (moins de demandes). */
function useReglage(valeur: number, envoyer: (v: number) => unknown, delai: number): [number, (v: number) => void] {
  const [local, setLocal] = useState<number | null>(null)
  const minuteur = useRef<ReturnType<typeof setTimeout>>(undefined)
  const dernier = useRef(envoyer)
  dernier.current = envoyer
  useEffect(() => () => clearTimeout(minuteur.current), [])
  return [local ?? valeur, (v) => {
    setLocal(v)
    clearTimeout(minuteur.current)
    minuteur.current = setTimeout(() => { dernier.current(v); setLocal(null) }, delai)
  }]
}

function Bouton({ a, ordonner }: Props) {
  return (
    <button className="nc-marche" role="switch" aria-checked={!!a.allume} aria-label={`${a.nom} : allumer`} disabled={!a.enligne}
      onClick={() => ordonner({ quoi: 'allumer', valeur: !a.allume })}><i /></button>
  )
}

const BLANCS = [{ nom: 'Blanc chaud', kelvin: 2700, css: '#ffd08a' }, { nom: 'Blanc neutre', kelvin: 4000, css: '#fff0d6' }, { nom: 'Blanc froid', kelvin: 6500, css: '#d3e6ff' }]

function Lampe({ a, ordonner }: Props) {
  const [lum, regler] = useReglage(a.luminosite ?? 0, (v) => ordonner({ quoi: 'luminosite', valeur: v }), 250)
  const pct = Math.round(lum * 100)
  const c = a.couleur
  const [roue, setRoue] = useState(false)
  const colore = !!c && c.saturation >= 0.05
  const luminosite = (
    <input type="range" min={1} max={100} value={Math.max(1, pct)} aria-label={`${a.nom} : luminosité`} style={{ '--nc-p': `${pct}%` } as CSSProperties}
      onChange={(e) => regler(Number(e.target.value) / 100)} />
  )
  return (
    <section className={`nc-carte ${a.allume && a.enligne ? 'nc-active' : ''}`} style={{ '--nc-c': teinteLampe(a) } as CSSProperties}>
      <div className="nc-haut">
        <span className="nc-emoji">💡</span>
        <div className="nc-mots"><h2>{a.nom}</h2><p className="nc-discret">{!a.enligne ? 'Hors ligne : interrupteur coupé ?' : a.allume ? `Allumée · ${pct} %` : 'Éteinte'}</p></div>
        <Bouton a={a} ordonner={ordonner} />
      </div>
      {a.enligne && (
        <>
          {luminosite}
          <div className="nc-pastilles">
            {BLANCS.map((b) => (
              <button key={b.kelvin} aria-label={b.nom} style={{ background: b.css }} aria-pressed={!!c && !colore && Math.abs(c.kelvin - b.kelvin) < 300}
                onClick={() => ordonner({ quoi: 'blanc', kelvin: b.kelvin })} />
            ))}
            {a.couleurs && (
              <button className="nc-arc" aria-haspopup="dialog" onClick={() => setRoue(true)}>
                <i style={colore ? { background: teinteLampe(a) } : undefined} />Couleur
              </button>
            )}
          </div>
          {roue && (
            <Couleur nom={a.nom} valeur={{ teinte: Math.round(c?.teinte ?? 0), saturation: colore ? c!.saturation : 0 }} fermer={() => setRoue(false)}
              envoyer={(t) => ordonner({ quoi: 'couleur', ...t })}>{luminosite}</Couleur>
          )}
        </>
      )}
    </section>
  )
}

const degres = (v: number) => `${String(v).replace('.', ',')}°`
const COULEUR_MODE: Record<string, string> = { heating: '#f0743e', cooling: '#3b9ee6', dry: '#5aa9a3', fanOnly: '#8b93a7', auto: '#6aa84f' }

function Clim({ a, ordonner }: Props) {
  const cons = a.mode ? a.consignes?.[a.mode] : undefined
  // Daikin n'accepte que 200 demandes par jour : on attend une seconde que la température soit choisie.
  const [temp, regler] = useReglage(cons?.valeur ?? 0, (v) => ordonner({ quoi: 'consigne', valeur: v }), 1000)
  const pas = (sens: number) => cons && regler(Math.min(cons.max, Math.max(cons.min, temp + sens * cons.pas)))
  return (
    <section className={`nc-carte ${a.allume && a.enligne ? 'nc-active' : ''}`} style={{ '--nc-c': COULEUR_MODE[a.mode ?? ''] ?? '#3b9ee6' } as CSSProperties}>
      <div className="nc-haut">
        <span className="nc-emoji">{MODES[a.mode ?? '']?.emoji ?? '❄️'}</span>
        <div className="nc-mots">
          <h2>{a.nom}</h2>
          <p className="nc-discret">{[!a.enligne ? 'Hors ligne' : a.allume ? MODES[a.mode ?? '']?.nom ?? 'Allumée' : 'Éteinte', a.piece != null && `${degres(a.piece)} dans la pièce`].filter(Boolean).join(' · ')}</p>
        </div>
        <Bouton a={a} ordonner={ordonner} />
      </div>
      {a.enligne && (
        <>
          {cons && (
            <div className="nc-temperature">
              <button aria-label="Moins chaud" disabled={temp <= cons.min} onClick={() => pas(-1)}>−</button>
              <output aria-label={`${a.nom} : température demandée`}>{degres(temp)}</output>
              <button aria-label="Plus chaud" disabled={temp >= cons.max} onClick={() => pas(1)}>+</button>
            </div>
          )}
          <div className="nc-modes" role="radiogroup" aria-label={`${a.nom} : mode`}>
            {(a.modes ?? []).map((m) => (
              <button key={m} role="radio" aria-checked={m === a.mode} onClick={() => m !== a.mode && ordonner({ quoi: 'mode', valeur: m })}>{MODES[m]?.nom ?? m}</button>
            ))}
          </div>
        </>
      )}
    </section>
  )
}

function Box({ a, ouvrir }: { a: Appareil; ouvrir: () => void }) {
  return (
    <section className="nc-carte">
      <div className="nc-haut">
        <span className="nc-emoji">📺</span>
        <div className="nc-mots"><h2>{a.nom}</h2><p className="nc-discret">Box TV</p></div>
        <button className="nc-principal" onClick={ouvrir}>Télécommande</button>
      </div>
    </section>
  )
}

function Machine({ a }: { a: Appareil }) {
  const { titre, detail } = motsMachine(a)
  const vif = a.cycle === 'en_cours' || a.cycle === 'termine'
  return (
    <section className={`nc-carte ${vif ? 'nc-active' : ''}`} style={{ '--nc-c': a.cycle === 'termine' ? '#2f9e5b' : '#4a7fd6' } as CSSProperties}>
      <div className="nc-haut">
        <span className={`nc-emoji ${a.cycle === 'en_cours' ? 'nc-remue' : ''}`}>{a.type === 'sechelinge' ? '🌬️' : '🧺'}</span>
        <div className="nc-mots"><h2>{a.nom}</h2><p className="nc-discret">{detail || (a.type === 'sechelinge' ? 'Sèche-linge' : 'Lave-linge')}</p></div>
        <strong className="nc-etat">{titre}</strong>
      </div>
    </section>
  )
}
