// Lecture et écriture dans Supabase (tables homy_*, protégées par RLS ; voir la migration homy_budget).
import { supabase } from './supabase'
import type { Annuel, Choix, Rangee } from './commun'
import type { Banque, Comptes, Operation } from './suivi'
import type { ThemePerso } from '../themes'
import type { Apparence, RubriquePerso } from './rubriques'
import { debutMois, pourMois, type Budget, type Categorie, type Depense, type Reel } from './budget'

export type Foyer = { id: string; user_id: string; nom: string }
export type Membre = { user_id: string; nom: string }
export type Groupe = { id: string; nom: string }

export type Etat = {
  foyer: Foyer
  categories: Categorie[] // avec leur budget de l'année affichée
  brutes: Categorie[] // telles qu'en base, avant les budgets par année
  budgets: Budget[]
  depenses: Depense[] // mois affiché et mois précédent
  cagnottes: Record<string, number> // total versé par cagnotte, depuis le début
  reels: Reel[] // vrais montants des charges fixes, depuis janvier de l'année du mois précédent
  membres: Membre[]
  rubriques: RubriquePerso[] // catégories du suivi des comptes créées par le foyer
  partageGroupe: string | null
  themes: ThemePerso[] // catégories créées par le foyer, en plus de celles de themes.ts
  notes: Record<string, string> // par numéro d'opération : celles du commun et les siennes
  apparences: Apparence[] // couleurs, icônes et noms choisis dans les réglages : ceux du commun et les siens
  banque?: CompteCommun // seulement quand l'accès aux comptes est ouvert ; les dépenses ci-dessus le comptent déjà
}

// Le compte commun lu dans Nido Banque (voir lib/commun.ts et ecrans/ComptesBanque.tsx).
export type CompteCommun = {
  comptes: Comptes['comptes']
  maj: string | null
  rangees: Rangee[]
  aClasser: Rangee[]
  entrees: Banque // ce qui entre sur les comptes communs
  livret?: { nom: string; solde?: { montant: number; date: string }; mouvements: Operation[] } // vacances et fonds d'urgence
  noter(o: Operation, texte: string): Promise<void>
  provisoire: boolean // la table des choix n'existe pas encore : ils s'effacent en quittant Homy
  fusion(a: Annuel): Annuel
  classer(o: Rangee, categorie: string | null, tout: boolean): Promise<void>
  creer(o: Rangee, n: { nom: string; icone: string; teinte: string; groupe?: string }, tout: boolean): Promise<void> // crée, puis range la dépense dedans
}

const ok = <T,>({ data, error }: { data: T | null; error: { message: string } | null }): T => {
  if (error) throw new Error(error.message)
  return data as T
}
// La table n'existe pas encore (migration homy_classements pas appliquée).
const absente = (e: { code: string } | null) => !!e && ['PGRST205', '42P01'].includes(e.code)
const nombres = <T extends { montant: unknown }>(l: T[]) => l.map((x) => ({ ...x, montant: Number(x.montant) }))

// shortcut: on prend le plus ancien foyer visible (le sien ou celui partagé) ; un choix de foyer viendra si besoin.
export async function chargerFoyer(): Promise<Foyer | null> {
  const l = ok(await supabase.from('homy_foyers').select('id,user_id,nom').order('cree_le').limit(1))
  return l[0] ?? null
}

