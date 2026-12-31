import { useEffect } from 'react'
import { allure, type LookMonde, type Modele } from '../allure'
import { bouclier, courant, DEFIS, empeche, estimer, sortDe, stat, type Combattant } from '../combat'
import type { Jeu } from '../jeu'
import { COULEUR_ELT, ELTS, NOM_ELT, NOMS, type ClasseId } from '../sorts'
import { portee, regles, texteEffet } from '../textes'
import { Barre, IconeSort, Portrait } from './outils'

export const modeleDe = (g: Combattant): Modele => (g.heros ? { g: 'perso', a: allure(g.modele as ClasseId, g.look as LookMonde) } : { g: 'bete', id: g.modele })

export function Combat({ j }: { j: Jeu }) {
  const c = j.combat!, moi = j.acteur, tour = courant(c)
  const vu = j.inspecte !== null ? c.gens.find((g) => g.id === j.inspecte) : undefined
  const sort = moi && j.visee ? sortDe(moi, j.visee) : null
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input')) return
      const n = Number(e.key)
      if (n >= 1 && moi?.sorts[n - 1] && j.aMoi) j.choisir(moi.sorts[n - 1].id)
      else if (e.key === ' ') { e.preventDefault(); if (c.phase === 'place') j.pret(); else j.passer_() } else if (e.key === 'Escape') j.choisir(null)
    }
    addEventListener('keydown', f)
    return () => removeEventListener('keydown', f)
  })
  if (!moi) return null
  const file = c.phase === 'place' ? c.gens : [...c.ordre.slice(c.i), ...c.ordre.slice(0, c.i)].map((id) => c.gens.find((g) => g.id === id)!).filter((g) => !g.mort)
  const coup = sort?.effets.find((e) => e.t === 'degats' || e.t === 'vol')
  return (
    <>
      <ol className="am-file" aria-label="Ordre de jeu">
        {file.slice(0, 9).map((g) => (
          <li key={g.id} className={`${g.camp ? 'eux' : 'nous'}${tour?.id === g.id ? ' la' : ''}`}>
            <button type="button" aria-label={g.nom} onClick={() => { j.inspecte = j.inspecte === g.id ? null : g.id; j.dire() }}><Portrait m={modeleDe(g)} t={38} /><i style={{ height: `${(g.pv / g.pvMax) * 100}%` }} /></button>
          </li>
        ))}
      </ol>
      {c.defi && <p className={`am-defi${c.defi.rate ? ' rate' : ''}`}><b>Défi : {DEFIS[c.defi.id].nom}</b>{c.defi.rate ? 'Raté, tant pis !' : `${DEFIS[c.defi.id].texte(c.defi.n)} (+${DEFIS[c.defi.id].bonus} %)`}</p>}

      <div className="am-etat">
        <Portrait m={modeleDe(moi)} t={56} />
        <div><Barre v={moi.pv} max={moi.pvMax} c="#e2574c" texte={`${moi.pv}${bouclier(moi) ? ` + ${bouclier(moi)}` : ''} / ${moi.pvMax}`} />
          <span className="am-pa" aria-label={`${moi.pa} PA`}><b>{moi.pa}</b> PA</span><span className="am-pm" aria-label={`${moi.pm} PM`}><b>{moi.pm}</b> PM</span></div>
      </div>

      {vu && !sort && (
        <aside className="am-vu">
          <h3>{vu.nom} <small>niv. {vu.niveau}</small></h3>
          <Barre v={vu.pv} max={vu.pvMax} c={vu.camp ? '#e2574c' : '#5bb06a'} />
          <p>{stat(vu, 'pa')} PA · {stat(vu, 'pm')} PM{bouclier(vu) ? ` · bouclier ${bouclier(vu)}` : ''}</p>
          <p className="am-res">{ELTS.map((e) => <span key={e} style={{ color: COULEUR_ELT[e] }}>{NOM_ELT[e]} {stat(vu, `r${e}`)} %</span>)}</p>
          {[...vu.bonus.map((b) => `${b.v > 0 ? '+' : ''}${b.v} ${NOMS[b.k]} (${b.d})`), ...vu.poisons.map((p) => `${p.v} dégâts ${NOM_ELT[p.e]} (${p.d})`)].map((x, i) => <small key={i}>{x}</small>)}
        </aside>
      )}
      {sort && (
        <aside className="am-vu sort">
          <h3>{sort.nom} <small>{sort.pa} PA · {portee(sort)}</small></h3>
          {sort.effets.map((e, i) => <p key={i} style={'e' in e ? { color: COULEUR_ELT[e.e] } : undefined}>{texteEffet(e)}</p>)}
          <small>{regles(sort).join(' · ')}</small>
          {vu && coup && (coup.t === 'degats' || coup.t === 'vol') && <p className="am-prevoir">{vu.nom} : −{estimer(moi, vu, coup.v[0], coup.e)} à −{estimer(moi, vu, coup.v[1], coup.e)}</p>}
          <em>{j.choix !== null ? 'Touche encore pour lancer' : 'Choisis une case'}</em>
        </aside>
      )}

      {c.phase === 'place' ? (
        <div className="am-place"><p>Choisis ta case de départ, puis lance le combat.</p><button type="button" className="am-or" disabled={!!moi.pret} onClick={() => j.pret()}>{moi.pret ? 'On t’attend…' : 'Au combat !'}</button></div>
      ) : (
        <div className="am-main">
          <div className="am-sorts">
            {moi.sorts.map((x) => {
              const s = sortDe(moi, x.id)!, non = j.aMoi ? empeche(c, moi, s) : 'Attends ton tour', r = moi.recharge[x.id] ?? 0
              return <button key={x.id} type="button" className={j.visee === x.id ? 'on' : ''} aria-disabled={!!non} aria-label={`${s.nom}, ${s.pa} PA`} title={s.nom} onClick={() => j.aMoi && j.choisir(x.id)}><IconeSort s={x.id} t={44} /><b>{s.pa}</b>{r > 0 && <span>{r}</span>}</button>
            })}
          </div>
          <button type="button" className="am-finir" disabled={!j.aMoi} onClick={() => j.passer_()}><i /><span>{j.aMoi ? 'Fin du tour' : tour ? `Tour de ${tour.nom}` : '…'}</span></button>
        </div>
      )}
    </>
  )
}
