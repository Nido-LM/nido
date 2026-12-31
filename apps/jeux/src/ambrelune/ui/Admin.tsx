import { useState } from 'react'
import { fixerNiveau, niveauMetier, NIVEAU_MAX, recevoir, retirer, seuilMetier, sortsConnus, stats } from '../heros'
import type { Jeu } from '../jeu'
import { CARTES } from '../monde'
import { METIERS, OBJET, type MetierId } from '../objets'
import { cible, QUETES } from '../quetes'
import { CLASSE, GRADE_MAX, NOMS, type Cle } from '../sorts'
import { IconeObjet, IconeSort } from './outils'

/** Une valeur qu'on ajuste au doigt ou qu'on tape directement. */
function Champ({ nom, v, pas = 1, min = 0, max = 99999, set }: { nom: string; v: number; pas?: number; min?: number; max?: number; set: (n: number) => void }) {
  const [t, setT] = useState<string | null>(null), borne = (n: number) => set(Math.max(min, Math.min(max, Math.round(n))))
  const finir = () => { if (t !== null && t.trim() !== '' && Number.isFinite(Number(t))) borne(Number(t)); setT(null) }
  return (
    <li><span>{nom}</span><button type="button" aria-label={`${nom} : moins ${pas}`} onClick={() => borne(v - pas)}>−</button>
      <input inputMode="numeric" aria-label={nom} value={t ?? v} onFocus={(e) => e.target.select()} onChange={(e) => setT(e.target.value.replace(/[^\d-]/g, '').slice(0, 6))} onBlur={finir} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
      <button type="button" aria-label={`${nom} : plus ${pas}`} onClick={() => borne(v + pas)}>+</button></li>
  )
}
const ONGLETS = ['Personnage', 'Sorts', 'Objets', 'Quêtes', 'Métiers', 'Voyage'] as const

