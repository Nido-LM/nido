/**
 * Ce que Homy pourra lire : une copie des comptes choisis, chiffrée avec une clé à part. Le coffre, lui, ne s'ouvre pas.
 *
 * - Chacun choisit SES comptes, dans son coffre ; ceux du coffre commun se choisissent dans le coffre commun.
 * - La clé vient de celle du coffre commun, sans permettre d'y remonter. Elle se transmet à Homy par un code.
 * - Publier remet la copie en accord avec les choix : ce qui n'est plus partagé est effacé.
 */
import { fermerPartage, cleDuCode, ouvrirPartage, type ContenuPartage } from '../partage/lecteur'
import { classer } from './classer'
import { deB64, versCode } from './coffre'
import { ecrireBloc, lire, toutesLesOperations, type Donnees, type Session } from './depot'
import type { Communs } from './magasin'
import type { Choix, Commun, ChoixCompte } from './types'

const texte = new TextEncoder()

async function deriver(c: Commun, usage: string, octets: number): Promise<Uint8Array<ArrayBuffer>> {
  const base = await crypto.subtle.importKey('raw', deB64(c.cle), 'HKDF', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits(
    { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(), info: texte.encode(`nido-banque/v1/${usage}`) }, base, octets * 8))
}

/** Le code à saisir dans Homy, le même pour tout le foyer. */
export const codePartage = async (c: Commun): Promise<string> => versCode(await deriver(c, 'code-partage', 20))

/** Toujours le même identifiant pour le même morceau, sans dire au serveur ce qu'il contient. */
async function identifiant(c: Commun, qui: string | null) {
  const cle = await crypto.subtle.importKey('raw', await deriver(c, 'id-partage', 32), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return async (...parties: string[]) => {
    const o = new Uint8Array(await crypto.subtle.sign('HMAC', cle, texte.encode(JSON.stringify([qui, ...parties])))).subarray(0, 16)
    return [...o].map((x) => x.toString(16).padStart(2, '0')).join('').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5')
  }
}

/** Les choix de partage pour ce coffre commun. Ceux d'un ancien coffre commun ne valent pas pour un nouveau. */
export function choixDe(d: Donnees, commun: string): Choix['comptes'] {
  const c = d.choix?.contenu.choix
  return c?.commun === commun ? c.comptes : {}
}

function contenus(d: Donnees, choix: Choix['comptes']): ContenuPartage[] {
  const ops = classer(toutesLesOperations(d), d.regles?.contenu.regles)
  return d.comptes.filter((c) => Object.hasOwn(choix, c.id)).flatMap((c): ContenuPartage[] => {
    const { depuis, libelles } = choix[c.id]
    const mois = new Map<string, Extract<ContenuPartage, { genre: 'mois' }>['operations']>()
    for (const o of ops) {
      const m = o.date.slice(0, 7)
      if (o.compte !== c.id || (depuis && m < depuis)) continue
      const { id, date, montant, theme, nature, virement, rythme } = o
      mois.set(m, [...(mois.get(m) ?? []), {
        id, date, montant, theme, nature, libelle: libelles ? o.libelle : '',
        ...(libelles ? { marchand: o.marchand, ...(o.detail ? { detail: o.detail } : {}) } : {}),
        ...(virement ? { virement } : {}), ...(rythme ? { rythme } : {}),
      }])
    }
    return [
      { v: 1, genre: 'compte', compte: { id: c.id, nom: c.nom, libelles, ...(c.solde ? { solde: c.solde } : {}), ...(depuis ? { depuis } : {}) } },
      ...[...mois].map(([m, operations]): ContenuPartage => ({ v: 1, genre: 'mois', compte: c.id, mois: m, operations })),
    ]
  })
}

/** Une seule publication à la fois : sinon une copie en cours d'écriture pourrait revenir après « Tout retirer ». */
let file: Promise<unknown> = Promise.resolve()
function enFile<T>(f: () => Promise<T>): Promise<T> {
  const r = file.then(f, f)
  file = r.catch(() => {})
  return r
}

/** `qui` : la personne pour son coffre, null pour le coffre commun. Relançable sans risque ; n'écrit que ce qui change. */
export const publier = (s: Session, communs: Communs, c: Commun, qui: string | null): Promise<void> => enFile(async () => {
  let vu: string | undefined
  // Un autre appareil a pu retirer un compte pendant l'écriture : on recommence jusqu'à ce que les choix n'aient plus bougé.
  for (let essai = 0; essai < 4; essai++) {
    const d = await lire(s)
    const choix = JSON.stringify([d.choix?.bloc.id, d.choix?.bloc.revision])
    if (choix === vu) return
    vu = choix
    if (!(await accorder(d, communs, c, qui))) return
  }
})

/** Rend vrai si quelque chose a été écrit. */
async function accorder(d: Donnees, communs: Communs, c: Commun, qui: string | null): Promise<boolean> {
  // Un morceau illisible manquerait dans la copie, qui aurait l'air complète : on garde l'ancienne.
  if (d.abimes) throw new Error('Une partie du coffre est illisible : le partage avec Homy n’est pas mis à jour.')
  const magasin = communs.partages(c.id, qui)
  const [cle, id, presentes] = [await cleDuCode(await codePartage(c)), await identifiant(c, qui), await magasin.lire()]
  const avant = new Map(await Promise.all(presentes.map(async (l) =>
    [l.id, await ouvrirPartage(cle, l).then((x) => JSON.stringify(x), () => '')] as const)))
  const gardes = new Set<string>()
  const ecrits = []
  for (const contenu of contenus(d, choixDe(d, c.id))) {
    const place = {
      commun_id: c.id, user_id: qui,
      id: await (contenu.genre === 'compte' ? id('compte', contenu.compte.id) : id('mois', contenu.compte, contenu.mois)),
    }
    gardes.add(place.id)
    if (avant.get(place.id) !== JSON.stringify(contenu)) ecrits.push({ ...place, donnees: await fermerPartage(cle, place, contenu) })
  }
  // Retirer d'abord : si la suite échoue, rien de trop ne reste partagé.
  await magasin.supprimer(presentes.filter((l) => !gardes.has(l.id)).map((l) => l.id))
  await magasin.ecrire(ecrits)
  return ecrits.length > 0
}

/** Change le partage d'un compte (null : ne plus le partager), puis met la copie à jour. */
export async function partagerCompte(s: Session, communs: Communs, c: Commun, qui: string | null, compte: string, choix: ChoixCompte | null) {
  await ecrireBloc(s, (d) => {
    const comptes = { ...choixDe(d, c.id) }
    delete comptes[compte]
    return { range: d.choix, contenu: { genre: 'choix', choix: { commun: c.id, comptes: choix ? { ...comptes, [compte]: choix } : comptes } } }
  })
  await publier(s, communs, c, qui)
}

/** Efface toute la copie, sans dépendre de la lecture du coffre. */
export const toutRetirer = (s: Session, communs: Communs, c: Commun, qui: string | null): Promise<void> => enFile(async () => {
  await ecrireBloc(s, (d) => ({ range: d.choix, contenu: { genre: 'choix', choix: { commun: c.id, comptes: {} } } }))
  const magasin = communs.partages(c.id, qui)
  await magasin.supprimer((await magasin.lire()).map((l) => l.id))
})
