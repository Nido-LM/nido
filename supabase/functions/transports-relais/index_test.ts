// deno test supabase/functions/transports-relais/
import { depuisParis, etatLigne, gares, lignes, passages, prochains, texteSeul, trajetsPrevus, versParis } from "./logique.ts";
import { repondre } from "./relais.ts";

function egal(a: unknown, b: unknown) {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`);
}
const T = Date.parse("2027-01-04T06:20:00Z"); // lundi, 7 h 20 à Paris

Deno.test("heures de Paris, hiver, été et changement d'heure", () => {
  egal(depuisParis("20270104T073200"), "2027-01-04T06:32:00.000Z");
  egal(depuisParis("20270704T073200"), "2027-07-04T05:32:00.000Z");
  egal(depuisParis("20270328T033000"), "2027-03-28T01:30:00.000Z");
  egal(depuisParis("bof"), null);
  egal(versParis(T), "20270104T072000");
});

Deno.test("lignes et gares : identifiants courts, ce qui est illisible est ignoré", () => {
  egal(lignes("train", { lines: [{ id: "line:IDFM:C01737", code: "H", color: "8D5E2A", text_color: "FFFFFF" }, { id: "line:x", code: "Z" }] }),
    [{ id: "C01737", code: "H", mode: "train", couleur: "#8d5e2a", encre: "#ffffff" }]);
  egal(gares({ stop_areas: [{ id: "stop_area:IDFM:1", name: "Presles", label: "Presles (Presles)" }, { id: "1/../x", name: "?" }] }), [{ id: "1", nom: "Presles", ville: "Presles" }]);
});

const perturbation = (o: Record<string, unknown>) => ({
  id: "a", status: "active", severity: { name: "perturbée", effect: "SIGNIFICANT_DELAYS" }, cause: "perturbation", application_periods: [{ begin: "20270104T060000", end: "20270104T100000" }],
  messages: [{ text: "Trafic ralenti", channel: { name: "titre" } }, { text: "<p>Panne de signalisation &agrave; <b>Montsoult</b>.</p>", channel: { name: "moteur" } }], ...o,
});

Deno.test("état : le pire gagne, seul ce qui est en cours compte", () => {
  egal(etatLigne({ disruptions: [] }, T).etat, "normal");
  const e = etatLigne({ disruptions: [perturbation({})] }, T);
  egal([e.etat, e.infos[0].titre, e.infos[0].texte, e.infos[0].fin], ["perturbe", "Trafic ralenti", "Panne de signalisation à Montsoult.", "2027-01-04T09:00:00.000Z"]);
  egal(etatLigne({ disruptions: [perturbation({}), perturbation({ id: "b", severity: { name: "bloquante", effect: "NO_SERVICE" } })] }, T).etat, "bloque");
  egal(etatLigne({ disruptions: [perturbation({ severity: { name: "information", effect: "OTHER_EFFECT" } })] }, T).etat, "normal");
  egal(etatLigne({ disruptions: [perturbation({ tags: ["Ascenseur"] })] }, T).infos.length, 0);
  egal(etatLigne({ disruptions: [perturbation({ application_periods: [{ begin: "20270103T060000", end: "20270103T100000" }] })] }, T), { etat: "normal", infos: [], avenir: [] });
});

Deno.test("travaux de nuit : annoncés à l'avance, sans dire que la ligne est en vrac", () => {
  const e = etatLigne({ disruptions: [perturbation({ cause: "travaux", severity: { name: "bloquante" }, application_periods: [{ begin: "20270105T230000", end: "20270106T050000" }, { begin: "20270104T230000", end: "20270105T050000" }] })] }, T);
  egal([e.etat, e.avenir.length, e.avenir[0].travaux, e.avenir[0].debut], ["normal", 1, true, "2027-01-04T22:00:00.000Z"]);
});

Deno.test("le texte des messages perd ses balises", () => egal(texteSeul("<p>A&nbsp;&#233;</p><ul><li>B</li></ul><script>x</script>"), "A é\nB\nx"));

const trajet = (h: string, a: string, n = 1) => ({
  sections: Array.from({ length: n }, () => ({
    type: "public_transport", departure_date_time: `20270104T${h}00`, arrival_date_time: `20270104T${a}00`,
    display_informations: { direction: "Gare du Nord (Paris)" }, links: [{ type: "line", id: "line:IDFM:C01737" }],
  })),
});
const visite = (prevu: string, attendu: string | null, destination: string, statut = "onTime") => ({
  MonitoredVehicleJourney: {
    LineRef: { value: "STIF:Line::C01737:" }, DestinationName: [{ value: destination }],
    MonitoredCall: { AimedDepartureTime: `2027-01-04T${prevu}:00.000Z`, ...(attendu ? { ExpectedDepartureTime: `2027-01-04T${attendu}:00.000Z` } : {}), DepartureStatus: statut, DeparturePlatformName: { value: "1" } },
  },
});
const siri = (...v: unknown[]) => ({ Siri: { ServiceDelivery: { StopMonitoringDelivery: [{ MonitoredStopVisit: v }] } } });

Deno.test("prochains trains : bons trains, heure réelle, retard, suppression, sens inverse écarté", () => {
  const prevus = trajetsPrevus({ journeys: [trajet("0702", "0742"), trajet("0732", "0812"), trajet("0802", "0842"), trajet("0832", "0912"), trajet("0745", "0900", 2)] }, "C01737");
  egal(prevus.length, 4);
  const vif = passages(siri(
    visite("06:02", "06:25", "Paris Gare du Nord", "delayed"), visite("06:32", "06:32", "Gare du Nord"), visite("06:32", "06:33", "Persan - Beaumont"),
    visite("07:02", null, "Gare du Nord", "cancelled"), visite("06:40", "06:40", "Persan - Beaumont"),
  ), "C01737");
  const r = prochains(prevus, vif, T);
  egal(r.map((t) => [t.attendu.slice(11, 16), t.etat]), [["06:25", "retard"], ["06:32", "heure"], ["07:02", "supprime"], ["07:32", "prevu"]]);
  egal([r[0].arrivee, r[1].destination, r[1].voie], ["2027-01-04T07:05:00.000Z", "Gare du Nord", "1"]);
  egal(prochains(prevus, [], T).map((t) => t.etat), ["prevu", "prevu", "prevu"]);
});

Deno.test("retour : un train de l'autre branche, vers le même terminus, n'est pas montré", () => {
  const prevus = [{ depart: "2027-01-04T06:34:20.000Z", arrivee: "2027-01-04T07:11:30.000Z", destination: "Persan - Beaumont" }];
  const vif = passages(siri(visite("06:26", "06:26", "Persan - Beaumont"), visite("06:34", "06:36", "Persan - Beaumont"), visite("06:34", "06:34", "Pontoise")), "C01737");
  egal(prochains(prevus, vif, T).map((t) => [t.attendu.slice(11, 16), t.etat]), [["06:36", "heure"]]);
});

Deno.test("voie : seulement peu avant le départ, et jamais « unknown »", () => {
  const train = (h: string) => ({ depart: `2027-01-04T${h}:00.000Z`, arrivee: "2027-01-04T09:00:00.000Z", destination: "Gare du Nord" });
  const inconnue = visite("06:25", "06:25", "Gare du Nord");
  inconnue.MonitoredVehicleJourney.MonitoredCall.DeparturePlatformName.value = "unknown";
  const vif = passages(siri(inconnue, visite("06:39", "06:39", "Gare du Nord"), visite("07:46", "07:46", "Gare du Nord")), "C01737");
  egal(prochains([train("06:25"), train("06:39"), train("07:46")], vif, T).map((t) => t.voie), ["", "1", ""]);
});

Deno.test("offre des vacances : signalée, sans dire que la ligne est perturbée ; une grève, si", () => {
  const message = (titre: string) => ({ disruptions: [perturbation({ messages: [{ text: titre, channel: { name: "titre" } }] })] });
  const e = etatLigne(message("Ligne H : adaptation de l’offre de transport du 24/12 au 01/01"), T);
  egal([e.etat, e.infos.length], ["normal", 1]);
  egal(etatLigne(message("Mouvement social : adaptation de l’offre de transport"), T).etat, "perturbe");
});

/** Faux Supabase et faux PRIM. */
function decor(prim: (u: URL) => Response) {
  // Sans accès à l'environnement, comme en CI.
  const env: Record<string, string> = { SUPABASE_URL: "https://base.test", SUPABASE_SERVICE_ROLE_KEY: "sr", SUPABASE_ANON_KEY: "an", PRIM_CLE: "secret-prim" };
  Deno.env.get = (nom: string) => env[nom];
  const cache = new Map<string, { valeur: unknown; lu_le: string }>();
  const appels: string[] = [];
  const vrai = globalThis.fetch;
  globalThis.fetch = ((u: string, init: RequestInit = {}) => {
    const url = new URL(u), h = new Headers(init.headers);
    if (url.pathname === "/auth/v1/user") return Promise.resolve(h.get("authorization") === "Bearer max" ? Response.json({ id: "u" }) : new Response("", { status: 401 }));
    if (url.host === "base.test") {
      if (init.method === "POST") {
        const c = JSON.parse(String(init.body));
        cache.set(c.cle, c);
        return Promise.resolve(new Response(null, { status: 201 }));
      }
      const c = cache.get(url.searchParams.get("cle")!.slice(3));
      return Promise.resolve(Response.json(c ? [c] : []));
    }
    egal([url.host, h.get("apikey")], ["prim.iledefrance-mobilites.fr", "secret-prim"]);
    appels.push(url.pathname);
    return Promise.resolve(prim(url));
  }) as typeof fetch;
  return { cache, appels, fin: () => { globalThis.fetch = vrai; } };
}
const demander = async (corps: unknown, jeton = "max") => {
  const r = await repondre(new Request("https://f.test", { method: "POST", headers: { authorization: `Bearer ${jeton}` }, body: JSON.stringify(corps) }));
  return { status: r.status, corps: await r.json() };
};

Deno.test("relais : session obligatoire, formes vérifiées, réponses partagées", async () => {
  const d = decor(() => Response.json({ disruptions: [] }));
  try {
    egal((await demander({ action: "etat", lignes: ["C01737"] }, "autre")).status, 401);
    for (const c of [{}, { action: "etat", lignes: [] }, { action: "etat", lignes: ["C01737/../x"] }, { action: "gares", ligne: "x" }, { action: "trains", ligne: "C01737", de: "1", vers: "1" }]) egal((await demander(c)).status, 400);
    egal(d.appels.length, 0);
    egal((await demander({ action: "etat", lignes: ["C01737"] })).corps.etats.C01737.etat, "normal");
    await demander({ action: "etat", lignes: ["C01737"] });
    egal(d.appels.length, 1);
  } finally {
    d.fin();
  }
});

Deno.test("relais : en panne, dernier état récent, puis « inconnu » et jamais « normal »", async () => {
  const d = decor(() => new Response("", { status: 503 }));
  try {
    const vieux = (min: number) => d.cache.set("etat:C01737", { valeur: { etat: "perturbe", infos: [], avenir: [] }, lu_le: new Date(Date.now() - min * 60_000).toISOString() });
    vieux(10);
    egal((await demander({ action: "etat", lignes: ["C01737"] })).corps.etats.C01737.etat, "perturbe");
    vieux(20);
    const r = await demander({ action: "etat", lignes: ["C01737"] });
    egal([r.status, r.corps.etats.C01737, r.corps.erreur], [200, null, "Île-de-France Mobilités a un problème en ce moment."]);
  } finally {
    d.fin();
  }
});

Deno.test("relais : sans direct, les horaires prévus restent affichés", async () => {
  const bientot = (min: number) => versParis(Date.now() + min * 60_000);
  const d = decor((u) => u.pathname.endsWith("/journeys")
    ? Response.json({ journeys: [{ sections: [{ type: "public_transport", departure_date_time: bientot(12), arrival_date_time: bientot(50), display_informations: {} }] }] })
    : new Response("", { status: 500 }));
  try {
    const r = await demander({ action: "trains", ligne: "C01737", de: "1", vers: "2" });
    egal([r.corps.direct, r.corps.trains.length, r.corps.trains[0].etat], [false, 1, "prevu"]);
  } finally {
    d.fin();
  }
});
