/** Les dessins des boutons d'Ambrelune : gros traits, aplats, lisibles d'un coup d'œil. */
const T = { stroke: '#4a2a26', strokeWidth: 2.6, strokeLinejoin: 'round', strokeLinecap: 'round' } as const
const D = {
  sac: <><path d="M14 13c0-8 12-8 12 0" fill="none" {...T} /><path d="M9 14h22l3 19c0 3-28 3-28 0z" fill="#d9813f" {...T} /><path d="M8 22c8 5 16 5 24 0" fill="none" {...T} /><rect x="17" y="21" width="6" height="8" rx="2" fill="#ffd27a" {...T} /></>,
  sorts: <><path d="M21 4l4 11 11 4-11 4-4 12-4-12-11-4 11-4z" fill="#ffd257" {...T} /><path d="M33 27l1.500 4 4 1.500-4 1.500-1.500 4-1.500-4-4-1.500 4-1.500z" fill="#fff3cf" stroke="#4a2a26" strokeWidth="1.800" /></>,
  quetes: <><path d="M10 7h20v26c0 3-20 3-20 0z" fill="#fff0cc" {...T} /><path d="M7 7h26" {...T} strokeWidth="6" /><path d="M7 7h26" stroke="#e5a14d" strokeWidth="2.500" strokeLinecap="round" /><path d="M20 14v9" {...T} stroke="#d9452f" strokeWidth="4.500" /><circle cx="20" cy="29" r="2.400" fill="#d9452f" /></>,
  carte: <><path d="M5 10l10-4 10 4 10-4v24l-10 4-10-4-10 4z" fill="#8ccf6a" {...T} /><path d="M15 6v24M25 10v24" {...T} strokeWidth="2" /><path d="M20 13c5 0 6 6 0 12-6-6-5-12 0-12z" fill="#ff6a4a" {...T} strokeWidth="2.200" /></>,
  tactique: <><path d="M20 7l15 8-15 8-15-8z" fill="#9fd0ff" {...T} /><path d="M5 24l15 8 15-8" fill="none" {...T} strokeWidth="5.500" /><path d="M5 24l15 8 15-8" fill="none" stroke="#ffc84a" strokeWidth="2.500" strokeLinejoin="round" strokeLinecap="round" /></>,
  boussole: <><circle cx="20" cy="20" r="15" fill="#fff0cc" {...T} /><path d="M27 11l-4 12-10 6 4-12z" fill="#ff6a4a" {...T} strokeWidth="2" /><circle cx="20" cy="20" r="2" fill="#4a2a26" /></>,
  admin: <><path d="M8 30l-2-18 8 7 6-11 6 11 8-7-2 18z" fill="#ffc84a" {...T} /><path d="M9 34h22" {...T} strokeWidth="5" /></>,
  plein: <path d="M6 15V6h9M25 6h9v9M34 25v9h-9M15 34H6v-9" fill="none" stroke="#ffd27a" strokeWidth="4.500" strokeLinejoin="round" strokeLinecap="round" />,
  plus: <>{[10, 20, 30].map((x) => <circle key={x} cx={x} cy="20" r="4" fill="#ffd27a" {...T} />)}</>,
  perso: <><circle cx="20" cy="13" r="8" fill="#f6c9a0" {...T} /><path d="M6 35c0-16 28-16 28 0z" fill="#c8553d" {...T} /></>,
  metiers: <><path d="M12 35l13-20" {...T} strokeWidth="7" /><path d="M12 35l13-20" stroke="#c98d55" strokeWidth="3" strokeLinecap="round" /><path d="M14 9l8-5 13 9-5 8z" fill="#aeb6c6" {...T} /></>,
  betes: <><ellipse cx="20" cy="27" rx="9" ry="7.500" fill="#e8955a" {...T} />{[[8, 17], [15, 9], [25, 9], [32, 17]].map(([x, y]) => <ellipse key={x} cx={x} cy={y} rx="3.600" ry="4.800" fill="#e8955a" {...T} />)}</>,
  reglages: <><path d="M20 5v30M5 20h30M9.500 9.500l21 21M30.500 9.500l-21 21" {...T} strokeWidth="9" /><path d="M20 5v30M5 20h30M9.500 9.500l21 21M30.500 9.500l-21 21" stroke="#9fb0cc" strokeWidth="4.500" strokeLinecap="round" /><circle cx="20" cy="20" r="9" fill="#9fb0cc" {...T} /><circle cx="20" cy="20" r="3.600" fill="#4a2a26" /></>,
}
export type Dessin = keyof typeof D
export const Dessin = ({ d, t = 40 }: { d: Dessin; t?: number }) => <svg viewBox="0 0 40 40" width={t} height={t} aria-hidden="true">{D[d]}</svg>
