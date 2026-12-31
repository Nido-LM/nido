import { useState, type ReactNode } from 'react'
import { allure, allurePnj } from '../allure'
import { ameliorer, CARAC, combien, enlever, niveauMetier, NIVEAU_MAX, panoplies, places, porter, portees, prixVente, redistribuer, seuilMetier, sortsConnus, stats, tenueDe, xpPour, type Piece } from '../heros'
import type { Fenetre, Jeu } from '../jeu'
import { CARTES, niveauGroupe } from '../monde'
import { MONSTRE, MONSTRES } from '../monstres'
import { METIERS, OBJET, RECETTES, type MetierId } from '../objets'
import { SERIES } from '../recits'
import { cible, dispo, HABITANTS, QUETE, QUETES, texteBut, type Quete } from '../quetes'
import { auGrade, CLASSE, COULEUR_ELT, coutGrade, GRADE_MAX, NOMS, type Cle } from '../sorts'
import { lignes, portee, regles, texteEffet } from '../textes'
import { BoutonMusique, BoutonSon } from '../../ecrans/BoutonsSon'
import { Admin } from './Admin'
import { pleinEcran, pleinEcranPossible } from './appli'
import { Dessin } from './icones'
import { Barre, IconeObjet, IconeSort, Lunes, Panneau, Portrait } from './outils'

type P = { j: Jeu }
export type Options = { admin: boolean; porteFermee: boolean; qualite: string; setQualite: (q: string) => void; calme: boolean; setCalme: (c: boolean) => void; quitter: () => void; enLigne: boolean }
/** Les quatre fenêtres de tous les jours, puis celles rangées sous « Plus ». Le personnage s'ouvre par son portrait. */
export const MENU: [Fenetre, string][] = [['sac', 'Sac'], ['sorts', 'Sorts'], ['quetes', 'Quêtes'], ['carte', 'Carte']]
export const ADMIN: [Fenetre, string] = ['admin', 'Admin']
export const AUTRES: [Fenetre, string][] = [['perso', 'Personnage'], ['metiers', 'Métiers'], ['betes', 'Créatures'], ['reglages', 'Réglages']]

function Perso({ j }: P) {
  const h = j.h, s = stats(h), c = CLASSE[h.classe]
  const plus = (k: (typeof CARAC)[number], n: number) => { const q = Math.min(n, h.points); if (!q) return; h.carac[k] += q; h.points -= q; j.modifie('equiper') }
  return (
    <div className="am-deux">
      <div className="am-pose"><Portrait m={{ g: 'perso', a: allure(h.classe, { ...h.look, porte: tenueDe(h) }) }} cadre="pied" t={190} /><strong>{h.nom}</strong><span>{c.nom}, niveau {h.niveau}{h.admin ? ' · admin' : ''}</span><Barre v={h.xp} max={h.niveau >= NIVEAU_MAX ? 1 : xpPour(h.niveau)} c="#e8a23a" texte={h.niveau >= NIVEAU_MAX ? 'Niveau maximum' : `${h.xp} / ${xpPour(h.niveau)} XP`} /></div>
      <div>
        <h3>Caractéristiques {h.points > 0 && <mark>{h.points} à répartir</mark>}</h3>
        <ul className="am-carac">
          {CARAC.map((k) => <li key={k}><span style={k in COULEUR_ELT ? { color: COULEUR_ELT[k as 'terre'] } : undefined}>{NOMS[k]}</span><b>{s[k] ?? 0}</b>{h.points > 0 && <><button type="button" aria-label={`+1 ${NOMS[k]}`} onClick={() => plus(k, 1)}>+1</button><button type="button" aria-label={`+5 ${NOMS[k]}`} onClick={() => plus(k, 5)}>+5</button></>}</li>)}
        </ul>
        <p className="am-doux">Conseil pour ta classe : monte surtout {NOMS[c.conseil]}. Vigueur donne 2 PV par point.</p>
        <ul className="am-stats">{(['pa', 'pm', 'ini', 'crit', 'degats', 'soin', 'portee', 'butin', 'tacle', 'fuite', 'rterre', 'rfeu', 'reau', 'rair'] as Cle[]).map((k) => <li key={k}>{NOMS[k]} <b>{s[k] ?? 0}</b></li>)}</ul>
        {panoplies(h).map((p) => <p key={p.id} className="am-panoplie"><b>{p.nom} ({p.n})</b> {p.bonus ? lignes(p.bonus).join(', ') : 'encore un objet pour le premier bonus'}</p>)}
        {h.niveau > 1 && <button type="button" className="am-btn" onClick={() => { redistribuer(h); j.modifie('magie') }}>Tout redistribuer (gratuit)</button>}
      </div>
    </div>
  )
}