export async function charger(foyer: Foyer, m: number, moi: Membre): Promise<Etat> {
  const [cats, deps, partages, reels, annuels, rubriques, themes, notes, apparences] = await Promise.all([
    supabase.from('homy_categories').select('*').eq('foyer_id', foyer.id).order('ordre'),
    supabase.from('homy_depenses').select('id,foyer_id,categorie_id,montant,le,paye_par,note').eq('foyer_id', foyer.id)
      .gte('le', debutMois(m - 1)).lt('le', debutMois(m + 1)).order('le', { ascending: false }).order('cree_le', { ascending: false }),
    supabase.from('core_partages').select('groupe_id').eq('ressource_type', 'homy_foyer').eq('ressource_id', foyer.id)
      .not('groupe_id', 'is', null).limit(1),
    supabase.from('homy_reels').select('categorie_id,mois,montant').eq('foyer_id', foyer.id)
      .gte('mois', debutMois(Math.floor((m - 1) / 12) * 12)).lt('mois', debutMois(m + 1)),
    supabase.from('homy_budgets').select('categorie_id,annee,montant,periodicite,parts').eq('foyer_id', foyer.id),
    supabase.from('homy_rubriques').select('id,parent,nom,icone,teinte,entree').eq('foyer_id', foyer.id).order('cree_le'),
    supabase.from('homy_themes').select('id,nom,icone,teinte').eq('foyer_id', foyer.id).order('cree_le'),
    chargerNotes(foyer.id),
    supabase.from('homy_apparences').select('qui,cible,nom,icone,teinte').eq('foyer_id', foyer.id).order('cible'),
  ])
  const brutes = nombres(ok(cats)) as Categorie[]
  const budgets = nombres(ok(annuels)) as Budget[]
  const categories = pourMois(brutes, budgets, m)
  const ids = categories.filter((c) => c.genre === 'cagnotte').map((c) => c.id)
  const verse = ids.length
    ? ok(await supabase.from('homy_depenses').select('categorie_id,montant').in('categorie_id', ids))
    : []
  const cagnottes: Record<string, number> = {}
  for (const v of verse as { categorie_id: string; montant: number }[]) cagnottes[v.categorie_id] = (cagnottes[v.categorie_id] ?? 0) + Number(v.montant)

  const partageGroupe = (ok(partages) as { groupe_id: string }[])[0]?.groupe_id ?? null
  let membres: Membre[] = [moi]
  if (partageGroupe) {
    const l = ok(await supabase.rpc('core_membres_du_groupe', { p_groupe: partageGroupe })) as Membre[]
    if (l.length) membres = l.map((x) => (x.user_id === moi.user_id ? moi : { user_id: x.user_id, nom: x.nom }))
  }
  // La propriétaire du foyer reste dans la liste même si elle a quitté le groupe.
  if (!membres.some((x) => x.user_id === foyer.user_id)) membres.unshift({ user_id: foyer.user_id, nom: 'Propriétaire' })
  return { foyer, categories, brutes, budgets, depenses: nombres(ok(deps)) as Depense[], cagnottes, reels: nombres(ok(reels)) as Reel[], membres, partageGroupe, rubriques: absente(rubriques.error) ? [] : ok(rubriques) as RubriquePerso[], themes: absente(themes.error) ? [] : ok(themes) as ThemePerso[], notes, apparences: absente(apparences.error) ? [] : ok(apparences) as Apparence[] }
}

export type NouvelleCategorie = Omit<Categorie, 'id' | 'foyer_id' | 'archivee' | 'ordre'> & { id?: string }

const commun = (nom: string, genre: Categorie['genre'], icone: string, couleur: string, theme: string, extra: Partial<Categorie> = {}) =>
  ({ nom, genre, icone, couleur, theme, portee: 'commun', personne: null, montant: 0, periodicite: 'mensuel', jour: null, ...extra }) as NouvelleCategorie

// Les listes de départ ; chacun ajoute, renomme ou archive ensuite dans les réglages.
export const CATEGORIES_COMMUNES: NouvelleCategorie[] = [
  commun('Courses', 'variable', 'shopping-bag', 'peche', 'alimentation'),
  commun('Eau', 'fixe', 'droplet', 'glacier', 'energie', { jour: 10 }),
  commun('Électricité', 'fixe', 'bolt', 'citron', 'energie', { jour: 12 }),
  commun('Internet', 'fixe', 'wifi', 'glacier', 'abonnements', { jour: 5 }),
  commun('Frais bancaires Boursorama', 'fixe', 'building-bank', 'sable', 'banque', { jour: 1 }),
  commun('Nourriture chat', 'variable', 'cat', 'menthe', 'animaux'),
  commun('Litière chat', 'variable', 'cat', 'menthe', 'animaux'),
  commun('Spotify', 'fixe', 'music', 'sauge', 'abonnements', { jour: 1 }),
  commun('IPTV', 'fixe', 'device-tv', 'lilas', 'abonnements', { jour: 1 }),
  commun('Assurance habitation', 'fixe', 'home-shield', 'sable', 'logement', { jour: 5 }),
  commun('Taxe foncière', 'fixe', 'home', 'sable', 'logement', { periodicite: 'annuel' }),
  commun('Amazon Prime', 'fixe', 'package', 'peche', 'abonnements', { jour: 1 }),
  commun('Crédit', 'fixe', 'key', 'sable', 'banque', { jour: 5 }),
  commun('Épargne fonds d’urgence', 'cagnotte', 'pig-money', 'sauge', 'epargne'),
  commun('Vacances', 'cagnotte', 'beach', 'glacier', 'loisirs'),
  commun('Sorties', 'variable', 'glass-full', 'lilas', 'loisirs'),
  commun('Autres', 'variable', 'dots', 'sable', 'autres'),
]

