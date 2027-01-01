import type { Enquete } from './indices'
import liste from './dossiers.json'
import type { Recit } from './recit'

/** Les trente dossiers (`c1` à `c25`, puis `b26` à `b30` ; un dossier changé change de numéro), choisis une fois pour toutes parmi ceux du générateur, du plus simple au plus retors dans chaque niveau. */
export const DOSSIERS = liste as unknown as { id: string; e: Enquete; recit: Recit }[]
