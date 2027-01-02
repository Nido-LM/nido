/** Les banques connectées : l'autorisation de chacune est chiffrée dans le coffre, comme les opérations. */
import { chiffrer } from './coffre'
import { sessionCommune } from './commun'
import { ecrireBloc, importer, lire, noterSolde, operationsDe, supprimerCompte, type Donnees, type Session } from './depot'
import { nettoyer } from './nettoyage'
import { ErreurRelais, type BanqueProposee, type OperationBanque, type Relais } from './relais'
import type { CompteLie, Lien, OperationLue } from './types'

/** Ce que la banque renvoie dans l'adresse quand on revient dans l'appli. */
export type Retour = { etat: string; code?: string }

const JOUR = 86_400_000
const PAGES_MAX = 300
/** On relit quelques jours déjà lus : une opération peut être comptabilisée en retard. Les doublons sont écartés. */
const MARGE = 10
/** Au-delà, la plupart des banques refusent une date de début : on demande tout ce qu'elles acceptent de donner. */
const RECENT = 89

const ilYA = (jours: number, de = Date.now()) => new Date(de - jours * JOUR).toISOString().slice(0, 10)

/** Le compte du coffre est-il toujours là ? Pour un compte en commun, `actualiser` le vérifie en l'ouvrant. */
const range = (d: Donnees, c: CompteLie) =>
  !!c.compte && (c.commun ? d.communs.some((x) => x.contenu.commun.id === c.commun) : d.comptes.some((x) => x.id === c.compte))

export const aSuivre = (d: Donnees, l: Lien) => (l.session ? l.comptes.filter((c) => c.uid && range(d, c)) : [])

/** Comptes pour lesquels il reste à dire où ranger les opérations. */
export const aChoisir = (d: Donnees, l: Lien) =>
  l.session ? l.comptes.filter((c) => c.uid && !c.ignore && !range(d, c)) : []

export const joursRestants = (l: Lien, maintenant = Date.now()) =>
  l.session && l.jusqua ? Math.floor((Date.parse(l.jusqua) - maintenant) / JOUR) : null

async function ajouterLien(s: Session, lien: Lien) {
  await s.magasin.ajouterBloc(await chiffrer(s.cle, s.utilisateur, crypto.randomUUID(), 1, { genre: 'lien', lien }))
}

/** Relit le lien puis l'écrit ; recommence si un autre appareil l'a changé entre-temps. */
export async function modifierLien(s: Session, id: string, f: (l: Lien) => Lien): Promise<void> {
  await ecrireBloc(s, (d) => {
    const range = d.liens.find((x) => x.contenu.lien.id === id)
    return range ? { range, contenu: { genre: 'lien', lien: f(range.contenu.lien) } } : null
  })
}

/** Prépare la connexion et rend l'adresse où valider auprès de la banque. */
export async function demander(s: Session, relais: Relais, banque: Pick<BanqueProposee, 'nom' | 'duree'>): Promise<string> {
  const etat = crypto.randomUUID()
  const url = await relais.autoriser(banque.nom, banque.duree, etat)
  const ancien = (await lire(s)).liens.find((x) => x.contenu.lien.banque === banque.nom)?.contenu.lien
  if (ancien) await modifierLien(s, ancien.id, (l) => ({ ...l, duree: banque.duree, etat }))
  else await ajouterLien(s, { id: crypto.randomUUID(), banque: banque.nom, duree: banque.duree, etat, masquer: false, comptes: [] })
  return url
}