function Sac({ j }: P) {
  const h = j.h, [vu, setVu] = useState<{ o: string; p?: Piece } | null>(null), [msg, setMsg] = useState<string | null>(null)
  const mises = portees(h), libres = h.pieces.filter((p) => !mises.includes(p)), o = vu && OBJET[vu.o]
  const portee_ = !!vu?.p && mises.includes(vu.p), rival = vu?.p && !portee_ ? mises.find((p) => OBJET[p.o].ou === o!.ou) : undefined
  return (
    <div className="am-deux sac">
      <div>
        <div className="am-mannequin">{places.map((p) => { const x = h.pieces.find((y) => y.id === h.porte[p.cle]); return <button key={p.cle} type="button" className={vu?.p && vu.p === x ? 'on' : ''} onClick={() => x && setVu({ o: x.o, p: x })}>{x ? <IconeObjet o={x.o} /> : <small>{p.nom}</small>}</button> })}</div>
        {o ? (
          <article className="am-fiche">
            <h3>{o.nom} <small>niv. {o.niveau}</small></h3>
            {vu.p && <p>{lignes(vu.p.s).map((x) => <span key={x}>{x}</span>)}</p>}
            {rival && <p className="am-doux">Porté : {OBJET[rival.o].nom} ({lignes(rival.s).join(', ')})</p>}
            {o.desc && <p className="am-doux">{o.desc}</p>}{o.pour && <p className="am-doux">Pour {CLASSE[o.pour].nom}</p>}
            {msg && <p className="am-alerte">{msg}</p>}
            {vu.p && !portee_ && <button type="button" className="am-or" onClick={() => { const e = porter(h, vu.p!.id); setMsg(e); if (!e) j.modifie('equiper') }}>Porter</button>}
            {portee_ && <button type="button" className="am-btn" onClick={() => { enlever(h, places.find((p) => h.porte[p.cle] === vu.p!.id)!.cle); j.modifie('equiper') }}>Retirer</button>}
            {o.genre === 'nourriture' && combien(h, o.id) > 0 && <button type="button" className="am-or" onClick={() => j.manger(o.id)}>Manger ({h.pv} / {stats(h).vie} PV)</button>}
          </article>
        ) : <p className="am-doux">Touche un objet pour voir ce qu’il donne.</p>}
      </div>
      <div><p><Lunes n={h.lunes} /></p>
        <div className="am-grille">
          {libres.map((p) => <button key={p.id} type="button" className={vu?.p === p ? 'on' : ''} aria-label={OBJET[p.o].nom} onClick={() => { setVu({ o: p.o, p }); setMsg(null) }}><IconeObjet o={p.o} /></button>)}
          {Object.entries(h.sac).map(([id, n]) => <button key={id} type="button" className={vu?.o === id ? 'on' : ''} aria-label={OBJET[id].nom} onClick={() => { setVu({ o: id }); setMsg(null) }}><IconeObjet o={id} /><b>{n}</b></button>)}
        </div>
      </div>
    </div>
  )
}

