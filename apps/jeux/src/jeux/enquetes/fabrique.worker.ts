import { nouvelleEnquete } from './generateur'

self.onmessage = (e: MessageEvent<{ graine: number; niveau: number }>) => self.postMessage(nouvelleEnquete(e.data.graine, e.data.niveau))