/** Au retour de la banque : échange le code contre l'autorisation, et la range dans le coffre. Rend l'identifiant du lien. */
export async function conclure(s: Session, relais: Relais, r: Retour): Promise<string> {
  const lien = (await lire(s)).liens.find((x) => x.contenu.lien.etat === r.etat)?.contenu.lien
  if (!lien) throw new Error("Ce retour de banque ne correspond à aucune demande de ton coffre. Recommence la connexion.")
  if (!r.code) throw new Error('La banque n’a pas donné son accord, ou tu as annulé. Rien n’a changé.')
  const { session, jusqua, comptes } = await relais.ouvrir(r.code)
  if (!comptes.some((c) => c.uid)) {
    await relais.fermer(session).catch(() => {})
    throw new Error("La banque n'a donné accès à aucun compte. Sur le site d'Enable Banking, relie d'abord ce compte à ton application, puis recommence.")
  }
  await modifierLien(s, lien.id, (l) => ({
    ...l, etat: undefined, session, jusqua, soldes: true,
    // Les identifiants changent à chaque autorisation, pas l'empreinte : on retrouve les choix déjà faits.
    comptes: comptes.map((c) => {
      const avant = l.comptes.find((x) => x.cle === c.cle)
      return { ...c, compte: avant?.compte, commun: avant?.commun, ignore: avant?.ignore, dernier: avant?.dernier }
    }),
  }))
  return lien.id
}

/** Ferme l'autorisation auprès de la banque, puis l'oublie. Les opérations déjà rangées restent. */
export async function deconnecter(s: Session, relais: Relais, id: string): Promise<void> {
  const range = (await lire(s)).liens.find((x) => x.contenu.lien.id === id)
  if (!range) return
  const { session } = range.contenu.lien
  if (session) {
    await relais.fermer(session).catch((e) => {
      if (!(e instanceof ErreurRelais && e.code === 'expire')) throw e
    })
  }
  await s.magasin.supprimerBlocs([range.bloc.id])
}

/** Le coffre commun, ouvert depuis le sien. Rien si on n'en fait plus partie. */
async function ouvrirCommun(s: Session, d: Donnees, id?: string): Promise<{ id: string; session: Session } | null> {
  const c = d.communs.find((x) => !id || x.contenu.commun.id === id)?.contenu.commun
  return c && s.communs && (await s.communs.personnes(c.id)) ? { id: c.id, session: await sessionCommune(s.communs, c) } : null
}

/**
 * Donne accès à un compte, ou le reprend : il passe du coffre personnel au coffre commun (ou l'inverse), avec son historique
 * et son solde. Les autres ne bougent pas. La banque reste reliée à son coffre : « Actualiser » suit le compte où il est.
 * Le compte garde son identifiant : en cas de coupure, recommencer ne crée pas de double.
 */
export async function deplacer(s: Session, compte: string, vers: 'commun' | 'perso'): Promise<void> {
  const mien = await lire(s)
  const commun = await ouvrirCommun(s, mien)
  if (!commun) throw new Error('Le coffre commun n’est pas accessible.')
  const [de, a] = vers === 'commun' ? [s, commun.session] : [commun.session, s]
  const d = await lire(de)
  const c = d.comptes.find((x) => x.id === compte)
  if (!c) throw new Error('Ce compte n’est plus dans ce coffre.')
  if (d.abimes) throw new Error('Une partie de ce coffre est illisible : le compte n’est pas déplacé.')
  const la = await lire(a)
  if (!la.comptes.some((x) => x.id === compte)) {
    if (la.comptes.some((x) => x.nom.toLowerCase() === c.nom.toLowerCase())) throw new Error('L’autre coffre a déjà un compte de ce nom.')
    await a.magasin.ajouterBloc(await chiffrer(a.cle, a.utilisateur, crypto.randomUUID(), 1, { genre: 'compte', compte: c }))
  }
  const ops = operationsDe(d, compte)
  await importer(a, compte, ops)
  // On n'efface l'original qu'après avoir relu la copie.
  if (operationsDe(await lire(a), compte).length < ops.length) throw new Error('La copie est incomplète. Rien n’a été effacé, recommence.')
  for (const { contenu: { lien } } of mien.liens) {
    if (lien.comptes.some((x) => x.compte === compte)) {
      await modifierLien(s, lien.id, (l) => ({
        ...l, comptes: l.comptes.map((x) => (x.compte === compte ? { ...x, commun: vers === 'commun' ? commun.id : undefined } : x)),
      }))
    }
  }
  await supprimerCompte(de, compte)
}

