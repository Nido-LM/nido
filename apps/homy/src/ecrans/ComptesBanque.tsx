import { useCallback, useEffect, useMemo, useRef, useState, type ComponentProps } from 'react'
import { supabase } from '../lib/supabase'
import { activerFaceId, appareilRelie, etatPartage, fermerAcces, lirePartage, ouvrirAvecCode, ouvrirAvecFaceId, reglerFermeture, surFermeture, type Partage } from '../lib/banque'
import { choixPour, dejaSaisies, figer, fusionner, livretParmi, ranger, type Annuel, type Choix } from '../lib/commun'
import { semblables } from '../lib/apprendre'
import { entreesCommunes, rangerSuivi, type Banque } from '../lib/suivi'
import { ajouterCategories, ajouterRubriquePerso, ajouterTheme, chargerChoix, enregistrerChoix, enregistrerNote, type Etat } from '../lib/donnees'
import { rubriquesAvec } from '../lib/rubriques'
import { useAJour } from '../lib/direct'
import { accorderReliure, envoyerReliure, refuserReliure, sansFaceId } from '../lib/reliure'
import { Accueil } from './Accueil'

// Le raccord entre Nido Banque et Homy. Mode d'emploi : docs/banque/homy.md.
// - Compte du coffre commun : ses dépenses entrent dans les catégories de l'onglet Commun (lib/commun.ts).
// - Comptes de Léa et de Max : l'écran « Analyse » de leur onglet (Suivi.tsx), visible seulement par la personne à qui ils sont.
// Tant que rien n'est partagé, Homy reste exactement comme avant. Les comptes ne vivent qu'en mémoire, jusqu'à la fermeture.
// `choix` : null tant que la table homy_classements n'existe pas ; ils restent alors dans `essais`, le temps de la visite.
const memoire: { partage: Partage | null; choix: Choix[] | null; essais: Choix[] } =
  { partage: null, choix: null, essais: [] }
surFermeture(() => { memoire.partage = null })
// Choix de Léa : Face ID à l'ouverture (Verrou.tsx), puis tout reste affiché. Homy ne se reverrouille qu'après 15 minutes en arrière-plan.
reglerFermeture({ inactif: Infinity, cache: 15 * 60_000 })

const COMMUN = 'commun:'
const RELIRE = 3 * 60_000
const remplacer = (l: Choix[], n: Choix[]) => [...l.filter((c) => !n.some((x) => x.operation === c.operation)), ...n]

export type Acces = ReturnType<typeof useComptes>

