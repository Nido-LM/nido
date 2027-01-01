// Logique pure du relais de Nido Connect, testée par index_test.ts (sans réseau).

export const APPLI = "https://diay-ten.vercel.app";
/** Pages où Daikin peut renvoyer la personne (liste fermée). À déclarer à l'identique sur leur site développeur. */
export const RETOURS = [`${APPLI}/connect/`];

export const CORS = {
  "Access-Control-Allow-Origin": APPLI,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

/** « box » : une box TV Android avec l'appli Nido Box. Pas de site de marque : on ne fait qu'ouvrir des séances. */
export type Marque = "lifx" | "daikin" | "hon" | "box";
export const estMarque = (m: unknown): m is Marque => m === "lifx" || m === "daikin" || m === "hon" || m === "box";

/** Un appareil, dit de la même façon quelle que soit la marque. C'est ce que l'appli affiche. */
export type Appareil = {
  id: string;
  marque: Marque;
  type: "lampe" | "clim" | "lavelinge" | "sechelinge" | "tele" | "autre";
  nom: string;
  enligne: boolean;
  allume?: boolean;
  /** Lampe : 0 à 1. */
  luminosite?: number;
  couleur?: { teinte: number; saturation: number; kelvin: number };
  couleurs?: boolean;
  /** Clim. */
  mode?: string;
  modes?: string[];
  /** Consigne de chaque mode qui en a une. */
  consignes?: Record<string, { valeur: number; min: number; max: number; pas: number }>;
  piece?: number | null;
  /** Clim : nom interne du bloc à commander. */
  point?: string;
  /** Machine. */
  cycle?: "pret" | "en_cours" | "pause" | "programme" | "termine" | "erreur";
  phase?: string | null;
  /** Fin prévue (ISO) : l'appli fait le compte à rebours elle-même. */
  fin?: string | null;
  /** Box : les sources de la télé qui ont un bouton. */
  sources?: Source[];
};
/** `chemin` : les flèches (h, b, g, d) depuis le coin en haut à gauche du menu Source jusqu'à elle. */
export type Source = { nom: string; chemin: string };

export type Ordre =
  | { quoi: "allumer"; valeur: boolean }
  | { quoi: "luminosite"; valeur: number }
  | { quoi: "couleur"; teinte: number; saturation: number }
  | { quoi: "blanc"; kelvin: number }
  | { quoi: "mode"; valeur: string }
  | { quoi: "consigne"; valeur: number }
  | { quoi: "sources"; sources: Source[] };

/** Erreur montrée à la personne. `code` permet à l'appli de réagir. */
export class Refus extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}
/** La marque ne veut plus de l'accès rangé. */
export const aRefaire = (nom: string) => new Refus(409, "a_refaire", `${nom} refuse la connexion. Relie ce compte à nouveau.`);

/** Âge au-delà duquel on relit chez la marque : tout seul, puis quand la personne le demande. */
export const FRAICHEUR: Record<Marque, { seul: number; force: number }> = {
  lifx: { seul: 20_000, force: 3_000 },
  // 200 demandes par jour en tout : au plus 96 lectures automatiques, le reste pour les commandes.
  daikin: { seul: 15 * 60_000, force: 2 * 60_000 },
  // Le fabricant s'est plaint en 2024 d'interrogations trop fréquentes.
  hon: { seul: 5 * 60_000, force: 60_000 },
  box: { seul: Infinity, force: Infinity },
};
/** Délai entre deux essais de rétablir un accès refusé : insister pourrait faire bloquer le compte par la marque. */
export const RELANCE: Record<Marque, number> = { lifx: 2 * 60_000, daikin: 2 * 60_000, hon: 10 * 60_000, box: 0 };
export function aRelire(marque: Marque, luLe: string | null, force: boolean, maintenant = Date.now()): boolean {
  if (!luLe) return true;
  return maintenant - Date.parse(luLe) >= FRAICHEUR[marque][force ? "force" : "seul"];
}

