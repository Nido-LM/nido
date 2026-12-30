// deno test supabase/functions/immo-relais/
import { colonnes, corpsRecherche, lireBien, mediane, prixAuM2, travaux } from "./logique.ts";
import { repondre } from "./relais.ts";

function egal(a: unknown, b: unknown) {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`);
}

const C = { lat: 49.1147, lon: 2.2815, rayon: 20, prix_max: 300000, depuis: null };
const maison = (id: string, plus = {}) => ({
  flxId: id, title: "Maison à rénover", description: "Gros travaux à prévoir.", price: { initial: { value: 160000 }, latest: { value: 145000 } },
  location: { city: "Presles", postalCode: "95590", inseeCode: "95504", locationCoordinate: { location: [2.28, 49.11] } },
  habitation: { surface: { total: 90 }, roomCount: 4, climate: { epcEnergy: "ENERGY_CLASSIFICATION_G" }, propertyCondition: { generalConditions: ["GENERAL_CONDITION_TO_BE_RENOVATED"] } },
  medias: { images: [{ url: "https://img.exemple.test/1.jpg" }, { url: "javascript:alert(1)" }] },
  adverts: [{ isOnline: true, source: { url: "https://www.exemple.test/a", website: "exemple.test" } }, { isOnline: false, source: { url: "https://vieux.test/a" } }],
  meta: { firstSeenAt: "2026-12-01T00:00:00Z" }, ...plus,
});

Deno.test("la recherche ne demande que des maisons à rénover, dans le rayon et le budget", () => {
  const f = corpsRecherche(C, null, true).search.filterProperty;
  egal([f.type, f.habitation.propertyCondition.length, f.price.latest.value.max], [["CLASS_HOUSE"], 4, 300000]);
  egal(f.location[0].locationCoordinate.location.geoDistance.distanceKm, 20);
  egal("firstSeenAt" in f.meta, false);
  egal(corpsRecherche({ ...C, depuis: "2026-12-30T12:00:00+00:00" }, "x", true).search.filterProperty.meta.firstSeenAt, { min: "2026-12-30T09:00:00.000Z" });
});

Deno.test("une annonce est lue proprement", () => {
  const b = lireBien(maison("1"))!;
  egal([b.prix, b.prixInitial, b.surface, b.dpe, b.travaux, b.lat, b.lon], [145000, 160000, 90, "G", "gros", 49.11, 2.28]);
  egal([b.photos, b.liens], [["https://img.exemple.test/1.jpg"], [{ url: "https://www.exemple.test/a", site: "exemple.test" }]]);
  egal(lireBien({ flxId: "2" }), null);
  egal(lireBien(maison("3", { location: null, medias: null, adverts: null, habitation: null }))!.lat, null);
});

Deno.test("une maison déjà rénovée est écartée", () => {
  egal(travaux("Maison entièrement rénovée, aucun travaux", null, null), null);
  egal(travaux("Toiture entièrement rénovée, intérieur à rénover", null, null), "renover");
  egal(travaux("Jolie maison", ["GENERAL_CONDITION_DECREPIT"], null), "gros");
  egal(travaux("Maison de village", ["GENERAL_CONDITION_TO_BE_RENOVATED"], null), "renover");
});

Deno.test("prix au m² : une seule maison par vente, médiane à partir de 5 ventes", () => {
  egal(colonnes('a,"b,c",,"d""e"'), ["a", "b,c", "", 'd"e']);
  const t = "id_mutation,nature_mutation,valeur_fonciere,type_local,surface_reelle_bati";
  const l = ["1,Vente,200000,Maison,100", "1,Vente,200000,Dépendance,", "1,Vente,200000,Maison,100", "2,Vente,400000,Maison,100", "2,Vente,400000,Maison,80",
    "3,Vente,300000,Maison,100", "3,Vente,300000,Appartement,40", "4,Echange,100000,Maison,100", "5,Vente,1,Maison,100", "6,Vente,250000,Maison,100"];
  egal(prixAuM2([t, ...l].join("\n")), [2000, 2500]);
  egal(prixAuM2("autre\n1"), []);
  egal([mediane([1, 2, 3, 4]), mediane([5, 1, 3, 2, 4]), mediane([1, 2, 3, 5, 6, 7])], [null, 3, 4]);
});

/** Faux Supabase et faux Fluximmo. */
async function essai(demande: unknown, pages: (n: number, corps: any) => Response, commence: unknown[] = [{ ...C, cle: "cle-secrete-123", version: 1 }]) {
  // La CI lance les tests sans accès aux variables d'environnement : on les remplace.
  Deno.env.get = (nom) => (nom === "SUPABASE_URL" ? "https://base.test" : "x");
  const appels: { nom: string; corps: any }[] = [];
  const vrai = globalThis.fetch;
  let n = 0;
  globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
    const corps = init.body ? JSON.parse(String(init.body)) : null;
    if (url.endsWith("/auth/v1/user")) return Response.json({ id: "u1" });
    if (url.startsWith("https://api.flux.immo")) return pages(n++, corps);
    if (url.startsWith("https://files.data.gouv.fr")) return new Response("", { status: 404 });
    const nom = url.split("/rpc/")[1];
    appels.push({ nom, corps });
    return Response.json(nom === "immo_commencer" ? commence : nom === "immo_prix_manquants" ? [{ insee: "95504" }] : null);
  }) as typeof fetch;
  try {
    const res = await repondre(new Request("https://f.test", { method: "POST", headers: { authorization: "Bearer x" }, body: JSON.stringify(demande) }));
    const texte = await res.text();
    if (texte.includes("cle-secrete")) throw new Error("la clé est sortie");
    return { status: res.status, corps: JSON.parse(texte), appels, demandes: n };
  } finally {
    globalThis.fetch = vrai;
  }
}
const pleine = (n: number) => Response.json({ data: { items: Array.from({ length: 25 }, (_, i) => maison(`${n}-${i}`)), searchAfterHash: `h${n}`, count: 900 } });

Deno.test("recherche : pages limitées, rangées une à une", async () => {
  const r = await essai({ action: "chercher" }, pleine);
  egal([r.corps, r.demandes], [{ fait: true, trouvees: 200 }, 8]);
  egal(r.appels.filter((a) => a.nom === "immo_ajouter").length, 8);
  egal(r.appels.at(-1)!.corps.p_total, 900);
  const jour = await essai({ action: "chercher" }, pleine, [{ ...C, depuis: "2026-12-29T00:00:00Z", cle: "cle-secrete-123", version: 1 }]);
  egal(jour.demandes, 2);
});

Deno.test("recherche : pas le moment, rien n'est lu", async () => {
  const r = await essai({ action: "chercher" }, pleine, []);
  egal([r.corps.fait, r.demandes], [false, 0]);
});

Deno.test("recherche : crédits épuisés en route, ce qui est lu reste", async () => {
  const r = await essai({ action: "chercher" }, (n) => (n < 2 ? pleine(n) : new Response("insufficient credits", { status: 402 })));
  egal([r.status, r.corps.code, r.appels.at(-1)!.corps.p_ok], [429, "credits", true]);
  const vide = await essai({ action: "chercher" }, () => new Response("", { status: 402 }));
  egal(vide.appels.at(-1)!.corps.p_ok, false);
});

Deno.test("recherche : critère refusé, on réessaie avec les deux états principaux", async () => {
  const r = await essai({ action: "chercher" }, (_n, c) =>
    c.search.filterProperty.habitation.propertyCondition.length > 2 ? new Response("", { status: 400 }) : Response.json({ data: { items: [maison("1")] } }));
  egal([r.corps, r.demandes], [{ fait: true, trouvees: 1 }, 2]);
});

Deno.test("clé refusée : rien n'est rangé", async () => {
  const r = await essai({ action: "relier", cle: "cle-secrete-123" }, () => new Response("", { status: 401 }));
  egal([r.corps.code, r.appels.length], ["cle", 0]);
  egal((await essai({ action: "relier", cle: "abc" }, pleine)).status, 400);
});

Deno.test("prix : commune sans fichier, notée sans médiane", async () => {
  const r = await essai({ action: "prix" }, pleine);
  egal([r.corps, r.appels.at(-1)!.corps], [{ reste: 0 }, { p_insee: "95504", p_mediane: null, p_ventes: 0 }]);
});
