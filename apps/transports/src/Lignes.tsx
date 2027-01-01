import { useState } from 'react'
import { useServeur } from './lib/serveur'
import { etats, message, trains } from './donnees'
import { useMaintenant } from './horloge'
import { Pastille } from './Pastille'
import { cleEtat, COURT, dans, type Etat, heure, type Info, jour, type Ligne, partis, pour, prochain, type Reglages, retard, sens, sensDuMoment, type Train, type Trajet, verdict } from './transports'

/** L'écran d'ouverture : ma ligne marche ou pas, mon prochain train, puis les autres lignes. */
export function Lignes({ reglages, changer }: { reglages: Reglages; changer: () => void }) {
  const { lignes, trajet } = reglages
  const maintenant = useMaintenant()
  const ids = lignes.map((l) => l.id).join()
  const { donnees, erreur, pret, recharger } = useServeur(ids, () => etats(lignes), { periode: 2 * 60_000 })
  const premiere = lignes.find((l) => l.id === trajet?.ligne) ?? lignes[0]
  // Une lecture ratée garde l'ancienne à l'écran, mais pas au-delà d'un quart d'heure.
  const etat = (l: Ligne): Etat | null => {
    const e = donnees?.etats[l.id]
    return e && maintenant - Date.parse(e.lu_le) < 15 * 60_000 ? e : null
  }
  const e = etat(premiere)
  const souci = erreur ? message(erreur) : donnees?.erreur
  return (
    <>
      <section className={`t-verdict t-e-${pret ? cleEtat(e) : 'attente'}`} aria-live="polite">
        <Pastille ligne={premiere} />
        <h1>{pret ? verdict(premiere, e) : 'Je regarde…'}</h1>
        {e && e.infos[0] && e.etat !== 'normal' && <p>{e.infos[0].titre}</p>}
        {pret && !e && <p>{souci ?? 'Île-de-France Mobilités ne répond pas.'} <button className="t-lien" onClick={() => void recharger()}>Réessayer</button></p>}
        {e && <p className="t-petit">Vu à {heure(e.lu_le)}</p>}
      </section>
      {trajet && <ProchainsTrains trajet={trajet} maintenant={maintenant} />}
      <section className="t-carte">
        {[premiere, ...lignes.filter((l) => l !== premiere)].map((l) => <UneLigne key={l.id} ligne={l} etat={etat(l)} pret={pret} />)}
      </section>
      <button className="t-doux t-changer" onClick={changer}>Changer mes lignes ou mon trajet</button>
      <p className="t-petit t-source">Données Île-de-France Mobilités</p>
    </>
  )
}

function ProchainsTrains({ trajet, maintenant }: { trajet: Trajet; maintenant: number }) {
  const [choix, setChoix] = useState<'aller' | 'retour' | null>(null)
  const actuel = choix ?? sensDuMoment(maintenant)
  const t = sens(trajet, actuel)
  const { donnees, erreur, pret, recharger } = useServeur(`${t.ligne}:${t.de.id}:${t.vers.id}`, () => trains(t), { periode: 60_000 })
  const liste = partis(donnees?.trains ?? [], maintenant)
  const p = prochain(liste, maintenant)
  return (
    <section className="t-carte t-trains">
      <div className="t-sens" role="radiogroup" aria-label="Sens du trajet">
        {(['aller', 'retour'] as const).map((s) => <button key={s} role="radio" aria-checked={s === actuel} onClick={() => setChoix(s)}>Vers {pour(sens(trajet, s).vers)}</button>)}
      </div>
      {p ? (
        <div className="t-prochain">
          <p className="t-discret">Prochain train de {t.de.nom}</p>
          <p className="t-grand"><strong>{heure(p.attendu)}</strong><span>{dans(p.attendu, maintenant)}</span></p>
          <Detail t={p} />
        </div>
      ) : (
        <p className="t-discret">{!pret ? 'Je cherche les trains…' : erreur ? <>{message(erreur)} <button className="t-lien" onClick={() => void recharger()}>Réessayer</button></> : 'Aucun train annoncé dans les prochaines heures.'}</p>
      )}
      {liste.some((x) => x !== p) && (
        <ul className="t-suite">
          {liste.filter((x) => x !== p).slice(0, 4).map((x) => (
            <li key={`${x.prevu}${x.destination}`} className={x.etat === 'supprime' ? 't-supprime' : ''}>
              <b>{heure(x.attendu)}</b><Detail t={x} /><span>{x.etat === 'supprime' ? '' : dans(x.attendu, maintenant)}</span>
            </li>
          ))}
        </ul>
      )}
      {donnees && !donnees.direct && <p className="t-petit">Le direct ne répond pas : ce sont les horaires prévus.</p>}
    </section>
  )
}

export function Detail({ t }: { t: Train }) {
  const mots = {
    heure: 'À l’heure', prevu: 'Horaire prévu', supprime: 'Supprimé', retard: `Retard de ${retard(t)} min`,
  }[t.etat]
  return <span className={`t-detail t-d-${t.etat}`}>{mots}{t.voie && t.etat !== 'supprime' ? ` · voie ${t.voie}` : ''}</span>
}

function UneLigne({ ligne, etat, pret }: { ligne: Ligne; etat: Etat | null; pret: boolean }) {
  const cle = cleEtat(etat)
  const messages = etat ? [...etat.infos, ...etat.avenir] : []
  const tete = <><Pastille ligne={ligne} /><span className="t-etat"><i className={`t-point t-p-${pret ? cle : 'attente'}`} />{pret ? COURT[cle] : '…'}</span></>
  if (!messages.length) return <div className="t-ligne">{tete}</div>
  return (
    <details className="t-ligne">
      <summary>{tete}<span className="t-petit">{messages.length} message{messages.length > 1 ? 's' : ''}</span></summary>
      {etat!.infos.map((i) => <Message key={i.id} info={i} />)}
      {etat!.avenir.map((i) => <Message key={i.id} info={i} avenir />)}
    </details>
  )
}

function Message({ info, avenir }: { info: Info; avenir?: boolean }) {
  return (
    <article>
      {avenir && info.debut && <p className="t-petit">{info.travaux ? 'Travaux' : 'À venir'} : {jour(info.debut)} à partir de {heure(info.debut)}</p>}
      <h3>{info.titre}</h3>
      {info.texte && <p className="t-texte selectionnable">{info.texte}</p>}
    </article>
  )
}
