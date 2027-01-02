# Lire les comptes de Nido Banque depuis Homy

Pour Léa, et pour son IA. Nido Banque prépare les comptes, les soldes et les opérations classées ; Homy n’a qu’à les lire.
Le premier branchement est fait : `apps/homy/src/ecrans/ComptesBanque.tsx` remplit l’écran « Analyse » des onglets perso. La suite est à elle.

## En deux minutes

1. Copier [`lecteur.ts`](../../apps/banque/src/partage/lecteur.ts) dans Homy, par exemple en `src/lib/banque.ts`. C’est le seul
   fichier nécessaire ; il n’utilise que `supabase-js`, déjà présent.
2. Pour construire les écrans sans compte bancaire, copier aussi [`exemple.ts`](../../apps/banque/src/partage/exemple.ts) à côté
   (son import devient `./banque`) : `partageExemple()` rend un foyer inventé, douze mois, au même format.
3. Appeler :

```ts
const partage = await lirePartage(supabase)   // null : pas encore ouvert sur cet appareil
if (partage) {
  const janvier = filtrer(partage, { du: '2027-01-01', au: '2027-01-31', natures: ['depense'] })
  grouper(janvier, 'theme')                   // totaux par thème
  trier(janvier, 'montant')                   // les plus grosses d'abord
  chargesRegulieres(partage)                  // loyer, abonnements, assurances…
}
```

Les montants sont en **centimes** et les dépenses sont **négatives**. `enEuros(1234)` donne `12.34`, l’unité de Homy.

## Ouvrir : un code une fois, puis Face ID

Les données sont chiffrées. Chaque appareil reçoit le code **une fois** ; ensuite, Face ID, Touch ID ou Windows Hello suffit.
Le code s’affiche dans Nido Banque, Réglages, « Partager avec Homy ». C’est le même pour tout le foyer.

| `etatPartage(supabase)` | À afficher | À appeler depuis le bouton |
| --- | --- | --- |
| `a_relier` | Un champ pour le code | `ouvrirAvecCode(supabase, code)`, puis proposer `activerFaceId(supabase)` |
| `ferme` | « Ouvrir avec Face ID », et « Saisir le code » en secours | `ouvrirAvecFaceId(supabase)` |
| `ouvert` | Les comptes | `lirePartage(supabase)` |

Toutes ces fonctions lancent une erreur dont le message, en français, peut être affiché tel quel.

```tsx
function Comptes() {
  const [etat, setEtat] = useState<'a_relier' | 'ferme' | 'ouvert'>()
  const [partage, setPartage] = useState<Partage | null>(null)
  const [code, setCode] = useState('')
  const [message, setMessage] = useState('')

  const relire = async () => { setEtat(await etatPartage(supabase)); setPartage(await lirePartage(supabase)) }
  const faire = (f: () => Promise<void>) => () => f().then(relire).catch((e: Error) => setMessage(e.message))

  useEffect(() => {
    relire().catch((e: Error) => setMessage(e.message))
    return surFermeture(() => { setPartage(null); setEtat(undefined); void relire() })  // refermé : vider l'écran
  }, [])

  if (partage) return <>
    {partage.comptes.map((c) => <p key={c.id}>{c.nom} : {c.solde ? enEuros(c.solde.montant) : 'solde inconnu'}</p>)}
    <button onClick={faire(() => activerFaceId(supabase))}>Utiliser Face ID la prochaine fois</button>
  </>
  return <>
    {message && <p role="alert">{message}</p>}
    {etat === 'ferme' && <button onClick={faire(() => ouvrirAvecFaceId(supabase))}>Ouvrir avec Face ID</button>}
    <form onSubmit={(e) => { e.preventDefault(); faire(() => ouvrirAvecCode(supabase, code))() }}>
      <input type="text" name="username" autoComplete="username" defaultValue="Comptes du foyer" hidden />
      <input type="password" autoComplete="current-password" aria-label="Code de partage"
        value={code} onChange={(e) => setCode(e.target.value)} />
      <button>Ouvrir avec le code</button>
    </form>
  </>
}
```

Le partage se referme seul après 5 minutes sans activité, ou 2 minutes en arrière-plan. `surFermeture` prévient : il faut alors
**effacer les données de l’écran**. `fermerAcces()` referme tout de suite, à appeler aussi à la déconnexion ;
`oublierAppareil(supabase)` oublie l’appareil.

### Quels appareils

