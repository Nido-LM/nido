import { useCallback, useEffect, useRef, useState } from 'react'
import { LockSimpleIcon } from '@phosphor-icons/react'
import { supabase } from '../lib/supabase'
import { ouvrirAvecFaceId } from '../lib/banque'

// À l'ouverture de Homy, sur un appareil déjà relié : Face ID, puis tout reste affiché. Jamais un budget à moitié compté sans le dire.
export function Verrou({ relire, passer, avecCode }: { relire(): Promise<void>; passer(): void; avecCode(code: string): Promise<void> }) {
  const [message, setMessage] = useState('')
  const [occupe, setOccupe] = useState(false)
  const [code, setCode] = useState('')
  const essaye = useRef(false)
  const ouvrir = useCallback(async (seul = false) => {
    if (!seul) setOccupe(true)
    setMessage('')
    try { await ouvrirAvecFaceId(supabase); await relire() }
    // Certains navigateurs attendent un geste : l'essai automatique échoue alors sans bruit, et le bouton reste.
    catch (e) { if (!seul) setMessage((e as Error).message) } finally { if (!seul) setOccupe(false) }
  }, [relire])
  const saisir = async () => {
    setOccupe(true)
    setMessage('')
    try { await avecCode(code) } catch (e) { setMessage((e as Error).message); setOccupe(false) }
  }
  useEffect(() => {
    const essayer = () => { if (document.hidden || essaye.current) return; essaye.current = true; void ouvrir(true) }
    essayer()
    document.addEventListener('visibilitychange', essayer)
    return () => document.removeEventListener('visibilitychange', essayer)
  }, [ouvrir])
  return (
    <main className="page etroite verrou">
      <span className="rond"><LockSimpleIcon weight="fill" size={28} aria-hidden /></span>
      <h1 className="titre">Homy</h1>
      <p className="muted">Ouvre avec Face ID ou Touch ID pour voir le budget et les dépenses.</p>
      {message && <p className="erreur" role="alert">{message}</p>}
      <button className="bouton" disabled={occupe} onClick={() => void ouvrir()}>Ouvrir</button>
      <details>
        <summary className="muted">Ça ne marche pas ? Ouvrir avec le code</summary>
        <form className="fiche champ" onSubmit={(e) => { e.preventDefault(); void saisir() }}>
          <input type="text" name="username" autoComplete="username" value="Comptes du foyer" readOnly hidden />
          <label className="champ">Code de partage
            <input type="password" autoComplete="current-password" required value={code} onChange={(e) => setCode(e.target.value)} /></label>
          <button className="bouton" disabled={occupe}>Ouvrir avec le code</button>
        </form>
      </details>
      <button className="bouton neutre" disabled={occupe} onClick={passer}>Continuer sans les comptes</button>
    </main>
  )
}
