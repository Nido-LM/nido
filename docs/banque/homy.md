# Lire les comptes de Nido Banque depuis Homy

Pour Léa, et pour son IA. Nido Banque prépare les comptes, les soldes et les opérations classées ; Homy n’a qu’à les lire.

## Où on en est, et la suite (2 janvier 2027)

Max passe la suite à Léa. Rien de ce qui est « à faire » n’est commencé. Les choix marqués **à décider** reviennent à Léa et à Max :
les leur présenter avant de coder. Le reste de ce document explique comment lire les données.

### Déjà branché (PR 129)

- [`src/ecrans/ComptesBanque.tsx`](../../apps/homy/src/ecrans/ComptesBanque.tsx) entoure `Accueil` : il demande le code ou Face ID,
  lit le partage et remplit la prop `banque` d’`Accueil`, donc l’écran « Analyse » (`Suivi.tsx`) des **onglets perso**.
- [`src/lib/banque.ts`](../../apps/homy/src/lib/banque.ts) est la copie exacte de `lecteur.ts`. Ne pas la modifier : changer
  l’original, puis recopier. `App.tsx` n’a que deux lignes de changées.
- Une personne qui n’a partagé aucun compte garde ses frais perso, et aucun bloc ne s’affiche. Rien n’est écrit en base.
- Essayé avec de fausses données dans Chromium. **Pas encore essayé** avec de vrais comptes, ni sur un vrai iPhone ou iPad.

Pour voir quelque chose : dans Nido Banque, Réglages, créer un coffre commun, y inviter l’autre personne, puis « Partager avec
Homy » compte par compte. Ensuite, dans Homy : Budget, son onglet, saisir le code.

### Fait : le compte commun dans l’onglet Commun (choix de Léa, 2 janvier 2027)

Les comptes du coffre commun (`proprietaire: null`) remplissent les cases de l’onglet Commun. Calculs : `apps/homy/src/lib/commun.ts`.

- **Classement** : un choix fait à la main, sinon celui d’une dépense identique, sinon le nom de la catégorie, une dépense de la même enseigne
  et du même thème, un commerçant connu, puis le thème. Dans le doute, la dépense reste « à classer » et n’est pas comptée.
- **Doubles comptes** : même montant qu’une dépense saisie, de 2 jours avant à 6 jours après : la saisie compte, une fois.
- **Charges fixes** : le prélèvement devient le vrai montant du mois, sauf s’il est déjà saisi.
- **Entrées** : ce qui arrive sur les comptes communs. Un virement de Léa ou de Max y compte, même « interne » ; pas un virement entre deux comptes communs.
  Leur rangement, dans `homy_classements.sous`, commence par `commun:` : il est à tout le foyer.
- **Livret** : le compte commun dont le nom contient « Bourso », « livret » ou « épargne » donne le vrai solde des cagnottes vacances et fonds d’urgence.
- **Notes** : table `homy_notes` (migration `20270102170000`). Le texte écrit par la personne y est **en clair**, avec le numéro de l’opération seulement. Une note
  d’un onglet perso n’est lisible que par sa personne.
- **Partage fermé** : Homy dit que seules les saisies et les estimations comptent.
- **Trois tables**, dans la migration `20270102150000`, appliquée le 2 janvier 2027 : `homy_classements` (numéro de l’opération et catégorie, aussi pour
  les onglets perso), `homy_themes` et `homy_rubriques` (catégories créées, dans Commun et dans les onglets perso).

### À faire 1 : ce qui manque dans « Analyse »

- **Le solde** s’affiche dans Commun, pas encore dans les onglets perso. Il peut être absent.
- **Les rangements et les catégories créées** sont maintenant gardés (demande de Léa, 2 janvier). Ils sont en clair,
  sans montant, date ni commerçant. Ceux d’un onglet perso ne sont lisibles que par la personne (migration `20270102161000`), et qui a accès à la base verrait la catégorie d’une opération anonyme.

### À faire 2 : rafraîchir tout seul (idée de Max, pas décidée)

Aujourd’hui, Nido Banque relit les banques à la première ouverture du coffre de la journée, ou avec « Actualiser ». Max voudrait
ne pas avoir à l’ouvrir. L’obstacle : l’autorisation de la banque est chiffrée dans le coffre, et être connecté à Nido ne l’ouvre pas.

| | À 5 h et à 17 h, par le serveur | À l’ouverture de Homy, une fois par jour |
| --- | --- | --- |
| **Confort** | Appli fermée, à jour pour tout le foyer | Seulement quand la personne qui a relié la banque ouvre Homy |
| **Ce qu’il faut** | Une tâche planifiée, et une autorisation que le serveur peut lire | L’autorisation rendue accessible à Homy, une fois ouverte |
| **Risque** | Qui entre dans Supabase pourrait lire les opérations, jamais payer | Plus limité, mais un script dans Homy y aurait accès |

Piste proposée à Max, **sans réponse pour l’instant** : 5 h et 17 h, activé banque par banque, pour le compte commun d’abord. Dans les deux cas :

- le coffre est fermé à ce moment-là : les opérations lues doivent être chiffrées avec une clé publique du coffre, rangées dans une
  boîte d’arrivée, puis reprises à la prochaine ouverture ; la copie pour Homy doit être mise à jour aussi ;
- sans la personne devant l’écran, une banque accepte en général 4 lectures par jour au plus ;
- Homy n’a pas la double authentification, que Nido Banque exige pour écrire.

Cela se passe surtout dans `apps/banque` et `supabase/functions/banque-relais`, l’appli de Max : lui demander avant d’y toucher.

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
Le code s’affiche dans Nido Banque, Réglages, « Partager avec Homy ». C’est le même pour tout le foyer, mais chacun ne lit que **ses** comptes
et ceux du coffre commun : la règle est sur le serveur (migration `20270102160000`).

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

Le partage se referme seul après 5 minutes sans activité, ou 2 minutes en arrière-plan. `reglerFermeture` change ces délais : Homy demande
Face ID à l’ouverture, garde tout affiché, et ne se reverrouille qu’après 15 minutes en arrière-plan (choix de Léa, 2 janvier 2027). `surFermeture` prévient : il faut alors
**effacer les données de l’écran**. `fermerAcces()` referme tout de suite, à appeler aussi à la déconnexion ;
`oublierAppareil(supabase)` oublie l’appareil.

### Dans Homy : un code, plusieurs appareils

Ce que `activerFaceId` retient sur l’appareil (le code, chiffré par un secret que seule la clé d’accès peut rendre) est aussi gardé dans `homy_reliures`
(migration `20270102180000`, `apps/homy/src/lib/reliure.ts`), lisible par la seule personne. Un deuxième appareil qui a la même clé d’accès, par exemple grâce au trousseau
iCloud, s’ouvre alors sans code. Le serveur n’a pas de quoi ouvrir ce code. Si la clé d’accès n’est pas sur l’appareil, le code sert de secours, puis Homy repropose Face ID.
Essayé avec un appareil simulé, **pas encore** entre un vrai iPhone et un vrai Mac.
L’appli Nido pour Mac ne sait pas utiliser Touch ID : le code y reste demandé à chaque ouverture, et Homy conseille Safari.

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
