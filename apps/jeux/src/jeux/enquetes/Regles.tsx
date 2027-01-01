import { useState, type ReactNode } from 'react'
import { lettre } from './gens'
import { phrase, type Enquete } from './indices'
import { MEUBLES, type Meuble } from './plan'
import { Dessin, Etiquettes, PlanSvg } from './PlanSvg'
import { Portrait, Visage } from './Portrait'

export const Gras = ({ t }: { t: string }) => <>{t.split('*').map((x, i) => (i % 2 ? <b key={i}>{x}</b> : x))}</>

/** Une personne posée sur le plan. */
export const Pion = ({ nom, x, y, etat = '' }: { nom: string; x: number; y: number; etat?: string }) => (
  <g transform={`translate(${x} ${y})`} className={`hc-pion ${etat}`}>
    <ellipse cx="50" cy="90" rx="36" ry="8" className="hc-sous" />
    <circle cx="50" cy="49" r="41" className="hc-jeton" />
    <svg x="13" y="9" width="74" height="78" viewBox="0 0 64 67"><Visage nom={nom} /></svg>
    <circle cx="81" cy="22" r="18" className="hc-lettre" /><text x="81" y="31">{lettre(nom)}</text>
  </g>
)

/* ---------- L'exemple guidé ---------- */
/** Petite affaire faite à la main pour expliquer. Sa solution est vérifiée dans les tests, comme les autres. */
export const EXEMPLE: Enquete = {
  plan: {
    n: 4, theme: 'domaine', pieces: [0, 2, 4], portes: [[2, 6], [9, 10]],
    zones: [0, 0, 0, 0, 0, 0, 1, 1, 2, 2, 1, 1, 2, 2, 1, 1],
    meubles: ['tonneau', null, null, 'etagere', null, 'caisse', null, 'table', 'lit', null, null, 'fauteuil', 'lit', 'tapis', null, null],
  },
  gens: ['Basile', 'Clara', 'Amina', 'Hector'], victime: 3,
  indices: [{ q: 0, t: 'cote', m: 'etagere' }, { q: 1, t: 'porte' }, { q: 2, t: 'dir', p: 1, d: 'SE' }, { q: 3, t: 'victime' }],
  solution: [2, 9, 15, 4], niveau: 0, effort: 0,
}
type Pas = { dit: string; poses: number; notes?: Record<number, string>; croix?: number[]; halo?: number }
const PAS: Pas[] = [
  { dit: 'Voici la scène : quatre personnes à placer sur quatre lignes et quatre colonnes. Hector est la victime.', poses: 0 },
  { dit: 'On note d’abord où chacun *peut* être. Une seule case touche l’étagère, donc Basile n’a pas le choix. Clara, elle, a quatre cases devant une porte.', poses: 0, notes: { 2: 'BC', 6: 'C', 9: 'C', 10: 'C' } },
  { dit: 'Basile est placé. *Plus personne ne peut être sur sa ligne ni dans sa colonne* : on les barre. Clara n’a plus qu’une case.', poses: 1, notes: { 9: 'C' }, croix: [1, 6, 10, 14] },
  { dit: 'Clara est placée, on barre aussi sa ligne et sa colonne. Amina était au sud-est de Clara, donc plus bas *et* plus à droite : il reste une case.', poses: 2, notes: { 15: 'A' }, croix: [1, 6, 10, 14, 8, 11, 13] },
  { dit: 'Pour la victime, pas d’indice à chercher : elle est toujours sur *la dernière case disponible*.', poses: 4, croix: [1, 6, 10, 14, 8, 11, 13, 12] },
  { dit: 'Hector était dans le chai, *seul avec Basile*. Basile est donc le coupable !', poses: 4, halo: 0 },
]
function Exemple() {
  const [k, setK] = useState(0)
  const { plan, gens, solution } = EXEMPLE, s = PAS[k], n = plan.n
  const xy = (c: number) => `translate(${(c % n) * 100} ${Math.floor(c / n) * 100})`
  return (
    <div className="hc-exemple">
      <ul>{gens.map((g, q) => <li key={g} className={q < s.poses ? 'place' : ''}><Portrait nom={g} /><span><strong>{g}</strong><Gras t={EXEMPLE.indices.filter((i) => i.q === q).map((i) => phrase(EXEMPLE, i)).join(' ')} /></span></li>)}</ul>
      <svg className="hc-plan" viewBox="-12 -12 424 424" role="img" aria-label={`Exemple, étape ${k + 1}`}>
        <PlanSvg plan={plan} />
        {s.croix?.map((c) => <path key={c} transform={xy(c)} className="hc-croix" d="M32 32L68 68M68 32L32 68" />)}
        {Object.entries(s.notes ?? {}).map(([c, l]) => <g key={c} transform={xy(+c)}><rect className="hc-fond-note" x="5" y="5" width={l.length * 32 + 8} height="42" rx="9" />{[...l].map((x, i) => <text key={x} className="hc-note on" x={25 + i * 32} y="38">{x}</text>)}</g>)}
        {s.halo !== undefined && plan.zones.map((z, c) => z === s.halo && <rect key={c} transform={xy(c)} className="hc-halo rouge" width="100" height="100" />)}
        {gens.map((g, q) => q < s.poses && <Pion key={g} nom={g} x={(solution[q] % n) * 100} y={Math.floor(solution[q] / n) * 100} etat={q === EXEMPLE.victime ? 'victime' : s.halo !== undefined && q === 0 ? 'choc' : ''} />)}
        <Etiquettes plan={plan} />
      </svg>
      <p aria-live="polite"><Gras t={s.dit} /></p>
      <div className="hc-pas"><button className="btn doux" disabled={!k} onClick={() => setK(k - 1)}>Avant</button><span>{k + 1} / {PAS.length}</span><button className="btn" disabled={k === PAS.length - 1} onClick={() => setK(k + 1)}>Suite</button></div>
    </div>
  )
}

