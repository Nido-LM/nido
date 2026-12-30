// Logique pure du relais de Nido Immo, testée par index_test.ts (sans réseau).

export const APPLI = "https://diay-ten.vercel.app";
export const CORS = {
  "Access-Control-Allow-Origin": APPLI,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

/** Erreur montrée à la personne. `code` permet à l'appli de réagir. */
export class Refus extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

/** Fluximmo compte 2 crédits par annonce lue : 1 200 offerts le premier mois, puis 200 par mois. */
export const PAR_PAGE = 25;
export const PAGES = { toutes: 8, nouvelles: 2 };
/** Une annonce peut arriver chez Fluximmo un peu après sa date : on reprend avec de la marge. */
export const MARGE = 3 * 3600_000;

export type Criteres = { lat: number; lon: number; rayon: number; prix_max: number; depuis: string | null };

/** `large` : tous les états « à rénover » connus de Fluximmo. Sinon, seulement les deux principaux. */
export function corpsRecherche(c: Criteres, suite: string | null, large: boolean) {
  const etats: Record<string, unknown>[] = [{ generalConditions: ["GENERAL_CONDITION_TO_BE_RENOVATED"] }, { generalConditions: ["GENERAL_CONDITION_DECREPIT"] }];
  // « PALLNED » est l'orthographe de leur documentation.
  if (large) etats.push({ interiorCondition: "INTERIOR_CONDITION_TO_BE_RENOVATED" }, { interiorCondition: "INTERIOR_CONDITION_MAJOR_WORKS_TO_BE_PALLNED" });
  return {
    size: PAR_PAGE, sortBy: "PRICE", orderBy: "ASC", ...(suite ? { searchAfterHash: suite } : {}),
    search: {
      fullTexts: [], keywords: [],
      filterProperty: {
        type: ["CLASS_HOUSE"],
        offer: [{ type: "OFFER_BUY" }],
        location: [{ locationCoordinate: { location: { geoDistance: { pin: { lat: c.lat, lon: c.lon }, distanceKm: c.rayon } } } }],
        // Sous 20 000 €, ce sont des erreurs de saisie ou des garages.
        price: { latest: { value: { min: 20_000, max: c.prix_max } } },
        habitation: { propertyCondition: etats },
        meta: { isTotallyOffline: false, ...(c.depuis ? { firstSeenAt: { min: new Date(Date.parse(c.depuis) - MARGE).toISOString() } } : {}) },
      },
    },
  };
}

/** Une maison, telle que l'appli l'affiche. */
export type Bien = {
  id: string;
  titre: string;
  texte: string;
  prix: number;
  prixInitial: number | null;
  surface: number | null;
  terrain: number | null;
  pieces: number | null;
  dpe: string | null;
  /** « gros » : à refaire entièrement ou en mauvais état. */
  travaux: "gros" | "renover";
  ville: string;
  cp: string;
  insee: string;
  lat: number | null;
  lon: number | null;
  photos: string[];
  liens: { site: string; url: string }[];
  parue: string | null;
};

// deno-lint-ignore no-explicit-any
type Brut = any;
const nombre = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null);
const texte = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
function adresse(v: unknown): string | null {
  try {
    const u = new URL(String(v));
    return u.protocol === "https:" && u.href.length < 1000 ? u.href : null;
  } catch {
    return null;
  }
}
/** Fluximmo donne [longitude, latitude] ; on accepte aussi { lat, lon }. */
function point(l: Brut): { lat: number; lon: number } | null {
  const p = l?.location ?? l;
  const [lon, lat] = Array.isArray(p) ? p : [p?.lon ?? p?.lng, p?.lat];
  return typeof lat === "number" && typeof lon === "number" && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null;
}

const simple = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, " ");
const GROS = /gros travaux|importants travaux|travaux importants|entierement a renover|a renover (entierement|totalement|completement|integralement)|renovation (complete|totale|integrale|lourde)|tout a refaire|a rehabiliter|en ruine|a restaurer entierement/;
const OUI = /a (re)?nover|a rehabiliter|a restaurer|a rafraichir|a remettre (en etat|au gout)|a moderniser|travaux (a prevoir|de renovation|necessaires|importants)|(prevoir|avec|necessitant|necessite)( \w+){0,3} travaux|gros travaux|renovation (complete|totale|integrale|a prevoir)|en ruine|a refaire/;
const NON = /sans (aucun )?travaux|aucun(s)? travaux|pas de travaux|(entierement|totalement|completement|integralement|recemment) renovee?|maison renovee|renovee? (recemment|avec gout|entierement)|cle en main/;

/** Le tri de Fluximmo est automatique : on écarte une maison dont le texte dit clairement qu'elle est déjà refaite. */
export function travaux(t: string, generales: unknown, interieur: unknown): Bien["travaux"] | null {
  const s = simple(t);
  if (NON.test(s) && !OUI.test(s)) return null;
  const etats = [...(Array.isArray(generales) ? generales : [generales]), interieur].map(String);
  return GROS.test(s) || etats.some((e) => /DECREPIT|MAJOR_WORKS/.test(e)) ? "gros" : "renover";
}