const perso = (nom: string, genre: Categorie['genre'], icone: string, couleur: string, theme: string, jour: number | null = null) =>
  ({ ...commun(nom, genre, icone, couleur, theme, { jour }), portee: 'perso' }) as NouvelleCategorie

export const CATEGORIES_PERSO: NouvelleCategorie[] = [
  perso('Assurance voiture', 'fixe', 'car', 'glacier', 'transport', 5),
  perso('Essence', 'variable', 'gas-station', 'peche', 'transport'),
  perso('Téléphone', 'fixe', 'device-mobile', 'lilas', 'abonnements', 5),
  perso('Transports', 'variable', 'bus', 'glacier', 'transport'),
  perso('Frais bancaires', 'fixe', 'building-bank', 'sable', 'banque', 1),
  perso('Sport', 'fixe', 'barbell', 'menthe', 'loisirs', 1),
  perso('Abonnement PS Store', 'fixe', 'device-gamepad-2', 'lilas', 'abonnements', 1),
  perso('Abonnement autre', 'fixe', 'repeat', 'sauge', 'abonnements', 1),
  perso('Cigarettes', 'variable', 'smoking', 'rose', 'autres'),
  perso('Crédit', 'fixe', 'key', 'sable', 'banque', 5),
]

export async function ajouterCategories(foyer: string, l: NouvelleCategorie[], personne: string | null, depart = 0) {
  const lignes = l.map((c, i) => ({ ...c, foyer_id: foyer, personne: c.portee === 'perso' ? c.personne ?? personne : null, ordre: depart + i }))
  ok(await supabase.from('homy_categories').insert(lignes))
}

// Une catégorie de plus dans le camembert. En base, l'id d'un thème n'a que des lettres.
export async function ajouterTheme(foyer: string, t: Omit<ThemePerso, 'id'>): Promise<string> {
  const id = 'p_' + Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) => String.fromCharCode(97 + (x % 26))).join('')
  const { error } = await supabase.from('homy_themes').insert({ foyer_id: foyer, id, ...t })
  if (absente(error)) throw new Error('les nouvelles catégories ne sont pas encore prêtes. Crée une sous-catégorie en attendant.')
  ok({ data: null, error })
  return id
}

/** Une catégorie ou une sous-catégorie de plus dans le suivi des comptes. */
export async function ajouterRubriquePerso(foyer: string, n: RubriquePerso) {
  const { error } = await supabase.from('homy_rubriques').insert({ foyer_id: foyer, ...n })
  if (absente(error)) throw new Error('créer une catégorie ici n’est pas encore prêt.')
  ok({ data: null, error })
}

export async function creerFoyer(moi: string) {
  const f = ok(await supabase.from('homy_foyers').insert({ nom: 'Notre foyer' }).select('id').single()) as { id: string }
  await ajouterCategories(f.id, CATEGORIES_COMMUNES, null)
  await ajouterCategories(f.id, CATEGORIES_PERSO, moi, 100)
}

export async function enregistrerCategorie(c: Partial<Categorie> & { foyer_id: string }) {
  const { id, foyer_id, ...champs } = c
  if (id) ok(await supabase.from('homy_categories').update(champs).eq('id', id))
  else ok(await supabase.from('homy_categories').insert({ foyer_id, ...champs }))
}

// Seulement pour un frais prévu l'an prochain et abandonné avant d'avoir servi : ses dépenses partiraient avec.
export async function supprimerCategorie(id: string) {
  ok(await supabase.from('homy_categories').delete().eq('id', id))
}

export async function enregistrerDepense(d: Omit<Depense, 'id'> & { id?: string }) {
  const { id, foyer_id, ...champs } = d
  if (id) ok(await supabase.from('homy_depenses').update(champs).eq('id', id))
  else ok(await supabase.from('homy_depenses').insert({ foyer_id, ...champs }))
}

export async function supprimerDepense(id: string) {
  ok(await supabase.from('homy_depenses').delete().eq('id', id))
}

export async function renommerFoyer(id: string, nom: string) {
  ok(await supabase.from('homy_foyers').update({ nom }).eq('id', id))
}

export async function mesGroupes(): Promise<Groupe[]> {
  return ok(await supabase.from('core_groupes').select('id,nom').order('cree_le')) as Groupe[]
}

export async function partager(foyer: string, groupe: string) {
  ok(await supabase.rpc('core_partager', { p_type: 'homy_foyer', p_id: foyer, p_groupe: groupe, p_droit: 'ecriture' }))
}

