/**
 * Un foyer inventé, au même format que les vraies données : pour construire et essayer un écran sans compte bancaire.
 * À copier à côté de lecteur.ts. Les identifiants « moi » et « autre » sont à remplacer par ceux des membres du foyer.
 */
import { assembler, type ContenuPartage, type OperationPartagee, type Partage, type Rythme, type Theme } from './lecteur'

type Modele = [jour: number, montant: number, marchand: string, theme: Theme, rythme?: Rythme]

const MOI: Modele[] = [
  [2, 215000, 'Employeur Exemple', 'revenus'],
  [5, -4250, 'Assurance Auto Exemple', 'transport', 'mensuel'],
  [6, -1999, 'Mobile Exemple', 'abonnements', 'mensuel'],
  [14, -6210, 'Station Exemple', 'transport'],
  [21, -3490, 'Cinéma Exemple', 'loisirs'],
]
const AUTRE: Modele[] = [
  [1, 198000, 'Société Exemple', 'revenus'],
  [8, -2990, 'Salle de sport Exemple', 'loisirs', 'mensuel'],
  [17, -5600, 'Pharmacie Exemple', 'sante'],
]
const COMMUN: Modele[] = [
  [5, -82000, 'Crédit Exemple', 'banque', 'mensuel'],
  [12, -9430, 'Électricité Exemple', 'energie', 'mensuel'],
  [9, -12480, 'Supermarché Exemple', 'alimentation'],
  [23, -8735, 'Supermarché Exemple', 'alimentation'],
  [18, -2640, 'Animalerie Exemple', 'animaux'],
]

const deux = (n: number) => String(n).padStart(2, '0')

/** Douze mois, le dernier étant celui de `fin`. Les jours à venir n'y sont pas. */
export function partageExemple(moi = 'moi', autre = 'autre', fin = new Date()): Partage {
  const aujourdhui = `${fin.getFullYear()}-${deux(fin.getMonth() + 1)}-${deux(fin.getDate())}`
  const contenus: { proprietaire: string | null; maj: string; contenu: ContenuPartage }[] = []
  const compte = (id: string, nom: string, proprietaire: string | null, solde: number, modeles: Modele[]) => {
    const maj = fin.toISOString()
    contenus.push({ proprietaire, maj, contenu: { v: 1, genre: 'compte', compte: { id, nom, libelles: true, solde: { montant: solde, date: aujourdhui } } } })
    for (let i = 11; i >= 0; i--) {
      const d = new Date(fin.getFullYear(), fin.getMonth() - i, 1)
      const mois = `${d.getFullYear()}-${deux(d.getMonth() + 1)}`
      const operations: Omit<OperationPartagee, 'compte'>[] = modeles.map(([jour, montant, marchand, theme, rythme], n) => ({
        id: `${id}-${mois}-${n}`, date: `${mois}-${deux(jour)}`, theme, marchand, libelle: marchand.toUpperCase(),
        // Les courses varient d'un mois à l'autre, les charges régulières non.
        montant: rythme || montant > 0 ? montant : Math.round(montant * (1 + ((i * 7 + n * 3) % 5) / 20)),
        nature: montant > 0 ? 'revenu' : 'depense', ...(rythme ? { rythme } : {}),
      }))
      // Le virement vers le compte commun : reconnu comme interne, car les deux côtés sont partagés.
      const virement = (suffixe: string, montant: number) => operations.push({
        id: `${id}-${mois}-v${suffixe}`, date: `${mois}-03`, montant, theme: 'virements', libelle: 'VIREMENT COMPTE COMMUN',
        marchand: 'Virement compte commun', virement: true, nature: montant > 0 ? 'revenu' : 'depense',
      })
      if (proprietaire === moi) virement('a', -70000)
      else if (proprietaire === autre) virement('b', -65000)
      else { virement('a', 70000); virement('b', 65000) }
      contenus.push({ proprietaire, maj, contenu: { v: 1, genre: 'mois', compte: id, mois, operations: operations.filter((o) => o.date <= aujourdhui) } })
    }
  }
  compte('exemple-moi', 'Mon compte', moi, 124530, MOI)
  compte('exemple-autre', 'Compte de l’autre', autre, 98710, AUTRE)
  compte('exemple-commun', 'Compte commun', null, 231075, COMMUN)
  return assembler(contenus)
}
