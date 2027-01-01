// Edge Function « connect-relais » (tout sauf le démarrage, dans index.ts) : parle à LIFX, Daikin et hOn (Candy) pour Nido Connect,
// et ouvre les séances de la box TV (qui, elle, reçoit ses ordres en direct par Supabase Realtime, chiffrés).
//
// - Les accès sont dans Vault, lus ici seulement (service_role). Ils ne sont ni renvoyés ni écrits dans les journaux.
// - Liste fermée de demandes et d'adresses. Les marques ne sont pas interrogées plus souvent que FRAICHEUR.
// - hOn n'a pas d'accès officiel : on fait comme l'appli du fabricant, en lecture seule (aucun cycle n'est lancé).
//
// Demandes (POST, session Nido obligatoire) :
//   { action: "relier", marque: "lifx", jeton }  ·  { action: "relier", marque: "hon", email, motdepasse }
//   { action: "relier", marque: "daikin", client?, secret?, retour } → { url } à ouvrir (sans codes : ceux déjà rangés)  ·  { action: "retour", code, etat }
//   { action: "lire", marque, force?, relancer? } → { appareils }  ·  { action: "commander", marque, appareil, ordre } → { appareils }
//   { action: "relier", marque: "box", secret }  ·  { action: "seance", marque: "box" } → { canal, seance, cle, fin }
//   relancer : à l'ouverture de l'appli, un accès refusé est essayé à nouveau avec ce qui est rangé dans Vault.
//   lire, commander et seance acceptent `proprietaire` : les appareils d'une personne qui les partage (connect_droit le vérifie).
import {
  adresseDaikin, type Appareil, appliquer, aRefaire, aRelire, autorise, box, clims, commandeDaikin, CORS, corpsLifx, DAIKIN, defi, estMarque, estSecretBox, finJeton,
  hasard, HON, HON_CLE, FRAICHEUR, lampes, lifxAObei, lireOrdre, machine, type MachineHon, machinesHon, type Marque, Refus, RELANCE, RETOURS, seanceBox,
} from "./logique.ts";

const NOMS: Record<Marque, string> = { lifx: "LIFX", daikin: "Daikin", hon: "hOn", box: "La box TV" };

type AccesLifx = { jeton: string };
type AccesDaikin = { client: string; secret: string; etat?: string; retour?: string; acces?: string; renouvellement?: string; expire?: number };
type AccesHon = { email: string; motdepasse: string; session?: string; verifieur?: string; cognito?: string; id?: string; expire?: number; machines?: MachineHon[]; essai?: number };
type AccesBox = { secret: string };
type Ligne = { etat: string; secret: string; appareils: Appareil[]; lu_le: string | null };

const json = (status: number, corps: unknown) =>
  new Response(JSON.stringify(corps), { status, headers: { ...CORS, "content-type": "application/json", "cache-control": "no-store" } });

/* ---------- Supabase ---------- */

export async function utilisateur(auth: string): Promise<string> {
  const res = await fetch(`${Deno.env.get("SUPABASE_URL")}/auth/v1/user`, {
    headers: { authorization: auth, apikey: Deno.env.get("SUPABASE_ANON_KEY") ?? "" },
  });
  const id = res.ok ? ((await res.json()) as { id?: string }).id : null;
  if (!id) throw new Refus(401, "session", "Session expirée, reconnecte-toi.");
  return id;
}

export async function rpc<T>(nom: string, corps: unknown): Promise<T> {
  const cle = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const res = await fetch(`${Deno.env.get("SUPABASE_URL")}/rest/v1/rpc/${nom}`, {
    method: "POST",
    headers: { apikey: cle, authorization: `Bearer ${cle}`, "content-type": "application/json" },
    body: JSON.stringify(corps),
  });
  if (!res.ok) throw new Refus(502, "base", "Nido n'arrive pas à ranger tes appareils. Réessaie.");
  const t = await res.text();
  return (t ? JSON.parse(t) : null) as T;
}
const ligne = async (u: string, m: Marque) => (await rpc<Ligne[]>("connect_acces", { p_user: u, p_marque: m }))[0] ?? null;
const ranger = (u: string, m: Marque, etat: string, acces: unknown) =>
  rpc("connect_ranger", { p_user: u, p_marque: m, p_etat: etat, p_secret: JSON.stringify(acces) });
const noter = (u: string, m: Marque, etat: string, appareils: Appareil[] | null, lu: boolean) =>
  rpc("connect_noter", { p_user: u, p_marque: m, p_etat: etat, p_appareils: appareils, p_lu: lu });

/* ---------- Appels aux marques ---------- */