/** L'accès aux comptes, pour toute l'appli : `etat` est le budget avec le compte commun compté dedans, s'il est ouvert. */
export function useComptes(budget: Etat | null, recharger: () => Promise<void>, moi: string | undefined) {
  const [partage, setPartage] = useState(memoire.partage)
  const [statut, setStatut] = useState<Awaited<ReturnType<typeof etatPartage>> | null>(null)
  const [passe, setPasse] = useState(false) // « Continuer sans les comptes »
  const [relie, setRelie] = useState(true) // Face ID déjà en place sur cet appareil
  const [verifie, setVerifie] = useState(false)
  const [partages, setPartages] = useState<string[]>([]) // 'commun' et soi-même, quand au moins un compte est partagé
  const [choix, setChoix] = useState(memoire.choix)
  const [essais, setEssais] = useState(memoire.essais)
  const foyer = budget?.foyer.id

  // Les rangements, faits ici ou sur un autre appareil. Une lecture partie avant un rangement fait ici ne l'efface pas.
  const ecritures = useRef(0)
  const relireChoix = useCallback(async () => {
    if (!foyer) return
    const n = ecritures.current
    const lus = await chargerChoix(foyer)
    if (n !== ecritures.current || JSON.stringify(lus) === JSON.stringify(memoire.choix)) return
    memoire.choix = lus
    setChoix(lus)
  }, [foyer])
  useAJour(() => { if (memoire.partage) relireChoix().catch(() => {}) })

  // Chacun ne voit que ses comptes et ceux du coffre commun. Le serveur ne donne déjà rien d'autre ; l'écran ne l'afficherait pas non plus.
  const relire = useCallback(async () => {
    const tout = await lirePartage(supabase)
    const comptes = tout?.comptes.filter((c) => c.proprietaire === null || c.proprietaire === moi)
    const lu = tout && comptes ? { ...tout, comptes, operations: tout.operations.filter((o) => comptes.some((c) => c.id === o.compte)) } : null
    if (lu) await relireChoix()
    const e = await etatPartage(supabase) // relu après : l'accès a pu se refermer pendant la lecture
    memoire.partage = e === 'ouvert' ? lu : null
    setRelie(await appareilRelie(supabase))
    if (e === 'ouvert') setPasse(false)
    setStatut(e)
    setPartage(memoire.partage)
  }, [relireChoix, moi])

  const avecCode = useCallback(async (code: string) => {
    await ouvrirAvecCode(supabase, code)
    if (moi) refuserReliure(moi)
    await relire()
  }, [moi, relire])

  useEffect(() => {
    if (!foyer || !moi) return
    let vivant = true
    // Un autre appareil a peut-être déjà reçu le code : on le sait avant de le redemander.
    const accord = accorderReliure(moi).catch(() => {})
    // En cas de panne, on ne montre rien de plus : le budget reste utilisable.
    const verifier = () => {
      if (document.hidden) return
      const table = () => supabase.from('banque_partages').select('id').limit(1)
      const qui = ['commun', moi]
      Promise.all(qui.map(async (qui) => {
        const { data } = await (qui === 'commun' ? table().is('user_id', null) : table().eq('user_id', qui))
        return data && { oui: data.length > 0 }
      })).then((l) => { if (!vivant) return; setVerifie(l.every(Boolean)); setPartages((avant) => qui.filter((x, i) => l[i]?.oui ?? avant.includes(x))) }, () => {})
      accord.then(relire).catch(() => etatPartage(supabase).then((e) => { if (vivant) setStatut(e) }, () => {}))
    }
    verifier()
    const minuteur = setInterval(verifier, RELIRE)
    document.addEventListener('visibilitychange', verifier)
    const arreter = surFermeture(() => { setPartage(null); setStatut('ferme'); relire().catch(() => {}) })
    return () => { vivant = false; clearInterval(minuteur); document.removeEventListener('visibilitychange', verifier); arreter() }
  }, [foyer, moi, relire])

  const noter = useCallback(async (n: Choix[]) => {
    if (!foyer || !choix) { memoire.essais = remplacer(memoire.essais, n); setEssais(memoire.essais); return }
    ecritures.current++
    try { await enregistrerChoix(foyer, n) } finally { ecritures.current++ }
    setChoix((l) => (memoire.choix = remplacer(l ?? [], n)))
  }, [foyer, choix])

  const etat = useMemo((): Etat | null => {
    const comptes = partage?.comptes.filter((c) => c.proprietaire === null) ?? []
    if (!budget || !partage || !comptes.length) return budget
    const faits = choix ?? essais
    const rangees = ranger(partage, budget.brutes, faits)
    const fusion = (a: Annuel) => fusionner(a, rangees, budget.brutes)
    const vues = dejaSaisies(rangees, budget.depenses, new Set(budget.brutes.filter((c) => c.portee === 'commun').map((c) => c.id)))
    const annoter = async (o: { id: string }, texte: string) => { await enregistrerNote(budget.foyer.id, 'commun', o.id, texte); await recharger() }
    // Le rangement d'une entrée commune commence par « commun: » : il est à tout le foyer, pas à la personne qui l'a fait.
    const entrees = rangerSuivi({ comptes, operations: entreesCommunes(partage) }, null,
      faits.filter((c) => c.sous?.startsWith(COMMUN)).map((c) => ({ ...c, sous: c.sous!.slice(COMMUN.length) })))
    const livret = livretParmi(comptes)
    return { ...budget, ...fusion(budget), banque: {
      noter: annoter,
      entrees: { comptes: entrees, rubriques: rubriquesAvec([], budget.apparences), notes: budget.notes, noter: annoter,
        classer: (o, sous, tout) => noter(choixPour(o, null, tout, entrees.operations, faits, COMMUN + sous)) },
      livret: livret && { nom: livret.nom, solde: livret.solde, mouvements: partage.operations.filter((o) => o.compte === livret.id) },
      comptes, maj: partage.maj, rangees, fusion, provisoire: !choix && essais.length > 0,
      aClasser: rangees.filter((o) => o.etat === 'a_classer' && !vues.has(o.id)),
      classer: (o, categorie, tout) => noter(choixPour(o, categorie, tout, rangees, faits)),
      async creer(o, { nom, icone, teinte, groupe }, tout) {
        // Une catégorie naît avec une sous-catégorie du même nom : c'est elle qui reçoit les dépenses et le budget.
        const theme = groupe ?? await ajouterTheme(budget.foyer.id, { nom, icone, teinte })
        // Elle commence l'année de la plus ancienne dépense rangée dedans.
        const concernees = tout ? semblables(o, rangees) : [o]
        const debut = concernees.map((x) => x.date.slice(0, 4)).sort()[0]
        const nouvelle = { id: crypto.randomUUID(), nom, genre: 'variable' as const, montant: 0, periodicite: 'mensuel' as const, jour: null, icone, theme, couleur: 'sable',
          portee: 'commun' as const, personne: null, ...(debut < `${new Date().getFullYear()}` && { cree_le: `${debut}-01-01T12:00:00Z` }) }
        const ordre = Math.max(0, ...budget.brutes.map((c) => c.ordre)) + 1
        await ajouterCategories(budget.foyer.id, [nouvelle], null, ordre)
        const n = choixPour(o, nouvelle.id, tout, rangees, faits)
        const deplacees = new Set(concernees.map((x) => x.id))
        const apres = ranger(partage, [...budget.brutes, { ...nouvelle, foyer_id: budget.foyer.id, ordre, archivee: false }], remplacer(faits, n))
        try { await noter([...n, ...figer(rangees, apres).filter((c) => !deplacees.has(c.operation))]) } finally { await recharger() }
      },
    } }
  }, [budget, partage, choix, essais, noter, recharger])

  return { etat, noter, choix: choix ?? essais, provisoire: !choix && essais.length > 0, partage, statut, partages, relire, relie, avecCode,
    communFerme: partages.includes('commun') && !!statut && statut !== 'ouvert',
    // Rien de partagé : rien à ouvrir.
    verrouille: statut === 'ferme' && relie && !passe && !(verifie && !partages.length), passer: () => setPasse(true) }
}

