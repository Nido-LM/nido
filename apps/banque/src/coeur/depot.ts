/** Les opérations du coffre : lecture, et ajout sans doublon. */
import { chiffrer, dechiffrer } from './coffre'
import { Conflit, type Communs, type MagasinBlocs } from './magasin'
import type { Solde, Theme } from '../partage/lecteur'
import type { Bloc, Compte, Contenu, Operation, OperationLue } from './types'

type Mois = Extract<Contenu, { genre: 'mois' }>
type Lie = Extract<Contenu, { genre: 'lien' }>
type RangeCommun = Extract<Contenu, { genre: 'commun' }>
type RangeChoix = Extract<Contenu, { genre: 'choix' }>
type RangeRegles = Extract<Contenu, { genre: 'regles' }>
type Range<C> = { bloc: Bloc; contenu: C }
export type Donnees = {
  comptes: Compte[]
  /** Bloc de chaque compte. */
  blocsComptes: Record<string, Bloc>
  mois: Range<Mois>[]
  /** Banques connectées. */
  liens: Range<Lie>[]
  /** Coffres communs dont on a la clé. */
  communs: Range<RangeCommun>[]
  /** Ce qui est partagé avec Homy. */
  choix?: Range<RangeChoix>
  /** Thèmes corrigés à la main. */
  regles?: Range<RangeRegles>
  /** Blocs qu'on n'a pas pu déchiffrer (abîmés ou modifiés). */
  abimes: number
}

/** `communs` : seulement pour le coffre personnel, d'où l'on atteint le coffre commun. */
export type Session = { magasin: MagasinBlocs; cle: CryptoKey; utilisateur: string; communs?: Communs }

/** Deux appareils ont pu créer le même réglage en même temps : tous gardent le même des deux. */
const plusPetit = <C,>(a: Range<C> | undefined, b: Range<C>) => (a && a.bloc.id < b.bloc.id ? a : b)

export async function lire(s: Session): Promise<Donnees> {
  const d: Donnees = { comptes: [], blocsComptes: {}, mois: [], liens: [], communs: [], abimes: 0 }
  const blocs = await s.magasin.lireBlocs()
  const contenus = await Promise.all(blocs.map((b) => dechiffrer(s.cle, s.utilisateur, b).catch(() => null)))
  contenus.forEach((contenu, i) => {
    if (!contenu) d.abimes++
    else if (contenu.genre === 'compte') {
      d.comptes.push(contenu.compte)
      d.blocsComptes[contenu.compte.id] = blocs[i]
    } else if (contenu.genre === 'lien') d.liens.push({ bloc: blocs[i], contenu })
    else if (contenu.genre === 'commun') d.communs.push({ bloc: blocs[i], contenu })
    else if (contenu.genre === 'choix') d.choix = plusPetit(d.choix, { bloc: blocs[i], contenu })
    else if (contenu.genre === 'regles') d.regles = plusPetit(d.regles, { bloc: blocs[i], contenu })
    else if (contenu.genre === 'mois') d.mois.push({ bloc: blocs[i], contenu })
  })
  d.comptes.sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
  d.liens.sort((a, b) => a.contenu.lien.banque.localeCompare(b.contenu.lien.banque, 'fr'))
  return d
}

const ECART_MAX = 4 * 86_400_000

/**
 * Les opérations de `lues` qui manquent dans `presentes`.
 *
 * Deux sources n'écrivent pas toujours le même libellé. On compare donc jour et montant, en comptant : si le fichier a
 * deux fois 3,50 € ce jour-là et qu'on en a déjà une, une seule est nouvelle. Entre un fichier et la lecture directe à la
 * banque, le jour peut aussi différer un peu : même montant à 4 jours près, c'est la même opération.
 */
export function nouvelles(presentes: OperationLue[], lues: OperationLue[]): OperationLue[] {
  const libres = new Map<number, OperationLue[]>()
  for (const p of presentes) libres.set(p.montant, [...(libres.get(p.montant) ?? []), p])
  const ecart = (a: OperationLue, b: OperationLue) => Math.abs(Date.parse(a.date) - Date.parse(b.date))
  const passe = (reste: OperationLue[], meme: (p: OperationLue, o: OperationLue) => boolean) => reste.filter((o) => {
    const l = libres.get(o.montant) ?? []
    const choix = l.filter((p) => meme(p, o)).sort((a, b) => ecart(a, o) - ecart(b, o))[0]
    if (choix) l.splice(l.indexOf(choix), 1)
    return !choix
  })
  // Du plus sûr au moins sûr, pour ajouter la bonne quand il n'en manque qu'une.
  let reste = passe(lues, (p, o) => p.date === o.date && p.libelle === o.libelle)
  reste = passe(reste, (p, o) => p.date === o.date)
  return passe(reste, (p, o) => !p.banque !== !o.banque && ecart(p, o) <= ECART_MAX)
}