async function appeler(marque: Marque, url: string, init: RequestInit = {}): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(url, { ...init, redirect: "error", signal: AbortSignal.timeout(20_000) });
  } catch {
    // Jamais le détail : l'adresse de connexion hOn contient le mot de passe.
    throw new Refus(502, "reseau", `${NOMS[marque]} ne répond pas. Réessaie dans un instant.`);
  }
  if (res.status === 429) {
    await res.body?.cancel();
    throw new Refus(429, "quota", marque === "daikin"
      ? "Daikin limite le nombre de demandes par jour, et la limite est atteinte."
      : `${NOMS[marque]} demande d'attendre un peu.`);
  }
  if (res.status >= 500) {
    await res.body?.cancel();
    throw new Refus(502, "marque", `${NOMS[marque]} a un problème en ce moment (erreur ${res.status}).`);
  }
  return res;
}
const corpsJson = (res: Response) => res.json().catch(() => null);
const refuse = (res: Response) => res.status === 401 || res.status === 403;

async function lifx(acces: AccesLifx, chemin: string, corps?: unknown): Promise<unknown> {
  const res = await appeler("lifx", `https://api.lifx.com/v1${chemin}`, {
    method: corps ? "PUT" : "GET",
    headers: { authorization: `Bearer ${acces.jeton}`, "content-type": "application/json" },
    body: corps ? JSON.stringify(corps) : undefined,
  });
  if (refuse(res)) throw aRefaire("LIFX");
  if (!res.ok) throw new Refus(502, "marque", `LIFX refuse la demande (erreur ${res.status}).`);
  return corpsJson(res);
}

async function jetonDaikin(a: AccesDaikin, corps: Record<string, string>): Promise<AccesDaikin> {
  const res = await appeler("daikin", DAIKIN.jeton, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      authorization: `Basic ${btoa(`${encodeURIComponent(a.client)}:${encodeURIComponent(a.secret)}`)}`,
    },
    body: new URLSearchParams({ ...corps, client_id: a.client, client_secret: a.secret }),
  });
  const r = await corpsJson(res);
  if (!res.ok || !r?.access_token) throw aRefaire("Daikin");
  return {
    client: a.client, secret: a.secret, acces: r.access_token,
    renouvellement: r.refresh_token ?? a.renouvellement, expire: Date.now() + (Number(r.expires_in) || 3600) * 1000,
  };
}

/** Accès Daikin valable, renouvelé s'il expire. Le jeton de renouvellement change à chaque fois : on le range aussitôt. */
async function accesDaikin(u: string, a: AccesDaikin): Promise<AccesDaikin> {
  if (a.acces && (a.expire ?? 0) > Date.now() + 60_000) return a;
  if (!a.renouvellement) throw aRefaire("Daikin");
  try {
    const neuf = await jetonDaikin(a, { grant_type: "refresh_token", refresh_token: a.renouvellement });
    await ranger(u, "daikin", "ok", neuf);
    return neuf;
  } catch (e) {
    // Un autre écran vient peut-être de le renouveler : on relit avant d'abandonner.
    if (!(e instanceof Refus) || e.code !== "a_refaire") throw e;
    const autre = JSON.parse((await ligne(u, "daikin"))?.secret ?? "{}") as AccesDaikin;
    if (autre.renouvellement !== a.renouvellement && (autre.expire ?? 0) > Date.now()) return autre;
    throw e;
  }
}

async function daikin(a: AccesDaikin, chemin: string, corps?: unknown): Promise<unknown> {
  const res = await appeler("daikin", DAIKIN.api + chemin, {
    method: corps ? "PATCH" : "GET",
    headers: { authorization: `Bearer ${a.acces}`, "content-type": "application/json" },
    body: corps ? JSON.stringify(corps) : undefined,
  });
  if (refuse(res)) throw aRefaire("Daikin");
  if (!res.ok) throw new Refus(502, "marque", "La clim refuse cette commande.");
  return res.status === 204 ? null : corpsJson(res);
}
/** Daikin peut refuser un jeton avant sa date de fin : on le renouvelle une fois avant d'abandonner. */
async function avecDaikin(u: string, acces: AccesDaikin, chemin: string, corps?: unknown): Promise<unknown> {
  const a = await accesDaikin(u, acces);
  try {
    return await daikin(a, chemin, corps);
  } catch (e) {
    if (!(e instanceof Refus) || e.code !== "a_refaire") throw e;
    return await daikin(await accesDaikin(u, { ...a, expire: 0 }), chemin, corps);
  }
}

const ENTETES_HON = { "user-agent": "Chrome/999.999.999.999", "x-api-key": HON_CLE, "content-type": "application/json" };

