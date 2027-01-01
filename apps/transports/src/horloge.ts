import { useEffect, useState } from 'react'

/** L'heure, redonnée toutes les 10 secondes : les minutes restantes défilent sans relire le serveur. */
export function useMaintenant(): number {
  const [t, setT] = useState(Date.now)
  useEffect(() => {
    const dire = () => setT(Date.now())
    const i = setInterval(dire, 10_000)
    document.addEventListener('visibilitychange', dire)
    return () => { clearInterval(i); document.removeEventListener('visibilitychange', dire) }
  }, [])
  return t
}
