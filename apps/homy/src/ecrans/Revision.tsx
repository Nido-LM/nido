import { useEffect, useMemo, useState } from 'react'
import { ArrowLeftIcon, CalendarCheckIcon, CaretRightIcon, PlusIcon } from '@phosphor-icons/react'
import { anneeAPreparer, budgetMensuel, convertir, dansPortee, debut, euros, finCategorie, lireBudget, pourAnnee, reelMoyen, type Budget, type Categorie, type Depense, type Genre, type Periodicite, type Portee, type Reel } from '../lib/budget'
import { ajouterCategories, annuelComplet, chargerAnnee, enregistrerBudgets, enregistrerCategorie, supprimerCategorie, type Etat, type NouvelleCategorie } from '../lib/donnees'
import { Icone } from '../icones'
import { caseTheme, theme, tousThemes } from '../themes'
import { Recherche } from './ChoixCategorie'
import { trouve } from '../lib/recherche'
import { Faux, montrerFaux } from './Faux'
import { onglets, UNITES, unite, type Ctx, type Ecran, type Membre } from '../contexte'

const texte = (n: number) => (n ? String(n).replace('.', ',') : '')
const lire = lireBudget

// Les frais perso de l'autre personne ne se voient pas : on n'y touche donc pas non plus.
const aMoi = (c: Categorie, moi: Membre) => c.portee === 'commun' || c.personne === moi.user_id

// Rappel de décembre et janvier, tant que les budgets de l'année ne sont pas enregistrés.
export function RappelRevision({ etat, moi, aller }: { etat: Etat; moi: Membre; aller(e: Ecran): void }) {
  const auj = new Date()
  const an = anneeAPreparer(auj)
  // Modifier une seule catégorie en janvier ne vaut pas préparation : il faut une ligne pour chacune.
  const reste = pourAnnee(etat.brutes, etat.budgets, an).some((c) => !c.archivee && aMoi(c, moi) && debut(c) < an
    && !etat.budgets.some((b) => b.categorie_id === c.id && b.annee === an))
  if (![0, 11].includes(auj.getMonth()) || !reste) return null
  return (
    <div className="groupe">
      <button className="item" onClick={() => aller({ nom: 'revision', an })}>
        <span className="rond"><CalendarCheckIcon weight="fill" size={20} /></span>
        <span className="nom">Préparer les budgets de {an}<br /><span className="sous">Une estimation, à partir de {an - 1}</span></span>
        <CaretRightIcon weight="bold" size={18} className="chevron" aria-hidden />
      </button>
    </div>
  )
}

// Un frais ajouté dans le formulaire, pas encore enregistré.
type Ajout = { cle: string; portee: Portee; nom: string; montant: string; type: string; theme: string }
const TYPES = { 'fixe-mensuel': 'Charge chaque mois', 'fixe-trimestriel': 'Charge tous les 3 mois', 'fixe-semestriel': 'Charge tous les 6 mois',
  'fixe-annuel': 'Charge une fois par an', 'variable-mensuel': 'Budget par mois', 'variable-trimestriel': 'Budget tous les 3 mois',
  'variable-semestriel': 'Budget tous les 6 mois', 'variable-annuel': 'Budget par an', 'cagnotte-mensuel': 'Cagnotte' }

const enCategorie = (a: Ajout): NouvelleCategorie => {
  const [genre, periodicite] = a.type.split('-') as [Genre, Periodicite]
  return { nom: a.nom.trim(), montant: lire(a.montant) ?? 0, genre, periodicite, theme: a.theme, jour: null, icone: 'circle', couleur: theme(a.theme).couleur,
    portee: a.portee === 'commun' ? 'commun' : 'perso', personne: a.portee === 'commun' ? null : a.portee }
}

