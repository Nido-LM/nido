# Nido Transports

> 🏠 Vue d’ensemble de Nido, toutes les applis et toutes les tâches : [README principal](../../README.md). Ici : l’appli Transports.

Sa ligne marche-t-elle, et quand part le prochain train. Adresse : `/transports/`. Encart de la tablette : `/transports/?encart`.

## Comment ça marche

- `src/` ne parle qu’à l’Edge Function [`transports-relais`](../../supabase/functions/transports-relais), qui lit [PRIM](https://prim.iledefrance-mobilites.fr), les données d’Île-de-France Mobilités.
- **État d’une ligne** : messages trafic en cours. Bloquante = « en vrac », perturbée = « perturbée », information = « normal ». Les pannes
  d’ascenseur sont écartées. Sans lecture de moins de 15 minutes, l’appli dit « état inconnu », jamais « normal ».
- **Prochains trains** : le calculateur d’itinéraires dit quels trains directs vont à la gare choisie, les passages en direct donnent
  l’heure réelle, la voie et les suppressions. Sans direct, l’appli dit « Horaire prévu ».
- **Quotas gratuits par jour** : 1 000 passages, 1 000 itinéraires, 4 000 messages trafic. Les réponses sont gardées dans `transports_cache` et partagées entre tous.
- `transports_reglages` : les lignes et le trajet de chacun (RLS).

## Mise en ligne

Le site est fabriqué par le projet Vercel `nido-connect` (voir `apps/connect/vercel.json`) : pas de projet à créer.

1. Compte gratuit sur PRIM, « Mes jetons d’authentification » › API › générer. Le jeton va dans le secret Supabase `PRIM_CLE`, nulle part ailleurs.
2. Appliquer `supabase/migrations/20270101193000_transports.sql`, puis déployer `transports-relais`.
3. Essayer avec les vraies données : ligne H, Presles vers Gare du Nord.
4. Fusionner, puis activer la vignette dans Admin › Applis.

## Vérifier

```bash
npm test && npm run build
deno test --allow-env ../../supabase/functions/transports-relais/
```
