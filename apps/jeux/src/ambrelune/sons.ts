import { bruiter, type Note } from '../noyau/sons'
/** Les bruits d'Ambrelune, fabriqués sur place comme tous ceux de Nido Jeux. */
const S: Record<string, Note[]> = {
  pas: [[150, 0, 0.04, 0.035, 'sine', 100]],
  frappe: [[190, 0, 0.13, 0.22, 'triangle', 60], [90, 0.01, 0.16, 0.2, 'sine', 45], [900, 0, 0.03, 0.05, 'square', 300]],
  tir: [[900, 0, 0.09, 0.08, 'triangle', 240], [220, 0.02, 0.1, 0.08, 'sine', 120]],
  magie: [[520, 0, 0.2, 0.08, 'sine', 1040], [780, 0.05, 0.24, 0.06, 'triangle', 1560]],
  impact: [[240, 0, 0.12, 0.16, 'triangle', 80], [120, 0, 0.14, 0.14, 'sine', 50]],
  critique: [[160, 0, 0.22, 0.24, 'triangle', 45], [1200, 0, 0.2, 0.08, 'triangle', 600], [1600, 0.05, 0.25, 0.06, 'sine', 800]],
  soin: [[659, 0, 0.18, 0.09], [880, 0.08, 0.2, 0.09], [1319, 0.16, 0.34, 0.08]],
  bouclier: [[330, 0, 0.2, 0.1, 'triangle', 495], [990, 0.05, 0.3, 0.05]],
  mort: [[392, 0, 0.12, 0.12, 'triangle', 262], [262, 0.1, 0.24, 0.12, 'triangle', 98]],
  tour: [[784, 0, 0.09, 0.1, 'triangle'], [1175, 0.08, 0.18, 0.1, 'triangle']],
  niveau: [[523, 0, 0.14, 0.14, 'triangle'], [784, 0.12, 0.14, 0.14, 'triangle'], [1047, 0.24, 0.14, 0.14, 'triangle'], [1319, 0.36, 0.6, 0.16, 'triangle'], [659, 0.36, 0.6, 0.09]],
  butin: [[1047, 0, 0.07, 0.1, 'triangle'], [1319, 0.06, 0.07, 0.1, 'triangle'], [1568, 0.12, 0.2, 0.1, 'triangle']],
  piece: [[1568, 0, 0.06, 0.09, 'triangle'], [2093, 0.05, 0.18, 0.08, 'triangle']],
  combat: [[196, 0, 0.16, 0.16, 'triangle'], [196, 0.18, 0.1, 0.14, 'triangle'], [294, 0.3, 0.4, 0.16, 'triangle']],
  victoire: [[523, 0, 0.14, 0.14, 'triangle'], [659, 0.14, 0.14, 0.14, 'triangle'], [784, 0.28, 0.14, 0.14, 'triangle'], [1047, 0.42, 0.55, 0.16, 'triangle'], [784, 0.42, 0.55, 0.09], [392, 0.42, 0.55, 0.09]],
  defaite: [[392, 0, 0.24, 0.12, 'triangle'], [349, 0.22, 0.24, 0.12, 'triangle'], [294, 0.44, 0.6, 0.12, 'triangle', 262]],
  quete: [[587, 0, 0.12, 0.11, 'triangle'], [740, 0.1, 0.12, 0.11, 'triangle'], [880, 0.2, 0.34, 0.12, 'triangle']],
  recolte: [[420, 0, 0.06, 0.1, 'triangle', 200], [420, 0.24, 0.06, 0.1, 'triangle', 200]],
  equiper: [[500, 0, 0.05, 0.09, 'triangle'], [750, 0.05, 0.1, 0.09, 'triangle']],
  refus: [[196, 0, 0.12, 0.1, 'triangle', 165]],
}
export const son = (id: string) => { if (S[id]) bruiter(S[id]) }
