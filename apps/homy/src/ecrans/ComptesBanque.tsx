import { useCallback, useEffect, useMemo, useState, type ComponentProps } from 'react'
import { supabase } from '../lib/supabase'
import { activerFaceId, etatPartage, fermerAcces, lirePartage, ouvrirAvecCode, ouvrirAvecFaceId, surFermeture, type Partage } from '../lib/banque'
import { choixPour, dejaSaisies, fusionner, ranger, type Annuel, type Choix } from '../lib/commun'
import { chargerChoix, enregistrerChoix, type Etat } from '../lib/donnees'
import { RUBRIQUES, type Rubrique } from '../lib/rubriques'
import { Accueil } from './Accueil'

// Le raccord entre Nido Banque et Homy. Mode d'emploi : docs/banque/homy.md.
// - Compte du coffre commun : ses dépenses entrent dans les catégories de l'onglet Commun (lib/commun.ts).
// - Comptes de Léa et de Max : l'écran « Analyse » de leur onglet (Suivi.tsx).
// Tant que rien n'est partagé, Homy reste exactement comme avant. Les comptes ne vivent qu'en mémoire, jusqu'à la fermeture.
// `choix` : null tant que la table homy_classements n'existe pas ; ils restent alors dans `essais`, le temps de la visite.
const memoire: { partage: Partage | null; choix: Choix[] | null; essais: Choix[]; sous: Record<string, string>; rubriques: Rubrique[] } =
  { partage: null, choix: null, essais: [], sous: {}, rubriques: RUBRIQUES }
surFermeture(() => { memoire.partage = null })

const RELIRE = 3 * 60_000
const remplacer = (l: Choix[], n: Choix[]) => [...l.filter((c) => !n.some((x) => x.operation === c.operation)), ...n]

export type Acces = ReturnType<typeof useComptes>

/** L'accès aux comptes, pour toute l'appli : `etat` est le budget avec le compte commun compté dedans, s'il est ouvert. */
export function useComptes(budget: Etat | null) {
  const [partage, setPartage] = useState(memoire.partage)
  const [statut, setStatut] = useState<Awaited<ReturnType<typeof etatPartage>> | null>(null)
  const [partages, setPartages] = useState<string[]>([]) // 'commun' et les personnes qui partagent au moins un compte
  const [choix, setChoix] = useState(memoire.choix)
  const [essais, setEssais] = useState(memoire.essais)
  const foyer = budget?.foyer.id
  const personnes = budget?.membres.map((m) => m.user_id).join() ?? ''

  const relire = useCallback(async () => {
    const lu = await lirePartage(supabase)
    if (lu && foyer) { memoire.choix = await chargerChoix(foyer); setChoix(memoire.choix) }
    const e = await etatPartage(supabase) // relu après : l'accès a pu se refermer pendant la lecture
    memoire.partage = e === 'ouvert' ? lu : null
    setStatut(e)
    setPartage(memoire.partage)
  }, [foyer])

  useEffect(() => {
    if (!foyer) return
    let vivant = true
    // En cas de panne, on ne montre rien de plus : le budget reste utilisable.
    const verifier = () => {
      if (document.hidden) return
      const table = () => supabase.from('banque_partages').select('id').limit(1)
      Promise.all(['commun', ...personnes.split(',')].map(async (qui) => {
        const { data } = await (qui === 'commun' ? table().is('user_id', null) : table().eq('user_id', qui))
        return data && { qui, oui: data.length > 0 }
      })).then((l) => { if (vivant) setPartages((avant) => l.flatMap((x, i) => { const qui = ['commun', ...personnes.split(',')][i]; return (x ? x.oui : avant.includes(qui)) ? [qui] : [] })) }, () => {})
      relire().catch(() => etatPartage(supabase).then((e) => { if (vivant) setStatut(e) }, () => {}))
    }
    verifier()
    const minuteur = setInterval(verifier, RELIRE)
    document.addEventListener('visibilitychange', verifier)
    const arreter = surFermeture(() => { setPartage(null); relire().catch(() => {}) })
    return () => { vivant = false; clearInterval(minuteur); document.removeEventListener('visibilitychange', verifier); arreter() }
  }, [foyer, personnes, relire])

  const etat = useMemo((): Etat | null => {
    const comptes = partage?.comptes.filter((c) => c.proprietaire === null) ?? []
    if (!budget || !partage || !comptes.length) return budget
    const faits = choix ?? essais
    const rangees = ranger(partage, budget.brutes, faits)
    const fusion = (a: Annuel) => fusionner(a, rangees, budget.brutes)
    const vues = dejaSaisies(rangees, budget.depenses, new Set(budget.brutes.filter((c) => c.portee === 'commun').map((c) => c.id)))
    return { ...budget, ...fusion(budget), banque: {
      comptes, maj: partage.maj, rangees, fusion, provisoire: !choix && essais.length > 0,
      aClasser: rangees.filter((o) => o.etat === 'a_classer' && !vues.has(o.id)),
      async classer(o, categorie, tout) {
        const n = choixPour(o, categorie, tout, rangees, faits)
        if (!choix) { memoire.essais = remplacer(essais, n); setEssais(memoire.essais); return }
        await enregistrerChoix(budget.foyer.id, n)
        setChoix((l) => (memoire.choix = remplacer(l ?? [], n)))
      },
    } }
  }, [budget, partage, choix, essais])

  return { etat, partage, statut, partages, relire, communFerme: partages.includes('commun') && !!statut && statut !== 'ouvert' }
}