// Le formulaire de fin d'année : toutes les catégories, avec le budget et le réel de l'année d'avant.
export function Revision({ etat, moi, aller, recharger, an, donnees }: Ctx & { an: number; donnees?: { depenses: Depense[]; reels: Reel[] } }) {
  const [lu, setAnnuel] = useState(donnees ?? null)
  const annuel = useMemo(() => (lu && etat.banque ? etat.banque.fusion(lu) : lu), [lu, etat.banque])
  const [valeurs, setValeurs] = useState<Record<string, string>>({})
  const [frequences, setFrequences] = useState<Record<string, Periodicite>>({})
  const [ajouts, setAjouts] = useState<Ajout[]>([])
  const [erreur, setErreur] = useState('')
  const [enCours, setEnCours] = useState(false)

  useEffect(() => {
    if (!donnees) chargerAnnee(etat.foyer.id, an - 1).then(setAnnuel).catch((e) => setErreur((e as Error).message))
  }, [etat.foyer.id, an, donnees])

  const courante = new Date().getFullYear()
  // Les frais de l'année, et ceux déjà supprimés à partir de cette année-là (on peut les remettre).
  const finie = (c: Categorie, a: number) => !!c.archivee_le && Number(c.archivee_le.slice(0, 4)) < a
  const actives = etat.brutes.filter((c) => !c.archivee && aMoi(c, moi) && debut(c) <= an && !finie(c, an - 1))
  const [retires, setRetires] = useState(() => new Set(actives.filter((c) => finie(c, an)).map((c) => c.id)))
  const basculer = (id: string) => { setRetires((avant) => { const s = new Set(avant); if (!avant.has(id)) s.add(id); else s.delete(id); return s }); setErreur('') }
  const modifier = (cle: string, o: Partial<Ajout>) => { setAjouts(ajouts.map((a) => (a.cle === cle ? { ...a, ...o } : a))); setErreur('') }
  const avant = pourAnnee(actives, etat.budgets, an - 1)
  const maintenant = pourAnnee(actives, etat.budgets, an)
  const prevue = (c: Categorie) => maintenant.find((x) => x.id === c.id)!
  const frequence = (c: Categorie) => frequences[c.id] ?? prevue(c).periodicite
  // Changer la fréquence convertit le montant déjà rempli ; un montant tapé à la main reste tel quel.
  const valeur = (c: Categorie) => valeurs[c.id] ?? texte(convertir(prevue(c).montant, prevue(c).periodicite, frequence(c)))
  const saisie = (c: Categorie): Categorie => ({ ...prevue(c), periodicite: frequence(c), montant: lire(valeur(c)) ?? 0 })
  const total = (l: Pick<Categorie, 'genre' | 'montant' | 'periodicite'>[]) => euros(l.reduce((s, c) => s + budgetMensuel(c), 0))

  const [q, setQ] = useState('') // cache des lignes, sans rien changer aux montants ni au total

  const valider = async () => {
    const lignes = maintenant.filter((c) => !retires.has(c.id)).map((c) => ({ categorie_id: c.id, annee: an, montant: lire(valeur(c)), periodicite: frequence(c), parts: c.parts ?? null }))
    const faux = lignes.findIndex((l) => l.montant === null)
    if (faux >= 0) {
      const c = maintenant.find((x) => x.id === lignes[faux].categorie_id)!
      setQ('') // la ligne peut être cachée par la recherche
      montrerFaux(c.id)
      return setErreur(`${c.nom} : « ${valeur(c).trim()} » n'est pas un montant. Écris par exemple 400 ou 29,99.`)
    }
    const incomplet = ajouts.find((a) => !a.nom.trim() || lire(a.montant) === null)
    if (incomplet) return setErreur(incomplet.nom.trim() ? `${incomplet.nom} : montant invalide, par exemple 400 ou 29,99.` : 'Donne un nom au nouveau frais, ou retire-le.')
    setEnCours(true)
    try {
      if (lignes.length) await enregistrerBudgets(etat.foyer.id, lignes as Budget[])
      // Ce qui a déjà servi cette année reste dans les mois écoulés.
      const annee = an === courante && retires.size ? await annuelComplet(etat, an) : null
      const servies = annee && new Set([...annee.depenses, ...annee.reels].map((x) => x.categorie_id))
      for (const c of actives) {
        const retire = retires.has(c.id)
        if (retire === finie(c, an)) continue
        if (retire && debut(c) > courante) await supprimerCategorie(c.id) // jamais commencé : rien à garder
        else await enregistrerCategorie({ id: c.id, foyer_id: etat.foyer.id, archivee: retire && an <= courante,
          archivee_le: !retire ? null : finCategorie(c, an, !!servies?.has(c.id), new Date()) })
      }
      if (ajouts.length) {
        await ajouterCategories(etat.foyer.id, ajouts.map((a) => ({ ...enCategorie(a), ...(an > courante && { cree_le: `${an}-01-01T12:00:00Z` }) })),
          null, Math.max(0, ...etat.brutes.map((c) => c.ordre)) + 1)
        setAjouts([]) // si la suite échoue, un nouvel essai ne les crée pas deux fois
      }
      await recharger()
      aller({ nom: 'budget', vue: 'annee', an })
    } catch (e) { setErreur(`Tout n'est pas enregistré, réessaie : ${(e as Error).message}`); setEnCours(false) }
  }

  return (
    <main className="page etroite">
      <div className="ligne entete">
        <button className="retour" aria-label="Retour au budget" onClick={() => aller({ nom: 'budget' })}><ArrowLeftIcon weight="bold" size={18} /></button>
        <div><h1>Budgets estimés pour {an}</h1></div>
        <span className="vis-a-vis" />
      </div>
      <p className="muted note">
        C'est une estimation : les montants de {an - 1} sont déjà remplis, change ce qui bouge (montant ou fréquence), supprime ce qui s'arrête et
        ajoute ce qui arrive. Tu pourras corriger quand tu veux, et {an - 1} garde ses propres budgets.
      </p>

      <Recherche q={q} chercher={setQ} />
      {onglets(moi).map((s) => {
        const l = avant.filter((c) => dansPortee(c, s.portee))
        const nouveaux = ajouts.filter((a) => a.portee === s.portee)
        return (
          <section key={s.portee} className="pile">
            <h2 className="h2">{s.nom}</h2>
            <div className="groupe">
              {l.filter((c) => trouve(q, c.nom, theme(c.theme).nom)).map((c) => {
                const moyen = annuel && reelMoyen(c, annuel.depenses, annuel.reels, an - 1, new Date())
                const reel = moyen && convertir(moyen, c.periodicite, frequence(c))
                const choisie = saisie(c)
                const nouveau = debut(c) === an
                if (retires.has(c.id)) return (
                  <div key={c.id} className="item retire">
                    <span className="av"><Icone nom={c.icone} size={20} /></span>
                    <span className="nom"><s>{c.nom}</s><br /><span className="sous">Supprimé en {an}{!nouveau && `, gardé dans ${an - 1}`}</span></span>
                    <button className="lien" aria-label={`Remettre ${c.nom}`} onClick={() => basculer(c.id)}>Remettre</button>
                  </div>
                )
                return (
                  <div key={c.id} className="item">
                    <span className="av" style={caseTheme(c.theme)}><Icone nom={c.icone} size={20} /></span>
                    <span className="nom">{c.nom}<br />
                      <span className="sous">{nouveau ? `Nouveau en ${an}` : c.montant ? `${an - 1} : ${euros(c.montant)} ${unite(c)}` : 'Pas de montant'}</span>
                      <span className="actions-ligne">
                        {!!reel && (
                          <button className="lien" onClick={() => { setValeurs({ ...valeurs, [c.id]: texte(reel) }); setErreur('') }}
                            aria-label={`${c.nom} : reprendre la dépense réelle, ${euros(reel)}`}>
                            Réel {euros(reel)}
                          </button>
                        )}
                        <button className="lien danger" aria-label={`Supprimer ${c.nom} en ${an}`} onClick={() => basculer(c.id)}>Supprimer</button>
                      </span>
                    </span>
                    <span className="saisie-frequence">
                      <span><input id={`montant-${c.id}`} aria-invalid={lire(valeur(c)) === null} className="montant-ligne" inputMode="decimal" placeholder="0" value={valeur(c)}
                        aria-label={`${c.nom}, ${an}, en euros ${unite(choisie)}`}
                        onChange={(e) => { setValeurs({ ...valeurs, [c.id]: e.target.value }); setErreur('') }} /> €</span>
                      <Faux si={lire(valeur(c)) === null} />
                      {c.genre !== 'cagnotte' ? (
                        <select value={frequence(c)} aria-label={`${c.nom}, fréquence`}
                          onChange={(e) => { setFrequences({ ...frequences, [c.id]: e.target.value as Periodicite }); setErreur('') }}>
                          {Object.entries(UNITES).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
                        </select>
                      ) : <span className="sous">{unite(c)}</span>}
                      {c.genre !== 'cagnotte' && choisie.periodicite !== 'mensuel' && choisie.montant > 0 && <span className="sous">soit {euros(budgetMensuel(choisie))} par mois</span>}
                    </span>
                  </div>
                )
              })}
              {nouveaux.map((a) => (
                <div key={a.cle} className="nouveau">
                  <label className="champ">Nom du frais
                    <input autoFocus maxLength={40} value={a.nom} placeholder="Par exemple Netflix" onChange={(e) => modifier(a.cle, { nom: e.target.value })} /></label>
                  <label className="champ">Type
                    <select value={a.type} onChange={(e) => modifier(a.cle, { type: e.target.value })}>
                      {Object.entries(TYPES).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
                  <label className="champ">Montant (€ {unite(enCategorie(a))})
                    <input inputMode="decimal" placeholder="0" value={a.montant} onChange={(e) => modifier(a.cle, { montant: e.target.value })} /></label>
                  <label className="champ">Thème
                    <select value={a.theme} onChange={(e) => modifier(a.cle, { theme: e.target.value })}>
                      {tousThemes().map(([k, nom]) => <option key={k} value={k}>{nom}</option>)}</select></label>
                  <button className="lien danger" onClick={() => setAjouts(ajouts.filter((x) => x.cle !== a.cle))}>Retirer ce frais</button>
                </div>
              ))}
              <button className="item" onClick={() => setAjouts([...ajouts, { cle: crypto.randomUUID(), portee: s.portee, nom: '', montant: '', type: 'fixe-mensuel', theme: 'autres' }])}>
                <span className="rond"><PlusIcon weight="bold" size={20} /></span><span className="nom">Ajouter un frais</span>
              </button>
            </div>
            <div className="ligne note">
              <span className="muted">Total par mois, hors cagnottes</span>
              <span><span className="muted">{total(l.filter((c) => debut(c) < an))} → </span><b>{total([...l.filter((c) => !retires.has(c.id)).map(saisie), ...nouveaux.map(enCategorie)])}</b></span>
            </div>
          </section>
        )
      })}

      {erreur && <p className="erreur" role="alert">{erreur}</p>}
      <button className="bouton" disabled={enCours} onClick={valider}>{enCours ? 'Enregistrement…' : `Enregistrer les budgets de ${an}`}</button>
    </main>
  )
}
