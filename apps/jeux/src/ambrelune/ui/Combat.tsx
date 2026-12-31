import { useEffect, useRef, useState } from 'react'
import { allure, type LookMonde, type Modele } from '../allure'
import { bouclier, courant, DEFIS, empeche, estimer, sortDe, stat, type Combattant } from '../combat'
import type { Jeu } from '../jeu'
import { ELTS, NOM_ELT, NOMS, type ClasseId } from '../sorts'
import { portee, regles, texteEffet } from '../textes'
import { Dessin } from './icones'
import { Barre, IconeSort, Portrait } from './outils'

export const modeleDe = (g: Combattant): Modele => (g.heros ? { g: 'perso', a: allure(g.modele as ClasseId, g.look as LookMonde) } : { g: 'bete', id: g.modele })

export function Combat({ j }: { j: Jeu }) {
  // Toucher long sur un sort : sa fiche complète, sans le choisir.
  const [lu, setLu] = useState<string | null>(null), appui = useRef<ReturnType<typeof setTimeout>>(undefined), long = useRef(false)
  const tenir = (id: string) => { long.current = false; clearTimeout(appui.current); appui.current = setTimeout(() => { long.current = true; setLu(id) }, 380) }
  const lacher = () => { clearTimeout(appui.current); setLu(null) }
  const c = j.combat!, moi = j.acteur, tour = courant(c)
  const [sous, setSous] = useState<number | null>(null), montre = j.inspecte ?? sous, vu = montre !== null ? c.gens.find((g) => g.id === montre) : undefined
  const sort = moi && j.visee ? sortDe(moi, j.visee) : null
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input') || e.ctrlKey || e.metaKey || e.altKey) return
      const n = Number(e.key)
      if (n >= 1 && moi?.sorts[n - 1] && j.aMoi) j.choisir(moi.sorts[n - 1].id)
      else if (e.key === ' ') { e.preventDefault(); if (c.phase === 'place') j.pret(); else j.passer_() } else if (e.key === 'Escape') j.renoncer()
    }
    addEventListener('keydown', f)
    return () => removeEventListener('keydown', f)
  })
  if (!moi) return null
  const file = c.phase === 'place' ? c.gens : [...c.ordre.slice(c.i), ...c.ordre.slice(0, c.i)].map((id) => c.gens.find((g) => g.id === id)!).filter((g) => !g.mort)
  const fiche = lu ? sortDe(moi, lu) : null
  const coup = sort?.effets.find((e) => e.t === 'degats' || e.t === 'vol')
  const geste = j.tactile ? 'Touche' : 'Clique sur', sur = j.choix !== null ? c.gens.find((g) => !g.mort && g.case === j.choix) : undefined
  const apercu = sur && coup && (coup.t === 'degats' || coup.t === 'vol') && sur.camp !== moi.camp ? `${sur.nom} : −${estimer(moi, sur, coup.v[0], coup.e)} à ${estimer(moi, sur, coup.v[1], coup.e)} PV. Retouche pour lancer` : 'Retouche pour lancer'
  return (
    <>
      <ol className="am-file" aria-label="Combattants, dans l’ordre de jeu">
        {file.slice(0, 7).map((g) => {
          const ok = j.aCible(g.id), d = coup && 'v' in coup && (coup.t === 'degats' || coup.t === 'vol') && ok && g.camp !== moi.camp ? [estimer(moi, g, coup.v[0], coup.e), estimer(moi, g, coup.v[1], coup.e)] : null
          return (
            <li key={g.id} className={`${g.camp ? 'eux' : 'nous'}${tour?.id === g.id ? ' la' : ''}${ok === true ? ' cible' : ok === false ? ' loin' : ''}`}>
              <button type="button" aria-label={`${g.nom}, ${g.pv} PV${ok === true ? ', à portée' : ok === false ? ', hors de portée' : ''}`} title={g.nom} onClick={(e) => j.toucherFiche(g.id, (e.nativeEvent as PointerEvent).pointerType !== 'mouse')} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setSous(g.id) }} onPointerLeave={() => setSous(null)}>
                <Portrait m={modeleDe(g)} t={44} /><span className="am-pv"><i style={{ width: `${(g.pv / g.pvMax) * 100}%` }} /></span><b>{d ? `−${d[0]} à ${d[1]}` : `${g.pv} PV`}</b>
              </button>
            </li>
          )
        })}
      </ol>
      {c.defi && !sort && !vu && c.phase !== 'place' && <p className={`am-defi${c.defi.rate ? ' rate' : ''}`}><b>Défi : {DEFIS[c.defi.id].nom}</b>{c.defi.rate ? 'Raté, tant pis !' : `${DEFIS[c.defi.id].texte(c.defi.n)} (+${DEFIS[c.defi.id].bonus} %)`}</p>}

      {j.entrainement && <div className="am-defi am-essai"><b>Entraînement</b>{c.recus ? `${c.recus} dégâts ce tour-ci` : 'Choisis une attaque'} <button type="button" className="am-or" onClick={() => j.arreterEntrainement()}>Arrêter</button></div>}

      <div className="am-etat">
        <div><Barre v={moi.pv} max={moi.pvMax} c="#e2574c" texte={`${moi.pv}${bouclier(moi) ? ` + ${bouclier(moi)}` : ''} / ${moi.pvMax}`} />
          <span className="am-pa" aria-label={`${moi.pa} PA`}><b>{moi.pa}</b> PA</span><span className="am-pm" aria-label={`${moi.pm} PM`}><b>{moi.pm}</b> PM</span></div>
      </div>

      {vu && !sort && (
        <aside className="am-vu">
          <p><b>{vu.nom}</b> · niv. {vu.niveau} · {vu.pv} / {vu.pvMax} PV · {stat(vu, 'pa')} PA · {stat(vu, 'pm')} PM{bouclier(vu) ? ` · bouclier ${bouclier(vu)}` : ''}</p>
          <p className="am-detail">Résistances : {ELTS.map((e) => `${NOM_ELT[e]} ${stat(vu, `r${e}`)} %`).join(', ')}</p>
          <p className="am-detail">{[...vu.bonus.map((b) => `${b.v > 0 ? '+' : ''}${b.v} ${NOMS[b.k]} (${b.d})`), ...vu.poisons.map((x) => `${x.v} dégâts ${NOM_ELT[x.e]} (${x.d})`)].join(' · ')}</p>
        </aside>
      )}
      {sort && !fiche && (
        <aside className="am-vu sort">
          <p><b>{sort.nom}</b> · {sort.effets.slice(0, 2).map(texteEffet).join(' · ')}</p>
          <em>{j.choix !== null && j.tactile ? apercu : sort.vide ? `${geste} une case bleue` : c.gens.some((g) => !g.mort && j.aCible(g.id)) ? `${geste} une cible ▼, ou sa fiche` : 'Personne à portée : avance d’abord'}</em>
        </aside>
      )}
      {fiche && (
        <aside className="am-vu am-lu">
          <p><b>{fiche.nom}</b> · {fiche.pa} PA · {portee(fiche)}</p>
          {fiche.effets.map((e, n) => <p key={n}>{texteEffet(e)}</p>)}
          <p className="am-detail">{regles(fiche).join(' · ')}</p>
        </aside>
      )}
      {(sort || j.choix !== null) && j.aMoi && <button type="button" className="am-btn am-annuler" onClick={() => j.renoncer()}>✕ Annuler</button>}
      <button type="button" className={`am-tactique${j.tactique ? ' on' : ''}`} aria-pressed={j.tactique} aria-label="Mode tactique" onClick={() => j.basculerTactique()}><Dessin d="tactique" t={34} /></button>

      {c.phase === 'place' ? (
        <div className="am-place"><p>Choisis ta case de départ, puis lance le combat.</p><button type="button" className="am-or" disabled={!!moi.pret} onClick={() => j.pret()}>{moi.pret ? 'On t’attend…' : 'Au combat !'}</button></div>
      ) : (
        <>
          <div className="am-sorts" onContextMenu={(e) => e.preventDefault()}>
            {moi.sorts.map((x) => {
              const s = sortDe(moi, x.id)!, non = j.aMoi ? empeche(c, moi, s) : 'Attends ton tour', r = moi.recharge[x.id] ?? 0
              return <button key={x.id} type="button" className={j.visee === x.id ? 'on' : ''} aria-disabled={!!non} aria-label={`${s.nom}, ${s.pa} PA`} title={`${s.nom} (${moi.sorts.indexOf(x) + 1})`} onPointerDown={() => tenir(x.id)} onPointerUp={lacher} onPointerLeave={lacher} onPointerCancel={lacher} onClick={() => { if (long.current) { long.current = false; return } if (j.aMoi) j.choisir(x.id) }}><IconeSort s={x.id} t={46} /><b>{s.pa}</b>{r > 0 && <strong>{r}</strong>}</button>
            })}
          </div>
          <button type="button" className="am-finir" disabled={!j.aMoi} onClick={() => j.passer_()}><span>{j.aMoi ? 'Fin du tour' : tour ? tour.nom : '…'}</span></button>
        </>
      )}
    </>
  )
}