const nombre = (v: unknown, min: number, max: number): number => {
  if (typeof v !== "number" || !Number.isFinite(v)) throw new Refus(400, "demande", "Commande non reconnue.");
  return Math.min(max, Math.max(min, v));
};
export function lireOrdre(o: unknown): Ordre {
  const r = (o ?? {}) as Record<string, unknown>;
  switch (r.quoi) {
    case "allumer":
      if (typeof r.valeur === "boolean") return { quoi: "allumer", valeur: r.valeur };
      break;
    case "luminosite": return { quoi: "luminosite", valeur: nombre(r.valeur, 0.01, 1) };
    case "couleur": return { quoi: "couleur", teinte: nombre(r.teinte, 0, 360), saturation: nombre(r.saturation, 0, 1) };
    case "blanc": return { quoi: "blanc", kelvin: Math.round(nombre(r.kelvin, 1500, 9000)) };
    case "mode":
      if (typeof r.valeur === "string" && /^[a-zA-Z]{1,30}$/.test(r.valeur)) return { quoi: "mode", valeur: r.valeur };
      break;
    case "consigne": return { quoi: "consigne", valeur: nombre(r.valeur, 5, 40) };
    case "sources": {
      const s = liste(r.sources).map((x) => ({ nom: texte(x?.nom, 20), chemin: x?.chemin }));
      if (Array.isArray(r.sources) && s.length <= 12 && s.every((x) => x.nom && typeof x.chemin === "string" && /^[hbgd]{0,40}$/.test(x.chemin))) return { quoi: "sources", sources: s };
    }
  }
  throw new Refus(400, "demande", "Commande non reconnue.");
}

// deno-lint-ignore no-explicit-any
type Brut = any;
const liste = (v: unknown): Brut[] => (Array.isArray(v) ? v : []);
const texte = (v: unknown, max = 80): string => (typeof v === "string" ? v.trim().slice(0, max) : "");

/* ---------- LIFX ---------- */

export function lampes(brut: unknown): Appareil[] {
  return liste(brut).map((l) => ({
    id: String(l.id), marque: "lifx" as const, type: "lampe" as const,
    nom: texte(l.label) || "Lampe",
    enligne: l.connected === true,
    allume: l.power === "on",
    luminosite: Number(l.brightness) || 0,
    couleur: { teinte: Number(l.color?.hue) || 0, saturation: Number(l.color?.saturation) || 0, kelvin: Number(l.color?.kelvin) || 2700 },
    couleurs: l.product?.capabilities?.has_color === true,
  }));
}

export function corpsLifx(o: Ordre): Record<string, unknown> {
  switch (o.quoi) {
    case "allumer": return { power: o.valeur ? "on" : "off", duration: 0.3 };
    case "luminosite": return { power: "on", brightness: o.valeur, duration: 0.3 };
    case "couleur": return { power: "on", color: `hue:${Math.round(o.teinte)} saturation:${o.saturation.toFixed(2)}`, duration: 0.3 };
    case "blanc": return { power: "on", color: `kelvin:${o.kelvin}`, duration: 0.3 };
    default: throw new Refus(400, "demande", "Cette lampe ne sait pas faire ça.");
  }
}

/** Réponse de LIFX à une commande : chaque lampe dit si elle a obéi. */
export function lifxAObei(brut: Brut): boolean {
  const r = liste(brut?.results);
  return r.length === 0 || r.some((x) => x.status === "ok");
}

/* ---------- Daikin Onecta ---------- */

export const DAIKIN = {
  autoriser: "https://idp.onecta.daikineurope.com/v1/oidc/authorize",
  jeton: "https://idp.onecta.daikineurope.com/v1/oidc/token",
  api: "https://api.onecta.daikineurope.com",
  portee: "openid onecta:basic.integration",
};

export function adresseDaikin(client: string, etat: string, retour: string): string {
  const u = new URL(DAIKIN.autoriser);
  u.search = new URLSearchParams({ response_type: "code", client_id: client, redirect_uri: retour, scope: DAIKIN.portee, state: etat }).toString();
  return u.href;
}

export function clims(brut: unknown): Appareil[] {
  return liste(brut).flatMap((d) => {
    const points = liste(d.managementPoints);
    return points.filter((p) => p.managementPointType === "climateControl").map((p): Appareil => {
      const consignes: NonNullable<Appareil["consignes"]> = {};
      for (const [mode, m] of Object.entries((p.temperatureControl?.value?.operationModes ?? {}) as Record<string, Brut>)) {
        const c = m?.setpoints?.roomTemperature;
        if (typeof c?.value === "number" && c.settable !== false) {
          consignes[mode] = { valeur: c.value, min: c.minValue ?? 16, max: c.maxValue ?? 32, pas: c.stepValue ?? 0.5 };
        }
      }
      const piece = p.sensoryData?.value?.roomTemperature?.value;
      return {
        id: `${d.id}:${p.embeddedId}`, point: String(p.embeddedId), marque: "daikin", type: "clim",
        nom: texte(p.name?.value) || texte(d.deviceModel) || "Climatisation",
        enligne: d.isCloudConnectionUp?.value !== false,
        allume: p.onOffMode?.value === "on",
        mode: texte(p.operationMode?.value),
        modes: liste(p.operationMode?.values).filter((x) => typeof x === "string"),
        consignes,
        piece: typeof piece === "number" ? piece : null,
      };
    });
  });
}

