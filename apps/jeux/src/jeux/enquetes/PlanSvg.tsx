import { memo, useId, type ReactNode } from 'react'
import { piece } from './indices'
import { geo, type Meuble, type Plan } from './plan'
import type { Sol } from './themes'

/** Le plan vu de dessus, dessiné par nos soins. Une case = 100 unités. */
const SOLS: Record<Sol, [fond: string, trait: string, motif: ReactNode]> = {
  parquet: ['#d9b48a', '#c39a6c', <path key="m" d="M0 25H100M0 50H100M0 75H100M30 0V25M80 25V50M20 50V75M65 75V100" />],
  planches: ['#c5a283', '#a98463', <path key="m" d="M0 33H100M0 66H100M50 0V33M15 33V66M75 66V100" />],
  carrelage: ['#dfe7ea', '#c3d0d6', <path key="m" d="M0 50H100M50 0V100M0 0H100M0 0V100" />],
  pierre: ['#b9b6bd', '#a19da8', <path key="m" d="M0 30H100M0 68H100M40 0V30M75 30V68M22 30V68M55 68V100" />],
  herbe: ['#a9cc93', '#8bb574', <path key="m" d="M15 30l5-9 5 9M62 22l4-8 5 8M38 70l5-9 5 9M80 82l4-8 5 8M8 88l4-7 4 7" />],
  sable: ['#f0dcae', '#dcc48c', <path key="m" d="M10 20q12-8 24 0t24 0M45 60q12-8 24 0t24 0M5 86q10-7 20 0" />],
  neige: ['#e9f1f8', '#cfdeea', <path key="m" d="M20 22l6 6M26 22l-6 6M70 48l6 6M76 48l-6 6M32 78l6 6M38 78l-6 6" />],
  moquette: ['#c79aa8', '#b58394', <path key="m" d="M25 25l8 8-8 8-8-8zM75 25l8 8-8 8-8-8zM25 67l8 8-8 8-8-8zM75 67l8 8-8 8-8-8z" />],
  pave: ['#cfc6bb', '#b7ab9d', <path key="m" d="M0 33Q50 27 100 33M0 66Q50 60 100 66M33 0V31M66 31V63M33 63V100M85 0V31M10 31V64M80 63V100" />],
}
/** Teinte propre à chaque pièce, pour distinguer deux sols voisins identiques. */
const TEINTES = ['#6d5efc', '#e0565b', '#17a398', '#f2a93b', '#3f8efc', '#a05ac8', '#6a994e', '#d9688f']

