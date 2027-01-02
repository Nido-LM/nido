import { assertEquals } from "jsr:@std/assert@1";
import { ADRESSE, jourParis, rappels } from "./logique.ts";
import { repondre } from "./relais.ts";

const ZONE = `BEGIN:VTIMEZONE
TZID:Europe/Paris
BEGIN:DAYLIGHT
TZOFFSETFROM:+0100
TZOFFSETTO:+0200
DTSTART:19700329T020000
RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU
END:DAYLIGHT
BEGIN:STANDARD
TZOFFSETFROM:+0200
TZOFFSETTO:+0100
DTSTART:19701025T030000
RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU
END:STANDARD
END:VTIMEZONE`;
const ev = (uid: string, t: string, ...l: string[]) => ["BEGIN:VEVENT", `UID:${uid}`, `SUMMARY:${t}`, ...l, "END:VEVENT"].join("\n");
const cal = (...e: string[]) => ["BEGIN:VCALENDAR", "VERSION:2.0", ZONE, ...e, "END:VCALENDAR"].join("\n").replace(/\n/g, "\r\n");
const samedi = new Date("2027-01-02T09:00:00Z");
const titres = (ics: string, d = samedi) => rappels(ics, d).map((r) => r.t);

Deno.test("événements simples : aujourd'hui seulement, à l'heure de Paris", () => {
  const ics = cal(
    ev("a", "Dentiste\\, 18 h", "DTSTART:20270102T170000Z", "DTEND:20270102T180000Z"),
    ev("b", "Hier soir", "DTSTART:20270101T220000Z", "DTEND:20270101T230000Z"),
    ev("c", "Juste après minuit", "DTSTART:20270101T230000Z", "DTEND:20270101T233000Z"),
    ev("d", "Demain à minuit", "DTSTART:20270102T230000Z", "DTEND:20270103T000000Z"),
    ev("e", "Anniversaire", "DTSTART;VALUE=DATE:20270102", "DTEND;VALUE=DATE:20270103"),
    ev("f", "Anniversaire d'hier", "DTSTART;VALUE=DATE:20270101", "DTEND;VALUE=DATE:20270102"),
    ev("g", "Annulé", "DTSTART:20270102T120000Z", "DTEND:20270102T130000Z", "STATUS:CANCELLED"),
    ev("h", "Vacances", "DTSTART;VALUE=DATE:20261228", "DTEND;VALUE=DATE:20270104"),
  );
  assertEquals(titres(ics), ["Vacances", "Anniversaire", "Juste après minuit", "Dentiste, 18 h"]);
  assertEquals(rappels(ics, samedi)[3].d, Date.parse("2027-01-02T17:00:00Z") / 1000);
});

Deno.test("répétitions : chaque samedi, exception, occurrence déplacée, série finie", () => {
  const H = ["DTSTART;TZID=Europe/Paris:20260704T100000", "DTEND;TZID=Europe/Paris:20260704T110000"];
  assertEquals(rappels(cal(ev("a", "Marché", ...H, "RRULE:FREQ=WEEKLY;BYDAY=SA")), samedi), [{ t: "Marché", j: false, d: Date.parse("2027-01-02T09:00:00Z") / 1000, f: Date.parse("2027-01-02T10:00:00Z") / 1000 }]);
  assertEquals(titres(cal(ev("a", "Marché", ...H, "RRULE:FREQ=WEEKLY;BYDAY=SA", "EXDATE;TZID=Europe/Paris:20270102T100000"))), []);
  assertEquals(titres(cal(ev("a", "Marché", ...H, "RRULE:FREQ=WEEKLY;COUNT=3"))), []);
  const deplace = cal(
    ev("a", "Marché", ...H, "RRULE:FREQ=WEEKLY;BYDAY=SA"),
    ev("a", "Marché avancé", "RECURRENCE-ID;TZID=Europe/Paris:20270109T100000", "DTSTART;TZID=Europe/Paris:20270102T150000", "DTEND;TZID=Europe/Paris:20270102T160000"),
  );
  assertEquals(titres(deplace), ["Marché", "Marché avancé"]);
  assertEquals(titres(deplace, new Date("2027-01-09T09:00:00Z")), []);
  assertEquals(titres(cal(ev("n", "Anniversaire de mariage", "DTSTART;VALUE=DATE:19990102", "DTEND;VALUE=DATE:19990103", "RRULE:FREQ=YEARLY"))), ["Anniversaire de mariage"]);
});

