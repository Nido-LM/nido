import type { Heros } from './heros'
import { HABITANTS } from './quetes'
import type { ClasseId } from './sorts'

/** À quoi ressemble quelqu'un. Aucune dépendance au rendu : le jeu ne parle au dessin qu'avec ces fiches. */
export const PEAUX = ['#f6d2b4', '#eab088', '#cf8f62', '#a0653f', '#70432f']
export const CHEVEUX = ['#3a2c3c', '#74452c', '#b4572a', '#e2b24c', '#8a3f1e', '#e6dcd2', '#3f7486', '#80529a']
/** Tenues : trois jeux de couleurs par classe (étoffe, clair, cuir). */
export const TENUES: Record<ClasseId, [string, string, string][]> = {
  cabosseur: [['#c8402f', '#efdcb4', '#7d4a2e'], ['#2f6f86', '#f0dfb8', '#5a4038'], ['#6f8f3a', '#f3e6c0', '#7a4a2c']],
  plumette: [['#2f8a6c', '#f3e2b0', '#8a5434'], ['#c26a30', '#fbe8c0', '#5c4236'], ['#5a68b0', '#f5dce4', '#5a4250']],
  sevine: [['#6d4fa4', '#a4cf62', '#5c3f58'], ['#c05a84', '#f3dc92', '#5b3246'], ['#2f858c', '#e9c7e0', '#3a5058']],
  tintemps: [['#2f4c80', '#e0934a', '#3a3450'], ['#7c3a50', '#ecb858', '#46303a'], ['#3f7458', '#e6d2a0', '#33463f']],
}
export type Allure = {
  classe?: ClasseId; corps: 0 | 1; peau: string; cheveux: string; coiffe: number
  c: [string, string, string]; chapeau?: string; cape?: string; arme?: string; age?: 'enfant' | 'ancien'
}
export type Modele = { g: 'perso'; a: Allure } | { g: 'bete'; id: string }
export type LookMonde = Heros['look'] & { porte?: Record<string, string | undefined> }

export const allure = (classe: ClasseId, l: LookMonde): Allure => ({ classe, corps: l.corps, peau: PEAUX[l.peau] ?? PEAUX[0], cheveux: CHEVEUX[l.cheveux] ?? CHEVEUX[0], coiffe: l.coiffe, c: TENUES[classe][l.tenue] ?? TENUES[classe][0], chapeau: l.porte?.chapeau, cape: l.porte?.cape, arme: l.porte?.arme })
export const allurePnj = (id: string): Allure => {
  const l = HABITANTS[id].look
  return { corps: l.corps, peau: PEAUX[l.peau], cheveux: CHEVEUX[l.cheveux], coiffe: l.coiffe, c: [l.c1, l.c2, '#6a4634'], chapeau: l.chapeau, age: id === 'pistache' ? 'enfant' : ['loupiote', 'tilleul'].includes(id) ? 'ancien' : undefined }
}
/** Hauteur d'une créature, en pixels de la carte : pour les étiquettes et le toucher. */
export const HAUT: Record<string, number> = { mannequin: 96, toupin: 66, pollinette: 88, epilou: 72, radichef: 92, radinette: 72, gobulle: 66, nenuflan: 58, lumiole: 104, souchard: 122, cailloutin: 80, ventrillon: 94, taupinot: 78, avalelune: 124, bourgeon: 76 }
