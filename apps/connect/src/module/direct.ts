/**
 * Commandes en direct pendant que le doigt bouge : une seule en route à la fois, et toujours la dernière voulue.
 * LIFX accepte 120 demandes par minute et le relais 90 : vif au début, plus calme si le geste dure.
 */
const VITE = 350, CALME = 1100, ELAN = 40

export function direct<T>(envoyer: (v: T) => Promise<boolean>, maintenant = Date.now, attendre = (ms: number) => new Promise<void>((f) => setTimeout(f, ms))) {
  let voulu: { v: T } | null = null
  let enCours = false
  let envois: number[] = []
  return async (v: T): Promise<void> => {
    voulu = { v }
    if (enCours) return
    enCours = true
    while (voulu) {
      const { v } = voulu as { v: T }
      voulu = null
      const debut = maintenant()
      envois = [...envois.filter((t) => debut - t < 60_000), debut]
      // Refusé : on n'insiste pas avec ce qui s'est accumulé pendant ce temps.
      if (!(await envoyer(v))) voulu = null
      await attendre(Math.max(0, (envois.length < ELAN ? VITE : CALME) - (maintenant() - debut)))
    }
    enCours = false
  }
}

export type Teinte = { teinte: number; saturation: number }
/** Point touché dans la roue (en rayons depuis le centre) → couleur. Hors du cercle, on reste au bord. */
export function teinteAu(x: number, y: number): Teinte {
  return { teinte: Math.round((Math.atan2(y, x) * 180) / Math.PI + 360) % 360, saturation: Math.round(Math.min(1, Math.hypot(x, y)) * 100) / 100 }
}
/** L'inverse : où poser le curseur, en % de la roue. */
export function placeDe({ teinte, saturation }: Teinte): { left: string; top: string } {
  const a = (teinte * Math.PI) / 180
  return { left: `${50 + Math.cos(a) * saturation * 50}%`, top: `${50 + Math.sin(a) * saturation * 50}%` }
}
export const cssTeinte = ({ teinte, saturation }: Teinte) => `hsl(${teinte} 100% ${100 - saturation * 50}%)`
