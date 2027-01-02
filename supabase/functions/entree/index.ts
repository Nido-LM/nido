// Edge Function « entree » : voir relais.ts (les demandes) et logique.ts (la lecture de l'agenda).
// À déployer sans vérification de JWT (verify_jwt = false) : la tablette n'a pas de compte, c'est son jeton secret qui fait foi.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

import { repondre } from "./relais.ts";

Deno.serve(repondre);