export function AccueilBanque({ acces, ...props }: ComponentProps<typeof Accueil> & { acces: Acces }) {
  const { portee, vue = 'mois' } = props
  const { partage, statut: etat, partages, relire, relie } = acces
  const [message, setMessage] = useState('')
  const [occupe, setOccupe] = useState(false)
  const [code, setCode] = useState('')
  const commun = portee === 'commun'
  const analyse = vue === 'mois' || commun

  const faire = async (f: () => Promise<void>) => {
    setOccupe(true)
    setMessage('')
    try { await f(); await relire() } catch (e) { setMessage((e as Error).message) } finally { setOccupe(false) }
  }
  const avecCode = () => faire(async () => { await acces.avecCode(code); setCode('') })
  const faceId = () => faire(async () => { await activerFaceId(supabase); await envoyerReliure(props.moi.user_id) })

  const visible = analyse && partage?.comptes.some((c) => c.proprietaire === (commun ? null : portee)) ? partage : null
  const { rubriques: persos, apparences, notes, foyer } = props.etat
  const { choix, noter } = acces
  const banque = useMemo((): Banque | undefined => {
    if (!visible || commun) return undefined
    const comptes = rangerSuivi(visible, portee, choix)
    return {
      comptes, rubriques: rubriquesAvec(persos, apparences, portee), notes,
      async noter(o, texte) { await enregistrerNote(foyer.id, portee, o.id, texte); await props.recharger() },
      classer: (o, sous, tout) => noter(choixPour(o, null, tout, comptes.operations, choix, sous)),
      async creer({ nom, icone, teinte, groupe }, entree) {
        const id = crypto.randomUUID()
        await ajouterRubriquePerso(foyer.id, { id, parent: groupe ?? null, nom, icone, teinte, entree })
        await props.recharger()
        return groupe ? id : `${id}-autres`
      },
    }
  }, [visible, commun, portee, choix, noter, persos, apparences, notes, foyer.id, props.recharger])

  return <>
    {analyse && partages.includes(portee) && !visible && etat && etat !== 'ouvert' && (
      <div className="page" style={{ paddingBottom: 0 }}>
        <div className="fiche">
          <h2 className="h2">{commun ? 'Ouvrir le compte commun' : 'Comptes de Nido Banque'}</h2>
          {commun && <p className="muted">Pour l'instant, ce budget ne compte que les dépenses saisies à la main et les charges estimées.</p>}
          {message && <p className="erreur" role="alert">{message}</p>}
          {etat === 'ferme' && <button className="bouton" disabled={occupe} onClick={() => faire(() => ouvrirAvecFaceId(supabase))}>Ouvrir avec Face ID</button>}
          <details open={etat === 'a_relier'}>
            <summary className="muted">{etat === 'ferme' ? 'Ouvrir avec le code' : 'Cet appareil ne connaît pas encore le code. Il est dans Nido Banque, Réglages, « Partager avec Homy ».'}</summary>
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
        {acces.provisoire && <p className="muted">Tes rangements ne sont pas encore enregistrés : ils s’effacent quand tu quittes Homy.</p>}
        {!relie && sansFaceId() ? <p className="muted">Ici, Homy ne peut pas utiliser Face ID ou Touch ID : le code est redemandé à chaque ouverture. Sur Mac, ouvre plutôt Homy dans Safari.</p> : relie ? <button className="lien" onClick={fermerAcces}>Verrouiller Homy</button> : (
          <div className="fiche">
            <h2 className="h2">Ne plus saisir le code</h2>
            <p className="muted">Homy demandera Face ID ou Touch ID à l'ouverture, ici et sur tes autres appareils Apple. Sans cela, il faut redonner le code à chaque fois.</p>
            <button className="bouton" disabled={occupe} onClick={faceId}>Activer Face ID ou Touch ID</button>
          </div>
        )}
      </div>
    )}
    <Accueil {...props} banque={banque} />
  </>
}
