# Nido, expliqué à une IA

Ce fichier présente Nido à toute IA qui va y travailler (OpenCode, Codex, Gemini, Claude ou autre). Lis-le en entier avant de
toucher au code. Il dit ce qu'est Nido, ce qui est interdit, et les pièges qui ne se voient pas en lisant le code.

Ensuite, selon la tâche :

| Pour… | Lis |
| --- | --- |
| savoir ce que fait chaque appli | [README.md](README.md) |
| la façon de travailler (branches, PR, mise en ligne) | [CONTRIBUTING.md](CONTRIBUTING.md) |
| une appli précise | `apps/<appli>/README.md`, puis `docs/taches/<appli>.md` |
| la base, les groupes, les partages, les documents | [docs/nido-core/architecture.md](docs/nido-core/architecture.md) |
| la synchronisation | [docs/serveur-verite.md](docs/serveur-verite.md) |

Si ce fichier et le code se contredisent, le code a raison : signale l'écart et corrige ce fichier.

## Nido en deux minutes

Nido regroupe les petites applis de Max et Léa derrière une seule connexion : menuiserie, auto, anglais, balades à moto, recettes,
courses, jeux à deux, budget, banque, IA. Il sert à un foyer, pas à des milliers de clients.

- **Un seul dépôt**, public : une appli par dossier dans `apps/`. Il n'y a pas de workspace npm : chaque appli a ses propres dépendances.
- **Un seul site** : le portail (`apps/portail`) sert les autres applis sous son adresse, par des réécritures Vercel
  (`apps/portail/vercel.json`). Même adresse, donc même session. Nido Banque est à part, à sa propre adresse.
- **Une seule base** : Supabase (PostgreSQL, connexion, fichiers, temps réel, Edge Functions), partagée par toutes les applis.
- **Une tour à la maison** (Ubuntu, Docker) pour l'IA et le stockage. Elle n'est pas toujours allumée : rien d'essentiel n'en dépend.

| Partie | Technique |
| --- | --- |
| Presque toutes les applis | React 19, TypeScript, Vite, Vitest |
| `apps/portail` | le portail (`src/hub`) **et** dIAy (`src/core` = calculs, `src/ui` = écrans), le kit commun (`public/ateliers`) |
| `apps/auto-diag` | Flutter |
| `apps/appli-mere` | Tauri 2 : ouvre le portail en ligne et ajoute le Bluetooth, l'USB et l'IA locale |
| `apps/ia/tour` | JavaScript sans dépendance, vérifié par TypeScript, exécuté sur la tour |
| `supabase/functions` | Edge Functions, Deno |

## Les interdits

1. **Homy est l'appli de Léa. N'y touche pas.** Cela couvre `apps/homy`, les tables et fonctions `homy_*`, leurs migrations et leurs tests,
   ainsi que ses branches et ses PR. Une demande générale (« améliore tout », « corrige ce qui casse ») ne l'inclut jamais. Il faut
   une modification précise, définie et acceptée avant. Si ta tâche risque de changer Homy, arrête-toi et demande.
2. **Ne pousse jamais sur `main` et ne fusionne pas.** `main` est en ligne : une fusion met à jour le vrai site. C'est Max qui décide.
   Ne touche pas non plus à la branche `sauvegarde`.
3. **Aucun secret dans le dépôt**, même dans un commit effacé ensuite : pas de clé d'IA, de clé `service_role`, de mot de passe, de `.env`,
   d'e-mail personnel ni de donnée réelle. Seule la clé Supabase « publishable », déjà dans le code, est publique.
4. **Ne modifie jamais une migration existante**, et n'en applique aucune à la vraie base. Une nouvelle migration s'écrit dans un nouveau
   fichier ; elle est relue, puis appliquée avec l'accord de Max.
5. **Ne supprime aucune donnée existante** sans l'accord de Max. Pas d'essai sur la vraie base.
6. **Ne sors pas de ta tâche.** Pas de grand nettoyage, de renommage ni de changement de version au passage. Une idée se note dans
   `docs/taches/<appli>.md`, section « À faire » : la noter ne veut pas dire la lancer.
7. **Pas de service payant.** Tout Nido tourne sur des offres gratuites. S'il faut payer ou créer un compte, demande d'abord.
8. **Une faille de sécurité ne s'écrit pas dans le dépôt**, ni dans une PR tant qu'elle n'est pas corrigée : dis-la à Max directement.

