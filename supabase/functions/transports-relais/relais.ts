// Edge Function « transports-relais » (tout sauf le démarrage, dans index.ts) : lit Île-de-France Mobilités (PRIM) pour Nido Transports.
//
// - Une seule clé PRIM pour tout Nido, dans le secret PRIM_CLE. Elle ne sort jamais d'ici.
// - Les réponses sont gardées dans transports_cache et servent à tout le monde : les quotas gratuits sont par jour
//   (1 000 prochains passages, 1 000 itinéraires, 4 000 messages trafic).
// - PRIM en panne : on rend la dernière lecture avec son heure, et jamais « tout va bien » sans l'avoir lu.
//
// Demandes (POST, session Nido obligatoire) :
//   { action: "catalogue" } → { lignes }  ·  { action: "gares", ligne } → { gares }
//   { action: "etat", lignes: [id] } → { etats: { id: { etat, infos, avenir, lu_le } | null } }
//   { action: "trains", ligne, de, vers } → { trains, direct, lu_le }
// « trains » et « etatDe » servent aussi à l'écran d'entrée (../entree/relais.ts), avec les mêmes réponses gardées.
import {
  CORS, estGare, estLigne, type Etat, etatLigne, type Gare, gares, type Ligne, lignes, MODES, type Passage, passages, type Prevu, prochains, Refus, trajetsPrevus, versParis,
} from "./logique.ts";

const MINUTE = 60_000, JOUR = 24 * 60 * MINUTE;
const PRIM = "https://prim.iledefrance-mobilites.fr/marketplace";
const NAVITIA = `${PRIM}/v2/navitia`;

const json = (status: number, corps: unknown) =>
  new Response(JSON.stringify(corps), { status, headers: { ...CORS, "content-type": "application/json", "cache-control": "no-store" } });

/* ---------- Supabase ---------- */

async function utilisateur(auth: string): Promise<void> {
  const res = await fetch(`${Deno.env.get("SUPABASE_URL")}/auth/v1/user`, { headers: { authorization: auth, apikey: Deno.env.get("SUPABASE_ANON_KEY") ?? "" } });
  const id = res.ok ? ((await res.json()) as { id?: string }).id : (await res.body?.cancel(), null);
  if (!id) throw new Refus(401, "session", "Session expirée, reconnecte-toi.");
}

function cacheBase(suite: string, init: RequestInit = {}) {
  const cle = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  return fetch(`${Deno.env.get("SUPABASE_URL")}/rest/v1/transports_cache${suite}`, {
    ...init, headers: { apikey: cle, authorization: `Bearer ${cle}`, "content-type": "application/json", prefer: "resolution=merge-duplicates,return=minimal" },
  });
}

/* ---------- PRIM ---------- */

async function prim(url: string): Promise<unknown> {
  const cle = Deno.env.get("PRIM_CLE");
  if (!cle) throw new Refus(503, "cle", "Il manque la clé Île-de-France Mobilités.");
  let res: Response;
  try {
    res = await fetch(url, { headers: { apikey: cle, accept: "application/json" }, redirect: "error", signal: AbortSignal.timeout(15_000) });
  } catch {
    throw new Refus(502, "reseau", "Île-de-France Mobilités ne répond pas.");
  }
  if (!res.ok) {
    await res.body?.cancel();
    console.warn("PRIM", res.status, new URL(url).pathname);
    if (res.status === 401 || res.status === 403) throw new Refus(502, "cle", "Île-de-France Mobilités refuse la clé.");
    if (res.status === 429) throw new Refus(502, "quota", "La limite de demandes du jour est atteinte.");
    throw new Refus(502, "prim", "Île-de-France Mobilités a un problème en ce moment.");
  }
  return await res.json();
}

type Garde<T> = { valeur: T; lu_le: string };
/** Rend la valeur gardée si elle est assez fraîche, sinon la relit. En panne, rend l'ancienne si elle a moins de `secours`. */
async function garder<T>(cle: string, fraiche: (g: Garde<T>) => boolean, secours: number, lire: () => Promise<T>): Promise<Garde<T>> {
  const res = await cacheBase(`?cle=eq.${encodeURIComponent(cle)}&select=valeur,lu_le`);
  const ancien = res.ok ? ((await res.json()) as Garde<T>[])[0] : undefined;
  if (ancien && fraiche(ancien)) return ancien;
  try {
    const neuf = { valeur: await lire(), lu_le: new Date().toISOString() };
    const ecrit = await cacheBase("", { method: "POST", body: JSON.stringify({ cle, ...neuf }) });
    await ecrit.body?.cancel();
    return neuf;
  } catch (e) {
    if (ancien && age(ancien) < secours) return ancien;
    throw e;
  }
}
const age = (g: { lu_le: string }) => Date.now() - Date.parse(g.lu_le);
const moinsDe = (ms: number) => (g: { lu_le: string }) => age(g) < ms;

/* ---------- Demandes ---------- */