function Sorts({ j }: P) {
  const h = j.h, c = CLASSE[h.classe], [id, setId] = useState(c.sorts[0].id)
  const base = c.sorts.find((s) => s.id === id)!, g = h.grades[id] ?? 1, s = auGrade(base, g), su = auGrade(base, g + 1), connu = sortsConnus(h).includes(base)
  return (
    <div className="am-deux">
      <ul className="am-liste">{c.sorts.map((x) => <li key={x.id}><button type="button" className={`${id === x.id ? 'on' : ''}${sortsConnus(h).includes(x) ? '' : ' ferme'}`} onClick={() => setId(x.id)}><IconeSort s={x.id} t={36} /><span>{x.nom}<small>{!sortsConnus(h).includes(x) ? `Au niveau ${x.niveau}` : `Grade ${h.grades[x.id] ?? 1}`}</small></span></button></li>)}</ul>
      <article className="am-fiche">
        <h3>{s.nom}</h3><p className="am-doux">{s.desc}</p>
        <p><b>{s.pa} PA</b> · {portee(s)}</p>
        {s.effets.map((e, i) => <p key={i} style={'e' in e ? { color: COULEUR_ELT[e.e] } : undefined}>{texteEffet(e)}{connu && g < GRADE_MAX && texteEffet(su.effets[i]) !== texteEffet(e) && <small className="am-doux"> puis {texteEffet(su.effets[i])}</small>}</p>)}
        <p className="am-doux">{regles(s).join(' · ')}</p>
        <p>Points de sort : <b>{h.pointsSort}</b></p>
        {connu && g < GRADE_MAX && <button type="button" className="am-or" disabled={h.pointsSort < coutGrade(g)} onClick={() => { if (ameliorer(h, id)) j.modifie('niveau') }}>Passer au grade {g + 1} ({coutGrade(g)} pt{coutGrade(g) > 1 ? 's' : ''})</button>}
      </article>
    </div>
  )
}
/** Le bouton boussole : montre la route vers la prochaine étape de cette quête. */
export const Boussole = ({ j, q, nom }: P & { q: Quete; nom?: boolean }) => { const on = j.h.guide === q.id; return <button type="button" className={`am-boussole${on ? ' on' : ''}`} aria-pressed={on} aria-label={on ? 'Arrêter de montrer la route' : 'Montrer la route'} onClick={() => j.suivre(q.id)}><Dessin d="boussole" t={34} />{nom && <span>{on ? 'Route affichée' : 'Montrer la route'}</span>}</button> }
export const Buts = ({ j, q }: P & { q: Quete }) => <ul className="am-buts">{q.buts.map((b, i) => { const n = j.h.quetes[q.id] ? j.fait(q, i) : 0, t = cible(b); return <li key={i} className={n >= t ? 'ok' : ''}>{texteBut(b)}{t > 1 ? ` (${n}/${t})` : ''}</li> })}</ul>
const Gain = ({ q }: { q: Quete }) => <p className="am-gain">{q.gain.xp} XP · <Lunes n={q.gain.lunes} />{q.gain.objets?.map(([o, n]) => <span key={o}><IconeObjet o={o} t={26} /> {n > 1 ? `${n} ` : ''}{OBJET[o].nom}</span>)}</p>
const deSerie = (id: string) => QUETES.filter((q) => q.serie === id)
const chapitre = (q: Quete) => { const l = deSerie(q.serie); return `${SERIES[q.serie].nom}, chapitre ${l.indexOf(q) + 1} sur ${l.length}` }
/** Le carnet : les quêtes en cours, puis chaque histoire et où elle en est. */
function Histoires({ j }: P) {
  const h = j.h
  return <><h3 className="am-sous">Les histoires d’Ambrelune</h3>{Object.entries(SERIES).map(([id, s]) => {
    const l = deSerie(id), n = l.filter((q) => h.finies.includes(q.id)).length, suite = l.find((q) => !h.finies.includes(q.id) && !h.quetes[q.id]), encours = l.some((q) => h.quetes[q.id])
    if (!n && !encours && !(suite && dispo(h, suite))) return null
    const etat = n === l.length ? 'Histoire terminée.' : encours ? 'En cours.' : suite && dispo(h, suite) ? `${HABITANTS[suite.de].nom} a quelque chose à te dire.` : suite && h.niveau < suite.niveau ? `La suite au niveau ${suite.niveau}.` : 'La suite dépend d’une autre histoire.'
    return <article key={id} className="am-fiche"><h3>{s.nom} <small>{n}/{l.length}</small></h3><Barre v={n} max={l.length} c="#f2a52c" /><p className="am-doux">{s.resume}</p>{l.some((q) => h.finies.includes(q.id)) && <p>{l.filter((q) => h.finies.includes(q.id)).map((q) => `✓ ${q.nom}`).join(' · ')}</p>}<p><b>{etat}</b></p></article>
  })}</>
}
function Quetes({ j }: P) {
  const l = Object.keys(j.h.quetes).map((id) => QUETE[id])
  return <>{!l.length && <p className="am-doux">Aucune quête en cours. Cherche les habitants avec un « ! ».</p>}{l.map((q) => <article key={q.id} className="am-fiche"><h3>{q.nom} <small>{chapitre(q)}</small></h3><Boussole j={j} q={q} nom />{j.h.guide === q.id && j.boussole && <p><b>{j.boussole.texte}.</b> {j.boussole.route}</p>}<p className="am-doux">{q.pendant}</p><Buts j={j} q={q} />{j.finie(q) && <p><b>À rendre à {HABITANTS[q.rend].nom}</b></p>}<Gain q={q} /></article>)}<Histoires j={j} /></>
}
function Metiers({ j, ici }: P & { ici?: MetierId }) {
  const h = j.h, [m, setM] = useState<MetierId>(ici ?? 'bucheron'), n = niveauMetier(h.metiers[m]), xp = h.metiers[m] ?? 0
  return (
    <>
      {!ici && <nav className="am-onglets">{(Object.keys(METIERS) as MetierId[]).map((x) => <button key={x} type="button" className={x === m ? 'on' : ''} onClick={() => setM(x)}>{METIERS[x].nom} {niveauMetier(h.metiers[x])}</button>)}</nav>}
      <Barre v={xp - seuilMetier(n)} max={seuilMetier(n + 1) - seuilMetier(n)} c="#7fae4a" texte={n >= 10 ? 'Niveau 10' : `Niveau ${n}`} />
      <p className="am-doux">{METIERS[m].recolte.length ? `${METIERS[m].geste} : ${METIERS[m].recolte.map((r) => `${OBJET[r.o].nom} (niv. ${r.niveau})`).join(', ')}. ` : ''}{!ici && `Atelier : ${METIERS[m].atelier}, à trouver sur la carte.`}</p>
      {RECETTES.filter((r) => r.metier === m).map((r) => {
        const max = Math.min(...r.avec.map(([o, q]) => Math.floor(combien(h, o) / q)))
        return <article key={r.o} className="am-recette"><IconeObjet o={r.o} t={40} /><div><b>{OBJET[r.o].nom}</b> <small>niv. {r.niveau}</small><p>{r.avec.map(([o, q]) => <span key={o} className={combien(h, o) >= q ? 'ok' : ''}>{OBJET[o].nom} {combien(h, o)}/{q}</span>)}</p></div>{ici && <><button type="button" className="am-or" disabled={n < r.niveau || !max} onClick={() => j.fabriquer(r.o)}>Fabriquer</button>{max > 1 && n >= r.niveau && <button type="button" className="am-btn" onClick={() => j.fabriquer(r.o, max)}>× {max}</button>}</>}</article>
      })}
    </>
  )
}
function Plan({ j, voyage }: P & { voyage?: boolean }) {
  const l = CARTES.filter((c) => !c.salle), x0 = Math.min(...l.map((c) => c.x)), y0 = Math.min(...l.map((c) => c.y))
  return (
    <>
      <p className="am-doux">{voyage ? 'Le phare t’envoie vers un autre phare déjà visité.' : 'Les phares 🗼 permettent de voyager d’un bout à l’autre du pays.'}</p>
      <div className="am-plan">{l.map((c) => { const vue = j.h.vues.includes(c.id), ph = j.h.phares.includes(c.id), ok = voyage && ph && c.id !== j.carte.id
        return <button key={c.id} type="button" style={{ gridColumn: c.x - x0 + 1, gridRow: c.y - y0 + 1 }} disabled={voyage && !ok} className={`t-${c.theme}${vue ? '' : ' cache'}${c.id === j.carte.id ? ' ici' : ''}`} onClick={() => { if (ok) { j.voyage = false; void j.arriver(c.id) } }}><b>{vue ? c.nom : '?'}</b>{vue && <small>{c.niveau}</small>}{ph && <i>🗼</i>}</button> })}</div>
      {voyage && j.h.phares.length < 2 && <p>Tu ne connais pas encore d’autre phare.</p>}
    </>
  )
}
function Betes({ j }: P) {
  return <div className="am-betes">{MONSTRES.filter((m) => !m.mannequin).map((m) => { const n = j.h.tues[m.id] ?? 0; return <article key={m.id} className={n ? '' : 'cache'}><Portrait m={{ g: 'bete', id: m.id }} t={72} /><div><b>{n ? m.nom : '???'}</b> <small>niv. {m.niveau}{n ? ` · ${n} vaincu${n > 1 ? 's' : ''}` : ''}</small>{n > 0 && <><p>{m.desc}</p>{m.butin.length > 0 && <p className="am-doux">Butin : {m.butin.map(([o, p]) => `${OBJET[o].nom} ${p} %`).join(', ')}</p>}</>}</div></article> })}</div>
}
function Boutique({ j }: P) {
  const h = j.h, v = HABITANTS[j.boutique!], mises = portees(h)
  return (
    <div className="am-deux">
      <div><h3>{v.nom} vend</h3>{v.boutique!.map((o) => <article key={o} className="am-recette"><IconeObjet o={o} t={36} /><div><b>{OBJET[o].nom}</b><p>{OBJET[o].genre === 'equipement' ? `Niv. ${OBJET[o].niveau}${OBJET[o].pour ? `, ${CLASSE[OBJET[o].pour!].nom}` : ''}` : OBJET[o].desc}</p></div><button type="button" className="am-or" disabled={h.lunes < OBJET[o].prix} onClick={() => j.acheter(o)}><Lunes n={OBJET[o].prix} /></button></article>)}</div>
      <div><h3>Tu as <Lunes n={h.lunes} /></h3>
        {h.pieces.filter((p) => !mises.includes(p)).map((p) => <article key={p.id} className="am-recette"><IconeObjet o={p.o} t={36} /><div><b>{OBJET[p.o].nom}</b><p>{lignes(p.s).join(', ')}</p></div><button type="button" className="am-btn" onClick={() => j.vendre(p.o, 1, p.id)}>+<Lunes n={prixVente(p.o)} /></button></article>)}
        {Object.entries(h.sac).filter(([o]) => OBJET[o].genre !== 'quete').map(([o, n]) => <article key={o} className="am-recette"><IconeObjet o={o} t={36} /><div><b>{OBJET[o].nom}</b> × {n}</div><button type="button" className="am-btn" onClick={() => j.vendre(o, 1)}>+<Lunes n={prixVente(o)} /></button>{n > 1 && <button type="button" className="am-btn" onClick={() => j.vendre(o, n)}>Tout</button>}</article>)}
      </div>
    </div>
  )
}
function Reglages({ o }: { o: Options }) {
  return (
    <>
      <h3>Qualité de l’image</h3>
      <nav className="am-onglets">{[['legere', 'Légère'], ['moyenne', 'Moyenne'], ['haute', 'Haute']].map(([id, n]) => <button key={id} type="button" className={o.qualite === id ? 'on' : ''} onClick={() => o.setQualite(id)}>{n}</button>)}</nav>
      <p className="am-doux">Si l’image saccade, choisis « Légère ».</p>
      <nav className="am-onglets"><button type="button" className={o.calme ? 'on' : ''} aria-pressed={o.calme} onClick={() => o.setCalme(!o.calme)}>Effets réduits</button>{pleinEcranPossible() && <button type="button" onClick={() => void pleinEcran()}>Plein écran</button>}</nav>
      <h3>Son</h3><p className="am-sons"><BoutonSon /> <BoutonMusique /></p>
      <h3>Sauvegarde</h3><p className="am-doux">{o.enLigne ? 'Automatique, sur ton compte Nido : tu retrouves ton personnage sur tous tes appareils.' : 'Automatique, sur cet appareil seulement.'}</p>
      {o.porteFermee && <p className="am-doux">Mode admin : ouvre d’abord Nido avec ta double vérification, puis relance le jeu.</p>}
      <button type="button" className="am-btn" onClick={o.quitter}>Changer de personnage</button>
    </>
  )
}

