import type { Enquete } from './indices'
import liste from './dossiers.json'
import type { Recit } from './recit'

/** Les trente dossiers (`b1` à `b30`, règles version 2), choisis une fois pour toutes parmi ceux du générateur, du plus simple au plus retors dans chaque niveau. */
export const DOSSIERS = liste as unknown as { id: string; e: Enquete; recit: Recit }[]