/** Mode admin : modifie la partie en cours. Réservé aux admins de Nido, et vérifié par le serveur à l'enregistrement. */
export function Admin({ j }: { j: Jeu }) {
  const h = j.h, [o, setO] = useState<(typeof ONGLETS)[number]>('Personnage'), [filtre, setFiltre] = useState(''), s = stats(h)
  /** Toute modification marque le personnage. */
  const faire = (f: () => void) => { h.admin ??= {}; f(); h.pv = Math.min(h.pv, stats(h).vie!); j.modifie() }
  const regler = (k: Cle, n: number) => faire(() => { h.admin = { ...h.admin, [k]: (h.admin?.[k] ?? 0) + n - (s[k] ?? 0) }; if (k === 'vie') h.pv = stats(h).vie! })
  return (
    <div className="am-admin">
      <nav className="am-onglets">{ONGLETS.map((x) => <button key={x} type="button" className={x === o ? 'on' : ''} onClick={() => setO(x)}>{x}</button>)}</nav>
      {o === 'Personnage' && <>
        <p className="am-doux">Touche un nombre pour le changer. Dès la première modification, le personnage reste marqué « admin ».</p>
        <ul className="am-carac large">
          <Champ nom="Niveau" v={h.niveau} min={1} max={NIVEAU_MAX} set={(n) => faire(() => fixerNiveau(h, n))} />
          <Champ nom="Lunes" v={h.lunes} pas={100} set={(n) => faire(() => { h.lunes = n })} />
          <Champ nom="Points à répartir" v={h.points} pas={5} max={999} set={(n) => faire(() => { h.points = n })} />
          {(Object.keys(NOMS) as Cle[]).map((k) => <Champ key={k} nom={NOMS[k]} v={s[k] ?? 0} pas={['pa', 'pm', 'portee', 'invoc'].includes(k) ? 1 : 10} min={-90} max={['pa', 'pm'].includes(k) ? 99 : 9999} set={(n) => regler(k, n)} />)}
        </ul>
        <p className="am-choix"><button type="button" className="am-btn" onClick={() => faire(() => { h.pv = stats(h).vie! })}>Soigner</button><button type="button" className="am-btn" onClick={() => faire(() => { h.admin = {} })}>Remettre les bonus à zéro</button></p>
      </>}
      {o === 'Sorts' && <>
        <button type="button" className="am-or" onClick={() => faire(() => { h.toutSort = !h.toutSort })}>{h.toutSort ? 'Rebloquer selon le niveau' : 'Débloquer toutes les attaques'}</button>
        <ul className="am-carac large"><Champ nom="Points de sort" v={h.pointsSort} max={999} set={(n) => faire(() => { h.pointsSort = n })} />
          {CLASSE[h.classe].sorts.map((x) => <Champ key={x.id} nom={`${x.nom}${sortsConnus(h).includes(x) ? '' : ` (niv. ${x.niveau})`}, grade`} v={h.grades[x.id] ?? 1} min={1} max={GRADE_MAX} set={(n) => faire(() => { h.grades[x.id] = n })} />)}</ul>
        <p>{sortsConnus(h).map((x) => <IconeSort key={x.id} s={x.id} t={34} />)}</p>
      </>}
      {o === 'Objets' && <>
        <input className="am-cherche" placeholder="Chercher un objet" aria-label="Chercher un objet" value={filtre} onChange={(e) => setFiltre(e.target.value)} />
        {Object.values(OBJET).filter((x) => x.nom.toLowerCase().includes(filtre.trim().toLowerCase())).map((x) => {
          const n = x.genre === 'equipement' ? h.pieces.filter((p) => p.o === x.id).length : h.sac[x.id] ?? 0
          return <article key={x.id} className="am-recette"><IconeObjet o={x.id} t={36} /><div><b>{x.nom}</b> <small>{n > 0 ? `tu en as ${n}` : ''}</small></div><button type="button" className="am-btn" aria-label={`Retirer ${x.nom}`} onClick={() => faire(() => { retirer(h, x.id, 1) })}>−1</button><button type="button" className="am-btn" aria-label={`Ajouter ${x.nom}`} onClick={() => faire(() => recevoir(h, x.id, 1, { g: (Math.random() * 1e9) | 0 }))}>+1</button>{x.genre !== 'equipement' && <button type="button" className="am-btn" onClick={() => faire(() => recevoir(h, x.id, 10, { g: 1 }))}>+10</button>}</article>
        })}
      </>}
      {o === 'Quêtes' && QUETES.map((q) => {
        const finie = h.finies.includes(q.id), la = !!h.quetes[q.id], sans = () => { h.finies = h.finies.filter((x) => x !== q.id); delete h.quetes[q.id]; if (h.guide === q.id) delete h.guide }
        return <article key={q.id} className="am-recette"><div><b>{q.nom}</b> <small>{finie ? 'terminée' : la ? 'en cours' : 'pas commencée'}</small></div>
          {!la && <button type="button" className="am-btn" onClick={() => faire(() => { sans(); h.quetes[q.id] = q.buts.map(() => 0); h.guide = q.id })}>Commencer</button>}
          {la && <button type="button" className="am-btn" onClick={() => faire(() => { h.quetes[q.id] = q.buts.map(cible); q.buts.forEach((b) => b.t === 'donner' && recevoir(h, b.o, b.n, { g: 1 })) })}>Remplir</button>}
          {!finie && <button type="button" className="am-btn" onClick={() => faire(() => { sans(); h.finies.push(q.id) })}>Terminer</button>}
          {(finie || la) && <button type="button" className="am-btn" onClick={() => faire(sans)}>Effacer</button>}</article>
      })}
      {o === 'Métiers' && <ul className="am-carac large">{(Object.keys(METIERS) as MetierId[]).map((m) => <Champ key={m} nom={METIERS[m].nom} v={niveauMetier(h.metiers[m])} min={1} max={10} set={(n) => faire(() => { h.metiers[m] = seuilMetier(n) })} />)}</ul>}
      {o === 'Voyage' && <>
        <button type="button" className="am-or" onClick={() => faire(() => { h.vues = CARTES.filter((c) => !c.salle).map((c) => c.id); h.phares = CARTES.filter((c) => c.phare !== undefined).map((c) => c.id) })}>Découvrir toute la carte</button>
        <div className="am-plan">{CARTES.map((c) => <button key={c.id} type="button" disabled={c.id === j.carte.id} className={`t-${c.theme}`} onClick={() => { h.admin ??= {}; j.fenetre = null; void j.arriver(c.id) }}><b>{c.nom}</b><small>{c.niveau}</small></button>)}</div>
      </>}
    </div>
  )
}
