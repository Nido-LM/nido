// Edge Function « nido-alertes » : voir alertes.ts (les demandes), veille.ts (quand regarder, quoi dire) et push.ts (l'envoi).
// À déployer sans vérification de jeton (verify_jwt = false) : la base l'appelle avec sa propre clé, vérifiée dans alertes.ts.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

import { repondre } from "./alertes.ts";

Deno.serve(repondre);
