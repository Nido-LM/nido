import type { Enquete } from './indices'
import Atelier from './fabrique.worker?worker'

/** Fabrique une enquête à part, pour que l'écran ne se fige jamais. */
export const fabriquer = (graine: number, niveau: number) => new Promise<Enquete>((ok, non) => {
  const w = new Atelier()
  w.onmessage = (e: MessageEvent<Enquete>) => { ok(e.data); w.terminate() }
  w.onerror = () => { non(new Error('L’enquête n’a pas pu être préparée. Réessaie.')); w.terminate() }
  w.postMessage({ graine, niveau })
})
/** L'enquête du jour : la même pour tout le monde. De plus en plus dure du lundi au dimanche. */
export function duJour(d = new Date()): { id: string; graine: number; niveau: number } {
  const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  return { id: `jour:${date}`, graine: Number(date.replaceAll('-', '')) * 7 + 3, niveau: [4, 1, 1, 2, 2, 3, 3][d.getDay()] }
}