| Appareil | Face ID ou équivalent |
| --- | --- |
| iPhone et iPad, iOS ou iPadOS 18 et plus ; Mac à jour | Oui |
| PC Windows 11 à jour (24H2 ou 25H2, mise à jour de février 2026 ou après), Chrome ou Edge récent | Oui, avec Windows Hello |
| iPad et iPhone en version 17 | Prévu par un autre moyen (`largeBlob`), **essayé seulement avec un appareil simulé** |
| Autres | Le code à chaque ouverture |

`activerFaceId` échoue avec un message clair si l’appareil ne sait pas faire. Il n’y a pas de repli moins sûr. Avec un champ
`type="password"`, comme dans l’exemple, le gestionnaire de mots de passe de l’appareil peut retenir le code et le remplir,
souvent après Face ID : c’est le plus simple pour ces appareils, mais le code est alors gardé par ce gestionnaire.

## Ce qu’on reçoit

**`partage.comptes`**

| Champ | Contenu |
| --- | --- |
| `id`, `nom` | Identifiant stable, nom choisi dans Nido Banque |
| `proprietaire` | Identifiant Nido de la personne, ou `null` pour un compte commun |
| `solde` | `{ montant, date }`, **absent** si la banque ou le fichier ne le donne pas (le CSV Caisse d’Épargne ne l’a pas) |
| `depuis` | Premier mois partagé, si la personne a limité l’historique |
| `libelles` | `false` si la personne a masqué les libellés |

**`partage.operations`**, de la plus récente à la plus ancienne

| Champ | Contenu |
| --- | --- |
| `id`, `compte`, `date`, `montant` | `id` est stable : il peut servir à relier une opération à une dépense de Homy |
| `theme` | Voir plus bas. Corrigeable à la main dans Nido Banque |
| `nature` | `depense`, `revenu`, ou `interne` : un virement entre deux comptes partagés, à **ne pas compter** |
| `libelle`, `detail`, `marchand` | `libelle` vide et les deux autres absents si les libellés sont masqués |
| `rythme` | `mensuel`, `trimestriel` ou `annuel` si la dépense revient |

`partage.maj` donne la date de la dernière mise à jour. `partage.abimes` compte les morceaux illisibles : s’il n’est pas à zéro,
prévenir que les totaux peuvent être incomplets.

**Filtres** (`filtrer`) : `comptes`, `proprietaires`, `themes`, `natures`, `rythmes`, `du`, `au`, `min`, `max`, `texte`.
**Tris** (`trier`) : `date`, `montant`, `libelle`. **Groupes** (`grouper`) : `theme`, `mois`, `compte`, `marchand`.

### Les thèmes

Les dix de Homy gardent le même identifiant : `logement`, `energie`, `abonnements`, `alimentation`, `animaux`, `transport`,
`loisirs`, `banque`, `epargne`, `autres`. Nido Banque en ajoute cinq : `achats`, `sante`, `impots`, `revenus`, `virements`.
Dans Homy, `theme(id)` range un identifiant inconnu dans « Autres » ; `THEMES` donne les noms des cinq autres.
Le classement est une **estimation** d’après le libellé et la catégorie de la banque.

### Vers les charges de Homy

`chargesRegulieres(partage)` rend le marchand, le thème, le rythme, le dernier montant (positif, en centimes), sa date et le jour
du mois. De quoi proposer une charge fixe déjà remplie, ou comparer le montant prévu et le montant réel.

## Trois règles

1. **Ne rien recopier en clair** dans une table, `localStorage` ou un journal. Une charge créée à partir d’une opération, si la
   personne le demande, est une donnée de Homy comme une autre : elle n’est alors plus chiffrée, et il faut le dire.
2. **Le foyer, ici, c’est le coffre commun de Nido Banque**, pas le foyer de Homy. Quelqu’un qui n’est pas dans le coffre commun
   ne reçoit rien, même avec le code.
3. **Lecture seule.** Les choix (comptes, libellés, thèmes) se font dans Nido Banque.

Homy est servie à la même adresse que les autres applis de Nido. Pendant que le partage est ouvert, un script malveillant dans
l’une d’elles pourrait le lire. C’est la raison de la fermeture automatique.

## Qui partage quoi

Chacun choisit **ses** comptes, un par un, avec le mois de départ et les libellés ou non. Les comptes communs se choisissent à
plusieurs. « Tout retirer » efface la copie ; l’écran suit à la lecture suivante. Quitter le coffre commun retire aussi ses comptes.
La copie se met à jour quand la personne ouvre son coffre dans Nido Banque, pas en arrière-plan.