/** La commande Daikin pour cet ordre, vérifiée contre ce que la clim annonce savoir faire. */
export function commandeDaikin(a: Appareil, o: Ordre): { chemin: string; corps: Record<string, unknown> } {
  const base = `/v1/gateway-devices/${encodeURIComponent(a.id.split(":")[0])}/management-points/${encodeURIComponent(a.point ?? "")}/characteristics`;
  if (o.quoi === "allumer") return { chemin: `${base}/onOffMode`, corps: { value: o.valeur ? "on" : "off" } };
  if (o.quoi === "mode" && a.modes?.includes(o.valeur)) return { chemin: `${base}/operationMode`, corps: { value: o.valeur } };
  const c = o.quoi === "consigne" && a.mode ? a.consignes?.[a.mode] : undefined;
  if (o.quoi === "consigne" && c) {
    return { chemin: `${base}/temperatureControl`, corps: { value: arrondir(o.valeur, c), path: `/operationModes/${a.mode}/setpoints/roomTemperature` } };
  }
  throw new Refus(400, "demande", "Cette clim ne sait pas faire ça dans ce mode.");
}
function arrondir(v: number, c: { min: number; max: number; pas: number }): number {
  const pas = c.pas > 0 ? c.pas : 0.5;
  return Math.min(c.max, Math.max(c.min, Math.round((Math.round(v / pas) * pas) * 100) / 100));
}

/* ---------- hOn (lave-linge, sèche-linge Candy) ---------- */

export const HON = "https://api-iot.he.services";
/** Clé de l'application hOn, la même pour tout le monde : publique, ce n'est pas un secret de compte. */
export const HON_CLE = "GRCqFhC6Gk@ikWXm1RmnSmX1cm,MxY-configuration";

export type MachineHon = { mac: string; type: string; nom: string };
export function machinesHon(brut: Brut): MachineHon[] {
  return liste(brut?.modules?.applianceList?.payload?.appliances)
    .filter((a) => ["WM", "TD", "WD"].includes(a.applianceTypeName) && a.macAddress)
    .map((a) => ({ mac: String(a.macAddress), type: a.applianceTypeName, nom: texte(a.nickName) || texte(a.modelName) }));
}

const PHASES_LAVAGE: Record<number, string> = {
  1: "Lavage", 2: "Lavage", 3: "Essorage", 4: "Rinçage", 5: "Rinçage", 6: "Rinçage", 7: "Séchage", 8: "Séchage", 9: "Vapeur", 11: "Essorage",
  12: "Pesée", 13: "Pesée", 14: "Lavage", 15: "Lavage", 16: "Lavage", 17: "Rinçage", 18: "Rinçage", 20: "Défroissage", 24: "Rafraîchissement",
  25: "Lavage", 26: "Chauffe", 27: "Lavage",
};
const PHASES_SECHAGE: Record<number, string> = {
  1: "Chauffe", 2: "Séchage", 3: "Refroidissement", 13: "Refroidissement", 14: "Chauffe", 15: "Chauffe", 16: "Refroidissement", 18: "Défroissage",
  19: "Séchage", 20: "Séchage",
};

/** État d'une machine. `avant` = ce qu'on savait : une machine qui s'éteint juste à la fin prévue a terminé. */
export function machine(m: MachineHon, contexte: Brut, avant: Appareil | undefined, maintenant = Date.now()): Appareil {
  const p = contexte?.shadow?.parameters ?? {};
  const lire = (nom: string): number | null => {
    const v = p[nom]?.parNewVal;
    if (v === undefined || v === null || v === "") return null;
    const n = Number(String(v).replace(",", "."));
    return Number.isFinite(n) ? n : null;
  };
  const enligne = contexte?.lastConnEvent?.category !== "DISCONNECTED";
  const mode = lire("machMode");
  let cycle = "pret" as Appareil["cycle"];
  if (enligne) {
    cycle = ({ 2: "en_cours", 9: "en_cours", 3: "pause", 4: "programme", 5: "programme", 6: "erreur", 7: "termine" } as Record<number, Appareil["cycle"]>)[mode ?? -1] ?? "pret";
  }
  const enCours = cycle === "en_cours" || cycle === "pause";
  const etaitEnCours = avant?.cycle === "en_cours" && !!avant.fin;
  // Une machine finie se remet « prête » ou s'éteint : on garde « terminé », six heures au plus.
  const finie = cycle === "pret" && !!avant?.fin && (avant.cycle === "termine"
    ? maintenant - Date.parse(avant.fin) < 6 * 3600_000
    : etaitEnCours && Date.parse(avant.fin) - maintenant < 10 * 60_000);
  if (finie) cycle = "termine";
  const minutes = lire("remainingTimeMM");
  const seche = m.type === "TD";
  return {
    id: m.mac, marque: "hon", type: seche ? "sechelinge" : "lavelinge",
    nom: m.nom || (seche ? "Sèche-linge" : "Lave-linge"),
    enligne, cycle,
    phase: enCours ? (seche ? PHASES_SECHAGE : PHASES_LAVAGE)[lire("prPhase") ?? -1] ?? null : null,
    fin: cycle === "en_cours" && minutes !== null ? new Date(maintenant + minutes * 60_000).toISOString()
      : cycle === "termine" ? new Date(Math.min(maintenant, avant?.fin ? Date.parse(avant.fin) : maintenant)).toISOString() : null,
  };
}