export const operationsDe = (d: Donnees, compte: string): Operation[] =>
  d.mois.filter((m) => m.contenu.compte === compte).flatMap((m) => m.contenu.operations)

export const toutesLesOperations = (d: Donnees): (Operation & { compte: string })[] =>
  d.mois.flatMap((m) => m.contenu.operations.map((o) => ({ ...o, compte: m.contenu.compte })))

/** Lit le coffre, calcule le nouveau contenu d'un bloc et l'écrit ; recommence si un autre appareil l'a changé entre-temps. */
export async function ecrireBloc(s: Session, f: (d: Donnees) => { range?: { bloc: Bloc }; contenu: Contenu } | null): Promise<void> {
  for (let essai = 0; ; essai++) {
    const r = f(await lire(s))
    if (!r) return
    const bloc = await chiffrer(s.cle, s.utilisateur, r.range?.bloc.id ?? crypto.randomUUID(), (r.range?.bloc.revision ?? 0) + 1, r.contenu)
    try {
      return await (r.range ? s.magasin.remplacerBloc(bloc) : s.magasin.ajouterBloc(bloc))
    } catch (e) {
      if (!(e instanceof Conflit) || essai >= 2) throw e
    }
  }
}

/** Garde le solde le plus récent : un vieux fichier ne remplace pas celui de la banque. */
export const noterSolde = (s: Session, compte: string, solde: Solde): Promise<void> => ecrireBloc(s, (d) => {
  const c = d.comptes.find((x) => x.id === compte)
  if (!c || (c.solde && (c.solde.date > solde.date || (c.solde.date === solde.date && c.solde.montant === solde.montant)))) return null
  return { range: { bloc: d.blocsComptes[compte] }, contenu: { genre: 'compte', compte: { ...c, solde } } }
})

/** Range toutes les opérations d'un marchand dans ce thème, passées et à venir. */
export const choisirTheme = (s: Session, marchand: string, theme: Theme): Promise<void> => ecrireBloc(s, (d) => ({
  range: d.regles, contenu: { genre: 'regles', regles: { ...d.regles?.contenu.regles, [marchand]: theme } },
}))

export async function ajouterCompte(s: Session, nom: string): Promise<Compte> {
  const compte = { id: crypto.randomUUID(), nom }
  await s.magasin.ajouterBloc(await chiffrer(s.cle, s.utilisateur, crypto.randomUUID(), 1, { genre: 'compte', compte }))
  return compte
}

export const renommerCompte = (s: Session, compte: string, saisie: string): Promise<void> => ecrireBloc(s, (d) => {
  const nom = saisie.trim().slice(0, 40)
  const c = d.comptes.find((x) => x.id === compte)
  if (!nom) throw new Error('Donne un nom au compte.')
  if (!c) throw new Error('Ce compte n’est plus dans ce coffre.')
  if (d.comptes.some((x) => x.id !== compte && x.nom.toLowerCase() === nom.toLowerCase())) throw new Error('Un autre compte porte déjà ce nom.')
  return nom === c.nom ? null : { range: { bloc: d.blocsComptes[compte] }, contenu: { genre: 'compte', compte: { ...c, nom } } }
})

/** Efface un compte et ses opérations. Le compte part en dernier : en cas de coupure, on peut recommencer. */
export async function supprimerCompte(s: Session, compte: string): Promise<void> {
  const d = await lire(s)
  await s.magasin.supprimerBlocs(d.mois.filter((m) => m.contenu.compte === compte).map((m) => m.bloc.id))
  if (d.blocsComptes[compte]) await s.magasin.supprimerBlocs([d.blocsComptes[compte].id])
}

/** Range les opérations nouvelles, un bloc par mois. Relançable sans risque : rien n'est ajouté deux fois. */
export async function importer(s: Session, compte: string, lues: OperationLue[]): Promise<number> {
  let ajoutees = 0
  for (let essai = 0; ; essai++) {
    const d = await lire(s)
    const parMois = new Map<string, Operation[]>()
    for (const o of nouvelles(operationsDe(d, compte), lues)) {
      const mois = o.date.slice(0, 7)
      parMois.set(mois, [...(parMois.get(mois) ?? []), { ...o, id: crypto.randomUUID() }])
    }
    try {
      for (const [mois, ops] of parMois) {
        const la = d.mois.find((m) => m.contenu.compte === compte && m.contenu.mois === mois)
        const operations = [...(la?.contenu.operations ?? []), ...ops]
        const id = la?.bloc.id ?? crypto.randomUUID()
        const bloc = await chiffrer(s.cle, s.utilisateur, id, (la?.bloc.revision ?? 0) + 1, { genre: 'mois', compte, mois, operations })
        await (la ? s.magasin.remplacerBloc(bloc) : s.magasin.ajouterBloc(bloc))
        ajoutees += ops.length
      }
      return ajoutees
    } catch (e) {
      if (!(e instanceof Conflit) || essai >= 2) throw e
    }
  }
}
