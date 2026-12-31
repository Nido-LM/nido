import { useEffect, useRef } from 'react'
import { CASES, HAUTEUR, LARGEUR, LIBRE, px, py } from '../grille'
import type { Jeu } from '../jeu'

/** La carte en tout petit, sur grand écran : les chemins, les habitants, les créatures et toi. On peut cliquer pour ouvrir le plan. */
export function MiniCarte({ j }: { j: Jeu }) {
  const r = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const peindre = () => {
      const c = r.current, s = j.scene
      if (!c || !s || document.hidden) return
      const d = 2, L = 176, H = 88, x = c.getContext('2d')!; c.width = L * d; c.height = H * d
      const a = (L * d) / LARGEUR, b = (H * d) / HAUTEUR
      x.fillStyle = '#7da34a'; x.fillRect(0, 0, c.width, c.height)
      for (let k = 0; k < CASES; k++) { const libre = j.carte.sol[k] === LIBRE; if (libre && !j.carte.chemin[k]) continue; x.fillStyle = j.carte.eau[k] ? '#4f8fb8' : libre ? '#dcb878' : '#55763a'; const X = px(k) * a, Y = py(k) * b; x.beginPath(); x.moveTo(X, Y - 20 * b); x.lineTo(X + 40 * a, Y); x.lineTo(X, Y + 20 * b); x.lineTo(X - 40 * a, Y); x.fill() }
      const point = (X: number, Y: number, t: number, col: string) => { x.beginPath(); x.arc(X * a, Y * b, t, 0, 7); x.fillStyle = col; x.fill(); x.lineWidth = 2; x.strokeStyle = '#4a2a26'; x.stroke() }
      for (const e of s.etres.values()) if (e.cle !== 'moi') point(e.x, e.y, 5, e.modele.g === 'bete' && !e.nom ? '#e2503a' : e.marque ? '#ffcf4a' : '#fff0d0')
      if (s.but !== null) { x.strokeStyle = '#ffcf4a'; x.lineWidth = 4; x.beginPath(); x.arc(px(s.but) * a, py(s.but) * b, 10, 0, 7); x.stroke() }
      const m = s.etres.get('moi'); if (m) point(m.x, m.y, 7, '#ff9a2e')
    }
    peindre(); const i = setInterval(peindre, 400); return () => clearInterval(i)
  }, [j])
  return <figure className="am-mini"><canvas ref={r} aria-label="Plan du lieu" /><figcaption>{j.carte.nom}</figcaption></figure>
}