export type Bilan = { ajoutees: number; ignorees: number; erreurs: string[] }

/** Y a-t-il un compte suivi qui n'a pas encore été lu aujourd'hui, sur aucun appareil ? */
export const aRelireAujourdhui = (d: Donnees, jour = ilYA(0)) =>
  d.liens.some((l) => aSuivre(d, l.contenu.lien).some((c) => (c.dernier ?? '') < jour))

/** Va chercher les nouvelles opérations de chaque compte suivi. Une banque en panne n'empêche pas les autres. */
export async function actualiser(s: Session, relais: Relais, seulement?: string): Promise<Bilan> {
  const bilan: Bilan = { ajoutees: 0, ignorees: 0, erreurs: [] }
  const d = await lire(s)
  for (const { contenu: { lien } } of d.liens) {
    if (seulement && lien.id !== seulement) continue
    for (const c of aSuivre(d, lien)) {
      try {
        const debut = ilYA(0)
        const dest = c.commun ? (await ouvrirCommun(s, d, c.commun))?.session : s
        if (!dest || (c.commun && !(await lire(dest)).comptes.some((x) => x.id === c.compte))) {
          await modifierLien(s, lien.id, (l) => ({ ...l, comptes: l.comptes.map((x) => (x.cle === c.cle ? { ...x, compte: undefined, commun: undefined, dernier: undefined } : x)) }))
          throw new Error(`le compte ${c.nom} n’est plus dans le coffre commun. Choisis où le ranger, dans Banques.`)
        }
        const depuis = c.dernier && c.dernier >= ilYA(RECENT - MARGE) ? ilYA(MARGE, Date.parse(c.dernier)) : undefined
        const { operations, ignorees } = await toutLire(relais, c.uid!, depuis)
        bilan.ajoutees += await importer(dest, c.compte!, operations.map((o) => ({ ...(lien.masquer ? sansTiers(o) : nettoyer(o, false)), banque: true as const })))
        bilan.ignorees += ignorees
        // Une autorisation donnée avant l'arrivée des soldes ne les couvre pas : les opérations, elles, restent lisibles.
        const solde = await relais.solde(c.uid!).catch(() => null)
        if (solde) await noterSolde(dest, c.compte!, { montant: solde.montant, date: solde.date ?? ilYA(0) })
        await modifierLien(s, lien.id, (l) => ({ ...l, comptes: l.comptes.map((x) => (x.cle === c.cle ? { ...x, dernier: debut } : x)) }))
      } catch (e) {
        bilan.erreurs.push(`${lien.banque} : ${(e as Error).message}`)
        if (e instanceof ErreurRelais && e.code === 'expire') {
          await modifierLien(s, lien.id, (l) => (l.session === lien.session ? { ...l, session: undefined, jusqua: undefined } : l))
          break
        }
      }
    }
  }
  bilan.erreurs = [...new Set(bilan.erreurs)]
  return bilan
}

/** Masque aussi les virements que la banque ne nomme pas ainsi, reconnus au compte de l'autre personne. */
function sansTiers({ virement, ...o }: OperationBanque): OperationLue {
  return nettoyer(virement ? { ...o, detail: `VIREMENT ${o.detail ?? ''}` } : o, true)
}

async function toutLire(relais: Relais, compte: string, depuis?: string) {
  const operations = []
  let ignorees = 0
  let suite: string | undefined
  try {
    for (let i = 0; i < PAGES_MAX; i++) {
      const p = await relais.operations(compte, depuis, suite)
      operations.push(...p.operations)
      ignorees += p.ignorees
      if (!p.suite) return { operations, ignorees }
      suite = p.suite // une page vide peut avoir une suite
    }
  } catch (e) {
    if (depuis && e instanceof ErreurRelais && e.code === 'periode') return toutLire(relais, compte)
    throw e
  }
  throw new Error("L'historique est trop long pour être lu en une fois.")
}