const catalogue = () =>
  garder<Ligne[]>("catalogue", moinsDe(7 * JOUR), 60 * JOUR, async () => {
    const tout = (await Promise.all(MODES.map(async ([mode, id]) => lignes(mode, await prim(`${NAVITIA}/physical_modes/${encodeURIComponent(id)}/lines?count=100&depth=0`))))).flat();
    if (!tout.length) throw new Refus(502, "prim", "La liste des lignes est vide.");
    return tout;
  });

const garesDe = (ligne: string) =>
  garder<Gare[]>(`gares:${ligne}`, moinsDe(7 * JOUR), 60 * JOUR, async () => {
    const g = gares(await prim(`${NAVITIA}/lines/${encodeURIComponent(`line:IDFM:${ligne}`)}/stop_areas?count=200&depth=0`));
    if (!g.length) throw new Refus(502, "prim", "Aucune gare trouvée sur cette ligne.");
    return g;
  });

/** Au-delà d'un quart d'heure, un vieil état ne dit plus si la ligne marche. */
export const etatDe = (ligne: string) =>
  garder<Etat>(`etat:${ligne}`, moinsDe(2 * MINUTE), 15 * MINUTE, async () => {
    const chemin = encodeURIComponent(`line:IDFM:${ligne}`);
    return etatLigne(await prim(`${NAVITIA}/line_reports/lines/${chemin}/line_reports?count=100`), Date.now());
  });

export async function trains(ligne: string, de: string, vers: string) {
  const aVenir = (g: Garde<Prevu[]>) => g.valeur.filter((p) => Date.parse(p.depart) > Date.now()).length;
  const lirePrevus = async () => {
    const q = new URLSearchParams({
      from: `stop_area:IDFM:${de}`, to: `stop_area:IDFM:${vers}`, "allowed_id[]": `line:IDFM:${ligne}`, max_nb_transfers: "0", count: "12", data_freshness: "base_schedule",
      // Depuis 40 min : un train en retard n'est pas encore parti.
      datetime: versParis(Date.now() - 40 * MINUTE),
    });
    return trajetsPrevus(await prim(`${NAVITIA}/journeys?${q}`), ligne);
  };
  const [plan, vif] = await Promise.all([
    garder<Prevu[]>(`trajet:${ligne}:${de}:${vers}`, (g) => age(g) < (aVenir(g) >= 4 ? 20 : 3) * MINUTE, 3 * 60 * MINUTE, lirePrevus),
    garder<Passage[]>(`passages:${ligne}:${de}`, moinsDe(MINUTE - 5_000), 3 * MINUTE, async () =>
      passages(await prim(`${PRIM}/stop-monitoring?${new URLSearchParams({ MonitoringRef: `STIF:StopArea:SP:${de}:`, LineRef: `STIF:Line::${ligne}:` })}`), ligne)).catch(() => null),
  ]);
  return { trains: prochains(plan.valeur, vif?.valeur ?? [], Date.now()), direct: !!vif, lu_le: vif?.lu_le ?? plan.lu_le };
}

export async function repondre(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  try {
    if (req.method !== "POST") throw new Refus(405, "methode", "Demande inconnue.");
    await utilisateur(req.headers.get("authorization") ?? "");
    const d = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    const ligne = () => {
      if (!estLigne(d?.ligne)) throw new Refus(400, "ligne", "Ligne inconnue.");
      return d.ligne;
    };
    if (d?.action === "catalogue") return json(200, { lignes: (await catalogue()).valeur });
    if (d?.action === "gares") return json(200, { gares: (await garesDe(ligne())).valeur });
    if (d?.action === "etat") {
      const ids = Array.isArray(d.lignes) ? [...new Set(d.lignes)] : [];
      if (!ids.length || ids.length > 8 || !ids.every(estLigne)) throw new Refus(400, "ligne", "Ligne inconnue.");
      let raison: Refus | null = null;
      const etats = await Promise.all(ids.map(async (id) => {
        try {
          const g = await etatDe(id);
          return [id, { ...g.valeur, lu_le: g.lu_le }] as const;
        } catch (e) {
          if (!(e instanceof Refus)) throw e;
          raison = e;
          return [id, null] as const;
        }
      }));
      return json(200, { etats: Object.fromEntries(etats), erreur: (raison as Refus | null)?.message ?? null });
    }
    if (d?.action === "trains") {
      if (!estGare(d.de) || !estGare(d.vers) || d.de === d.vers) throw new Refus(400, "gare", "Gare inconnue.");
      return json(200, await trains(ligne(), d.de, d.vers));
    }
    throw new Refus(400, "action", "Demande inconnue.");
  } catch (e) {
    if (e instanceof Refus) return json(e.status, { code: e.code, erreur: e.message });
    console.error("transports-relais", e instanceof Error ? e.message : "erreur");
    return json(500, { code: "interne", erreur: "Nido a eu un problème. Réessaie." });
  }
}