/** `rejouer` : rejouer la session évite de renvoyer le mot de passe, mais hOn rend alors le même id_token, valable 8 h en tout. */
async function connecterHon(a: AccesHon, rejouer = false): Promise<AccesHon> {
  if (rejouer && a.session && a.verifieur) {
    const neuf = await jetonHon(a, a.session, a.verifieur);
    if (neuf) return neuf;
  }
  const verifieur = hasard(64);
  const u = new URL(`${HON}/ciam/authorize`);
  u.search = new URLSearchParams({ username: a.email, password: a.motdepasse, code_challenge: await defi(verifieur) }).toString();
  const res = await appeler("hon", u.href, { headers: ENTETES_HON });
  const r = await corpsJson(res);
  if (!res.ok || !r?.session_id) throw aRefaire("hOn");
  const neuf = await jetonHon(a, r.session_id, verifieur);
  if (!neuf) throw aRefaire("hOn");
  return neuf;
}
async function jetonHon(a: AccesHon, session: string, verifieur: string): Promise<AccesHon | null> {
  const res = await appeler("hon", `${HON}/ciam/token`, {
    method: "POST", headers: ENTETES_HON, body: JSON.stringify({ session_id: session, code_verifier: verifieur }),
  });
  const t = (await corpsJson(res))?.tokens;
  if (!res.ok || !t?.cognito_token || !t?.id_token) return null;
  const fin = finJeton(t.id_token) ?? Date.now() + 7 * 3600_000;
  if (fin < Date.now() + 60_000) return null;
  return { ...a, session, verifieur, cognito: t.cognito_token, id: t.id_token, expire: fin - 60_000 };
}
async function hon(a: AccesHon, chemin: string, corps?: unknown): Promise<unknown> {
  const res = await appeler("hon", HON + chemin, {
    method: corps ? "POST" : "GET",
    headers: { "user-agent": ENTETES_HON["user-agent"], "content-type": "application/json", "cognito-token": a.cognito ?? "", "id-token": a.id ?? "" },
    body: corps ? JSON.stringify(corps) : undefined,
  });
  if (refuse(res)) throw aRefaire("hOn");
  if (!res.ok) throw new Refus(502, "marque", `hOn refuse la demande (erreur ${res.status}).`);
  return corpsJson(res);
}
const listeHon = async (a: AccesHon) => machinesHon(await hon(a, "/unified-api/v1/view/appliance-list", { deviceId: "pyhOn" }));

/* ---------- Lire et commander ---------- */

async function lireMarque(u: string, marque: Marque, l: Ligne): Promise<Appareil[]> {
  if (marque === "box") return l.appareils;
  const acces = JSON.parse(l.secret);
  if (marque === "lifx") return lampes(await lifx(acces, "/lights/all"));
  if (marque === "daikin") return clims(await avecDaikin(u, acces, "/v1/gateway-devices"));
  let a = acces as AccesHon;
  const lireMachines = () =>
    Promise.all((a.machines ?? []).map(async (m) => {
      const q = new URLSearchParams({ macAddress: m.mac, applianceType: m.type, category: "CYCLE" });
      const r = (await hon(a, `/commands/v1/context?${q}`)) as { payload?: unknown } | null;
      return machine(m, r?.payload, l.appareils.find((x) => x.id === m.mac));
    }));
  // Du plus léger au plus sûr : les jetons rangés, la session rejouée, puis l'e-mail et le mot de passe.
  for (const essai of ["jetons", "session", "motdepasse"]) {
    if (essai === "jetons" && (a.expire ?? 0) < Date.now()) continue;
    if (essai !== "jetons") {
      a = await connecterHon(a, essai === "session");
      await ranger(u, "hon", "ok", a);
    }
    try {
      return await lireMachines();
    } catch (e) {
      if (!(e instanceof Refus) || e.code !== "a_refaire") throw e;
    }
  }
  throw aRefaire("hOn");
}

/** Accès rangé, ou refus clair. Une liaison refusée n'interroge plus la marque, sauf pour un essai de la rétablir (`relancer`). */
async function liaison(u: string, marque: Marque, relancer = false): Promise<Ligne> {
  const l = await ligne(u, marque);
  if (!l) throw new Refus(404, "pas_relie", `${NOMS[marque]} n'est pas encore relié.`);
  if (l.etat === "ok") return l;
  const acces = JSON.parse(l.secret);
  if (!relancer || l.etat !== "a_refaire" || Date.now() - (acces.essai ?? 0) < RELANCE[marque]) throw aRefaire(NOMS[marque]);
  acces.essai = Date.now();
  await ranger(u, marque, "a_refaire", acces);
  return { ...l, secret: JSON.stringify(acces) };
}
async function garderEtat<T>(u: string, marque: Marque, faire: () => Promise<T>): Promise<T> {
  try {
    return await faire();
  } catch (e) {
    if (e instanceof Refus && e.code === "a_refaire") await noter(u, marque, "a_refaire", null, false);
    throw e;
  }
}

