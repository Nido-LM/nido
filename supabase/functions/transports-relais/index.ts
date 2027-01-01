// Edge Function « transports-relais » : voir relais.ts (les demandes) et logique.ts (la lecture des réponses d'Île-de-France Mobilités).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

import { repondre } from "./relais.ts";

Deno.serve(repondre);
