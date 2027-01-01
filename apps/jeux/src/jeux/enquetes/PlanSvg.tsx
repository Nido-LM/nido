import { memo, useId, type ReactNode } from 'react'
import { piece } from './indices'
import { geo, type Meuble, type Plan } from './plan'
import { PAR_THEME, type Sol } from './themes'

/** Le plan, dessiné par nos soins : sols vus de dessus, meubles légèrement de face. Une case = 100 unités. */
const SOLS: Record<Sol, [fond: string, trait: string, motif: ReactNode]> = {
  parquet: ['#e7c9a0', '#d3ae7f', <path key="m" d="M0 50H200M0 100H200M0 150H200M0 200H200M60 0V50M165 50V100M25 100V150M120 150V200" />],
  planches: ['#d5b794', '#bd9c76', <path key="m" d="M50 0V200M100 0V200M150 0V200M200 0V200M0 70H50M50 150H100M100 40H150M150 120H200" />],
  carrelage: ['#e6eef0', '#cfdde1', <><path key="m" d="M0 0H200V200H0zM100 0V200M0 100H200" /><path key="n" d="M100 86l14 14-14 14-14-14zM0 86l14 14-14 14M200 86l-14 14 14 14M86 0l14 14 14-14M86 200l14-14 14 14" fill="#cfdde1" stroke="none" /></>],
  pierre: ['#c6c3cd', '#afabb9', <path key="m" d="M0 60Q50 54 100 62T200 60M0 130Q60 138 110 128T200 130M70 0V58M150 62V130M40 60V132M95 130V200M170 130V200M125 0V62" />],
  herbe: ['#b5d79a', '#96c07c', <path key="m" d="M30 60q-2-14-8-18M30 60q0-16 6-22M140 40q-2-12-8-16M140 40q0-14 6-18M80 140q-2-14-8-18M80 140q0-16 6-22M170 160q-2-14-8-18M170 160q0-16 6-22M24 186q-1-10-6-14M24 186q1-10 6-14" />],
  sable: ['#f6e3b6', '#e5cd94', <path key="m" d="M20 40q20-14 40 0t40 0M110 100q20-14 40 0t40 0M10 150q20-14 40 0t40 0M120 180q14-10 28 0" />],
  neige: ['#eef5fb', '#d4e3ef', <path key="m" d="M40 34v20M31 39l18 10M49 39L31 49M150 84v20M141 89l18 10M159 89l-18 10M74 150v20M65 155l18 10M83 155l-18 10" />],
  moquette: ['#dbb3c0', '#cc9dae', <path key="m" d="M50 34l16 16-16 16-16-16zM150 34l16 16-16 16-16-16zM50 134l16 16-16 16-16-16zM150 134l16 16-16 16-16-16zM100 92l8 8-8 8-8-8zM0 92l8 8-8 8M200 92l-8 8 8 8" />],
  pave: ['#d9d1c7', '#c2b6a8', <path key="m" d="M8 8h54v34H8zM72 8h50v34H72zM132 8h60v34h-60zM8 58h34v34H8zM52 58h60v34H52zM122 58h70v34h-70zM8 108h64v34H8zM82 108h40v34H82zM132 108h60v34h-60zM8 158h44v34H8zM62 158h70v34H62zM142 158h50v34h-50z" />],
}
/** Teinte propre à chaque zone, pour distinguer deux sols voisins identiques. */
const TEINTES = ['#7a68ff', '#ff7a6b', '#21b8a6', '#ffb443', '#4b9bff', '#c06be0', '#79b558', '#ef6f9f']

