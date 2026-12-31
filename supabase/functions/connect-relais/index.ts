// Edge Function « connect-relais » : voir relais.ts (les demandes) et logique.ts (la traduction des marques).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

import { repondre } from "./relais.ts";

Deno.serve(repondre);