/** Fin de validité écrite dans un jeton (JWT), en ms. Null si on ne sait pas la lire. */
export function finJeton(jeton: string): number | null {
  try {
    const { exp } = JSON.parse(atob(jeton.split(".")[1].replaceAll("-", "+").replaceAll("_", "/")));
    return typeof exp === "number" ? exp * 1000 : null;
  } catch {
    return null;
  }
}

export const b64url = (o: Uint8Array) => btoa(String.fromCharCode(...o)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
export const hasard = (n = 32) => b64url(crypto.getRandomValues(new Uint8Array(n)));
export async function defi(verifieur: string): Promise<string> {
  return b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifieur))));
}

/* ---------- Effet d'une commande, sans relire la marque ---------- */

export function appliquer(a: Appareil, o: Ordre): Appareil {
  switch (o.quoi) {
    case "allumer": return { ...a, allume: o.valeur };
    case "luminosite": return { ...a, allume: true, luminosite: o.valeur };
    case "couleur": return { ...a, allume: true, couleur: { kelvin: a.couleur?.kelvin ?? 2700, teinte: o.teinte, saturation: o.saturation } };
    case "blanc": return { ...a, allume: true, couleur: { teinte: 0, saturation: 0, kelvin: o.kelvin } };
    case "mode": return { ...a, mode: o.valeur };
    case "sources": return { ...a, sources: o.sources };
    case "consigne": {
      const c = a.mode ? a.consignes?.[a.mode] : undefined;
      return c ? { ...a, consignes: { ...a.consignes, [a.mode!]: { ...c, valeur: arrondir(o.valeur, c) } } } : a;
    }
  }
}

/* ---------- Limite de débit ---------- */

const appels = new Map<string, number[]>();
export function autorise(utilisateur: string, maintenant = Date.now()): boolean {
  const recents = (appels.get(utilisateur) ?? []).filter((t) => maintenant - t < 60_000);
  const ok = recents.length < 90;
  if (ok) recents.push(maintenant);
  appels.set(utilisateur, recents);
  return ok;
}

/* ---------- Box TV (appli Nido Box, apps/connect/box) ---------- */

const code = new TextEncoder();
async function tirer(secret: string, quoi: string): Promise<Uint8Array> {
  const cle = await crypto.subtle.importKey("raw", code.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", cle, code.encode(quoi)));
}
const hexa = (o: Uint8Array) => Array.from(o, (x) => x.toString(16).padStart(2, "0")).join("");

export const estSecretBox = (s: unknown): s is string => typeof s === "string" && /^[A-Za-z0-9_-]{22}$/.test(s);
export async function box(secret: string): Promise<Appareil> {
  return { id: hexa((await tirer(secret, "nom")).slice(0, 8)), marque: "box", type: "tele", nom: "Formuler", enligne: true };
}

export const DUREE_SEANCE = 10 * 60;
/** Accès de dix minutes à la box : même calcul que Chiffre.java. Le secret, lui, ne sort jamais d'ici. */
export async function seanceBox(secret: string, maintenant = Date.now()) {
  const fin = Math.floor(maintenant / 1000) + DUREE_SEANCE;
  const seance = `${hexa(crypto.getRandomValues(new Uint8Array(12)))}.${fin}`;
  return {
    canal: `box-${hexa((await tirer(secret, "canal")).slice(0, 16))}`,
    seance,
    cle: btoa(String.fromCharCode(...(await tirer(secret, `seance|${seance}`)))),
    fin: fin * 1000,
  };
}