export async function lire(u: string, marque: Marque, force: boolean, relancer = false) {
  const l = await liaison(u, marque, relancer);
  if (l.etat === "ok" && !aRelire(marque, l.lu_le, force)) return { appareils: l.appareils, lu_le: l.lu_le };
  // hOn : on note l'essai avant de le faire. Deux écrans ouverts ensemble n'en font qu'un, et une panne attend autant qu'une lecture réussie.
  if (marque === "hon" && l.etat === "ok") {
    const acces = JSON.parse(l.secret) as AccesHon;
    const essai = acces.essai ?? 0;
    const depuis = Date.now() - essai;
    if (depuis < 30_000) return { appareils: l.appareils, lu_le: l.lu_le };
    if (essai > Date.parse(l.lu_le ?? "1970-01-01") && depuis < FRAICHEUR.hon[force ? "force" : "seul"]) {
      throw new Refus(503, "pause", "hOn n'a pas répondu. Nouvel essai dans quelques minutes.");
    }
    l.secret = JSON.stringify({ ...acces, essai: Date.now() });
    await ranger(u, marque, "ok", JSON.parse(l.secret));
  }
  const appareils = await garderEtat(u, marque, () => lireMarque(u, marque, l));
  await noter(u, marque, "ok", appareils, true);
  return { appareils, lu_le: new Date().toISOString() };
}

async function commander(u: string, marque: Marque, id: unknown, brut: unknown) {
  const ordre = lireOrdre(brut);
  const l = await liaison(u, marque);
  const a = l.appareils.find((x) => x.id === id);
  if (!a) throw new Refus(404, "appareil", "Appareil introuvable. Recharge la page.");
  await garderEtat(u, marque, async () => {
    if (marque === "lifx") {
      const r = await lifx(JSON.parse(l.secret), `/lights/id:${encodeURIComponent(a.id)}/state`, corpsLifx(ordre));
      if (!lifxAObei(r)) throw new Refus(409, "hors_ligne", "La lampe ne répond pas. Son interrupteur est-il allumé ?");
    } else if (marque === "daikin") {
      const c = commandeDaikin(a, ordre);
      await avecDaikin(u, JSON.parse(l.secret), c.chemin, c.corps);
    } else if (marque !== "box" || ordre.quoi !== "sources") throw new Refus(400, "demande", marque === "box" ? "La box se commande avec sa télécommande." : "Les machines se lancent depuis hOn.");
  });
  // On n'interroge pas la marque à nouveau (quota) : on note l'effet attendu, la prochaine lecture dira le vrai.
  const appareils = l.appareils.map((x) => (x.id === a.id ? appliquer(x, ordre) : x));
  await noter(u, marque, "ok", appareils, false);
  return { appareils, lu_le: l.lu_le };
}

/** De quoi parler à la box pendant dix minutes. Demandé par une personne qui a le droit de commander. */
const seance = async (u: string) => await seanceBox((JSON.parse((await liaison(u, "box")).secret) as AccesBox).secret);

/** À qui sont les appareils demandés : à soi, ou à quelqu'un qui les partage avec un droit suffisant. */
async function proprietaire(u: string, brut: unknown, ecrire: boolean): Promise<string> {
  if (brut === undefined || brut === u) return u;
  if (typeof brut !== "string" || !/^[0-9a-f-]{36}$/.test(brut)) throw new Refus(400, "demande", "Demande non reconnue.");
  const droit = await rpc<string | null>("connect_droit", { p_user: u, p_proprietaire: brut });
  if (!droit) throw new Refus(403, "partage", "Ces appareils ne sont plus partagés avec toi.");
  if (ecrire && droit !== "ecriture") throw new Refus(403, "partage", "Tu peux voir ces appareils, mais pas les commander.");
  return brut;
}

const champ = (v: unknown, max: number): string => {
  const s = typeof v === "string" ? v.trim() : "";
  if (!s || s.length > max) throw new Refus(400, "demande", "Il manque une information.");
  return s;
};