export function lireBien(p: Brut): Bien | null {
  const prix = nombre(p?.price?.latest?.value) ?? nombre(p?.price?.initial?.value);
  const id = texte(String(p?.flxId ?? ""), 80);
  if (!id || !prix) return null;
  const annonces: Brut[] = Array.isArray(p.adverts) ? p.adverts : [];
  const enLigne = annonces.filter((a) => a?.isOnline !== false);
  const titre = texte(p.title, 200) || texte(annonces[0]?.title, 200);
  const description = texte(p.description, 1500) || texte(annonces[0]?.description, 1500);
  const etat = p.habitation?.propertyCondition;
  const t = travaux(`${titre} ${description}`, etat?.generalConditions, etat?.interiorCondition);
  if (!t) return null;
  const liens: Bien["liens"] = [];
  for (const a of enLigne) {
    const url = adresse(a?.source?.url);
    if (url && !liens.some((l) => l.url === url)) liens.push({ url, site: (texte(a.source.website, 60) || new URL(url).hostname).replace(/^www\./, "") });
  }
  const images: Brut[] = p.medias?.images?.length ? p.medias.images : annonces.flatMap((a) => a?.medias?.images ?? []);
  const ou = point(p.location?.locationCoordinate) ?? point(p.location?.cityCoordinate);
  const initial = nombre(p.price?.initial?.value);
  const surface = p.habitation?.surface;
  return {
    id, titre, texte: description, prix, prixInitial: initial && initial > prix ? initial : null,
    surface: nombre(surface?.total) ?? nombre(surface?.livingSpace),
    terrain: nombre(typeof p.land?.surface === "object" ? p.land?.surface?.total : p.land?.surface) ?? nombre(surface?.gardens),
    pieces: nombre(p.habitation?.roomCount),
    dpe: /^ENERGY_CLASSIFICATION_([A-G])$/.exec(String(p.habitation?.climate?.epcEnergy))?.[1] ?? null,
    travaux: t,
    ville: texte(p.location?.city, 80), cp: texte(p.location?.postalCode, 5), insee: texte(p.location?.inseeCode, 5),
    lat: ou?.lat ?? null, lon: ou?.lon ?? null,
    photos: [...new Set(images.map((i) => adresse(i?.url)).filter((u) => u !== null))].slice(0, 6),
    liens: liens.slice(0, 6),
    parue: texte(p.meta?.firstSeenAt, 40) || null,
  };
}

/* ---------- Prix des ventes (« DVF géolocalisées », publiées par l'État) ---------- */

export const adresseVentes = (insee: string, annee: number) =>
  `https://files.data.gouv.fr/geo-dvf/latest/csv/${annee}/communes/${/^97/.test(insee) ? insee.slice(0, 3) : insee.slice(0, 2)}/${insee}.csv`;

/** Découpe une ligne CSV, guillemets compris. */
export function colonnes(ligne: string): string[] {
  const r: string[] = [];
  let v = "", dedans = false;
  for (let i = 0; i < ligne.length; i++) {
    const c = ligne[i];
    if (c === '"') {
      if (dedans && ligne[i + 1] === '"') { v += '"'; i++; } else dedans = !dedans;
    } else if (c === "," && !dedans) { r.push(v); v = ""; } else v += c;
  }
  r.push(v);
  return r;
}

/** Prix au m² de chaque vente d'une seule maison (les ventes groupées faussent le calcul). */
export function prixAuM2(csv: string): number[] {
  const [tete, ...lignes] = csv.split(/\r?\n/).filter(Boolean);
  if (!tete) return [];
  const noms = colonnes(tete);
  const [iId, iNature, iValeur, iType, iSurface] = ["id_mutation", "nature_mutation", "valeur_fonciere", "type_local", "surface_reelle_bati"].map((n) => noms.indexOf(n));
  if ([iId, iNature, iValeur, iType, iSurface].some((i) => i < 0)) return [];
  // Une vente a une ligne par parcelle : la même maison peut revenir plusieurs fois avec la même surface.
  const ventes = new Map<string, { valeur: number; surfaces: Set<number>; autre: boolean }>();
  for (const l of lignes) {
    const c = colonnes(l);
    if (c[iNature] !== "Vente") continue;
    const v = ventes.get(c[iId]) ?? { valeur: Number(c[iValeur]), surfaces: new Set<number>(), autre: false };
    if (c[iType] === "Maison") v.surfaces.add(Number(c[iSurface]));
    else if (c[iType] && c[iType] !== "Dépendance") v.autre = true;
    ventes.set(c[iId], v);
  }
  return [...ventes.values()].flatMap((v) => {
    const [s] = v.surfaces;
    const p = v.valeur / s;
    return v.surfaces.size === 1 && !v.autre && s >= 20 && p >= 300 && p <= 20_000 ? [p] : [];
  });
}

/** Pas de médiane sous 5 ventes : elle ne voudrait rien dire. */
export function mediane(v: number[]): number | null {
  if (v.length < 5) return null;
  const t = [...v].sort((a, b) => a - b);
  const m = t.length >> 1;
  return Math.round(t.length % 2 ? t[m] : (t[m - 1] + t[m]) / 2);
}
