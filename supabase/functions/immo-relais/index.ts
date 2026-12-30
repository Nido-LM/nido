// Edge Function « immo-relais » : voir relais.ts (les demandes) et logique.ts (la recherche et la lecture des annonces).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

import { repondre } from "./relais.ts";

Deno.serve(repondre);