## Où écrire ton code

- **OpenCode sur la tour** : reste sur la branche `opencode`, dans le dossier `nido`. Tu n'as pas de clé GitHub et c'est voulu : la tour
  envoie tes modifications une à deux minutes après la dernière. L'état de l'envoi est dans `projets/ENVOI.txt`. Homy, les fichiers
  cachés (dont `.github`), les `vercel.json` et les migrations déjà en place ne partent jamais.
- **Toute autre IA** : une branche par tâche, partie de `main` à jour, nommée `<appli>/<sujet>` (exemple : `jeux/nouveau-niveau`), puis une
  pull request. N'écris pas sur `opencode` sans que Max le demande.
- Avant de commencer, regarde les [pull requests ouvertes](https://github.com/Nido-LM/nido/pulls) : le même sujet y est peut-être déjà.
- Commits en français, avec l'appli en préfixe : `parley: affiche la mission en permanence`.

## Les subtilités du code

### Le kit commun
- Le thème, le profil et la barre du haut viennent de `/ateliers/kit.js` et `/ateliers/kit.css`, servis par le portail. Les applis les
  chargent dans leur `index.html` et les utilisent par `window.Ateliers`. Ne les recopie pas dans une appli. Banque, à part, ne l'a pas.
- **Changer le kit change toutes les applis d'un coup, Homy comprise**, dès la mise en ligne du portail. Dis-le dans la PR.
- Utilise les couleurs du kit (`--a-…`) et vérifie toujours le thème clair **et** le thème sombre.
- Le kit bloque le zoom et la sélection de texte, sauf pour Homy. Un texte à copier a besoin de la classe `selectionnable`.

### La connexion et les adresses
- Toutes les applis du portail partagent la session `diay.auth` du navigateur. Ne change ni ce nom ni le client Supabase. Une appli sans session appelle
  `Ateliers.login()`, sans créer sa propre page de connexion.
- Certains noms sont historiques et doivent rester : `diay`, `mecanique` (Auto dIAg), `anglais` (Parley), `menuiserie` (dIAy), les clés
  `portail.*` et `diay.*` du navigateur. Les renommer ferait perdre des réglages ou casserait des liens.
- Chaque appli a une adresse de base (`/jeux/`, `/courses/`…) réglée dans son `vite.config.ts` et son `vercel.json`. Un lien ou une image
  en `/…` part de la racine du portail, pas de l'appli.

### Le serveur a raison
- Supabase est la source de vérité. L'écran relit le serveur régulièrement et après **chaque** écriture. Utilise `useServeur` et
  `apresEcriture` de `src/lib/serveur.ts`, au lieu d'une synchronisation à toi.
- `serveur.ts` est recopié à l'identique dans les applis. Pour le changer : modifie `apps/_modele/src/lib/serveur.ts`, puis recopie-le
  partout. Un test du portail compare des copies.
- Le temps réel ne marche que pour une table ajoutée à la publication `supabase_realtime` par une migration.
- Deux personnes peuvent écrire en même temps. Les listes partagées ont une colonne `version` : ne l'enlève pas et n'écrase pas à l'aveugle.

### La base
- Tables et fonctions sont préfixées par l'appli (`jeux_…`, `courses_…`) ; `core_` et `portail_` sont le socle commun.
- **RLS sur chaque table.** Cacher un bouton ne protège rien : c'est la base qui refuse. Les écritures sensibles passent par des fonctions
  `security definer` qui vérifient les droits, avec `set search_path = ''` et des noms complets (`public.ma_table`).
- Être dans le même groupe ne donne accès à rien. Une ressource s'ouvre par `core_partages`, et son type doit être déclaré dans
  `core_proprietaire_ressource`. Une migration qui redéfinit cette fonction doit reprendre **tous** les types déjà déclarés, dont celui de Homy.
- Chaque nouvelle règle a son test dans `supabase/tests/isolation_<appli>.sql`.
- Un `update` ou un `delete` sans `where` est refusé quand il vient de l'API de Supabase, alors qu'il passe sur la base d'essai.
- Un fichier de Storage ne s'efface pas en SQL : la fonction rend les chemins, l'appli les efface.
- Migration : `supabase/migrations/AAAAMMJJHHMMSS_<appli>_<sujet>.sql`. Vérifie que le numéro n'est pas déjà pris, y compris dans les PR ouvertes.

### L'IA dans les applis
- Le navigateur ne voit jamais une clé d'IA. Les appels passent par `ia-relais`, ou `parley-ai` pour Parley, avec la clé de la personne.
  L'autre choix est une IA locale, appelée directement depuis l'appareil. Il n'y a pas de clé commune.
- Une réponse d'IA, une page web ou un nom de lieu est du texte non fiable : ne l'insère jamais comme du HTML.

### Appli par appli
| Appli | À savoir |
| --- | --- |
| dIAy | Les calculs sont dans `src/core`, sans React : une cote fausse gâche du vrai bois, donc un changement de calcul a son test |
| Recettes et Courses | Elles partagent la même liste (`recettes_courses`, `recettes_courses_groupe`). Les courses se gèrent dans Courses : ne remets pas d'onglet Courses dans Recettes. `courses.ts`, `portions.ts`, `ia.ts` et `serveur.ts` de leurs `src/lib` sont des copies identiques : change les deux |
| Jeux | « Notre nid » est une partie sauvegardée qui dure des mois : ne renomme jamais un identifiant de son catalogue. Les réponses du quiz ne sont pas enregistrées. Garde la mention BnF des cartes du tarot |
| Banque | Tout est chiffré sur l'appareil et la connexion aux banques est en lecture seule. N'affaiblis ni l'un ni l'autre, n'écris aucune opération dans un journal |
| Loisirs | Services de cartes gratuits et limités : pas de rafale de requêtes, et garde la mention OpenStreetMap |
| Auto dIAg | En Flutter : `serveur.ts` et les commandes npm ne s'y appliquent pas |
| Nido IA | `apps/ia/tour` tient des clés à l'écart de l'IA. N'assouplis pas ses règles (`regles.js`, `confinement.js`) pour qu'un essai passe |

## Ce que Max attend

- **Tout en français** : écrans, messages, commits, documentation, et souvent les noms dans le code. Fais comme le fichier que tu modifies.
- **Simple** : peu de boutons, peu de texte, un geste par action. Une fonction qui demande des réglages, des codes ou des commandes ne
  sera pas utilisée.
- **Beau sur iPhone d'abord**, puis sur ordinateur. Vérifie les deux, dans les deux thèmes.
- **Honnête** : dis ce que tu as vérifié, et ce que tu n'as pas pu vérifier (vrai iPhone, vraie base, vraie clé). « Prêt » ne veut pas dire « en ligne ».
- **Explique sans jargon**, une étape à la fois, en précisant sur quel appareil la faire.

## Vérifier avant de rendre

Avec Node 22, dans le dossier de l'appli :

```bash
npm ci
npm run dev      # l'écran, avec le kit et la connexion du vrai site
npm test         # si l'appli a des tests
npm run build    # vérifie aussi les types
```

- `npm run dev` parle à la **vraie base** si tu te connectes : n'y fais pas d'essai qui écrit. Pour les jeux à deux sans compte, ouvre
  `/jeux/?demo=hote` et `/jeux/?demo=invite` dans deux fenêtres.
- Auto dIAg : `flutter analyze` et `flutter test`.
- Base : `TEST_DB_URL=… supabase/tests/lancer.sh` rejoue tout sur un PostgreSQL **jetable**, qu'il vide.
- Edge Functions : `deno test --no-check supabase/functions/`.
- Un test qui échoue se corrige à la source. Ne le supprime pas et ne le contourne pas.

## Avant de dire « fini »

- [ ] Seul le dossier de l'appli demandée a changé, ou j'explique pourquoi. Rien dans Homy.
- [ ] Aucun secret, aucune donnée personnelle.
- [ ] Tests et build passent ; j'ai dit ce qui n'a pas été essayé.
- [ ] `docs/taches/<appli>.md` est à jour, puis `node scripts/taches.mjs` a été lancé. La partie du README entre les repères `taches` ne
      s'écrit jamais à la main.
- [ ] Le README décrit la nouveauté, s'il y en a une.
- [ ] J'ai listé les gestes qui restent à Max : migration, Edge Function à déployer, projet Vercel, commande sur la tour.

Fusionner ne suffit pas toujours : **les migrations et les Edge Functions se mettent en ligne à part**, et une migration dont le nouveau code a
besoin passe avant la fusion. Vercel gratuit limite les mises en ligne à 100 par jour : on regroupe les petites corrections.
