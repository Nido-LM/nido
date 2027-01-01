import { lazy, Suspense, useState } from 'react'
import type { Etat } from '../jeux/nid/logique'
import type { SouvenirDate } from '../jeux/nid/Vue'
import type { LigneBilan, Partenaire } from '../lib/salons'
import { ajouter, lirePalmares } from '../lib/huisclos'
import type { Partie } from '../noyau/partie'
import { reseauLocal } from '../noyau/reseau'
import { VueAccueil } from './Accueil'
import { Echecs } from './Echecs'
import { HuisClos } from './HuisClos'
import { Nid } from './Nid'
import type { SourceQuestions } from './Questions'
import { Salon } from './Salon'
import { Tarot } from './Tarot'

const Ambrelune = lazy(() => import('../ambrelune/ui/Ambrelune').then((m) => ({ default: m.Ambrelune })))
/**
 * Essai en local sans serveur (npm run dev), dans deux onglets du même navigateur :
 *   /jeux/?demo=hote   et   /jeux/?demo=invite     (&retard=80 simule la latence d'internet, &accueil pour la page d'accueil, &seul pour les échecs contre l'ordinateur, &tarot pour le tarot, &huisclos pour les enquêtes (&ia : fausse IA), &nid pour Notre nid, &ambre pour Ambrelune)
 * Absent de la version en ligne.
 */
const GENS: Partenaire[] = [
  { user_id: 'l', nom: 'Léa', avatar: '🦊', ami: true, salon: 's', invitation: true, jeu: 'fil', manches: 12, dernier: null },
  { user_id: 't', nom: 'Tom', avatar: '🐻', ami: true, salon: null, invitation: false, jeu: null, manches: 3, dernier: null },
  { user_id: 'j', nom: 'Julie', avatar: null, ami: false, salon: null, invitation: false, jeu: null, manches: 0, dernier: null },
]
const CLE = 'jeux-demo-bilan'
const CLE_F = 'jeux-demo-favoris'
const CLE_Q = 'jeux-demo-questions'
const ecrites = (): { id: string; q: string; r: string[]; de: string }[] => JSON.parse(localStorage.getItem(CLE_Q) ?? '[]')
const lignes = (): LigneBilan[] => JSON.parse(localStorage.getItem(CLE) ?? '[]')