/* ---------- Le glossaire ---------- */
/** Mini-plans : zones (une lettre par case) et marques. o = oui, x = non, majuscule = une personne, * = l'objet, | = une porte à droite de la case. */
const MOTS: { mot: string; dit: string; zones: string; marques: string; porte?: number }[] = [
  { mot: 'seul', dit: 'Personne d’autre dans la zone, pas même la victime.', zones: 'aabaabbbb', marques: 'xx.Ax....' },
  { mot: 'avec B', dit: 'Dans la même zone que B. Il pouvait y avoir d’autres gens.', zones: 'aabaabbbb', marques: 'Ao.oB....' },
  { mot: 'seul avec B', dit: 'A et B dans la zone, et personne d’autre.', zones: 'aabaabbbb', marques: 'Ax.xB....' },
  { mot: 'à côté de', dit: 'Juste au-dessus, au-dessous, à gauche ou à droite, dans la même zone.', zones: 'aaaaaabbb', marques: 'xoxo*oxxx' },
  { mot: 'devant une porte', dit: 'Les deux cases que la porte relie.', zones: 'abbabbabb', marques: 'xx.oo.xx.', porte: 3 },
  { mot: 'dans un coin', dit: 'Là où deux murs de la zone se touchent.', zones: 'aaaaaabba', marques: 'o.oo....o' },
  { mot: 'à la diagonale de A', dit: 'Sur ses diagonales, à n’importe quelle distance, même dans une autre zone.', zones: 'aaabaabbaabbbbbb', marques: 'A....o....o....o' },
  { mot: 'à l’est de A', dit: 'Plus à droite, à n’importe quelle hauteur. Les zones ne comptent pas.', zones: 'aabaabbbb', marques: '.ooAoo.oo' },
  { mot: 'au nord-ouest de A', dit: 'Plus haut et plus à gauche à la fois.', zones: 'aabaabbbb', marques: 'oo.oo...A' },
  { mot: 'troisième ligne', dit: 'On compte depuis le haut, et les colonnes depuis la gauche.', zones: 'aabaabbbb', marques: '......ooo' },
]
function Mini({ zones, marques, porte }: { zones: string; marques: string; porte?: number }) {
  const n = Math.sqrt(zones.length), T = 60 / n
  return (
    <svg viewBox="-2 -2 64 64" aria-hidden="true">
      {[...zones].map((z, c) => <rect key={c} x={(c % n) * T} y={Math.floor(c / n) * T} width={T} height={T} fill={z === 'a' ? '#fffdf6' : '#d5cbe4'} stroke="#a99bb5" strokeWidth=".7" />)}
      {[...zones].map((z, c) => { const x = (c % n) * T, y = Math.floor(c / n) * T; return <path key={c} d={`${c % n < n - 1 && zones[c + 1] !== z ? `M${x + T} ${y}v${T}` : ''}${c + n < n * n && zones[c + n] !== z ? `M${x} ${y + T}h${T}` : ''}`} stroke="#33223f" strokeWidth="2.6" strokeLinecap="round" /> })}
      <rect width="60" height="60" fill="none" stroke="#33223f" strokeWidth="3" rx="1" />
      {porte !== undefined && <rect x={((porte % n) + 1) * T - 2.5} y={Math.floor(porte / n) * T + 4} width="5" height={T - 8} rx="1.5" fill="#ffcf78" stroke="#33223f" strokeWidth="1.4" />}
      {[...marques].map((m, c) => {
        const x = ((c % n) + 0.5) * T, y = (Math.floor(c / n) + 0.5) * T
        if (m === 'o') return <path key={c} d={`M${x - 4.5} ${y}l3.2 3.8 6-7.5`} fill="none" stroke="#2d8a57" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        if (m === 'x') return <path key={c} d={`M${x - 3} ${y - 3}l6 6m0-6l-6 6`} stroke="#b9a9bd" strokeWidth="2" strokeLinecap="round" />
        if (m === '*') return <circle key={c} cx={x} cy={y} r="5" fill="#e0a13a" stroke="#33223f" strokeWidth="1.4" />
        return m === '.' ? null : <g key={c}><circle cx={x} cy={y} r={T * 0.38} fill="#33223f" /><text x={x} y={y + T * 0.18} textAnchor="middle" fontSize={T * 0.5} fontWeight="750" fill="#fff">{m}</text></g>
      })}
    </svg>
  )
}

