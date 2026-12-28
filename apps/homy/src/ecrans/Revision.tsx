import { useEffect, useState } from 'react'
import { IconArrowLeft, IconChevronRight, IconCalendarCheck } from '@tabler/icons-react'
import { anneeAPreparer, budgetMensuel, dansPortee, euros, lireMontant, pourAnnee, reelMoyen, type Budget, type Categorie, type Depense, type Reel } from '../lib/budget'
import { chargerAnnee, enregistrerBudgets, type Etat } from '../lib/donnees'
import { Icone } from '../icones'
import { sections, unite, type Ctx, type Ecran } from '../contexte'

const texte = (n: number) => (n ? String(n).replace('.', ',') : '')
const lire = (s: string) => (['', '0'].includes(s.trim()) ? 0 : lireMontant(s))

// Rappel de décembre et janvier, tant que les budgets de l'année ne sont pas enregistrés.
export function RappelRevision({ etat, aller }: { etat: Etat; aller(e: Ecran): void }) {
  const auj = new Date()
  const an = anneeAPreparer(auj)
  // Modifier une seule catégorie en janvier ne vaut pas préparation : il faut une ligne pour chacune.
  const reste = etat.brutes.some((c) => !c.archivee && !(c.cree_le && Number(c.cree_le.slice(0, 4)) >= an)
    && !etat.budgets.some((b) => b.categorie_id === c.id && b.annee === an))
  if (![0, 11].includes(auj.getMonth()) || !reste) return null
  return (
    <div className="liste groupe">
      <button className="item" onClick={() => aller({ nom: 'revision', an })}>
        <span className="rond"><IconCalendarCheck size={16} /></span>
        <span className="nom">Préparer les budgets de {an}<br /><span className="sous">Compare avec {an - 1} et ajuste chaque montant</span></span>
        <IconChevronRight size={18} className="chevron" aria-hidden />
      </button>
    </div>
  )
}

// Le formulaire de fin d'année : toutes les catégories, avec le budget et le réel de l'année d'avant.
export function Revision({ etat, aller, recharger, an, donnees }: Ctx & { an: number; donnees?: { depenses: Depense[]; reels: Reel[] } }) {
  const [annuel, setAnnuel] = useState(donnees ?? null)
  const [valeurs, setValeurs] = useState<Record<string, string>>({})
  const [erreur, setErreur] = useState('')
  const [enCours, setEnCours] = useState(false)

  useEffect(() => {
    if (!donnees) chargerAnnee(etat.foyer.id, an - 1).then(setAnnuel).catch((e) => setErreur((e as Error).message))
  }, [etat.foyer.id, an, donnees])

  const actives = etat.brutes.filter((c) => !c.archivee)
  const avant = pourAnnee(actives, etat.budgets, an - 1)
  const maintenant = pourAnnee(actives, etat.budgets, an)
  const valeur = (c: Categorie) => valeurs[c.id] ?? texte(maintenant.find((x) => x.id === c.id)!.montant)
  const total = (l: Categorie[]) => euros(l.reduce((s, c) => s + budgetMensuel(c), 0))

  const valider = async () => {
    const lignes = maintenant.map((c) => ({ categorie_id: c.id, annee: an, montant: lire(valeur(c)), periodicite: c.periodicite, parts: c.parts ?? null }))
    const faux = lignes.findIndex((l) => l.montant === null)
    if (faux >= 0) return setErreur(`${actives[faux].nom} : montant invalide, par exemple 400 ou 29,99.`)
    setEnCours(true)
    try {
      await enregistrerBudgets(etat.foyer.id, lignes as Budget[])
      await recharger()
      aller({ nom: 'budget' })
    } catch (e) { setErreur(`Pas enregistré : ${(e as Error).message}`); setEnCours(false) }
  }

  return (
    <main className="page etroite">
      <div className="ligne">
        <button className="retour" aria-label="Retour au budget" onClick={() => aller({ nom: 'budget' })}><IconArrowLeft size={18} /></button>
        <span className="muted">Budget</span>
        <span style={{ width: 40 }} />
      </div>
      <h1 className="titre">Budgets de {an}</h1>
      <p className="muted" style={{ margin: 0 }}>
        Les montants de {an - 1} sont déjà remplis : change seulement ce qui bouge. Touche « Réel » pour reprendre
        ce que vous avez vraiment dépensé en moyenne. {an - 1} garde ses propres budgets.
      </p>

      {sections(etat).map((s) => {
        const l = avant.filter((c) => dansPortee(c, s.portee))
        if (!l.length) return null
        return (
          <section key={s.portee} className="pile">
            <h2 className="h2">{s.titre}</h2>
            <div className="liste groupe">
              {l.map((c) => {
                const reel = annuel && reelMoyen(c, annuel.depenses, annuel.reels, an - 1, new Date())
                return (
                  <div key={c.id} className="item">
                    <span className="av"><Icone nom={c.icone} size={15} /></span>
                    <span className="nom">{c.nom}<br />
                      <span className="sous">{c.montant ? `${euros(c.montant)} ${unite(c)}` : 'Pas de montant'}</span>
                      {!!reel && (
                        <button className="lien" onClick={() => { setValeurs({ ...valeurs, [c.id]: texte(reel) }); setErreur('') }}
                          aria-label={`${c.nom} : reprendre la dépense réelle, ${euros(reel)}`}>
                          Réel {euros(reel)}
                        </button>
                      )}
                    </span>
                    <input className="montant-ligne" inputMode="decimal" placeholder="0" value={valeur(c)}
                      aria-label={`${c.nom}, ${an}, en euros ${unite(c)}`}
                      onChange={(e) => { setValeurs({ ...valeurs, [c.id]: e.target.value }); setErreur('') }} />
                    <span className="muted">€</span>
                  </div>
                )
              })}
            </div>
            <div className="ligne" style={{ padding: '0 4px' }}>
              <span className="muted">Total par mois, hors cagnottes</span>
              <span><span className="muted">{total(l)} → </span><b>{total(l.map((c) => ({ ...c, montant: lire(valeur(c)) ?? 0 })))}</b></span>
            </div>
          </section>
        )
      })}

      {erreur && <p className="erreur" role="alert">{erreur}</p>}
      <button className="bouton" disabled={enCours} onClick={valider}>{enCours ? 'Enregistrement…' : `Enregistrer les budgets de ${an}`}</button>
    </main>
  )
}