export function Demo() {
  const q = new URLSearchParams(location.search)
  const hote = q.get('demo') !== 'invite'
  const [accueil, setAccueil] = useState(q.has('accueil'))
  const [seul, setSeul] = useState(q.has('seul'))
  const [favoris, setFavoris] = useState<string[]>(() => JSON.parse(localStorage.getItem(CLE_F) ?? '[]'))
  const [tarot, setTarot] = useState(q.has('tarot'))
  const [huis, setHuis] = useState(q.has('huisclos'))
  const [nid, setNid] = useState(q.has('nid'))
  const salon = q.get('salon') ?? 'demo'
  const [ambre, setAmbre] = useState(q.has('ambre'))
  if (ambre) return <Suspense><Ambrelune uid={hote ? 'demo-hote' : 'demo-invite'} admin ami={q.has('seul') ? undefined : { nom: hote ? 'Léa' : 'Max', reseau: () => reseauLocal(`${salon}:ambre`, hote ? 'hote' : 'invite', Number(q.get('retard')) || 0) }} quitter={() => { setAmbre(false); setAccueil(true) }} /></Suspense>
  if (huis) return <HuisClos quitter={() => { setHuis(false); setAccueil(true) }} serveur={{
    lire: async () => lirePalmares(JSON.parse(localStorage.getItem('jeux-demo-huis') ?? '{}')),
    noter: async (i, k) => { const p = ajouter(lirePalmares(JSON.parse(localStorage.getItem('jeux-demo-huis') ?? '{}')), i, k); localStorage.setItem('jeux-demo-huis', JSON.stringify(p)); return p },
    source: async () => (q.has('ia') ? { id: 'gemini', nom: 'Gemini' } : null),
    demander: async (_s, _c, t) => { await new Promise((ok) => setTimeout(ok, 1500)); const d = JSON.parse(t); return '```json\n' + JSON.stringify({ titre: 'Essai de Gemini', accroche: 'Une phrase écrite ailleurs, pour essayer.', metiers: { [d.victime]: 'grand témoin' }, aveu: `${d.coupable} avoue : c’était un essai.` }) + '\n```' },
  }} />
  if (tarot) return <Tarot nom="Max" avatar="🦊" quitter={() => { setTarot(false); setAccueil(true) }} />
  if (seul) return <Echecs nom="Max" quitter={() => { setSeul(false); setAccueil(true) }} />
  const [moiNom, luiNom] = hote ? ['Max', 'Léa'] : ['Léa', 'Max']
  const cleNid = `jeux-demo-nid:${salon}`, cleAlbum = `jeux-demo-album:${salon}`
  const lireNid = () => JSON.parse(localStorage.getItem(cleNid) ?? 'null') as Etat | null
  if (nid)
    return (
      <Nid qui={hote ? 0 : 1} moi={moiNom} autre={luiNom} reseau={() => reseauLocal(`${salon}:nid`, hote ? 'hote' : 'invite', Number(q.get('retard')) || 0)}
        lire={async () => lireNid()}
        sauver={async (e) => { // même règle que la fonction SQL jeux_monde_sauver
          const l = lireNid()
          if (l && !(l.sid === e.sid ? l.n <= e.n : e.lignee.some((x) => x.s === l.sid && l.n <= x.n))) return false
          const album = JSON.parse(localStorage.getItem(cleAlbum) ?? '[]') as SouvenirDate[]
          localStorage.setItem(cleAlbum, JSON.stringify([...album, ...e.album.filter((a) => !album.some((b) => b.k === a.k)).map((a) => ({ ...a, quand: new Date().toISOString() }))]))
          localStorage.setItem(cleNid, JSON.stringify(e))
          return true
        }}
        album={async () => JSON.parse(localStorage.getItem(cleAlbum) ?? '[]')} inviter={async () => {}} arrive={() => {}} quitter={() => { setNid(false); setAccueil(true) }} />
    )
  if (accueil) return <VueAccueil favoris={favoris} changerFavoris={(l) => { setFavoris(l); localStorage.setItem(CLE_F, JSON.stringify(l)) }} nids={lireNid() ? [{ salon, autre: 'l', nom: luiNom, avatar: '🦊', minute: lireNid()!.minute, maj_le: '' }] : []} nid={() => setNid(true)} gens={GENS} erreur={null} jouer={async (_a, j) => { setAccueil(false); if (j === 'ambre') setAmbre(true); else setNid(j === 'nid') }} seul={(j) => (j === 'ambre' ? setAmbre(true) : j === 'huisclos' ? setHuis(true) : j === 'tarot' ? setTarot(true) : setSeul(true))} decliner={async () => {}} />
  const moi = hote ? 'hote' : 'invite'
  const source: SourceQuestions = {
    lire: async () => ecrites().map(({ de, ...x }) => ({ ...x, mienne: de === moi })),
    ajouter: async (_s, q, r) => localStorage.setItem(CLE_Q, JSON.stringify([...ecrites(), { id: crypto.randomUUID(), q, r, de: moi }])),
    retirer: async (id) => localStorage.setItem(CLE_Q, JSON.stringify(ecrites().filter((x) => x.id !== id))),
  }
  const cleEtat = `jeux-demo-etat:${salon}`
  return (
    <Salon
      salon={{ id: salon, hote, autre: hote ? 'invite' : 'hote', nom: hote ? 'Léa' : 'Max', avatar: null, jeu: null, etat: hote ? JSON.parse(sessionStorage.getItem(cleEtat) ?? 'null') : null }}
      moi={hote ? 'Max' : 'Léa'}
      reseau={() => reseauLocal(salon, hote ? 'hote' : 'invite', Number(q.get('retard')) || 0)}
      sauver={async (p) => sessionStorage.setItem(cleEtat, JSON.stringify(p))}
      terminer={async (p: Partie) => {
        const l = lignes()
        const n = { jeu: p.jeu!, niveau: p.niveau, parties: 1, victoires: p.bilan!.gagne ? 1 : 0, etoiles: p.bilan!.etoiles, score: p.bilan!.score, duree_s: p.bilan!.duree }
        const i = l.findIndex((x) => x.jeu === n.jeu && x.niveau === n.niveau)
        if (i < 0) l.push(n)
        else l[i] = { ...l[i], parties: l[i].parties + 1, victoires: l[i].victoires + n.victoires, etoiles: Math.max(l[i].etoiles, n.etoiles) }
        localStorage.setItem(CLE, JSON.stringify(l))
      }}
      bilan={async () => lignes()} source={source}
      arrive={() => {}} relancer={async () => {}} quitter={() => setAccueil(true)} nid={() => setNid(true)}
    />
  )
}
