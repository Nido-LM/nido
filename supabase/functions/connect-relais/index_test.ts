// deno test supabase/functions/connect-relais/
import { appliquer, aRelire, b64url, box, clims, commandeDaikin, lampes, lireOrdre, machine, Refus, seanceBox } from "./logique.ts";
import { repondre } from "./relais.ts";

function egal(a: unknown, b: unknown) {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`);
}
function refuse(f: () => unknown) {
  try {
    f();
  } catch (e) {
    if (e instanceof Refus) return;
    throw e;
  }
  throw new Error("aurait dû être refusé");
}

const LAMPE = { id: "d073d5", label: "Salon", connected: true, power: "off", brightness: 0.5, color: { hue: 0, saturation: 0, kelvin: 2700 }, product: { capabilities: { has_color: true } } };
const CLIM = {
  id: "clim-1", deviceModel: "dx4", isCloudConnectionUp: { value: true },
  managementPoints: [{ embeddedId: "gateway", managementPointType: "gateway" }, {
    embeddedId: "climateControl", managementPointType: "climateControl", name: { value: "Chambre" }, onOffMode: { value: "on" },
    operationMode: { value: "heating", values: ["heating", "cooling", "fanOnly"] },
    temperatureControl: { value: { operationModes: {
      heating: { setpoints: { roomTemperature: { value: 20, minValue: 10, maxValue: 30, stepValue: 0.5, settable: true } } },
      cooling: { setpoints: { roomTemperature: { value: 25, minValue: 18, maxValue: 32, stepValue: 0.5, settable: true } } },
    } } },
    sensoryData: { value: { roomTemperature: { value: 19 } } },
  }],
};
const contexte = (mode: number, min = 0, conn = "CONNECTED") => ({
  lastConnEvent: { category: conn },
  shadow: { parameters: { machMode: { parNewVal: String(mode) }, prPhase: { parNewVal: "3" }, remainingTimeMM: { parNewVal: String(min) } } },
});

Deno.test("les ordres prévus, et eux seuls, dans leurs limites", () => {
  egal(lireOrdre({ quoi: "luminosite", valeur: 7 }), { quoi: "luminosite", valeur: 1 });
  for (const o of [null, {}, { quoi: "porte" }, { quoi: "allumer", valeur: "oui" }, { quoi: "consigne", valeur: NaN }, { quoi: "mode", valeur: "a/b" }]) refuse(() => lireOrdre(o));
});

Deno.test("clim : lecture, consigne du mode en cours, valeurs bornées", () => {
  const [c] = clims([CLIM]);
  egal([c.nom, c.allume, c.mode, c.piece, c.consignes?.heating.valeur], ["Chambre", true, "heating", 19, 20]);
  egal(commandeDaikin(c, { quoi: "consigne", valeur: 40 }), {
    chemin: "/v1/gateway-devices/clim-1/management-points/climateControl/characteristics/temperatureControl",
    corps: { value: 30, path: "/operationModes/heating/setpoints/roomTemperature" },
  });
  egal(commandeDaikin(c, { quoi: "consigne", valeur: 20.6 }).corps.value, 20.5);
  refuse(() => commandeDaikin(c, { quoi: "mode", valeur: "auto" }));
  refuse(() => commandeDaikin(appliquer(c, { quoi: "mode", valeur: "fanOnly" }), { quoi: "consigne", valeur: 20 }));
});

Deno.test("machine : en cours, terminée, éteinte en plein cycle", () => {
  const m = { mac: "aa", type: "WM", nom: "" };
  const t = Date.UTC(2026, 11, 29, 20);
  const enCours = machine(m, contexte(2, 42), undefined, t);
  egal([enCours.nom, enCours.cycle, enCours.phase, enCours.fin], ["Lave-linge", "en_cours", "Essorage", "2026-12-29T20:42:00.000Z"]);
  const fin = t + 43 * 60_000;
  const finie = machine(m, contexte(1), enCours, fin);
  egal([finie.cycle, finie.fin], ["termine", "2026-12-29T20:42:00.000Z"]);
  egal(machine(m, contexte(0, 0, "DISCONNECTED"), finie, fin + 3600_000).cycle, "termine");
  egal(machine(m, contexte(1), finie, fin + 7 * 3600_000).cycle, "pret");
  egal(machine(m, contexte(1), enCours, t + 60_000).cycle, "pret"); // arrêtée à la main
  egal(machine(m, contexte(2, 50), finie, fin + 60_000).cycle, "en_cours");
});

Deno.test("les marques ne sont pas interrogées trop souvent", () => {
  const t = Date.now();
  const il_y_a = (s: number) => new Date(t - s * 1000).toISOString();
  egal([aRelire("daikin", il_y_a(600), false, t), aRelire("daikin", il_y_a(1000), false, t), aRelire("daikin", il_y_a(30), true, t)], [false, true, false]);
  egal([aRelire("hon", il_y_a(200), false, t), aRelire("hon", null, false, t)], [false, true]);
});

/* ---------- Le relais entier, avec une fausse base et de fausses marques ---------- */

type Rep = { status?: number; corps?: unknown };
async function scene(marques: (url: URL, init: RequestInit) => Rep | undefined, faire: (o: {
  demander: (d: unknown, u?: string) => Promise<{ status: number; corps: any }>; // deno-lint-ignore no-explicit-any
  base: Map<string, any>; appels: string[];
}) => Promise<void>) {
  const vrai = globalThis.fetch;
  // Fausses variables : la CI lance les tests sans aucun droit.
  const env = Object.getOwnPropertyDescriptor(Deno, "env")!;
  const variables: Record<string, string> = { SUPABASE_URL: "https://base.test", SUPABASE_SERVICE_ROLE_KEY: "service" };
  Object.defineProperty(Deno, "env", { configurable: true, value: { get: (n: string) => variables[n] } });
  // deno-lint-ignore no-explicit-any
  const base = new Map<string, any>();
  const appels: string[] = [];
  const rep = (r: Rep) => new Response(r.corps === undefined ? null : JSON.stringify(r.corps), { status: r.status ?? 200 });
  globalThis.fetch = ((entree: string | URL | Request, init: RequestInit = {}) => {
    const url = new URL(String(entree));
    if (url.pathname === "/auth/v1/user") {
      const u = new Headers(init.headers).get("authorization")?.replace("Bearer ", "");
      return Promise.resolve(rep(u ? { corps: { id: u } } : { status: 401, corps: {} }));
    }
    if (url.hostname === "base.test") {
      const c = JSON.parse(String(init.body));
      if (url.pathname.endsWith("connect_droit")) return Promise.resolve(rep({ corps: base.get(`droit:${c.p_user}:${c.p_proprietaire}`) ?? null }));
      const cle = `${c.p_user}:${c.p_marque}`;
      const l = base.get(cle);
      if (url.pathname.endsWith("connect_acces")) return Promise.resolve(rep({ corps: l ? [l] : [] }));
      if (url.pathname.endsWith("connect_ranger")) base.set(cle, { appareils: [], lu_le: null, ...l, etat: c.p_etat, secret: c.p_secret });
      if (url.pathname.endsWith("connect_noter") && l) {
        base.set(cle, { ...l, etat: c.p_etat, appareils: c.p_appareils ?? l.appareils, lu_le: c.p_lu ? new Date().toISOString() : l.lu_le });
      }
      return Promise.resolve(rep({ status: 204 }));
    }
    appels.push(`${init.method ?? "GET"} ${url.hostname}${url.pathname}`);
    const r = marques(url, init);
    return r ? Promise.resolve(rep(r)) : Promise.reject(new Error("réseau"));
  }) as typeof fetch;
  try {
    await faire({
      base, appels,
      demander: async (d, u = "max") => {
        const r = await repondre(new Request("https://f.test/", { method: "POST", headers: u ? { authorization: `Bearer ${u}` } : {}, body: JSON.stringify(d) }));
        return { status: r.status, corps: await r.json() };
      },
    });
  } finally {
    globalThis.fetch = vrai;
    Object.defineProperty(Deno, "env", env);
  }
}

Deno.test("LIFX : relier, commander, sans jamais rendre le code", () =>
  scene((url, init) => {
    if (new Headers(init.headers).get("authorization") !== "Bearer bon") return { status: 401, corps: {} };
    if (url.pathname === "/v1/lights/all") return { corps: [LAMPE] };
    return { status: 207, corps: { results: [{ id: "d073d5", status: "ok" }] } };
  }, async ({ demander, base, appels }) => {
    egal((await demander({ action: "lire", marque: "lifx" }, "")).status, 401);
    egal((await demander({ action: "lire", marque: "lifx" })).corps.code, "pas_relie");
    egal((await demander({ action: "relier", marque: "lifx", jeton: "faux" })).corps.code, "acces");
    egal(base.size, 0);
    const r = await demander({ action: "relier", marque: "lifx", jeton: " bon " });
    egal([r.status, r.corps.appareils[0].nom, JSON.stringify(r.corps).includes("bon")], [200, "Salon", false]);
    const c = await demander({ action: "commander", marque: "lifx", appareil: "d073d5", ordre: { quoi: "allumer", valeur: true } });
    egal(c.corps.appareils[0].allume, true);
    egal(appels.at(-1), "PUT api.lifx.com/v1/lights/id:d073d5/state");
    egal((await demander({ action: "commander", marque: "lifx", appareil: "autre", ordre: { quoi: "allumer", valeur: true } })).status, 404);
    egal((await demander({ action: "commander", marque: "lifx", appareil: "d073d5", ordre: { quoi: "allumer", valeur: true } }, "lea")).status, 404);
  }));

Deno.test("appareils partagés : voir et commander selon le droit, jamais relier à la place de l'autre", () =>
  scene((url) => url.pathname === "/v1/lights/all" ? { corps: [LAMPE] } : { status: 207, corps: { results: [{ id: "d073d5", status: "ok" }] } },
    async ({ demander, base }) => {
      const max = "00000000-0000-0000-0000-0000000000aa";
      await demander({ action: "relier", marque: "lifx", jeton: "bon" }, max);
      const lire = { action: "lire", marque: "lifx", proprietaire: max };
      const allumer = { action: "commander", marque: "lifx", proprietaire: max, appareil: "d073d5", ordre: { quoi: "allumer", valeur: true } };
      egal([(await demander(lire, "lea")).status, (await demander(allumer, "lea")).status], [403, 403]);
      base.set(`droit:lea:${max}`, "lecture");
      egal([(await demander(lire, "lea")).status, (await demander(allumer, "lea")).status], [200, 403]);
      base.set(`droit:lea:${max}`, "ecriture");
      const r = await demander(allumer, "lea");
      egal([r.status, r.corps.appareils[0].allume, JSON.stringify(r.corps).includes("bon")], [200, true, false]);
      egal(base.get(`${max}:lifx`).appareils[0].allume, true);
      await demander({ action: "relier", marque: "lifx", jeton: "autre", proprietaire: max }, "lea");
      egal(JSON.parse(base.get(`${max}:lifx`).secret).jeton, "bon");
      egal((await demander({ ...lire, proprietaire: "x' or 1" }, "lea")).status, 400);
    }));

Deno.test("Daikin : connexion, renouvellement du jeton, commande sans relecture", () => {
  let n = 0;
  return scene((url, init) => {
    if (url.pathname === "/v1/oidc/token") {
      const c = new URLSearchParams(String(init.body));
      if (c.get("grant_type") === "authorization_code" && c.get("redirect_uri") !== "https://diay-ten.vercel.app/connect/") return { status: 400, corps: {} };
      if (c.get("grant_type") === "refresh_token" && c.get("refresh_token") !== `r${n}`) return { status: 400, corps: {} };
      n++;
      return { corps: { access_token: `a${n}`, refresh_token: `r${n}`, expires_in: 3600 } };
    }
    if (new Headers(init.headers).get("authorization") !== `Bearer a${n}`) return { status: 401, corps: {} };
    return init.method === "PATCH" ? { status: 204 } : { corps: [CLIM] };
  }, async ({ demander, base, appels }) => {
    const retour = "https://diay-ten.vercel.app/connect/";
    egal((await demander({ action: "relier", marque: "daikin", client: "c", secret: "s", retour: "https://ailleurs.test/" })).status, 400);
    egal(base.size, 0);
    const r = await demander({ action: "relier", marque: "daikin", client: "c", secret: "s", retour });
    egal(new URL(r.corps.url).searchParams.get("redirect_uri"), retour);
    const etat = new URL(r.corps.url).searchParams.get("state");
    egal((await demander({ action: "retour", code: "x", etat: "autre" })).corps.code, "etat");
    egal((await demander({ action: "retour", code: "x", etat })).corps.appareils[0].nom, "Chambre");
    egal((await demander({ action: "retour", code: "x", etat })).corps.code, "etat"); // ne sert qu'une fois
    const l = base.get("max:daikin");
    l.secret = JSON.stringify({ ...JSON.parse(l.secret), expire: 0 });
    appels.length = 0;
    const c = await demander({ action: "commander", marque: "daikin", appareil: "clim-1:climateControl", ordre: { quoi: "consigne", valeur: 21 } });
    egal(c.corps.appareils[0].consignes.heating.valeur, 21);
    egal(JSON.parse(base.get("max:daikin").secret).renouvellement, "r2");
    await demander({ action: "lire", marque: "daikin" });
    const vus = [...appels];
    // Jeton refusé avant l'heure : renouvelé sans rien demander.
    l.secret = JSON.stringify({ ...JSON.parse(base.get("max:daikin").secret), acces: "perime" });
    base.set("max:daikin", { ...l, lu_le: null });
    egal((await demander({ action: "lire", marque: "daikin" })).status, 200);
    egal(JSON.parse(base.get("max:daikin").secret).renouvellement, "r3");
    // Renouvellement mort : un nouvel accord chez Daikin, sans retaper les codes.
    n = 9;
    base.get("max:daikin").lu_le = null;
    egal((await demander({ action: "lire", marque: "daikin", relancer: true })).corps.code, "a_refaire");
    egal(new URL((await demander({ action: "relier", marque: "daikin", retour })).corps.url).searchParams.get("client_id"), "c");
    egal((await demander({ action: "relier", marque: "daikin", retour }, "lea")).status, 400);
    egal(vus, ["POST idp.onecta.daikineurope.com/v1/oidc/token",
      "PATCH api.onecta.daikineurope.com/v1/gateway-devices/clim-1/management-points/climateControl/characteristics/temperatureControl"]);
  });
});

Deno.test("hOn : connexion, session rejouée sans mot de passe, accès refusé mis de côté", () => {
  let jeton = "1", session = "s1", panne = false;
  return scene((url, init) => {
    if (panne) return undefined;
    if (url.pathname === "/ciam/authorize") return url.searchParams.get("password") === "bon &" ? { corps: { session_id: "s1" } } : { status: 401, corps: { code: "AUTH-INV-PARAM" } };
    if (url.pathname === "/ciam/token") return JSON.parse(String(init.body)).session_id === session ? { corps: { tokens: { cognito_token: jeton, id_token: "i" } } } : { status: 401, corps: {} };
    if (new Headers(init.headers).get("cognito-token") !== jeton) return { status: 403, corps: {} };
    if (url.pathname.endsWith("appliance-list")) {
      return { corps: { modules: { applianceList: { payload: { appliances: [{ macAddress: "aa", applianceTypeName: "WM", nickName: "Linge" }, { macAddress: "bb", applianceTypeName: "REF" }] } } } } };
    }
    return { corps: { payload: contexte(2, 30) } };
  }, async ({ demander, base, appels }) => {
    egal((await demander({ action: "relier", marque: "hon", email: "a@b.c", motdepasse: "faux" })).corps.code, "acces");
    const r = await demander({ action: "relier", marque: "hon", email: "a@b.c", motdepasse: "bon &" });
    egal([r.corps.appareils.length, r.corps.appareils[0].cycle], [1, "en_cours"]);
    /** `s` secondes ont passé depuis le dernier essai ; dernière lecture réussie : il y a longtemps. */
    const vieillir = (s = 3600) => {
      const l = base.get("max:hon");
      base.set("max:hon", { ...l, lu_le: "2026-01-01T00:00:00Z", secret: JSON.stringify({ ...JSON.parse(l.secret), essai: Date.now() - s * 1000 }) });
    };
    vieillir();
    jeton = "2";
    appels.length = 0;
    egal((await demander({ action: "lire", marque: "hon" })).status, 200);
    egal(appels.some((a) => a.includes("authorize")), false);
    vieillir();
    panne = true;
    const p = await demander({ action: "lire", marque: "hon" });
    egal([p.corps.code, base.get("max:hon").etat, JSON.stringify(p.corps).includes("bon")], ["reseau", "ok", false]);
    // En panne : une lecture toutes les cinq minutes au plus, une par minute avec le bouton. Et deux écrans n'en font qu'une.
    appels.length = 0;
    egal((await demander({ action: "lire", marque: "hon" })).status, 200);
    vieillir(40);
    egal((await demander({ action: "lire", marque: "hon", force: true })).corps.code, "pause");
    vieillir(290);
    egal((await demander({ action: "lire", marque: "hon" })).corps.code, "pause");
    egal(appels.length, 0);
    egal((await demander({ action: "lire", marque: "hon", force: true })).corps.code, "reseau");
    egal(appels.length, 1);
    vieillir();
    panne = false;
    // Mot de passe changé chez hOn : mis de côté, sans insister.
    jeton = "3";
    session = "plus rien";
    egal((await demander({ action: "lire", marque: "hon" })).corps.code, "a_refaire");
    appels.length = 0;
    await demander({ action: "lire", marque: "hon" });
    egal(appels.length, 0);
    vieillir();
    // À l'ouverture, un essai avec les accès rangés, pas plus d'un toutes les dix minutes.
    egal((await demander({ action: "lire", marque: "hon", relancer: true })).corps.code, "a_refaire");
    session = "s1";
    appels.length = 0;
    await demander({ action: "lire", marque: "hon", relancer: true });
    egal(appels.length, 0);
    const l = base.get("max:hon");
    l.secret = JSON.stringify({ ...JSON.parse(l.secret), essai: 0 });
    egal([(await demander({ action: "lire", marque: "hon", relancer: true })).status, base.get("max:hon").etat], [200, "ok"]);
  });
});

Deno.test("hOn, le lendemain : la session rejouée rend un jeton périmé, on repasse par le mot de passe", () => {
  const jwt = (s: number) => `x.${b64url(new TextEncoder().encode(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + s })))}.x`;
  const jetons: Record<string, string> = { s1: jwt(8 * 3600) };
  let n = 1;
  return scene((url, init) => {
    if (url.pathname === "/ciam/authorize") return { corps: { session_id: `s${n}` } };
    if (url.pathname === "/ciam/token") return { corps: { tokens: { cognito_token: "c", id_token: jetons[JSON.parse(String(init.body)).session_id] } } };
    if (new Headers(init.headers).get("id-token") !== jetons[`s${n}`]) return { status: 403, corps: {} };
    if (url.pathname.endsWith("appliance-list")) return { corps: { modules: { applianceList: { payload: { appliances: [{ macAddress: "aa", applianceTypeName: "WM" }] } } } } };
    return { corps: { payload: contexte(1) } };
  }, async ({ demander, base }) => {
    await demander({ action: "relier", marque: "hon", email: "a@b.c", motdepasse: "bon" });
    n = 2;
    jetons.s2 = jwt(8 * 3600);
    for (const s1 of [jwt(-3600), jwt(3600)]) { // périmé, ou refusé quand même
      jetons.s1 = s1;
      const l = base.get("max:hon");
      base.set("max:hon", { ...l, lu_le: null, secret: JSON.stringify({ ...JSON.parse(l.secret), session: "s1", id: s1, essai: 0 }) });
      egal((await demander({ action: "lire", marque: "hon" })).status, 200);
      egal(JSON.parse(base.get("max:hon").secret).session, "s2");
    }
  });
});

Deno.test("une lampe éteinte au mur est dite hors ligne", () => egal(lampes([{ ...LAMPE, connected: false }])[0].enligne, false));

Deno.test("box TV : même canal et même clé que l'appli de la box (Chiffre.java)", async () => {
  const s = await seanceBox("AAAAAAAAAAAAAAAAAAAAAA", 0);
  egal([s.canal, s.fin, s.seance.endsWith(".600")], ["box-0cd40373617eb891e339c5aebc39365d", 600_000, true]);
  egal(s.canal.includes((await box("AAAAAAAAAAAAAAAAAAAAAA")).id), false);
});

Deno.test("box TV : relier et ouvrir une séance selon le droit, sans jamais rendre le secret", () =>
  scene(() => undefined, async ({ demander, base, appels }) => {
    const max = "00000000-0000-0000-0000-0000000000aa";
    const secret = "AbCdEfGhIjKlMnOpQrStUv";
    egal((await demander({ action: "relier", marque: "box", secret: "court" }, max)).status, 400);
    egal((await demander({ action: "seance", marque: "box" }, max)).status, 404);
    const r = await demander({ action: "relier", marque: "box", secret }, max);
    egal([r.status, r.corps.appareils[0].type, JSON.stringify(r.corps).includes(secret)], [200, "tele", false]);
    egal((await demander({ action: "lire", marque: "box", force: true }, max)).corps.appareils.length, 1);
    const s = await demander({ action: "seance", marque: "box" }, max);
    egal([s.status, atob(s.corps.cle).length, JSON.stringify(s.corps).includes(secret)], [200, 32, false]);
    const deLea = { action: "seance", marque: "box", proprietaire: max };
    egal((await demander(deLea, "lea")).status, 403);
    base.set(`droit:lea:${max}`, "lecture");
    egal((await demander(deLea, "lea")).status, 403);
    base.set(`droit:lea:${max}`, "ecriture");
    egal((await demander(deLea, "lea")).corps.canal, s.corps.canal);
    egal((await demander({ action: "seance", marque: "lifx" }, max)).status, 400);
    // Les boutons de source : gardés par la personne ou par celle qui partage, même si la box est reliée à nouveau.
    const id = r.corps.appareils[0].id, sources = [{ nom: "PS5", chemin: "bd" }];
    const poser = (ordre: unknown, qui: string) => demander({ action: "commander", marque: "box", proprietaire: max, appareil: id, ordre }, qui);
    egal((await poser({ quoi: "sources", sources: [{ nom: "PS5", chemin: "xx" }] }, max)).status, 400);
    egal((await poser({ quoi: "sources", sources: [{ nom: " ", chemin: "b" }] }, max)).status, 400);
    egal((await poser({ quoi: "allumer", valeur: true }, max)).status, 400);
    egal((await poser({ quoi: "sources", sources }, "lea")).corps.appareils[0].sources, sources);
    egal((await demander({ action: "relier", marque: "box", secret }, max)).corps.appareils[0].sources, sources);
    egal(appels, []);
  }));