// Toute l'année civile, pour le tableau de bord.
export async function chargerAnnee(foyer: string, an: number) {
  const [deps, reels] = await Promise.all([
    supabase.from('homy_depenses').select('id,foyer_id,categorie_id,montant,le,paye_par,note').eq('foyer_id', foyer)
      .gte('le', debutMois(an * 12)).lt('le', debutMois(an * 12 + 12)),
    supabase.from('homy_reels').select('categorie_id,mois,montant').eq('foyer_id', foyer)
      .gte('mois', debutMois(an * 12)).lt('mois', debutMois(an * 12 + 12)),
  ])
  return { depenses: nombres(ok(deps)) as Depense[], reels: nombres(ok(reels)) as Reel[] }
}

// La même chose, avec le compte commun de la banque s'il est ouvert.
export const annuelComplet = async (etat: Etat, an: number) => {
  const a = await chargerAnnee(etat.foyer.id, an)
  return etat.banque ? etat.banque.fusion(a) : a
}

// Les choix de catégorie faits à la main : le numéro de l'opération et la catégorie (ou, pour un onglet perso, la sous-catégorie), jamais le montant ni le commerçant.
// null : la table n'existe pas encore (migration homy_classements).
export async function chargerChoix(foyer: string): Promise<Choix[] | null> {
  const l: Choix[] = []
  for (let i = 0; ; i += 1000) {
    const { data, error } = await supabase.from('homy_classements').select('operation,categorie_id,seule,sous').eq('foyer_id', foyer).order('operation').range(i, i + 999)
    if (absente(error)) return null
    l.push(...ok({ data, error }) as Choix[])
    if (data!.length < 1000) return l
  }
}

export async function enregistrerChoix(foyer: string, l: Choix[]) {
  ok(await supabase.from('homy_classements').upsert(l.map((c) => ({ foyer_id: foyer, ...c })), { onConflict: 'foyer_id,operation' }))
}

// Les notes écrites sur les opérations de la banque. Aucune tant que la table n'existe pas (migration homy_notes_apparences).
async function chargerNotes(foyer: string): Promise<Record<string, string>> {
  const notes: Record<string, string> = {}
  for (let i = 0; ; i += 1000) {
    const { data, error } = await supabase.from('homy_notes').select('operation,texte').eq('foyer_id', foyer).order('operation').order('qui').range(i, i + 999)
    if (absente(error)) return {}
    for (const n of ok({ data, error }) as { operation: string; texte: string }[]) notes[n.operation] = n.texte
    if (data!.length < 1000) return notes
  }
}

const pasPret = (error: { code: string } | null) => { if (absente(error)) throw new Error('ce n’est pas encore prêt dans la base.') }

/** `qui` : « commun », ou la personne dont c'est le compte. Un texte vide efface la note. */
export async function enregistrerNote(foyer: string, qui: string, operation: string, texte: string) {
  const { error } = texte.trim()
    ? await supabase.from('homy_notes').upsert({ foyer_id: foyer, qui, operation, texte: texte.trim() }, { onConflict: 'foyer_id,qui,operation' })
    : await supabase.from('homy_notes').delete().eq('foyer_id', foyer).eq('qui', qui).eq('operation', operation)
  pasPret(error)
  ok({ data: null, error })
}

export async function enregistrerApparence(foyer: string, a: Apparence) {
  const { error } = await supabase.from('homy_apparences').upsert({ foyer_id: foyer, ...a }, { onConflict: 'foyer_id,qui,cible' })
  pasPret(error)
  ok({ data: null, error })
}
/** Revenir à l'apparence de départ. */
export async function effacerApparence(foyer: string, { qui, cible }: Pick<Apparence, 'qui' | 'cible'>) {
  ok(await supabase.from('homy_apparences').delete().eq('foyer_id', foyer).eq('qui', qui).eq('cible', cible))
}

// Budgets à partir d'une année (toutes les catégories d'un coup, ou une seule modifiée dans les réglages).
export async function enregistrerBudgets(foyer: string, l: Budget[]) {
  ok(await supabase.from('homy_budgets').upsert(l.map((b) => ({ foyer_id: foyer, ...b })), { onConflict: 'categorie_id,annee' }))
}

// Vrai montant d'une charge pour un mois ; null l'efface (on revient à l'estimation).
export async function enregistrerReel(foyer: string, categorie: string, m: number, montant: number | null) {
  const mois = debutMois(m)
  if (montant === null) ok(await supabase.from('homy_reels').delete().eq('categorie_id', categorie).eq('mois', mois))
  else ok(await supabase.from('homy_reels').upsert({ foyer_id: foyer, categorie_id: categorie, mois, montant }, { onConflict: 'categorie_id,mois' }))
}
