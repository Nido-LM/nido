// Edge Function « entree » (tout sauf le démarrage, dans index.ts) : ce que la tablette de l'entrée a le droit de lire.
//
// Demandes (POST) :
//   { action: "code", jeton }        → { code }                     la tablette demande un code à saisir dans Nido
//   { action: "etat", jeton, ai }    → { relie, mode, fixe, photos, liens, agenda }   « ai » = les photos qu'elle a déjà
//   { action: "train", jeton }       → { trajet, trains, etat }    prochains trains du trajet choisi dans Nido Transports
//   { action: "essai", url }         → { rappels }                  vérifie une adresse d'agenda (session Nido obligatoire)
// Le jeton n'est gardé nulle part en clair, et l'adresse de l'agenda ne sort jamais d'ici.
import { etatDe, trains } from "../transports-relais/relais.ts";
import { estGare, estLigne } from "../transports-relais/logique.ts";
import { ADRESSE, jourParis, type Rappel, rappels } from "./logique.ts";

const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, apikey, content-type, x-client-info", "access-control-allow-methods": "POST, OPTIONS" };
const json = (status: number, corps: unknown) => new Response(JSON.stringify(corps), { status, headers: { ...CORS, "content-type": "application/json", "cache-control": "no-store" } });
const LETTRES = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

async function base(chemin: string, corps: unknown): Promise<unknown> {
  const cle = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const r = await fetch(`${Deno.env.get("SUPABASE_URL")}${chemin}`, {
    method: "POST", headers: { apikey: cle, authorization: `Bearer ${cle}`, "content-type": "application/json" }, body: JSON.stringify(corps), signal: AbortSignal.timeout(15_000),
  });
  const t = await r.text();
  if (!r.ok) throw new Error(`${chemin} ${r.status}`);
  return t ? JSON.parse(t) : null;
}

async function lire(chemin: string): Promise<unknown> {
  const cle = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const r = await fetch(`${Deno.env.get("SUPABASE_URL")}/rest/v1/${chemin}`, { headers: { apikey: cle, authorization: `Bearer ${cle}` }, signal: AbortSignal.timeout(15_000) });
  if (!r.ok) { await r.body?.cancel(); throw new Error(`lecture ${r.status}`); }
  return await r.json();
}

type Gare = { id: string; nom: string; ville: string };
/** Depuis l'entrée de la maison, c'est toujours l'aller : le trajet de la personne qui a relié la tablette. */
async function train(hash: string): Promise<unknown> {
  const [e] = await lire(`entree_ecrans?jeton_hash=eq.${hash}&select=user_id`) as { user_id: string }[];
  if (!e) return { trajet: null };
  const [r] = await lire(`transports_reglages?user_id=eq.${e.user_id}&select=lignes,trajet`) as { lignes: { id: string; code: string; couleur: string; encre: string }[]; trajet: { ligne: string; de: Gare; vers: Gare } | null }[];
  const t = r?.trajet;
  if (!t || !estLigne(t.ligne) || !estGare(t.de?.id) || !estGare(t.vers?.id)) return { trajet: null };
  const l = r.lignes.find((x) => x.id === t.ligne);
  const [a, b] = await Promise.allSettled([trains(t.ligne, t.de.id, t.vers.id), etatDe(t.ligne)]);
  return {
    trajet: { pour: /^Paris/.test(t.vers.ville) ? "Paris" : t.vers.nom.split(" - ")[0], code: l?.code ?? "", couleur: l?.couleur ?? "", encre: l?.encre ?? "" },
    trains: a.status === "fulfilled" ? a.value.trains : null,
    etat: b.status === "fulfilled" ? { etat: b.value.valeur.etat, titre: b.value.valeur.infos[0]?.titre ?? "" } : null,
  };
}

async function agenda(url: string): Promise<Rappel[]> {
  if (!ADRESSE.test(url)) throw new Error("adresse");
  const r = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(12_000) });
  if (!r.ok) { await r.body?.cancel(); throw new Error(`agenda ${r.status}`); }
  const t = await r.text();
  if (t.length > 8_000_000 || !t.startsWith("BEGIN:VCALENDAR")) throw new Error("agenda illisible");
  return rappels(t, new Date());
}

export async function repondre(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  let c: { action?: string; jeton?: unknown; ai?: unknown; url?: unknown };
  try { c = await req.json(); } catch { return json(400, { erreur: "demande" }); }
  try {
    if (c?.action === "essai") {
      const r = await fetch(`${Deno.env.get("SUPABASE_URL")}/auth/v1/user`, { headers: { authorization: req.headers.get("authorization") ?? "", apikey: Deno.env.get("SUPABASE_ANON_KEY") ?? "" } });
      await r.body?.cancel();
      if (!r.ok) return json(401, { erreur: "session" });
      try { return json(200, { rappels: await agenda(String(c.url)) }); } catch { return json(422, { erreur: "agenda" }); }
    }
    if (typeof c?.jeton !== "string" || !/^[0-9a-f]{64}$/.test(c.jeton)) return json(400, { erreur: "jeton" });
    const hash = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(c.jeton)))].map((x) => x.toString(16).padStart(2, "0")).join("");

    if (c.action === "code") {
      const code = [...crypto.getRandomValues(new Uint32Array(6))].map((x) => LETTRES[x % LETTRES.length]).join("");
      await base("/rest/v1/rpc/entree_code", { p_hash: hash, p_code: code });
      return json(200, { code });
    }
    if (c.action === "train") return json(200, await train(hash));
    if (c.action !== "etat") return json(400, { erreur: "action" });

    const [e] = await base("/rest/v1/rpc/entree_etat", { p_hash: hash }) as { id: string; mode: string; fixe: string | null; agenda: string; url: string | null }[];
    if (!e) return json(200, { relie: false });
    const lus = await base("/storage/v1/object/list/entree", { prefix: e.id, limit: 40, sortBy: { column: "created_at", order: "asc" } }) as { name: string; id: string | null }[];
    const photos = lus.filter((p) => p.id).map((p) => p.name);
    const ai = new Set(Array.isArray(c.ai) ? c.ai.map(String) : []);
    const manque = photos.filter((p) => !ai.has(p));
    const liens: Record<string, string> = {};
    if (manque.length) {
      const signes = await base("/storage/v1/object/sign/entree", { expiresIn: 600, paths: manque.map((p) => `${e.id}/${p}`) }) as { path: string; signedURL: string | null }[];
      for (const s of signes) if (s.signedURL) liens[s.path.split("/").pop()!] = `/storage/v1${s.signedURL}`;
    }
    let jour: { jour: string; rappels: Rappel[] } | null = null;
    if (e.url) {
      let etat = "ok";
      try { jour = { jour: jourParis(new Date()), rappels: await agenda(e.url) }; } catch (x) { etat = "erreur"; console.warn("agenda", (x as Error).name); }
      if (etat !== e.agenda) await base("/rest/v1/rpc/entree_agenda_noter", { p_ecran: e.id, p_etat: etat });
    }
    return json(200, { relie: true, mode: e.mode, fixe: e.fixe, photos, liens, agenda: jour, agenda_etat: e.url ? (jour ? "ok" : "erreur") : "aucun" });
  } catch (x) {
    console.error("entree", (x as Error).message);
    return json(502, { erreur: "panne" });
  }
}
