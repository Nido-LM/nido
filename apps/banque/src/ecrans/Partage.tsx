import { useEffect, useMemo, useState } from 'react'
import { SUJET } from '../Banque'
import type { Donnees, Session } from '../coeur/depot'
import type { Communs } from '../coeur/magasin'
import { choixDe, codePartage, partagerCompte, publier, toutRetirer } from '../coeur/partage'
import type { Commun, Compte } from '../coeur/types'
import { apresEcriture } from '../lib/serveur'
import { Erreur, nomMois, useAction } from './commun'

export type Cible = { communs: Communs; commun: Commun; /** null : les comptes du coffre commun. */ qui: string | null }

/** Garde la copie partagée à jour quand le coffre change. Rend le message d'erreur, s'il y en a un. */
export function usePublication(session: Session | null, donnees: Donnees | undefined, cible: Cible | null): string | null {
  const [erreur, setErreur] = useState<string | null>(null)
  const signature = useMemo(() => {
    if (!donnees || !cible || !Object.keys(choixDe(donnees, cible.commun.id)).length) return ''
    const blocs = [...Object.values(donnees.blocsComptes), ...donnees.mois.map((m) => m.bloc), donnees.choix?.bloc, donnees.regles?.bloc]
    return blocs.map((b) => (b ? `${b.id}/${b.revision}` : '')).sort().join()
  }, [donnees, cible])
  useEffect(() => {
    if (!signature || !session || !cible) return
    let vivant = true
    publier(session, cible.communs, cible.commun, cible.qui).then(
      () => vivant && setErreur(null), (e) => vivant && setErreur(`Partage avec Homy : ${(e as Error).message}`))
    return () => { vivant = false }
  }, [signature]) // eslint-disable-line react-hooks/exhaustive-deps
  return signature ? erreur : null
}

const TOUT = ''

function UnCompte({ compte, session, donnees, cible }: { compte: Compte; session: Session; donnees: Donnees; cible: Cible }) {
  const choix = choixDe(donnees, cible.commun.id)[compte.id]
  const mois = [...new Set(donnees.mois.filter((m) => m.contenu.compte === compte.id).map((m) => m.contenu.mois))].sort().reverse()
  const [depuis, setDepuis] = useState(choix?.depuis ?? TOUT)
  const [libelles, setLibelles] = useState(choix?.libelles ?? true)
  const { occupe, erreur, lancer } = useAction()
  const envoyer = (actif: boolean) => void lancer(() => apresEcriture(() => partagerCompte(
    session, cible.communs, cible.commun, cible.qui, compte.id, actif ? { libelles, ...(depuis ? { depuis } : {}) } : null), SUJET))
  const change = choix && (libelles !== choix.libelles || depuis !== (choix.depuis ?? TOUT))
  return (
    <details className="bq-aide bq-partage">
      <summary>{compte.nom} <small>{choix ? 'Partagé' : 'Privé'}</small></summary>
      <form onSubmit={(e) => { e.preventDefault(); envoyer(true) }}>
        <label className="bq-champ"><span>À partir de</span>
          <select value={depuis} onChange={(e) => setDepuis(e.target.value)}>
            <option value={TOUT}>Tout l’historique</option>
            {depuis && !mois.includes(depuis) && <option value={depuis}>{nomMois(depuis)}</option>}
            {mois.map((m) => <option key={m} value={m}>{nomMois(m)}</option>)}
          </select></label>
        <label className="bq-case">
          <input type="checkbox" checked={libelles} onChange={(e) => setLibelles(e.target.checked)} />
          <span>Montrer les libellés</span>
        </label>
        {!libelles && <p className="bq-note">Homy montrera la date, le montant et la catégorie, pas le nom du commerce.</p>}
        {erreur && <Erreur texte={erreur} />}
        {(!choix || change) && <button className="bq-bouton" disabled={occupe}>{choix ? 'Enregistrer' : 'Partager ce compte'}</button>}
        {choix && <button type="button" className="bq-lien danger" disabled={occupe} onClick={() => envoyer(false)}>Ne plus partager</button>}
      </form>
    </details>
  )
}

/** Dans les réglages : quels comptes Homy peut lire, et le code pour l'ouvrir là-bas. */
export function Partage({ session, donnees, cible, erreur: panne }: { session: Session; donnees: Donnees; cible: Cible; erreur: string | null }) {
  const [code, setCode] = useState<string | null>(null)
  const retrait = useAction()
  const affichage = useAction()
  const partages = Object.keys(choixDe(donnees, cible.commun.id)).length
  return (
    <>
      <h2>Partager avec Homy</h2>
      <p>{cible.qui ? 'Tes comptes restent privés tant que tu ne les partages pas ici.' : 'Le choix vaut pour toutes les personnes du coffre commun.'}</p>
      <p className="bq-note">
        {cible.qui ? 'Un compte partagé ici n’est lisible dans Homy que par toi' : 'Un compte partagé ici est lisible dans Homy par toutes les personnes du coffre commun'} : solde, montants, dates, catégories, et libellés si tu les montres.
        La copie est chiffrée, Supabase ne peut pas la lire. Elle se met à jour quand tu ouvres ton coffre.
      </p>
      {panne && <Erreur texte={panne} />}
      {donnees.comptes.map((c) => <UnCompte key={`${c.id}/${donnees.choix?.bloc.revision}`} compte={c} session={session} donnees={donnees} cible={cible} />)}
      {!donnees.comptes.length && <p className="bq-note">Aucun compte à partager pour l’instant.</p>}
      {partages > 0 && (code ? (
        <>
          <p>À saisir une fois dans Homy, sur chaque appareil du foyer :</p>
          <ol className="bq-code">{code.split('-').map((g, i) => <li key={i}>{g}</li>)}</ol>
          <p className="bq-note">Ne l’envoie pas par message. Il ne permet pas d’ouvrir ton coffre.</p>
          <button type="button" className="bq-lien" onClick={() => setCode(null)}>Masquer le code</button>
        </>
      ) : (
        <button type="button" className="bq-bouton" disabled={affichage.occupe}
          onClick={() => void affichage.lancer(async () => setCode(await codePartage(cible.commun)))}>Voir le code pour Homy</button>
      ))}
      {retrait.erreur && <Erreur texte={retrait.erreur} />}
      {partages > 0 && (
        <button type="button" className="bq-lien danger" disabled={retrait.occupe} onClick={() => void retrait.lancer(async () => {
          await apresEcriture(() => toutRetirer(session, cible.communs, cible.commun, cible.qui), SUJET)
          setCode(null)
        })}>Tout retirer de Homy</button>
      )}
    </>
  )
}
