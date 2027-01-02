import { useCallback, useEffect, useState, type ComponentProps } from 'react'
import { supabase } from '../lib/supabase'
import { activerFaceId, etatPartage, fermerAcces, lirePartage, ouvrirAvecCode, ouvrirAvecFaceId, surFermeture, type Partage } from '../lib/banque'
import { RUBRIQUES, type Rubrique } from '../lib/rubriques'
import { Accueil } from './Accueil'

// Le raccord entre Nido Banque et l'écran « Analyse » (Suivi.tsx). Mode d'emploi : docs/banque/homy.md.
// Tant qu'une personne n'a rien partagé depuis Nido Banque, son onglet reste exactement comme avant.
// Rien n'est enregistré ici : les comptes et les rangements ne vivent qu'en mémoire, jusqu'à la fermeture de la page.
const memoire: { partage: Partage | null; sous: Record<string, string>; rubriques: Rubrique[] } = { partage: null, sous: {}, rubriques: RUBRIQUES }
surFermeture(() => { memoire.partage = null })

const RELIRE = 3 * 60_000

export function AccueilBanque(props: ComponentProps<typeof Accueil>) {
  const { portee, moi, vue = 'mois' } = props
  const [partage, setPartage] = useState(memoire.partage)
  const [etat, setEtat] = useState<Awaited<ReturnType<typeof etatPartage>> | null>(null)
  const [partagee, setPartagee] = useState<string | null>(null) // la personne affichée, si elle partage au moins un compte
  const [relie, setRelie] = useState(true) // Face ID déjà en place, ou pas encore proposé
  const [message, setMessage] = useState('')
  const [occupe, setOccupe] = useState(false)
  const [code, setCode] = useState('')
  const [, redessiner] = useState(0)
  const analyse = vue === 'mois' && portee !== 'commun'

  const relire = useCallback(async () => {
    const lu = await lirePartage(supabase)
    const e = await etatPartage(supabase) // relu après : l'accès a pu se refermer pendant la lecture
    memoire.partage = e === 'ouvert' ? lu : null
    setEtat(e)
    setPartage(memoire.partage)
  }, [])

  useEffect(() => {
    if (!analyse) return
    let vivant = true
    // En cas de panne, on ne montre rien de plus : le budget reste utilisable.
    const verifier = () => {
      if (document.hidden) return
      supabase.from('banque_partages').select('id').eq('user_id', portee).limit(1)
        .then(({ data }) => { if (vivant && data) setPartagee(data.length ? portee : null) })
      relire().catch(() => etatPartage(supabase).then((e) => { if (vivant) setEtat(e) }, () => {}))
    }
    verifier()
    const minuteur = setInterval(verifier, RELIRE)
    document.addEventListener('visibilitychange', verifier)
    const arreter = surFermeture(() => { setPartage(null); setCode(''); relire().catch(() => {}) })
    return () => { vivant = false; clearInterval(minuteur); document.removeEventListener('visibilitychange', verifier); arreter() }
  }, [analyse, portee, moi.user_id, relire])

  const faire = async (f: () => Promise<void>) => {
    setOccupe(true)
    setMessage('')
    try { await f(); await relire() } catch (e) { setMessage((e as Error).message) } finally { setOccupe(false) }
  }
  const avecCode = () => faire(async () => { await ouvrirAvecCode(supabase, code); setCode(''); setRelie(false) })

  const visible = analyse && partage?.comptes.some((c) => c.proprietaire === portee) ? partage : null
  const banque = visible ? {
    comptes: { comptes: visible.comptes, operations: visible.operations.map((o) => (memoire.sous[o.id] ? { ...o, sous: memoire.sous[o.id] } : o)) },
    rubriques: memoire.rubriques,
    classer(ids: string[], sous: string) { for (const id of ids) memoire.sous[id] = sous; redessiner((n) => n + 1) },
    changerRubriques(l: Rubrique[]) { memoire.rubriques = l; redessiner((n) => n + 1) },
  } : undefined
  const provisoire = Object.keys(memoire.sous).length > 0 || memoire.rubriques !== RUBRIQUES

  return <>
    {analyse && partagee === portee && !visible && etat && etat !== 'ouvert' && (
      <div className="page" style={{ paddingBottom: 0 }}>
        <div className="fiche">
          <h2 className="h2">Comptes de Nido Banque</h2>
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