async function relier(u: string, marque: Marque, d: Record<string, unknown>) {
  if (marque === "daikin") {
    const retour = RETOURS.find((r) => r === d.retour);
    if (!retour) throw new Refus(400, "demande", "Cette page ne peut pas relier Daikin.");
    const codes = d.client === undefined ? JSON.parse((await ligne(u, "daikin"))?.secret ?? "{}") : d;
    const a: AccesDaikin = { client: champ(codes.client, 200), secret: champ(codes.secret, 500), etat: hasard(), retour };
    await ranger(u, "daikin", "attente", a);
    return { url: adresseDaikin(a.client, a.etat!, retour) };
  }
  let appareils: Appareil[];
  try {
    if (marque === "lifx") {
      const a: AccesLifx = { jeton: champ(d.jeton, 200) };
      if (!/^[\x21-\x7e]+$/.test(a.jeton)) throw new Refus(400, "demande", "Ce code ne ressemble pas à un code LIFX.");
      appareils = lampes(await lifx(a, "/lights/all"));
      await ranger(u, marque, "ok", a);
    } else if (marque === "box") {
      if (!estSecretBox(d.secret)) throw new Refus(400, "demande", "Ce code ne vient pas de l'appli Nido Box. Scanne-le à nouveau.");
      const a: AccesBox = { secret: d.secret };
      // La même box reliée à nouveau garde ses boutons.
      const neuve = await box(a.secret), avant = (await ligne(u, marque))?.appareils.find((x) => x.id === neuve.id);
      appareils = [{ ...neuve, sources: avant?.sources }];
      await ranger(u, marque, "ok", a);
    } else {
      // Mot de passe pris tel quel : une espace peut en faire partie.
      if (typeof d.motdepasse !== "string" || !d.motdepasse || d.motdepasse.length > 200) throw new Refus(400, "demande", "Il manque le mot de passe.");
      const a = await connecterHon({ email: champ(d.email, 200), motdepasse: d.motdepasse });
      a.machines = await listeHon(a);
      await ranger(u, marque, "ok", a);
      const l = (await ligne(u, marque))!;
      appareils = await lireMarque(u, marque, { ...l, appareils: [] });
    }
  } catch (e) {
    if (e instanceof Refus && e.code === "a_refaire") {
      throw new Refus(400, "acces", marque === "lifx" ? "LIFX ne reconnaît pas ce code. Copie-le en entier." : "hOn ne reconnaît pas cet e-mail ou ce mot de passe.");
    }
    throw e;
  }
  await noter(u, marque, "ok", appareils, true);
  return { appareils, lu_le: new Date().toISOString() };
}

async function retour(u: string, code: unknown, etat: unknown) {
  const l = await ligne(u, "daikin");
  const a = JSON.parse(l?.secret ?? "{}") as AccesDaikin;
  if (!l || l.etat !== "attente" || !a.etat || !a.retour || a.etat !== etat) throw new Refus(400, "etat", "Cette connexion Daikin a expiré. Recommence.");
  const neuf = await garderEtat(u, "daikin", () => jetonDaikin(a, { grant_type: "authorization_code", code: champ(code, 4000), redirect_uri: a.retour! }));
  await ranger(u, "daikin", "ok", neuf);
  return await lire(u, "daikin", true);
}

export async function repondre(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    if (req.method !== "POST") throw new Refus(405, "demande", "Méthode non autorisée.");
    const u = await utilisateur(req.headers.get("authorization") ?? "");
    if (!autorise(u)) throw new Refus(429, "debit", "Trop de demandes, réessaie dans une minute.");
    const t = await req.text();
    if (t.length > 10_000) throw new Refus(413, "demande", "Demande trop longue.");
    let d: Record<string, unknown>;
    try {
      d = JSON.parse(t) ?? {};
    } catch {
      throw new Refus(400, "demande", "Demande non reconnue.");
    }
    if (d.action === "retour") return json(200, await retour(u, d.code, d.etat));
    if (!estMarque(d.marque)) throw new Refus(400, "demande", "Demande non reconnue.");
    switch (d.action) {
      case "relier": return json(200, await relier(u, d.marque, d));
      case "lire": return json(200, await lire(await proprietaire(u, d.proprietaire, false), d.marque, d.force === true, d.relancer === true));
      case "commander": return json(200, await commander(await proprietaire(u, d.proprietaire, true), d.marque, d.appareil, d.ordre));
      case "seance":
        if (d.marque === "box") return json(200, await seance(await proprietaire(u, d.proprietaire, true)));
    }
    throw new Refus(400, "demande", "Demande non reconnue.");
  } catch (e) {
    if (e instanceof Refus) return json(e.status, { code: e.code, message: e.message });
    return json(500, { code: "interne", message: "Erreur inattendue du relais." });
  }
}
