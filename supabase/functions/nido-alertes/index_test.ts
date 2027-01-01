// deno test supabase/functions/nido-alertes/
import { type Appareil, b64url } from "../connect-relais/logique.ts";
import { repondre } from "./alertes.ts";
import { chiffrer, creerCle, signer } from "./push.ts";
import { repos, suite, type Vues } from "./veille.ts";

function egal(a: unknown, b: unknown) {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`);
}
const octets = (s: string) => Uint8Array.from(atob(s.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0));
const MIN = 60_000;
const T = Date.UTC(2027, 0, 1, 17, 0);
const iso = (t: number) => new Date(t).toISOString();
const m = (cycle: string, fin: number | null = null, enligne = true) =>
  [{ id: "m", marque: "hon", type: "lavelinge", nom: "", enligne, cycle, fin: fin && iso(fin) }] as unknown as Appareil[];

Deno.test("chiffrement : exemple de la RFC 8291", async () => {
  const pub = octets("BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8");
  const x = b64url(pub.slice(1, 33)), y = b64url(pub.slice(33));
  const courbe = { name: "ECDH", namedCurve: "P-256" };
  const cles = {
    privateKey: await crypto.subtle.importKey("jwk", { kty: "EC", crv: "P-256", x, y, d: "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw" }, courbe, false, ["deriveBits"]),
    publicKey: await crypto.subtle.importKey("raw", pub, courbe, true, []),
  };
  const r = await chiffrer("When I grow up, I want to be a watermelon", {
    p256dh: "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4", auth: "BTBZMqHH6r4Tts7J_aSIgg",
  }, { sel: octets("DGv6ra1nlYgDCS1FRnbzlw"), cles });
  egal(b64url(r), "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN");
});

Deno.test("signature : pour le bon service, vérifiable avec la clé publique", async () => {
  const cle = await creerCle();
  const [, t, k] = (await signer("https://web.push.apple.com/abc", cle, T)).match(/^vapid t=(.+), k=(.+)$/)!;
  egal(k, cle.publique);
  const [a, b, s] = t.split(".");
  egal(JSON.parse(atob(b)).aud, "https://web.push.apple.com");
  const pub = await crypto.subtle.importKey("raw", octets(k), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
  egal(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, pub, octets(s), new TextEncoder().encode(`${a}.${b}`)), true);
});

Deno.test("un cycle de deux heures : une seule annonce, à la minute, et peu de lectures", () => {
  const fin = T + 123.4 * MIN;
  let vues: Vues = { m: { cycle: "pret", fin: null, vu: T - 20 * MIN } }, t = T, lectures = 0;
  const dites: [number, string][] = [];
  while (t < T + 180 * MIN) {
    // La machine annonce son temps restant en minutes entières, et se trompe de quatre minutes au départ.
    const reste = Math.ceil((fin - t) / MIN);
    const r = suite(t < fin ? m("en_cours", t + (t < T + 60 * MIN ? reste - 4 : reste) * MIN) : m("termine", fin), vues, t);
    lectures++;
    vues = r.vues;
    r.annonces.forEach((a) => dites.push([t, a.titre]));
    t = Math.ceil(r.prochaine / MIN) * MIN; // le réveil de la base passe à chaque minute pile
  }
  egal(dites.length, 1);
  egal([dites[0][1], dites[0][0] - fin <= 2 * MIN], ["🧺 Lave-linge terminé", true]);
  egal(lectures <= 11, true);
});

Deno.test("ce qui se dit, et ce qui ne se dit pas", () => {
  const dit = (a: Appareil[], v: Vues) => suite(a, v, T).annonces.map((x) => `${x.titre} · ${x.corps}`);
  const v = (cycle: string, fin: number | null, vu = T - MIN): Vues => ({ m: { cycle, fin: fin ? iso(fin) : null, vu } });
  egal(dit(m("termine", T), {}), []); // première fois : on ne sait pas depuis quand
  egal(dit(m("termine", T), v("termine", T)), []);
  egal(dit(m("termine", T), v("pret", null)), ["🧺 Lave-linge terminé · Fin à 18h00."]);
  egal(dit(m("pret"), v("en_cours", T + 3 * MIN)), ["🧺 Lave-linge terminé · Fin à 18h00."]);
  egal(dit(m("pret"), v("en_cours", T + 40 * MIN)), ["🧺 Lave-linge arrêté · Le cycle s’est arrêté avant l’heure prévue."]);
  egal(dit(m("erreur"), v("en_cours", T + 40 * MIN)), ["🧺 Lave-linge arrêté · La machine signale un problème."]);
  egal(dit(m("pret"), v("en_cours", T - 3000 * MIN, T - 3000 * MIN)), []); // veille reprise des jours plus tard
  // Wi-Fi coupé en plein cycle : rien, puis l'heure prévue passe.
  const coupe = suite(m("pret", null, false), v("en_cours", T + 40 * MIN), T);
  egal([coupe.annonces.length, coupe.vues.m.cycle], [0, "en_cours"]);
  egal(suite(m("pret", null, false), coupe.vues, T + 40 * MIN).annonces[0].corps, "Fin prévue à 18h40. La machine n’est plus connectée.");
});

Deno.test("rythme : calme au repos, et sans insister sur une machine bloquée", () => {
  egal([repos(T), repos(Date.UTC(2027, 0, 1, 23))], [20 * MIN, 60 * MIN]);
  let vues: Vues = {}, t = T, n = 0;
  while (t < T + 180 * MIN) { const r = suite(m("en_cours", t + MIN), vues, t); vues = r.vues; t = r.prochaine; n++; }
  egal(n < 30, true);
});

Deno.test("de bout en bout : la base appelle, hOn répond, les deux téléphones reçoivent, l'ancien est oublié", async () => {
  // Sans droit sur les variables du système (comme dans la CI) : on simule celles de Supabase.
  const env: Record<string, string> = { SUPABASE_URL: "https://base.test", SUPABASE_SERVICE_ROLE_KEY: "service" };
  Object.defineProperty(Deno, "env", { value: { get: (n: string) => env[n] }, configurable: true });
  const vrai = globalThis.fetch;
  const tel = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]) as CryptoKeyPair;
  const abonne = (user_id: string, n: string) => ({ user_id, endpoint: `https://web.push.apple.com/${n}`, auth: "BTBZMqHH6r4Tts7J_aSIgg", p256dh: "" });
  const abonnes = [abonne("max", "a"), abonne("lea", "b"), abonne("lea", "vieux")];
  const p = b64url(new Uint8Array(await crypto.subtle.exportKey("raw", tel.publicKey)));
  abonnes.forEach((a) => a.p256dh = p);
  const acces = { email: "e", motdepasse: "x", cognito: "c", id: "i", expire: Date.now() + 3600_000, machines: [{ mac: "m", type: "WM", nom: "" }] };
  let hon = 0, refusHon = false, cle: string | null = null;
  const envois: string[] = [], oublies: string[] = [];
  let note: { p_vues: Vues } | null = null;
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    const j = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status });
    const u = new URL(url);
    if (u.host === "web.push.apple.com") { envois.push(u.pathname); return new Response(null, { status: u.pathname === "/vieux" ? 410 : 201 }); }
    if (u.host !== "base.test") {
      if (refusHon) return j({}, 401);
      hon++;
      return j({ payload: { shadow: { parameters: { machMode: { parNewVal: "7" } } } } });
    }
    const d = JSON.parse(String(init.body));
    switch (u.pathname.split("/").at(-1)) {
      case "connect_veille_prendre": return d.p_cle === "bonne" ? j([{ user_id: "max", vues: { m: { cycle: "en_cours", fin: iso(Date.now()), vu: Date.now() - MIN } } }]) : j({}, 403);
      case "connect_acces": return j([{ etat: "ok", secret: JSON.stringify(acces), appareils: [], lu_le: iso(Date.now() - 10 * MIN) }]);
      case "connect_veille_noter": note = d; return j(null);
      case "connect_veille_abonnes": return j(abonnes);
      case "nido_alertes_noter": return j(d.p_users.map((user_id: string) => ({ user_id, non_vues: 1 })));
      case "nido_push_cle": return j(cle ??= d.p_neuve ?? null);
      case "nido_push_oublier": oublies.push(d.p_endpoint); return j(null);
      default: return j(null);
    }
  }) as typeof fetch;
  const appel = (c: string) => repondre(new Request("https://f.test", { method: "POST", headers: { "x-nido-veille": c }, body: "{}" }));
  try {
    egal([(await appel("fausse")).status, hon, envois.length], [403, 0, 0]);
    egal([(await appel("bonne")).status, hon], [200, 1]);
    egal(envois.sort(), ["/a", "/b", "/vieux"]);
    egal(oublies, ["https://web.push.apple.com/vieux"]);
    egal(note!.p_vues.m.cycle, "termine");
    // hOn coupe l'accès : seul le propriétaire est prévenu.
    refusHon = true;
    envois.length = 0;
    await appel("bonne");
    egal(envois, ["/a"]);
  } finally {
    globalThis.fetch = vrai;
  }
});
