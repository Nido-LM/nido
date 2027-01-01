// Les demandes de « nido-alertes » (POST) :
//   en-tête x-nido-veille (la base, chaque minute où une vérification est due) : regarde les machines et prévient qui il faut.
//   { action: "cle" } → { cle } : clé publique pour s'abonner  ·  { action: "essai", endpoint } → { envoye } : notification d'essai
//   (ces deux-là avec une session Nido).
// Les lectures hOn passent par le relais de Nido Connect : mêmes accès dans Vault, mêmes limites.
import { autorise, CORS, Refus } from "../connect-relais/logique.ts";
import { lire, rpc, utilisateur } from "../connect-relais/relais.ts";
import { type Abonne, type Cle, creerCle, envoyer, type Message } from "./push.ts";
import { apresPanne, suite, type Vues } from "./veille.ts";

const URL_CONNECT = "/connect/";
type Destinataire = Abonne & { user_id: string };

const json = (status: number, corps: unknown) =>
  new Response(JSON.stringify(corps), { status, headers: { ...CORS, "content-type": "application/json", "cache-control": "no-store" } });

async function cleNido(): Promise<Cle> {
  const rangee = await rpc<string | null>("nido_push_cle", {});
  return JSON.parse(rangee ?? await rpc<string>("nido_push_cle", { p_neuve: JSON.stringify(await creerCle()) }));
}

async function prevenir(a: Abonne, m: Message, cle: Cle): Promise<boolean> {
  const r = await envoyer(a, m, cle);
  if (r === "parti") await rpc("nido_push_oublier", { p_endpoint: a.endpoint });
  return r === "ok";
}

async function veiller(u: string, vues: Vues): Promise<void> {
  const noter = (prochaine: number, v: Vues | null) =>
    rpc("connect_veille_noter", { p_user: u, p_prochaine: new Date(prochaine).toISOString(), p_vues: v });
  let messages: Message[];
  let pour = (_: Destinataire) => true;
  try {
    const { appareils } = await lire(u, "hon", true);
    const s = suite(appareils, vues);
    // Noté avant d'envoyer : au pire une alerte se perd, jamais deux fois la même.
    await noter(s.prochaine, s.vues);
    messages = s.annonces.map((x) => ({ ...x, url: URL_CONNECT }));
  } catch (e) {
    await noter(apresPanne(vues), null);
    if (!(e instanceof Refus) || e.code !== "a_refaire") return;
    // La liaison vient de passer « à refaire » : la veille s'arrête, et on le dit une fois à qui peut y remédier.
    messages = [{ titre: "Machines déconnectées", corps: "hOn a coupé la connexion. Ouvre Nido Connect pour la rétablir.", url: URL_CONNECT, tag: "machines" }];
    pour = (d) => d.user_id === u;
  }
  if (!messages.length) return;
  const abonnes = (await rpc<Destinataire[]>("connect_veille_abonnes", { p_proprietaire: u })).filter(pour);
  if (!abonnes.length) return;
  const cle = await cleNido();
  for (const m of messages) {
    const ronds = await rpc<{ user_id: string; non_vues: number }[]>("nido_alertes_noter", {
      p_users: abonnes.map((a) => a.user_id), p_appli: "connect", p_titre: m.titre, p_corps: m.corps,
    });
    await Promise.all(abonnes.map((a) => prevenir(a, { ...m, rond: ronds.find((r) => r.user_id === a.user_id)?.non_vues }, cle)));
  }
}

async function essai(u: string, endpoint: unknown): Promise<boolean> {
  if (typeof endpoint !== "string" || endpoint.length > 1000) throw new Refus(400, "demande", "Demande non reconnue.");
  const cle = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const q = new URLSearchParams({ select: "endpoint,p256dh,auth", user_id: `eq.${u}`, endpoint: `eq.${endpoint}` });
  const res = await fetch(`${Deno.env.get("SUPABASE_URL")}/rest/v1/nido_push?${q}`, { headers: { apikey: cle, authorization: `Bearer ${cle}` } });
  const a = res.ok ? (await res.json()) as Abonne[] : [];
  return a.length > 0 && await prevenir(a[0], { titre: "C’est activé", corps: "Nido te préviendra quand une machine aura fini.", url: URL_CONNECT, tag: "machines" }, await cleNido());
}

export async function repondre(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    if (req.method !== "POST") throw new Refus(405, "demande", "Méthode non autorisée.");
    const veille = req.headers.get("x-nido-veille");
    if (veille !== null) {
      let dus: { user_id: string; vues: Vues }[];
      try {
        dus = await rpc("connect_veille_prendre", { p_cle: veille });
      } catch {
        throw new Refus(403, "cle", "Refusé.");
      }
      await Promise.all(dus.map((d) => veiller(d.user_id, d.vues).catch((e) => console.error("veille", e instanceof Refus ? e.code : "interne"))));
      return json(200, { faits: dus.length });
    }
    const u = await utilisateur(req.headers.get("authorization") ?? "");
    if (!autorise(u)) throw new Refus(429, "debit", "Trop de demandes, réessaie dans une minute.");
    const t = await req.text();
    let d: Record<string, unknown> = {};
    try {
      if (t.length < 5_000) d = JSON.parse(t) ?? {};
    } catch { /* refusé plus bas */ }
    if (d.action === "cle") return json(200, { cle: (await cleNido()).publique });
    if (d.action === "essai") return json(200, { envoye: await essai(u, d.endpoint) });
    throw new Refus(400, "demande", "Demande non reconnue.");
  } catch (e) {
    if (e instanceof Refus) return json(e.status, { code: e.code, message: e.message });
    return json(500, { code: "interne", message: "Erreur inattendue." });
  }
}