export function AccueilBanque({ acces, ...props }: ComponentProps<typeof Accueil> & { acces: Acces }) {
  const { portee, vue = 'mois' } = props
  const { partage, statut: etat, partages, relire } = acces
  const [relie, setRelie] = useState(true) // Face ID déjà en place, ou pas encore proposé
  const [message, setMessage] = useState('')
  const [occupe, setOccupe] = useState(false)
  const [code, setCode] = useState('')
  const [, redessiner] = useState(0)
  const commun = portee === 'commun'
  const analyse = vue === 'mois' || commun

  const faire = async (f: () => Promise<void>) => {
    setOccupe(true)
    setMessage('')
    try { await f(); await relire() } catch (e) { setMessage((e as Error).message) } finally { setOccupe(false) }
  }
  const avecCode = () => faire(async () => { await ouvrirAvecCode(supabase, code); setCode(''); setRelie(false) })

  const visible = analyse && partage?.comptes.some((c) => c.proprietaire === (commun ? null : portee)) ? partage : null
  const banque = visible && !commun ? {
    comptes: { comptes: visible.comptes, operations: visible.operations.map((o) => (memoire.sous[o.id] ? { ...o, sous: memoire.sous[o.id] } : o)) },
    rubriques: memoire.rubriques,
    classer(ids: string[], sous: string) { for (const id of ids) memoire.sous[id] = sous; redessiner((n) => n + 1) },
    changerRubriques(l: Rubrique[]) { memoire.rubriques = l; redessiner((n) => n + 1) },
  } : undefined
  const provisoire = commun ? props.etat.banque?.provisoire : Object.keys(memoire.sous).length > 0 || memoire.rubriques !== RUBRIQUES

  return <>
    {analyse && partages.includes(portee) && !visible && etat && etat !== 'ouvert' && (
      <div className="page" style={{ paddingBottom: 0 }}>
        <div className="fiche">
          <h2 className="h2">{commun ? 'Ouvrir le compte commun' : 'Comptes de Nido Banque'}</h2>
          {commun && <p className="muted">Pour l'instant, ce budget ne compte que les dépenses saisies à la main et les charges estimées.</p>}
          {message && <p className="erreur" role="alert">{message}</p>}
          {etat === 'ferme' && <button className="bouton" disabled={occupe} onClick={() => faire(() => ouvrirAvecFaceId(supabase))}>Ouvrir avec Face ID</button>}
          <details open={etat === 'a_relier'}>
            <summary className="muted">{etat === 'ferme' ? 'Ouvrir avec le code' : 'Le code est dans Nido Banque, Réglages, « Partager avec Homy ».'}</summary>
            <form className="fiche champ" style={{ padding: '12px 0 0' }} onSubmit={(e) => { e.preventDefault(); avecCode() }}>
              <input type="text" name="username" autoComplete="username" value="Comptes du foyer" readOnly hidden />
              <label className="champ">Code de partage
                <input type="password" autoComplete="current-password" required value={code} onChange={(e) => setCode(e.target.value)} /></label>
              <button className="bouton" disabled={occupe}>Ouvrir</button>
            </form>
          </details>
        </div>
      </div>
    )}
    {visible && (
      <div className="page" style={{ paddingBottom: 0 }}>
        {message && <p className="erreur" role="alert">{message}</p>}
        {visible.abimes > 0 && <p className="erreur">Une partie des comptes est illisible : les totaux peuvent être incomplets.</p>}
        {provisoire && <p className="muted">Tes rangements ne sont pas encore enregistrés : ils s’effacent quand tu quittes Homy.</p>}
        <div className="ligne">
          {!relie && <button className="lien" disabled={occupe} onClick={() => faire(async () => { await activerFaceId(supabase); setRelie(true) })}>Utiliser Face ID la prochaine fois</button>}
          <button className="lien" onClick={fermerAcces}>Fermer les comptes</button>
        </div>
      </div>
    )}
    <Accueil {...props} banque={banque} />
  </>
}