const bois = '#8a5a3c', bois2 = '#6f452c', trait = '#3b2a35'
type D = { c: number; relie: [boolean, boolean, boolean, boolean] }
/** Rectangle qui rejoint les cases voisines du même meuble. */
const bloc = ([h, d, b, g]: D['relie'], m: number, r: number) => ({ x: g ? -1 : m, y: h ? -1 : m, width: 100 - (g ? -1 : m) - (d ? -1 : m), height: 100 - (h ? -1 : m) - (b ? -1 : m), rx: h || d || b || g ? 0 : r })
const joint = (relie: D['relie'], m: number, r: number, fond: string, bord: string, ep = 5) => {
  // Deux passes : le contour plein, puis l'intérieur, pour des meubles de plusieurs cases sans trait au milieu.
  return <><rect {...bloc(relie, m, r)} fill={bord} /><rect {...bloc(relie, m + ep, Math.max(0, r - ep))} fill={fond} /></>
}
const DESSINS: Record<Meuble, (d: D) => ReactNode> = {
  table: ({ relie, c }) => <>{joint(relie, 9, 12, '#a8714b', bois2)}{c % 2 ? <><circle cx="50" cy="50" r="17" fill="#f7f1e6" stroke="#cbbfae" strokeWidth="3" /><circle cx="50" cy="50" r="9" fill="none" stroke="#cbbfae" strokeWidth="2" /></> : <><path d="M44 62V44q6-5 12 0v18z" fill="#7bb0a8" /><circle cx="46" cy="38" r="7" fill="#e6748a" /><circle cx="56" cy="35" r="7" fill="#f2b84b" /></>}</>,
  comptoir: ({ relie }) => <>{joint(relie, 8, 6, '#d8d2dc', '#5c5068', 9)}<circle cx="38" cy="50" r="8" fill="#b5485d" /><circle cx="62" cy="50" r="8" fill="#5b8f7b" /></>,
  bassin: ({ relie }) => <>{joint(relie, 7, 18, '#7cc4e0', '#8d99a6', 8)}<path d="M28 44q11-8 22 0t22 0M28 62q11-8 22 0t22 0" stroke="#fff" strokeWidth="4" fill="none" opacity=".8" strokeLinecap="round" /></>,
  plante: () => <><path d="M34 62h32l-5 26H39z" fill="#c8693f" stroke={trait} strokeWidth="3" /><g fill="#4e9a5b" stroke="#2f6b43" strokeWidth="3"><ellipse cx="32" cy="44" rx="20" ry="11" transform="rotate(28 32 44)" /><ellipse cx="68" cy="44" rx="20" ry="11" transform="rotate(-28 68 44)" /><ellipse cx="50" cy="32" rx="12" ry="23" /></g></>,
  etagere: () => <><rect x="10" y="12" width="80" height="76" rx="5" fill={bois} stroke={trait} strokeWidth="4" /><path d="M14 37H86M14 62H86" stroke={bois2} strokeWidth="5" />{[[18, 17, '#c94f4f'], [29, 17, '#e3b04b'], [40, 17, '#4b7f9c'], [58, 17, '#6a994e'], [70, 17, '#ded3bd'], [20, 42, '#8a5aa8'], [36, 42, '#ded3bd'], [48, 42, '#c94f4f'], [66, 42, '#4b7f9c'], [18, 67, '#6a994e'], [32, 67, '#e3b04b'], [55, 67, '#8a5aa8'], [68, 67, '#c94f4f']].map(([x, y, f]) => <rect key={`${x}-${y}`} x={x} y={y} width="9" height="18" fill={f as string} />)}</>,
  tonneau: () => <><ellipse cx="50" cy="52" rx="34" ry="37" fill="#a56a3a" stroke={trait} strokeWidth="4" /><path d="M36 18Q26 52 36 86M50 15V89M64 18Q74 52 64 86" stroke={bois2} strokeWidth="3" fill="none" /><path d="M20 36Q50 45 80 36M20 68Q50 77 80 68" stroke="#5b5663" strokeWidth="7" fill="none" /></>,
  caisse: () => <><rect x="14" y="16" width="72" height="70" rx="4" fill="#c99a62" stroke={trait} strokeWidth="4" /><path d="M16 34H84M16 68H84M22 66L78 36" stroke="#8f6538" strokeWidth="6" /></>,
  rocher: () => <><path d="M12 72L22 36 46 18 74 28 90 60 80 84 30 88z" fill="#8f8c99" stroke={trait} strokeWidth="4" strokeLinejoin="round" /><path d="M22 36L48 46 74 28M48 46L52 86" stroke="#6d6a78" strokeWidth="4" fill="none" /><path d="M24 38L46 20 70 28 48 44z" fill="#b1aebb" /></>,
  arbre: () => <><circle cx="50" cy="50" r="41" fill="#3f8a4f" stroke="#28603a" strokeWidth="4" /><g fill="#5cab63"><circle cx="38" cy="36" r="17" /><circle cx="65" cy="45" r="14" /><circle cx="42" cy="66" r="13" /></g><circle cx="52" cy="52" r="6" fill="#6f452c" /></>,
  cheminee: () => <><rect x="8" y="14" width="84" height="72" rx="6" fill="#9b5b4c" stroke={trait} strokeWidth="4" /><path d="M10 32H90M30 16V32M62 16V32" stroke="#7a4238" strokeWidth="4" /><path d="M24 86V52q26-22 52 0v34z" fill="#2c2029" /><path d="M50 50q17 15 10 28-5 8-10 8t-10-8q-4-9 4-14 4-5 6-14z" fill="#f28c28" /><path d="M50 66q8 8 4 16-4 4-8 0-4-7 4-16z" fill="#ffd45e" /></>,
  statue: () => <><rect x="22" y="70" width="56" height="18" rx="3" fill="#a5a2ae" stroke={trait} strokeWidth="4" /><path d="M34 70q-2-24 8-30h16q10 6 8 30z" fill="#d6d3dc" stroke={trait} strokeWidth="4" /><circle cx="50" cy="26" r="14" fill="#d6d3dc" stroke={trait} strokeWidth="4" /><path d="M40 52q10 6 20 0" stroke="#a5a2ae" strokeWidth="4" fill="none" /></>,
  piano: () => <><path d="M12 14h76v36q-6 22-30 22-10 0-14 8t-16 8H12z" fill="#2b2430" stroke="#120d16" strokeWidth="4" /><rect x="12" y="14" width="76" height="17" fill="#f6f1ea" /><path d="M23 14v17M34 14v17M45 14v17M56 14v17M67 14v17M78 14v17" stroke="#2b2430" strokeWidth="4" /></>,
  fourneau: () => <><rect x="9" y="12" width="82" height="76" rx="7" fill="#4a4654" stroke={trait} strokeWidth="4" />{[[32, 35], [68, 35], [32, 66], [68, 66]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="13" fill={i === 1 ? '#e2603a' : '#2c2833'} stroke="#8b8796" strokeWidth="4" />)}</>,
  chaise: () => <><rect x="24" y="30" width="52" height="52" rx="9" fill="#d9a05b" stroke={trait} strokeWidth="4" /><rect x="20" y="16" width="60" height="16" rx="7" fill={bois} stroke={trait} strokeWidth="4" /></>,
  fauteuil: () => <><rect x="12" y="14" width="76" height="74" rx="16" fill="#3f7f86" stroke={trait} strokeWidth="4" /><rect x="28" y="36" width="44" height="46" rx="9" fill="#6fb3b3" /><path d="M28 42V76M72 42V76" stroke="#2d5f66" strokeWidth="4" /></>,
  lit: () => <><rect x="16" y="6" width="68" height="88" rx="8" fill="#f7f3ec" stroke={trait} strokeWidth="4" /><rect x="25" y="13" width="50" height="22" rx="7" fill="#fff" stroke="#cfc6d6" strokeWidth="3" /><path d="M18 46H82V86q0 6-6 6H24q-6 0-6-6z" fill="#7a86d1" /><path d="M18 46H82V56H18z" fill="#aab3ea" /></>,
  tapis: () => <><rect x="8" y="14" width="84" height="72" rx="5" fill="#c65b4b" stroke="#8f3b32" strokeWidth="4" /><rect x="18" y="24" width="64" height="52" fill="none" stroke="#f0cf8a" strokeWidth="4" /><path d="M50 32L66 50 50 68 34 50z" fill="#f0cf8a" /><path d="M8 20l-5 0M8 35h-5M8 50h-5M8 65h-5M8 80h-5M92 20h5M92 35h5M92 50h5M92 65h5M92 80h5" stroke="#f0cf8a" strokeWidth="4" /></>,
  banc: () => <><rect x="6" y="30" width="88" height="42" rx="6" fill="#b98a55" stroke={trait} strokeWidth="4" /><path d="M10 44H90M10 58H90" stroke={bois2} strokeWidth="4" /></>,
  flaque: () => <><path d="M18 56q-10-18 12-24 10-16 30-6 22-4 26 16 8 20-12 26-14 14-32 6-20 4-24-18z" fill="#8cc9ea" stroke="#5f9fc4" strokeWidth="4" /><path d="M34 44q8-6 16-2M56 62q8 2 14-4" stroke="#fff" strokeWidth="5" fill="none" strokeLinecap="round" /></>,
}
export const Dessin = ({ m }: { m: Meuble }) => <svg viewBox="0 0 100 100" aria-hidden="true">{DESSINS[m]({ c: 1, relie: [false, false, false, false] })}</svg>