const T = '#43303f' // contour des meubles
const Ombre = ({ x = 50, y = 84, rx = 34, ry = 9 }) => <ellipse cx={x} cy={y} rx={rx} ry={ry} fill="#2a1836" opacity=".22" />
type Cote = [haut: boolean, droite: boolean, bas: boolean, gauche: boolean]
type D = { c: number; relie: Cote }
/** Rectangle qui rejoint les cases voisines du même meuble. */
const cadre = ([h, d, b, g]: Cote, [mh, md, mb, mg]: number[], r: number) => {
  const x = g ? 0 : mg, y = h ? 0 : mh, X = d ? 100 : 100 - md, Y = b ? 100 : 100 - mb
  const [a, e, f, i] = [h || g ? 0 : r, h || d ? 0 : r, b || d ? 0 : r, b || g ? 0 : r]
  return `M${x + a} ${y}H${X - e}Q${X} ${y} ${X} ${y + e}V${Y - f}Q${X} ${Y} ${X - f} ${Y}H${x + i}Q${x} ${Y} ${x} ${Y - i}V${y + a}Q${x} ${y} ${x + a} ${y}Z`
}
const livres = (y: number, l: [number, number, number, string][]) => l.map(([x, w, h, f], k) => <rect key={k} x={x} y={y - h} width={w} height={h} rx="1.5" fill={f} />)
const DESSINS: Record<Meuble, (d: D) => ReactNode> = {
  table: ({ relie, c }) => {
    const [, d, b, g] = relie
    return <>
      <path d={cadre(relie, [16, 7, b ? 0 : 2, 7], 10)} fill="#2a1836" opacity=".2" />
      {!b && <>{!g && <rect x="13" y="70" width="10" height="22" rx="3" fill="#7d4a30" stroke={T} strokeWidth="3" />}{!d && <rect x="77" y="70" width="10" height="22" rx="3" fill="#7d4a30" stroke={T} strokeWidth="3" />}</>}
      <path d={cadre(relie, [12, 6, 16, 6], 12)} fill={T} />
      <path d={cadre(relie, [16, 10, 20, 10], 9)} fill="#9c6240" />
      <path d={cadre(relie, [16, 10, 30, 10], 9)} fill="#c98a5c" />
      {!relie[0] && <path d={`M${g ? 0 : 20} 24H${d ? 100 : 80}`} stroke="#e5b184" strokeWidth="4" strokeLinecap="round" />}
      {c % 3 === 0 ? <><ellipse cx="50" cy="46" rx="21" ry="15" fill="#fff" stroke="#d9c8bd" strokeWidth="3" /><ellipse cx="50" cy="46" rx="12" ry="8" fill="#f3e6da" /></>
        : c % 3 === 1 ? <><path d="M41 48q9 5 18 0l-3 14q-6 3-12 0z" fill="#6fb3c9" stroke={T} strokeWidth="2.5" /><circle cx="42" cy="40" r="8" fill="#f0708c" /><circle cx="57" cy="37" r="8" fill="#ffc857" /><circle cx="50" cy="31" r="7" fill="#fff" /><circle cx="50" cy="31" r="2.5" fill="#ffc857" /></>
          : <><path d="M30 38l24-5 6 20-24 6z" fill="#fffaf0" stroke="#d9c8bd" strokeWidth="2.5" /><path d="M36 43l14-3M38 49l14-3" stroke="#c9b6c9" strokeWidth="2.5" /><path d="M66 40q9-2 8 6t-9 5z" fill="#ee8f6a" /><rect x="60" y="38" width="9" height="15" rx="3" fill="#ee8f6a" /></>}
    </>
  },
  etagere: () => <><Ombre y={90} rx={40} ry={7} /><rect x="9" y="6" width="82" height="84" rx="6" fill="#8f5b3c" stroke={T} strokeWidth="4" /><rect x="16" y="14" width="68" height="19" fill="#573423" /><rect x="16" y="39" width="68" height="19" fill="#573423" /><rect x="16" y="64" width="68" height="19" fill="#573423" /><path d="M11 9.500H89" stroke="#b67d57" strokeWidth="4" strokeLinecap="round" />
    {livres(33, [[19, 7, 15, '#ee6b5f'], [27, 6, 13, '#ffc857'], [34, 8, 16, '#5fa8d3'], [55, 7, 14, '#7ec8a0'], [63, 6, 16, '#f7ead2'], [70, 9, 13, '#b58ad6']])}{livres(58, [[18, 9, 14, '#5fa8d3'], [28, 6, 16, '#f7ead2'], [47, 7, 15, '#ee6b5f'], [55, 7, 13, '#b58ad6'], [63, 7, 16, '#ffc857']])}{livres(83, [[22, 6, 13, '#7ec8a0'], [29, 8, 16, '#ee6b5f'], [38, 6, 14, '#ffc857'], [58, 20, 9, '#d9a679']])}</>,
  tonneau: () => <><Ombre y={86} rx={35} ry={9} /><path d="M24 22Q10 52 24 82Q50 94 76 82Q90 52 76 22Z" fill="#c58550" stroke={T} strokeWidth="4" /><path d="M38 28Q30 54 38 86M62 28Q70 54 62 86" stroke="#96592f" strokeWidth="3" fill="none" /><path d="M66 27Q78 52 68 84Q80 80 75 82Q88 52 75 24Z" fill="#96592f" opacity=".45" /><path d="M18 42Q50 54 82 42M18 66Q50 78 82 66" stroke="#6d6a80" strokeWidth="7" fill="none" /><path d="M22 41Q36 47 50 47M22 65Q36 71 50 71" stroke="#a5a3b8" strokeWidth="2.5" fill="none" /><ellipse cx="50" cy="22" rx="26" ry="10" fill="#e2ab76" stroke={T} strokeWidth="4" /><path d="M42 14v16M57 14v16" stroke="#b9794a" strokeWidth="2.5" /></>,
  caisse: () => <><Ombre y={88} rx={40} ry={8} /><path d="M12 30L22 13H78L88 30Z" fill="#efc48d" stroke={T} strokeWidth="4" strokeLinejoin="round" /><rect x="12" y="30" width="76" height="58" rx="3" fill="#d9a366" stroke={T} strokeWidth="4" /><path d="M20 80L80 38" stroke="#b47d45" strokeWidth="11" /><path d="M14 41H86M14 78H86" stroke="#c18c52" strokeWidth="9" /><path d="M31 15l-4 14M50 14v15M69 15l4 14" stroke="#cf9d62" strokeWidth="3" /><g fill="#6d4a2c"><circle cx="20" cy="41" r="2.5" /><circle cx="80" cy="41" r="2.5" /><circle cx="20" cy="78" r="2.5" /><circle cx="80" cy="78" r="2.5" /></g></>,
  rocher: ({ c }) => <g transform={c % 2 ? 'matrix(-1 0 0 1 100 0)' : undefined}><Ombre y={82} rx={42} ry={10} /><path d="M9 72Q12 46 30 32 44 18 62 24 82 32 90 60 94 82 74 85H24Q8 84 9 72Z" fill="#9d9bb0" stroke={T} strokeWidth="4" strokeLinejoin="round" /><path d="M30 34Q44 21 61 27 74 32 79 46 60 40 48 48 36 56 22 54 24 42 30 34Z" fill="#c9c8d8" /><path d="M48 50Q52 66 44 82M70 58Q74 66 72 74" stroke="#7e7c94" strokeWidth="4" fill="none" strokeLinecap="round" /><path d="M14 76q8-9 14 0t12 2q-4 6-16 6-9-1-10-8z" fill="#8cc46f" /></g>,
  arbre: () => <><Ombre y={88} rx={30} ry={8} /><rect x="43" y="66" width="14" height="24" rx="4" fill="#8d5a3b" stroke={T} strokeWidth="3.5" /><path d="M50 -10Q58 2 72 22 66 27 60 26 70 38 80 50 73 56 66 54 76 64 84 74 50 86 16 74 24 64 34 54 27 56 20 50 30 38 40 26 34 27 28 22 42 2 50 -10Z" fill="#4fae72" stroke="#2f6a4a" strokeWidth="4" strokeLinejoin="round" /><path d="M50 -4Q42 6 34 20 42 22 47 18M38 28Q32 38 26 48 36 50 43 44M32 57Q26 64 22 71 34 76 44 72" fill="none" stroke="#8bd69b" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /></>,
  buisson: () => <><Ombre y={84} rx={41} ry={10} /><path d="M12 72Q2 58 15 50 12 34 29 33 35 16 51 21 68 15 73 32 90 33 87 50 98 60 87 72 80 86 66 81 50 90 35 81 19 85 12 72Z" fill="#57a861" stroke="#2f6a4a" strokeWidth="4" /><g fill="none" stroke="#8bd08a" strokeWidth="5" strokeLinecap="round"><path d="M23 50q3-9 13-8M46 34q6-7 14-3M64 48q8-5 14 2M36 64q7-7 15-1M62 68q7-6 14-1" /></g><g fill="#ff8fa8"><circle cx="32" cy="55" r="5" /><circle cx="57" cy="45" r="5" /><circle cx="73" cy="60" r="5" /><circle cx="49" cy="72" r="4.5" /></g></>,
  fauteuil: () => <><Ombre y={88} rx={38} ry={8} /><path d="M22 52V26Q22 9 50 9T78 26V52Z" fill="#4f97a3" stroke={T} strokeWidth="4" /><path d="M31 48V29Q31 17 50 17T69 29V48Z" fill="#6fb9c1" /><circle cx="50" cy="32" r="2.5" fill="#3c7c88" /><rect x="26" y="46" width="48" height="26" rx="8" fill="#97d6d6" stroke={T} strokeWidth="4" /><path d="M26 66H74V86H26Z" fill="#4f97a3" stroke={T} strokeWidth="4" strokeLinejoin="round" /><rect x="10" y="42" width="19" height="46" rx="9" fill="#5fa8b3" stroke={T} strokeWidth="4" /><rect x="71" y="42" width="19" height="46" rx="9" fill="#5fa8b3" stroke={T} strokeWidth="4" /><path d="M16 50v26M77 50v26" stroke="#9adbdc" strokeWidth="3" strokeLinecap="round" /></>,
  tapis: () => <><path d="M14 11v78M20 11v78M80 11v78M86 11v78" stroke="none" /><g stroke="#fff4d6" strokeWidth="4" strokeLinecap="round"><path d="M18 9v-3M30 9v-3M42 9v-3M54 9v-3M66 9v-3M78 9v-3M18 91v4M30 91v4M42 91v4M54 91v4M66 91v4M78 91v4" /></g><rect x="9" y="9" width="82" height="82" rx="6" fill="#e0725c" stroke="#a5483a" strokeWidth="3.5" /><rect x="17" y="17" width="66" height="66" rx="4" fill="#fbe3b0" /><rect x="22" y="22" width="56" height="56" rx="3" fill="#e88a6c" /><path d="M50 27L73 50 50 73 27 50Z" fill="#fbe3b0" /><path d="M50 37L63 50 50 63 37 50Z" fill="#6aa7a8" /><g fill="#fbe3b0"><circle cx="30" cy="30" r="3.5" /><circle cx="70" cy="30" r="3.5" /><circle cx="30" cy="70" r="3.5" /><circle cx="70" cy="70" r="3.5" /></g></>,
  lit: ({ relie: [h, d, b, g] }) => {
    // Tête en haut ou à gauche ; le pied prolonge la couette dans l'autre case.
    const couette = '#8d9bf0', revers = '#c5cdff', bois = '#a96f48'
    if (d) return <><path d="M12 92H100V96H16Z" fill="#2a1836" opacity=".2" /><rect x="5" y="8" width="13" height="84" rx="6" fill={bois} stroke={T} strokeWidth="4" /><path d="M100 14H16V88H100" fill="#fffaf0" stroke={T} strokeWidth="4" /><rect x="23" y="23" width="30" height="56" rx="11" fill="#fff" stroke="#d8cfe2" strokeWidth="3" /><path d="M63 16H100V86H63Z" fill={couette} /><path d="M61 16H75V86H61Z" fill={revers} /></>
    if (g) return <><path d="M0 92H88V96H0Z" fill="#2a1836" opacity=".2" /><path d="M0 14H88V88H0" fill={couette} stroke={T} strokeWidth="4" /><path d="M0 72H86V86H0Z" fill="#6f7dd6" /><path d="M14 34l8 8-8 8-8-8zM44 34l8 8-8 8-8-8zM72 34l8 8-8 8-8-8z" fill={revers} /><rect x="83" y="10" width="11" height="82" rx="5" fill={bois} stroke={T} strokeWidth="4" /></>
    if (h) return <><Ombre y={91} rx={42} ry={7} /><path d="M12 0V82H88V0" fill={couette} stroke={T} strokeWidth="4" /><path d="M30 20l8 8-8 8-8-8zM70 20l8 8-8 8-8-8zM50 44l8 8-8 8-8-8z" fill={revers} /><rect x="8" y="76" width="84" height="15" rx="5" fill={bois} stroke={T} strokeWidth="4" /></>
    return <>{!b && <Ombre y={91} rx={42} ry={7} />}<rect x="8" y="4" width="84" height="17" rx="7" fill={bois} stroke={T} strokeWidth="4" /><path d={b ? 'M12 100V18H88V100' : 'M12 90V18H88V90Z'} fill="#fffaf0" stroke={T} strokeWidth="4" /><rect x="21" y="25" width="58" height="30" rx="11" fill="#fff" stroke="#d8cfe2" strokeWidth="3" /><path d={`M14 64H86V${b ? 100 : 88}H14Z`} fill={couette} /><path d="M14 62H86V76H14Z" fill={revers} /></>
  },
}
/** Un meuble seul, pour la page des règles. Le lit y montre ses deux cases. */
export const Dessin = ({ m }: { m: Meuble }) => m === 'lit' ? <svg viewBox="-4 -12 208 112" aria-hidden="true">{DESSINS.lit({ c: 0, relie: [false, true, false, false] })}<g transform="translate(100)">{DESSINS.lit({ c: 1, relie: [false, false, false, true] })}</g></svg> : <svg viewBox="-4 -12 108 112" aria-hidden="true">{DESSINS[m]({ c: 1, relie: [false, false, false, false] })}</svg>