const Objets = ({ l }: { l: Meuble[] }) => <div className="hc-meubles">{l.map((m) => <span key={m}><Dessin m={m} />{MEUBLES[m].un.replace(/^une? /, '')}</span>)}</div>
const Partie = ({ titre, children }: { titre: string; children: ReactNode }) => <section><h3>{titre}</h3>{children}</section>
export function Regles() {
  const l = Object.keys(MEUBLES) as Meuble[]
  return (
    <div className="hc-regles">
      <p className="hc-but">Trouve <b>qui était dans la même zone que la victime</b> au moment du crime.</p>
      <ul>
        <li>Chaque personne a <b>sa ligne et sa colonne</b>, qu’elle ne partage avec personne.</li>
        <li>Tous les indices sont vrais, et <b>une seule disposition</b> les respecte tous.</li>
        <li>La victime occupe la <b>dernière case disponible</b>. Une seule personne était avec elle dans sa zone : c’est le coupable.</li>
      </ul>
      <Partie titre="Un exemple, pas à pas"><Exemple /></Partie>
      <Partie titre="Les objets">
        <div className="hc-peut oui"><h4>On peut s’y tenir</h4><Objets l={l.filter((m) => MEUBLES[m].dessus)} /></div>
        <div className="hc-peut non"><h4>Personne ne peut être dessus</h4><Objets l={l.filter((m) => !MEUBLES[m].dessus)} /></div>
        <p>Un lit prend deux cases, et on peut être sur l’une ou sur l’autre.</p>
      </Partie>
      <Partie titre="Les mots des indices">
        <div className="hc-mots">
          {MOTS.map((m) => <div key={m.mot}><Mini {...m} /><p><strong>{m.mot}</strong>{m.dit}</p></div>)}
        </div>
        <ul>
          <li><b>La seule personne dans un fauteuil</b> : personne d’autre n’était dans un fauteuil, pas même la victime. Pareil pour un tapis, un lit, une porte ou « à côté d’une table ».</li>
          <li><b>À côté d’un mur</b> : un bord de la case, au moins, est un mur de la zone.</li>
          <li><b>Une zone</b> est un espace entouré d’un mur épais, dedans comme dehors. Le nord est toujours en haut.</li>
        </ul>
      </Partie>
      <Partie titre="Les outils">
        <ul>
          <li><b>Placer</b> : touche un suspect, puis sa case. Touche encore pour l’enlever.</li>
          <li><b>Noter</b> : écris sa lettre dans les cases où il pourrait être.</li>
          <li><b>Croix</b> : barre une case, ou plusieurs en glissant le doigt. Les lignes et colonnes déjà prises se barrent toutes seules.</li>
        </ul>
      </Partie>
    </div>
  )
}