export const PlanSvg = memo(function PlanSvg({ plan }: { plan: Plan }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  const { n, zones, meubles } = plan
  const g = geo(plan)
  const sols = [...new Set(plan.pieces.map((_, z) => piece(plan, z).sol))]
  const cases = zones.flatMap((z, c) => (z >= 0 ? [{ c, z, x: (c % n) * 100, y: ((c / n) | 0) * 100 }] : []))
  const murs = (ext: boolean) => cases.map(({ c, x, y }) => g.murs[c].map((m, i) => {
    const v = [c - n, c + 1, c + n, c - 1][i], dehors = [y === 0, x === (n - 1) * 100, y === (n - 1) * 100, x === 0][i] || zones[v] < 0
    return m && dehors === ext ? ['M0 0h100', 'M100 0v100', 'M0 100h100', 'M0 0v100'][i].replace(/^M(\d+) (\d+)/, (_, a, b) => `M${x + +a} ${y + +b}`) : ''
  }).join('')).join('')
  return (
    <g>
      <defs>{sols.map((s) => <pattern key={s} id={`${id}${s}`} width="100" height="100" patternUnits="userSpaceOnUse"><rect width="100" height="100" fill={SOLS[s][0]} /><g stroke={SOLS[s][1]} strokeWidth="2.5" fill="none">{SOLS[s][2]}</g></pattern>)}</defs>
      <g>{cases.map(({ c, z, x, y }) => <g key={c}><rect x={x} y={y} width="100.5" height="100.5" fill={`url(#${id}${piece(plan, z).sol})`} /><rect x={x} y={y} width="100.5" height="100.5" fill={TEINTES[z % TEINTES.length]} opacity=".13" /></g>)}</g>
      <path d={cases.map(({ x, y }) => `M${x} ${y}h100v100h-100z`).join('')} fill="none" stroke="#2a1f3355" strokeWidth="3" />
      {cases.map(({ c, x, y }) => {
        const m = meubles[c]
        const meme = (d: number) => g.voisins[c].includes(d) && meubles[d] === m
        return m && <g key={c} transform={`translate(${x} ${y})`}>{DESSINS[m]({ c, relie: [meme(c - n), meme(c + 1), meme(c + n), meme(c - 1)] })}</g>
      })}
      <path d={murs(false)} stroke="#33243f" strokeWidth="11" strokeLinecap="round" fill="none" />
      <path d={murs(true)} stroke="#1c1226" strokeWidth="17" strokeLinecap="round" fill="none" />
    </g>
  )
})