export const PlanSvg = memo(function PlanSvg({ plan }: { plan: Plan }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  const { n, zones, meubles } = plan
  const g = geo(plan)
  const sols = [...new Set(plan.pieces.map((_, z) => piece(plan, z).sol))]
  const cases = zones.flatMap((z, c) => (z >= 0 ? [{ c, z, x: (c % n) * 100, y: ((c / n) | 0) * 100 }] : []))
  const murs = (dehors: boolean | null, seulement?: number) => cases.map(({ c, x, y }) => g.murs[c].map((m, i) => {
    const v = [c - n, c + 1, c + n, c - 1][i]
    const ext = [y === 0, x === (n - 1) * 100, y === (n - 1) * 100, x === 0][i] || zones[v] < 0
    if (!m || (dehors !== null && dehors !== ext) || (seulement !== undefined && seulement !== i)) return ''
    return [`M${x} ${y}h100`, `M${x + 100} ${y}v100`, `M${x} ${y + 100}h100`, `M${x} ${y}v100`][i]
  }).join('')).join('')
  const forme = cases.map(({ x, y }) => `M${x} ${y}h100v100h-100z`).join('')
  return (
    <g>
      <defs>
        {sols.map((s) => <pattern key={s} id={`${id}${s}`} width="200" height="200" patternUnits="userSpaceOnUse"><rect width="200" height="200" fill={SOLS[s][0]} /><g stroke={SOLS[s][1]} strokeWidth="3" fill="none" strokeLinecap="round">{SOLS[s][2]}</g></pattern>)}
        <clipPath id={`${id}f`}><path d={forme} /></clipPath>
      </defs>
      {plan.pieces.map((_, z) => {
        const d = cases.filter((k) => k.z === z).map(({ x, y }) => `M${x} ${y}h100.500v100.500h-100.500z`).join('')
        return <g key={z}><path d={d} fill={`url(#${id}${piece(plan, z).sol})`} /><path d={d} fill={TEINTES[z % TEINTES.length]} opacity=".12" /></g>
      })}
      <path d={forme} fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="5" /><path d={forme} fill="none" stroke="#5b4666" strokeOpacity=".42" strokeWidth="2.2" />
      {/* Ombre portée des murs sur le sol */}
      <g clipPath={`url(#${id}f)`} fill="none" stroke="#2a1836"><path d={murs(null, 0)} strokeWidth="44" strokeOpacity=".13" /><path d={murs(null, 3)} strokeWidth="30" strokeOpacity=".1" /></g>
      {cases.map(({ c, x, y }) => {
        const m = meubles[c]
        const meme = (d: number) => g.voisins[c].includes(d) && meubles[d] === m
        return m && <g key={c} transform={`translate(${x} ${y})`}>{DESSINS[m]({ c, relie: [meme(c - n), meme(c + 1), meme(c + n), meme(c - 1)] })}</g>
      })}
      <g fill="none" strokeLinecap="round">
        <path d={murs(false)} stroke="#33223f" strokeWidth="15" /><path d={murs(false)} stroke="#6b5480" strokeWidth="6" />
        <path d={murs(true)} stroke="#1f1329" strokeWidth="22" /><path d={murs(true)} stroke="#57436a" strokeWidth="9" />
      </g>
      {plan.portes.map(([c, d]) => {
        const vert = d === c + 1
        return (
          <g key={`${c}-${d}`} transform={`translate(${(c % n) * 100 + (vert ? 100 : 50)} ${((c / n) | 0) * 100 + (vert ? 50 : 100)})${vert ? ' rotate(90)' : ''}`}>
            <rect x="-34" y="-13" width="68" height="26" rx="4" fill="#33223f" /><rect x="-27" y="-9" width="54" height="18" rx="3" fill="#ffcf78" /><path d="M-27 0H27" stroke="#d59a3e" strokeWidth="3" /><circle cx="18" cy="-4.5" r="2.8" fill="#8a5a1e" />
          </g>
        )
      })}
    </g>
  )
})

