// Edge Function « immo-relais » : cherche les maisons à rénover chez Fluximmo et lit les prix des ventes publiés par l'État.
//
// - La clé Fluximmo est dans Vault, lue ici seulement (service_role). Elle n'est ni renvoyée ni écrite dans les journaux.
// - Chaque annonce lue compte dans le quota : une recherche à la fois, une par jour, puis seulement les nouvelles annonces.
//
// Demandes (POST, session Nido obligatoire) :
//   { action: "relier", cle }  ·  { action: "chercher", force? } → { fait, trouvees }  ·  { action: "prix" } → { reste }
import { adresseVentes, type Bien, CORS, corpsRecherche, type Criteres, lireBien, mediane, PAGES, PAR_PAGE, prixAuM2, Refus } from "./logique.ts";

const API = "https://api.flux.immo/v2/protected";

const json = (status: number, corps: unknown) =>
  new Response(JSON.stringify(corps), { status, headers: { ...CORS, "content-type": "application/json", "cache-control": "no-store" } });

async function utilisateur(auth: string): Promise<string> {
  const res = await fetch(`${Deno.env.get("SUPABASE_URL")}/auth/v1/user`, {
    headers: { authorization: auth, apikey: Deno.env.get("SUPABASE_ANON_KEY") ?? "" },
  });
  const id = res.ok ? ((await res.json()) as { id?: string }).id : null;
  if (!id) throw new Refus(401, "session", "Session expirée, reconnecte-toi.");
  return id;
}

async function rpc<T>(nom: string, corps: unknown): Promise<T> {
  const cle = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const res = await fetch(`${Deno.env.get("SUPABASE_URL")}/rest/v1/rpc/${nom}`, {
    method: "POST",
    headers: { apikey: cle, authorization: `Bearer ${cle}`, "content-type": "application/json" },
    body: JSON.stringify(corps),
  });
  if (!res.ok) throw new Refus(502, "base", "Nido n'arrive pas à ranger les annonces. Réessaie.");
  const t = await res.text();
  return (t ? JSON.parse(t) : null) as T;
}

/* ---------- Fluximmo ---------- */

/** Réponse de Fluximmo, ou null si la demande est mal formée (400 : jamais décomptée). */
async function fluximmo(cle: string, chemin: string, corps?: unknown): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(API + chemin, {
      method: corps ? "POST" : "GET",
      headers: { "x-api-key": cle, "content-type": "application/json" },
      body: corps ? JSON.stringify(corps) : undefined,
      redirect: "error",
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new Refus(502, "reseau", "Fluximmo ne répond pas. Réessaie plus tard.");
  }
  if (res.ok) return res.json();
  const detail = (await res.text().catch(() => "")).slice(0, 500);
  if (res.status === 400) {
    console.warn("[immo] demande refusée par Fluximmo :", detail);
    return null;
  }
  if (res.status === 402 || ((res.status === 403 || res.status === 429) && /credit|crédit|quota/i.test(detail))) {
    throw new Refus(429, "credits", "Les annonces gratuites de ce mois sont épuisées. La recherche reprendra avec les prochaines.");
  }
  if (res.status === 401 || res.status === 403) throw new Refus(409, "cle", "Fluximmo refuse la clé. Colle-la à nouveau.");
  if (res.status === 429) throw new Refus(429, "debit", "Fluximmo demande d'attendre un peu.");
  throw new Refus(502, "marque", `Fluximmo a un problème en ce moment (erreur ${res.status}).`);
}

async function relier(u: string, cle: unknown) {
  const c = typeof cle === "string" ? cle.trim() : "";
  if (!/^[\x21-\x7e]{12,300}$/.test(c)) throw new Refus(400, "cle", "Cette clé n'a pas la bonne forme. Copie-la en entier.");
  // Lire sa consommation vérifie la clé sans lire d'annonce.
  const jour = (t: number) => new Date(t).toISOString();
  await fluximmo(c, `/admin/consumption?from_date=${jour(Date.now() - 86_400_000)}&to_date=${jour(Date.now())}`);
  await rpc("immo_ranger_cle", { p_user: u, p_cle: c });
  return { ok: true };
}

type Page = { data?: { items?: unknown[]; searchAfterHash?: string | null; count?: number } };