Deno.test("le jour et l'adresse", () => {
  assertEquals(jourParis(new Date("2027-01-01T23:30:00Z")), "2027-01-02");
  assertEquals(jourParis(new Date("2027-07-01T21:59:00Z")), "2027-07-01");
  assertEquals(ADRESSE.test("https://calendar.google.com/calendar/ical/abc%40group.calendar.google.com/private-0123456789abcdef/basic.ics"), true);
  for (const u of ["http://calendar.google.com/calendar/ical/abc/public/basic.ics", "https://calendar.google.com.exemple.test/calendar/ical/abc/public/basic.ics", "https://calendar.google.com/calendar/ical/../public/basic.ics?x=http://interne"]) assertEquals(ADRESSE.test(u), false, u);
});

Deno.test("train : le trajet de la personne qui a relié la tablette, et rien pour un jeton inconnu", async () => {
  const env: Record<string, string> = { SUPABASE_URL: "https://base.test", SUPABASE_SERVICE_ROLE_KEY: "sr", PRIM_CLE: "p" };
  const vraiEnv = Deno.env.get, vrai = globalThis.fetch;
  Deno.env.get = (n: string) => env[n];
  const gare = (id: string, nom: string, ville: string) => ({ id, nom, ville });
  const dans = (min: number) => new Date(Date.now() + min * 60_000).toISOString();
  let connu = true, prim = 0;
  globalThis.fetch = ((u: string, init: RequestInit = {}) => {
    const url = new URL(u), t = url.pathname.split("/").pop(), cle = url.searchParams.get("cle") ?? "";
    if (url.host !== "base.test") { prim++; return Promise.resolve(new Response("", { status: 503 })); }
    if (init.method === "POST") return Promise.resolve(new Response(null, { status: 201 }));
    if (t === "entree_ecrans") return Promise.resolve(Response.json(connu ? [{ user_id: "u1" }] : []));
    if (t === "transports_reglages") return Promise.resolve(Response.json(url.searchParams.get("user_id") === "eq.u1" ? [{ lignes: [{ id: "C01737", code: "H", couleur: "#8d5e2a", encre: "#ffffff" }], trajet: { ligne: "C01737", de: gare("1", "Ici", "Ici"), vers: gare("2", "Gare du Nord", "Paris 10e") } }] : []));
    const valeur = cle.includes("trajet") ? [10, 40, 70, 100].map((m) => ({ depart: dans(m), arrivee: dans(m + 40), destination: "Gare du Nord" })) : cle.includes("passages") ? [] : { etat: "perturbe", infos: [{ titre: "Ralenti" }], avenir: [] };
    return Promise.resolve(Response.json([{ valeur, lu_le: new Date().toISOString() }]));
  }) as typeof fetch;
  const demander = async () => (await repondre(new Request("https://f.test", { method: "POST", body: JSON.stringify({ action: "train", jeton: "a".repeat(64) }) }))).json();
  try {
    const r = await demander();
    assertEquals([r.trajet.pour, r.trajet.code, r.trains.length, r.etat, prim], ["Paris", "H", 4, { etat: "perturbe", titre: "Ralenti" }, 0]);
    connu = false;
    assertEquals(await demander(), { trajet: null });
  } finally {
    globalThis.fetch = vrai; Deno.env.get = vraiEnv;
  }
});