/** Les noms des zones, posés en bas de chacune (sans déborder sur la case du dessous, pour ne pas cacher les lettres), à l'écart des portes. */
export const Etiquettes = memo(function Etiquettes({ plan }: { plan: Plan }) {
  const { n, zones } = plan
  const taille = n * 2.9, H = taille * 1.55
  type B = { x: number; y: number; l: number; h: number }
  const pris: B[] = plan.portes.map(([c, d]) => (d === c + 1 ? { x: (c % n) * 100 + 100, y: ((c / n) | 0) * 100 + 50, l: 26, h: 68 } : { x: (c % n) * 100 + 50, y: ((c / n) | 0) * 100 + 100, l: 68, h: 26 }))
  const gene = (a: B) => pris.reduce((t, b) => t + Math.max(0, (a.l + b.l) / 2 + 5 - Math.abs(a.x - b.x)) * Math.max(0, (a.h + b.h) / 2 + 3 - Math.abs(a.y - b.y)), 0)
  return (
    <g className="hc-etiquettes" fontSize={taille}>
      {plan.pieces.map((_, z) => {
        const nom = piece(plan, z).nom.toUpperCase()
        const l = nom.length * taille * 0.66 + 24
        const essais: (B & { note: number })[] = []
        zones.forEach((v, c) => {
          const X = c % n, Y = (c / n) | 0
          if (v !== z || (Y < n - 1 && zones[c + n] === z)) return
          for (const dx of [0, 25, 50, 75, 100]) {
            const b = { x: Math.min(n * 100 - l / 2, Math.max(l / 2, X * 100 + dx)), y: (Y + 1) * 100 - H / 2 + (Y === n - 1 ? 4 : 8), l, h: H }
            // Les cases du mur du bas recouvertes par l'étiquette devraient être celles de la zone.
            const hors = [b.x - l / 2 + 6, b.x, b.x + l / 2 - 6].filter((x) => { const k = Y * n + Math.floor(x / 100); return zones[k] !== z }).length
            essais.push({ ...b, note: gene(b) + hors * 260 + (n - 1 - Y) * 12 })
          }
        })
        const p = essais.reduce((a, b) => (b.note < a.note ? b : a))
        pris.push(p)
        return <g key={z} transform={`translate(${p.x} ${p.y})`}><rect x={-l / 2} y={-H / 2} width={l} height={H} rx={H / 2} fill="#fffaf0" stroke="#33223f" strokeWidth="4" /><text textAnchor="middle" dy=".36em" textLength={l - 24} lengthAdjust="spacingAndGlyphs">{nom}</text></g>
      })}
    </g>
  )
})

/** Vignette d'un dossier : la forme des zones et leurs couleurs, sans les meubles. */
export const MiniPlan = memo(function MiniPlan({ plan: { n, zones, theme, pieces } }: { plan: Plan }) {
  const mur = zones.map((z, c) => `${c % n < n - 1 && zones[c + 1] !== z ? `M${(c % n) + 1} ${(c / n) | 0}v1` : ''}${c + n < n * n && zones[c + n] !== z ? `M${c % n} ${((c / n) | 0) + 1}h1` : ''}`).join('')
  return (
    <svg className="hc-mini" viewBox={`${-n * 0.03} ${-n * 0.03} ${n * 1.06} ${n * 1.06}`} aria-hidden="true">
      {pieces.map((p, z) => { const d = zones.map((v, c) => (v === z ? `M${c % n} ${(c / n) | 0}h1.02v1.02h-1.02z` : '')).join(''); return <g key={z}><path d={d} fill={SOLS[PAR_THEME[theme].pieces[p].sol][0]} /><path d={d} fill={TEINTES[z % TEINTES.length]} opacity=".3" /></g> })}
      <path d={`${mur}M0 0h${n}v${n}h${-n}z`} fill="none" stroke="#33223f" strokeWidth={n * 0.035} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
})
