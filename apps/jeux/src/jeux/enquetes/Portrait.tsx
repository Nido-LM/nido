import { memo } from 'react'
import { PAR_NOM, type Personne } from './gens'

/** Un visage dessiné par nos soins, à partir de la fiche du personnage. Repère : 64 × 64. */
export const Visage = memo(function Visage({ nom, sombre }: { nom: string; sombre?: boolean }) {
  const p = PAR_NOM[nom]
  if (!p) return null
  const a = (x: NonNullable<Personne['plus']>[number]) => p.plus?.includes(x)
  const h = p.cheveux
  const couvre = a('chapeau') || a('casquette') || a('beret')
  return (
    <g opacity={sombre ? 0.55 : 1}>
      {/* cheveux derrière */}
      {p.coiffe === 'long' && <path d="M15 27c0-14 8-20 17-20s17 6 17 20v19c-4 3-7 3-10 1H25c-3 2-6 2-10-1z" fill={h} />}
      {p.coiffe === 'carre' && <path d="M15 28c0-15 8-21 17-21s17 6 17 21v9c0 3-5 4-8 3H23c-3 1-8 0-8-3z" fill={h} />}
      {p.coiffe === 'afro' && <circle cx="32" cy="24" r="20" fill={h} />}
      {p.coiffe === 'chignon' && <><circle cx="32" cy="7.5" r="6.5" fill={h} /><path d="M17 27c0-13 7-18 15-18s15 5 15 18z" fill={h} /></>}
      {p.coiffe === 'tresses' && <><path d="M17 27c0-13 7-18 15-18s15 5 15 18z" fill={h} />{[14.5, 49.5].map((x) => <g key={x} fill={h}><circle cx={x} cy="33" r="4" /><circle cx={x} cy="39.5" r="3.6" /><circle cx={x} cy="45.5" r="3" /></g>)}</>}
      {p.coiffe === 'couettes' && <><circle cx="12.5" cy="22" r="7" fill={h} /><circle cx="51.5" cy="22" r="7" fill={h} /></>}
      {/* buste */}
      <path d="M8 64c0-12 10-17 24-17s24 5 24 17z" fill={p.habit} />
      <path d="M26 40h12v8c0 4-12 4-12 0z" fill={p.peau} /><path d="M26 42c3 4 9 4 12 0v3c-3 4-9 4-12 0z" fill="#0002" />
      {a('foulard') && <path d="M22 47c6 5 14 5 20 0l2 5c-7 5-17 5-24 0z" fill="#f2e3b3" stroke="#0002" />}
      {a('noeud') && <path d="M32 53l-7-4v8zM32 53l7-4v8z" fill="#d9a13b" stroke="#0003" strokeWidth=".6" />}
      {!a('foulard') && !a('noeud') && <path d="M25 47.500l7 7 7-7" fill="none" stroke="#fff8" strokeWidth="2.2" strokeLinejoin="round" />}
      {/* tête */}
      <circle cx="19" cy="30" r="3.2" fill={p.peau} /><circle cx="45" cy="30" r="3.2" fill={p.peau} />
      <path d="M19 26c0-9 5-14 13-14s13 5 13 14c0 11-5 18-13 18s-13-7-13-18z" fill={p.peau} />
      {a('boucles') && <><circle cx="18.5" cy="35" r="1.7" fill="#e9b949" /><circle cx="45.5" cy="35" r="1.7" fill="#e9b949" /></>}
      {a('barbe') && <path d="M19 28c1 5 4 5 7 4.5 4-2 8-2 12 0 3 .5 6 .5 7-4.5 0 11-5 17.5-13 17.500S19 39 19 28z" fill={h} />}
      {/* cheveux devant */}
      {!couvre && p.coiffe === 'court' && <path d="M18.5 27c-1-11 5-17 13.5-17s14.5 6 13.5 17c-2-3-2-6-4-8-6 1.5-13 1.5-19 0-2 2-2 5-4 8z" fill={h} />}
      {!couvre && p.coiffe === 'raie' && <path d="M18.5 27c-2-12 5-18 14-18s15 7 13 18c-1-4-3-7-6-9-7 1-11-.5-14-3-1 5-4 7-7 12z" fill={h} />}
      {!couvre && p.coiffe === 'boucles' && <g fill={h}>{[[20, 21, 5], [25, 14, 6], [33, 11.5, 6], [40, 15, 6], [44.5, 22, 5], [18, 28, 3.5], [46.5, 28, 3.5]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} />)}</g>}
      {!couvre && p.coiffe === 'crete' && <path d="M25 17c0-9 3-13 9-14 4 3 5 8 5 14-4-2-10-2-14 0z" fill={h} />}
      {!couvre && p.coiffe === 'chauve' && <g fill={h}><path d="M18.5 30c-2-5-1-9 1.5-11 0 4 0 7-1.5 11z" /><path d="M45.5 30c2-5 1-9-1.5-11 0 4 0 7 1.5 11z" /></g>}
      {!couvre && ['long', 'carre', 'chignon', 'tresses', 'couettes', 'afro'].includes(p.coiffe) && <path d="M18.5 27C17 16 23 10 32 10s15 6 13.5 17c-2-5-5-8-9-9.500C32 21 24 21 18.5 27z" fill={h} />}
      {couvre && !['chauve'].includes(p.coiffe) && <g fill={h}><path d="M18 31c-1.5-6-1-10 2-12h2c-2 4-2 8-4 12z" /><path d="M46 31c1.5-6 1-10-2-12h-2c2 4 2 8 4 12z" /></g>}
      {a('chapeau') && <><path d="M20 18c0-10 4-14 12-14s12 4 12 14z" fill="#3b3142" /><path d="M20 14.500h24v3.500H20z" fill="#b5485d" /><ellipse cx="32" cy="18.5" rx="20" ry="3.6" fill="#3b3142" /></>}
      {a('casquette') && <><path d="M18 20c0-9 6-13 14-13s14 4 14 13z" fill={p.habit} /><path d="M30 18.500c8-1 17 0 21 4-6 1.5-14 1-21-.5z" fill={p.habit} /><path d="M18 20c0-9 6-13 14-13s14 4 14 13z" fill="#0002" /></>}
      {a('beret') && <><ellipse cx="30" cy="13.5" rx="17" ry="7.5" fill="#b5485d" transform="rotate(-8 30 13.5)" /><path d="M30 6l1-3.5" stroke="#b5485d" strokeWidth="2" strokeLinecap="round" /></>}
      {/* traits */}
      <g fill="#2a2030"><circle cx="26.7" cy="28.5" r="1.7" /><circle cx="37.3" cy="28.5" r="1.7" /></g>
      <g stroke={h === '#efeae2' ? '#b9b2a6' : h} strokeWidth="1.7" strokeLinecap="round" fill="none"><path d="M23.5 24.200c2-1.4 4-1.4 5.5-.6" /><path d="M40.5 24.200c-2-1.4-4-1.4-5.5-.6" /></g>
      {p.g === 'f' && <g stroke="#2a2030" strokeWidth="1" strokeLinecap="round"><path d="M24.8 27.600l-1.8-1M39.2 27.600l1.8-1" /></g>}
      <path d="M32 29.500c1.5 2.5 1.5 4-.8 4.2" stroke="#0004" strokeWidth="1.3" fill="none" strokeLinecap="round" />
      <path d="M28 37.800c2.5 1.7 5.5 1.7 8 0" stroke={p.g === 'f' ? '#a83a4c' : '#5a2a2a'} strokeWidth={p.g === 'f' ? 2 : 1.5} fill="none" strokeLinecap="round" />
      {a('moustache') && <path d="M32 35c-3-1.5-7-.5-8.5 2 3 1 6 .8 8.5-.6 2.5 1.4 5.5 1.6 8.5.6-1.5-2.5-5.5-3.5-8.5-2z" fill={h} />}
      {a('lunettes') && <g fill="#fff3" stroke="#3b3142" strokeWidth="1.3"><circle cx="26.5" cy="28.5" r="4.6" /><circle cx="37.5" cy="28.5" r="4.6" /><path d="M31.1 28.500h1.800M21.9 28l-3-1M42.1 28l3-1" /></g>}
    </g>
  )
})
export const Portrait = ({ nom, sombre }: { nom: string; sombre?: boolean }) => <svg className="hc-visage" viewBox="0 0 64 64" aria-hidden="true"><Visage nom={nom} sombre={sombre} /></svg>