async function chercher(u: string, force: boolean) {
  const [r] = await rpc<(Criteres & { cle: string; version: number })[]>("immo_commencer", { p_user: u, p_force: force });
  if (!r) return { fait: false, trouvees: 0 };
  const debut = new Date().toISOString();
  const finir = (ok: boolean, total: number | null, erreur: string | null) =>
    rpc("immo_finir", { p_user: u, p_version: r.version, p_ok: ok, p_debut: debut, p_total: total, p_erreur: erreur });
  let trouvees = 0, lues = 0, total: number | null = null;
  try {
    let suite: string | null = null, large = true;
    for (let n = 0; n < (r.depuis ? PAGES.nouvelles : PAGES.toutes); n++) {
      let page = (await fluximmo(r.cle, "/properties/search", corpsRecherche(r, suite, large))) as Page | null;
      if (!page && large && n === 0) {
        large = false;
        page = (await fluximmo(r.cle, "/properties/search", corpsRecherche(r, suite, large))) as Page | null;
      }
      if (!page) throw new Refus(502, "marque", "Fluximmo ne comprend plus la recherche de Nido : l'appli est à mettre à jour.");
      const items = page.data?.items ?? [];
      const biens = items.map(lireBien).filter((b): b is Bien => b !== null);
      // Rangées page par page : ce qui est décompté n'est jamais perdu.
      if (biens.length) await rpc("immo_ajouter", { p_user: u, p_version: r.version, p_biens: biens });
      lues += items.length;
      trouvees += biens.length;
      if (!r.depuis && typeof page.data?.count === "number" && page.data.count >= lues) total = page.data.count;
      suite = page.data?.searchAfterHash ?? null;
      if (!suite || items.length < PAR_PAGE) break;
    }
  } catch (e) {
    const refus = e instanceof Refus ? e : new Refus(500, "interne", "Erreur inattendue pendant la recherche.");
    // Crédits épuisés en route : on garde ce qui est lu, sans tout relire (et repayer) la prochaine fois.
    await finir(refus.code === "credits" && lues > 0, total, refus.message);
    throw refus;
  }
  await finir(true, total, null);
  return { fait: true, trouvees };
}

/* ---------- Prix des ventes ---------- */

async function ventes(insee: string, annee: number): Promise<number[]> {
  const res = await fetch(adresseVentes(insee, annee), { signal: AbortSignal.timeout(20_000) });
  if (res.status === 404) {
    await res.body?.cancel();
    return [];
  }
  if (!res.ok) throw new Refus(502, "ventes", "Les prix des ventes sont indisponibles pour l'instant.");
  return prixAuM2(await res.text());
}

/** Quelques communes par appel ; l'appli rappelle tant qu'il en reste. */
async function prix(u: string) {
  const communes = await rpc<{ insee: string }[]>("immo_prix_manquants", { p_user: u });
  const lot = communes.slice(0, 8);
  const an = new Date().getFullYear();
  const faites = await Promise.allSettled(lot.map(async ({ insee }) => {
    const v = (await Promise.all([an, an - 1, an - 2].map((a) => ventes(insee, a)))).flat();
    await rpc("immo_noter_prix", { p_insee: insee, p_mediane: mediane(v), p_ventes: v.length });
  }));
  if (lot.length && faites.every((f) => f.status === "rejected")) throw new Refus(502, "ventes", "Les prix des ventes sont indisponibles pour l'instant.");
  return { reste: communes.length - faites.filter((f) => f.status === "fulfilled").length };
}

export async function repondre(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    if (req.method !== "POST") throw new Refus(405, "demande", "Méthode non autorisée.");
    const u = await utilisateur(req.headers.get("authorization") ?? "");
    const t = await req.text();
    if (t.length > 2_000) throw new Refus(413, "demande", "Demande trop longue.");
    let d: Record<string, unknown>;
    try {
      d = JSON.parse(t) ?? {};
    } catch {
      throw new Refus(400, "demande", "Demande non reconnue.");
    }
    switch (d.action) {
      case "relier": return json(200, await relier(u, d.cle));
      case "chercher": return json(200, await chercher(u, d.force === true));
      case "prix": return json(200, await prix(u));
    }
    throw new Refus(400, "demande", "Demande non reconnue.");
  } catch (e) {
    if (e instanceof Refus) return json(e.status, { code: e.code, message: e.message });
    return json(500, { code: "interne", message: "Erreur inattendue du relais." });
  }
}