/** Les noms des pièces, posés sur le mur du bas de chacune. */
export const Etiquettes = memo(function Etiquettes({ plan }: { plan: Plan }) {
  const { n, zones } = plan
  const taille = n * 2.9
  const mises: [number, number, number][] = []
  return (
    <g className="hc-etiquettes" fontSize={taille}>
      {plan.pieces.map((_, z) => {
        const nom = piece(plan, z).nom.toUpperCase()
        const l = nom.length * taille * 0.66 + 22
        // Le plus long segment de mur du bas, le plus bas possible, sans recouvrir une autre étiquette.
        const segs: { x: number; y: number; k: number }[] = []
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
          const bas = (i: number) => i < n && zones[y * n + i] === z && (y === n - 1 || zones[(y + 1) * n + i] !== z)
          if (!bas(x) || (x && bas(x - 1))) continue
          let k = 1
          while (bas(x + k)) k++
          segs.push({ x, y, k })
        }
        segs.sort((a, b) => Math.min(b.k, 4) - Math.min(a.k, 4) || b.y - a.y)
        const essais = segs.map((s) => ({ cx: Math.min(n * 100 - l / 2, Math.max(l / 2, (s.x + s.k / 2) * 100)), cy: (s.y + 1) * 100 - (s.y === n - 1 ? 8 : 2) }))
        const p = essais.find((s) => !mises.some(([X, Y, L]) => Math.abs(Y - s.cy) < taille * 1.6 && Math.abs(X - s.cx) < (L + l) / 2 + 6)) ?? essais[0]
        mises.push([p.cx, p.cy, l])
        return <g key={z} transform={`translate(${p.cx} ${p.cy})`}><rect x={-l / 2} y={-taille * 0.8} width={l} height={taille * 1.6} rx={taille * 0.45} fill="#fff9ec" stroke="#1c1226" strokeWidth="4" /><text textAnchor="middle" dy=".35em" textLength={l - 20} lengthAdjust="spacingAndGlyphs">{nom}</text></g>
      })}
    </g>
  )
})