/** Tout ce qui s'ouvre par-dessus le monde, hors combat. */
export function Fenetres({ j, o, cote }: P & { o: Options; cote?: { id: Fenetre; fermer: () => void } }) {
  const fermer = () => { j.fenetre = null; j.boutique = null; j.atelier = null; j.voyage = false; j.grille = false; j.groupe = null; j.dialogue = null; j.dire() }
  if (!cote && j.dialogue) {
    const d = j.dialogue, v = HABITANTS[d.a], q = d.quete
    if (d.ligne || d.choix) {
      const moi = d.ligne?.[0] === 'moi' || !!d.choix, qui = moi ? null : HABITANTS[d.ligne![0]]
      const visage = qui ? { g: 'perso' as const, a: allurePnj(qui.id) } : { g: 'perso' as const, a: allure(j.h.classe, { ...j.h.look, porte: tenueDe(j.h) }) }
      return (
        <section className={`am-parle am-replique${moi ? ' moi' : ''}`} role="dialog" aria-label={qui?.nom ?? j.h.nom}>
          <Portrait m={visage} t={118} />
          <div><h3>{qui?.nom ?? j.h.nom} {qui && <small>{qui.role}</small>}</h3>
            {d.ligne && <><p key={d.ligne[1]} className="am-dit" aria-live="polite">{d.ligne[1]}</p><p className="am-choix"><button type="button" className="am-or" onClick={() => j.avancer()}>Continuer</button><button type="button" className="am-btn" onClick={() => j.abreger()}>Passer</button><button type="button" className="am-btn" onClick={fermer}>Au revoir</button></p></>}
            {d.choix && <div className="am-reponses">{d.choix.choix.map(([t], i) => <button key={t} type="button" className="am-btn" onClick={() => j.repondre(i)}><kbd>{i + 1}</kbd>{t}</button>)}</div>}
          </div>
        </section>
      )
    }
    return (
      <section className="am-parle" role="dialog" aria-label={v.nom}>
        <Portrait m={v.entraine ? { g: 'bete', id: 'mannequin' } : { g: 'perso', a: allurePnj(d.a) }} t={118} />
        <div><h3>{v.nom} <small>{v.role}</small></h3><p>{d.texte}</p>
          {q && <><p><b>{q.nom}</b> <small className="am-doux">{chapitre(q)}</small></p><Buts j={j} q={q} />{d.genre !== 'encours' && <Gain q={q} />}</>}
          <p className="am-choix">
            {d.genre === 'propose' && <button type="button" className="am-or" onClick={() => j.accepter()}>J’accepte</button>}
            {d.genre === 'rend' && <button type="button" className="am-or" onClick={() => j.rendre()}>Terminer la quête</button>}
            {v.boutique && <button type="button" className="am-btn" onClick={() => { j.dialogue = null; j.boutique = d.a; j.dire() }}>Acheter ou vendre</button>}
            {v.entraine && <button type="button" className="am-or" onClick={() => j.entrainer()}>M’entraîner</button>}
            {v.soigne && <button type="button" className="am-btn" onClick={() => j.soigner()}>Me soigner</button>}
            <button type="button" className="am-btn" onClick={fermer}>{d.genre === 'propose' ? 'Plus tard' : 'Au revoir'}</button>
          </p>
        </div>
      </section>
    )
  }
  if (!cote && j.groupe) {
    const n = niveauGroupe(j.groupe.qui)
    return <section className="am-pop" role="dialog" aria-label="Groupe de créatures"><h3>Groupe de niveau {n}</h3><div className="am-troupe">{j.groupe.qui.map((m, i) => <figure key={i}><Portrait m={{ g: 'bete', id: m }} t={58} /><figcaption>{MONSTRE[m].nom}<small>niv. {MONSTRE[m].niveau}</small></figcaption></figure>)}</div><p className="am-choix"><button type="button" className="am-or" onClick={() => void j.attaquer()}>Attaquer</button><button type="button" className="am-btn" onClick={fermer}>Laisser</button></p></section>
  }
  if (!cote && j.grille) {
    const n = combien(j.h, 'cle_terrier')
    return <section className="am-pop" role="dialog" aria-label="Le Terrier"><h3>La grille du Terrier</h3><p>Quatre salles, et quelqu’un qui ronfle au fond. Il faut une clé : tu en as {n}.</p><p className="am-doux">Elle se fabrique à la forge (mineur niveau 3). Conseillé : niveau 12 ou 13.</p><p className="am-choix"><button type="button" className="am-or" disabled={!n} onClick={() => void j.entrerTerrier()}>Entrer</button><button type="button" className="am-btn" onClick={fermer}>Pas maintenant</button></p></section>
  }
  const F: Record<Fenetre, ReactNode> = { perso: <Perso j={j} />, sac: <Sac j={j} />, sorts: <Sorts j={j} />, quetes: <Quetes j={j} />, metiers: <Metiers j={j} />, carte: <Plan j={j} />, betes: <Betes j={j} />, reglages: <Reglages o={o} />, admin: o.admin ? <Admin j={j} /> : null }
  const titre = (f: Fenetre) => [...MENU, ...AUTRES, ADMIN].find((m) => m[0] === f)![1]
  if (cote) return <Panneau titre={titre(cote.id)} fermer={cote.fermer} cote>{F[cote.id]}</Panneau>
  if (j.boutique) return <Panneau titre="Le marché" fermer={fermer}><Boutique j={j} /></Panneau>
  if (j.atelier) return <Panneau titre={METIERS[j.atelier].atelier} fermer={fermer}><Metiers key={j.atelier} j={j} ici={j.atelier} /></Panneau>
  if (j.voyage) return <Panneau titre="Le phare" fermer={fermer}><Plan j={j} voyage /></Panneau>
  if (j.fenetre) return <Panneau titre={titre(j.fenetre)} fermer={fermer}>{F[j.fenetre]}</Panneau>
  return null
}

