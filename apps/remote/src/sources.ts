/**
 * Aller droit à une source de la télé. Les Samsung depuis 2021 ignorent les touches « HDMI 1 », « HDMI 2 »… : on ouvre donc leur menu
 * Source et on y marche avec les flèches. Le menu s'ouvre sur la source du moment : on va d'abord se caler dans le coin en haut à
 * gauche, d'où le chemin est toujours le même. Ce chemin, la personne le montre une fois.
 */
import { type EtatTele, TOUCHES as T } from './box'

export const SENS: Record<number, string> = { [T.haut]: 'h', [T.bas]: 'b', [T.gauche]: 'g', [T.droite]: 'd' }
const TOUCHE: Record<string, number> = { h: T.haut, b: T.bas, g: T.gauche, d: T.droite }

export type Manette = {
  /** Une touche de la télécommande de la box, traduite pour la télé. */
  appuyer: (code: number) => void
  etat: () => EtatTele | undefined
  /** Redemande à la box l'état de la télé. */
  regarder: () => void
  /** Échoue si la télécommande a été fermée entre-temps. */
  dormir: (ms: number) => Promise<void>
}

async function allumer(m: Manette) {
  if (m.etat() === 'ALLUMEE') return
  // La même touche allume et éteint : on vérifie avant d'appuyer.
  m.regarder()
  await m.dormir(2500)
  if (m.etat() === 'ALLUMEE') return
  m.appuyer(T.marche)
  for (let i = 0; m.etat() !== 'ALLUMEE'; i++) {
    if (i === 60) throw new Error('La télé ne s’allume pas.')
    await m.dormir(500)
  }
  await m.dormir(5000)
}

/** Ouvre le menu Source et se cale en haut à gauche. */
export async function ouvrirMenu(m: Manette) {
  await allumer(m)
  m.appuyer(T.source)
  await m.dormir(2000)
  await marcher(m, 'hhhhgggggg')
}
async function marcher(m: Manette, chemin: string) {
  for (const c of chemin) { m.appuyer(TOUCHE[c]); await m.dormir(220) }
  await m.dormir(300)
}
export async function allerA(m: Manette, chemin: string) {
  await ouvrirMenu(m)
  await marcher(m, chemin)
  m.appuyer(T.ok)
}
