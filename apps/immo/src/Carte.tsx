import { useState } from 'react'
import type { Avis, Fiche } from './immo'

const euros = (n: number) => `${n.toLocaleString('fr-FR')}00A0€`

export function Carte({ f, noter }: { f: Fiche; noter: (id: string, avis: Avis) => void }) {
  const [n, setN] = useState(0)
  const [cassees, setCassees] = useState<string[]>([])
  const [tout, setTout] = useState(false)
  const photos = f.photos.filter((p) => !cassees.includes(p))
  const photo = photos[n % (photos.length || 1)]
  const infos = [f.surface && `${Math.round(f.surface)} m²`, f.pieces && `${f.pieces} pièce${f.pieces > 1 ? 's' : ''}`, f.terrain && `terrain ${Math.round(f.terrain).toLocaleString('fr-FR')} m²`].filter(Boolean)
  const ecart = f.ecart === null ? null : Math.round(f.ecart * 100)

  return (
    <li className="carte">
      <div className="photo">
        {photo
          // Les photos restent chez le site d'annonces ; on ne lui dit pas d'où on vient.
          ? <img src={photo} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setCassees((c) => [...c, photo])} />
          : <span aria-hidden="true">🏚️</span>}
        {photos.length > 1 && <button className="suivante" onClick={() => setN((n + 1) % photos.length)} aria-label="Photo suivante">{(n % photos.length) + 1}/{photos.length} ›</button>}
        {f.nouvelle && <span className="neuve">Nouvelle</span>}
      </div>
      <div className="corps">
        <div className="prix">
          <strong>{euros(f.prix)}</strong>
          {f.prixInitial && <s>{euros(f.prixInitial)}</s>}
          {f.m2 && <span className="discret">{euros(f.m2)}/m²</span>}
        </div>
        {ecart !== null && f.ventes && (
          <p className={ecart <= -15 ? 'affaire' : 'discret'}>
            {ecart < 0 ? `${-ecart} % sous` : ecart > 0 ? `${ecart} % au-dessus de` : 'Au niveau de'} la médiane des ventes ({euros(f.ventes)}/m²)
          </p>
        )}
        <h2>{f.ville || f.titre}{f.km !== null && <small> à {f.km < 1 ? 'moins de 1' : Math.round(f.km)} km</small>}</h2>
        {infos.length > 0 && <p>{infos.join(', ')}</p>}
        <p className="etats">
          <span className={f.travaux}>{f.travaux === 'gros' ? 'Gros travaux' : 'À rénover'}</span>
          {f.dpe && <span>DPE {f.dpe}</span>}
        </p>
        {f.texte && <p className={tout ? 'texte entier' : 'texte'}>{f.texte}</p>}
        {f.texte.length > 140 && <button className="lien" onClick={() => setTout(!tout)}>{tout ? 'Réduire' : 'Lire la suite'}</button>}
        <div className="gestes">
          {f.liens[0] && <a className="bouton principal" href={f.liens[0].url} target="_blank" rel="noopener noreferrer">Voir l’annonce</a>}
          <button className="rond" aria-pressed={f.avis === 'favori'} aria-label="Favori" onClick={() => noter(f.id, f.avis === 'favori' ? null : 'favori')}>{f.avis === 'favori' ? '★' : '☆'}</button>
          <button className="doux" onClick={() => noter(f.id, f.avis === 'masque' ? null : 'masque')}>{f.avis === 'masque' ? 'Remettre' : 'Masquer'}</button>
        </div>
        {f.liens.length > 1 && <p className="discret">Aussi sur {f.liens.slice(1).map((l, i) => <span key={l.url}>{i > 0 && ', '}<a href={l.url} target="_blank" rel="noopener noreferrer">{l.site}</a></span>)}</p>}
      </div>
    </li>
  )
}