export function Bilan({ j }: P) {
  const b = j.bilan!
  return (
    <section className={`am-bilan${b.gagne ? '' : ' perdu'}`} role="dialog" aria-label="Fin du combat">
      <h2>{b.gagne ? (b.salle === 4 ? 'Le Terrier est libéré !' : 'Victoire !') : 'Aïe…'}</h2>
      {b.gagne ? <>
        <p>{b.xp} XP · <Lunes n={b.lunes} /> · {b.tours} tours</p>
        {b.defi && <p className="am-doux">Défi « {b.defi.nom} » : {b.defi.reussi ? `réussi, +${b.defi.bonus} %` : 'raté'}</p>}
        {b.montes > 0 && <p className="am-niveau">Niveau {j.h.niveau} ! {b.montes * 5} points à répartir{sortsConnus(j.h).some((s) => s.niveau > j.h.niveau - b.montes) ? ', et un nouveau sort' : ''}</p>}
        <div className="am-troupe">{b.objets.map(([o, n]) => <figure key={o}><IconeObjet o={o} t={44} /><figcaption>{n > 1 ? `${n} × ` : ''}{OBJET[o].nom}</figcaption></figure>)}{b.pieces.map((p) => <figure key={p.id} className="rare"><IconeObjet o={p.o} t={44} /><figcaption>{OBJET[p.o].nom}<small>{lignes(p.s).join(', ')}</small></figcaption></figure>)}</div>
      </> : <p>Tu te réveilleras au dernier phare. Rien n’est perdu. Mange un peu, change d’équipement et retente ta chance.</p>}
      <button type="button" className="am-or" onClick={() => void j.fermerBilan()}>Continuer</button>
    </section>
  )
}
