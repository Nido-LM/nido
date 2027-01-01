// Traduction des réponses de PRIM (Île-de-France Mobilités) en ce que Nido Transports affiche. Aucun appel réseau ici.

export const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, apikey, content-type, x-client-info",
  "access-control-allow-methods": "POST, OPTIONS",
};

export class Refus extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

export type Ligne = { id: string; code: string; mode: Mode; couleur: string; encre: string };
export type Mode = "train" | "rer" | "metro" | "tram";
export type Gare = { id: string; nom: string; ville: string };
export type Niveau = "info" | "perturbe" | "bloque";
export type Info = { id: string; titre: string; texte: string; niveau: Niveau; travaux: boolean; debut: string | null; fin: string | null };
export type Etat = { etat: "normal" | "perturbe" | "bloque"; infos: Info[]; avenir: Info[] };
export type Train = { prevu: string; attendu: string; etat: "heure" | "retard" | "supprime" | "prevu"; voie: string; destination: string; arrivee: string | null };
export type Prevu = { depart: string; arrivee: string; destination: string };
export type Passage = { prevu: string | null; attendu: string | null; supprime: boolean; voie: string; destination: string };

export const MODES: [Mode, string][] = [
  ["train", "physical_mode:LocalTrain"], ["rer", "physical_mode:RapidTransit"], ["metro", "physical_mode:Metro"], ["tram", "physical_mode:Tramway"],
];

// Liste fermée de formes : ces valeurs entrent dans une adresse.
export const estLigne = (x: unknown): x is string => typeof x === "string" && /^C\d{5}$/.test(x);
export const estGare = (x: unknown): x is string => typeof x === "string" && /^\d{1,9}$/.test(x);

// deno-lint-ignore no-explicit-any
type Brut = any;
const liste = (x: unknown): Brut[] => (Array.isArray(x) ? x : []);

/* ---------- Heures ---------- */

const PARIS = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Paris", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
});
function horlogeParis(t: number): number {
  const p = Object.fromEntries(PARIS.formatToParts(t).map((x) => [x.type, Number(x.value)]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
}
/** « 20270101T073200 », à l'heure de Paris → ISO. Une date absente ou illisible donne null. */
export function depuisParis(x: unknown): string | null {
  const m = typeof x === "string" && /^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)$/.exec(x);
  if (!m) return null;
  const mur = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
  // Deux passes : la première peut tomber du mauvais côté d'un changement d'heure.
  let t = mur - (horlogeParis(mur) - mur);
  t = mur - (horlogeParis(t) - t);
  return new Date(t).toISOString();
}
export const versParis = (t: number) => new Date(horlogeParis(t)).toISOString().replace(/[-:]/g, "").slice(0, 15);
const iso = (x: unknown): string | null => {
  const t = typeof x === "string" ? Date.parse(x) : NaN;
  return Number.isNaN(t) ? null : new Date(t).toISOString();
};

/* ---------- Lignes et gares ---------- */

const teinte = (x: unknown, secours: string) => (typeof x === "string" && /^[0-9a-f]{6}$/i.test(x) ? `#${x.toLowerCase()}` : secours);

export function lignes(mode: Mode, brut: Brut): Ligne[] {
  return liste(brut?.lines).flatMap((l) => {
    const id = String(l?.id ?? "").replace("line:IDFM:", "");
    const code = String(l?.code || l?.name || "").trim();
    return estLigne(id) && code && code.length <= 6 ? [{ id, code, mode, couleur: teinte(l.color, "#4b5563"), encre: teinte(l.text_color, "#ffffff") }] : [];
  }).sort((a, b) => a.code.localeCompare(b.code, "fr", { numeric: true }));
}

export function gares(brut: Brut): Gare[] {
  return liste(brut?.stop_areas).flatMap((g) => {
    const id = String(g?.id ?? "").replace("stop_area:IDFM:", "");
    return estGare(id) && g?.name ? [{ id, nom: String(g.name), ville: / \(([^()]+)\)$/.exec(String(g.label ?? ""))?.[1] ?? "" }] : [];
  }).sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
}

/* ---------- État d'une ligne ---------- */

export function texteSeul(html: string): string {
  const signes: Record<string, string> = { nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", eacute: "é", egrave: "è", agrave: "à", ccedil: "ç", ecirc: "ê", rsquo: "’" };
  return html.replace(/<(br|\/p|\/li|\/div|\/h\d)[^>]*>/gi, "\n").replace(/<[^>]*>/g, "")
    .replace(/&#(x[0-9a-f]+|\d+);/gi, (tout, n) => {
      const c = n[0].toLowerCase() === "x" ? parseInt(n.slice(1), 16) : Number(n);
      return c > 0 && c <= 0x10ffff ? String.fromCodePoint(c) : tout;
    })
    .replace(/&(\w+);/g, (tout, n) => signes[n] ?? tout)
    .replace(/[ \t\u00a0]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{2,}/g, "\n").trim();
}

function niveau(severite: Brut): Niveau {
  const nom = String(severite?.name ?? "").toLowerCase(), effet = String(severite?.effect ?? "");
  if (/bloqu|blocking/.test(nom) || effet === "NO_SERVICE") return "bloque";
  if (/^info/.test(nom)) return "info";
  return "perturbe";
}

/** L'offre réduite des vacances est annoncée « perturbée » pendant des semaines, alors que les horaires en tiennent déjà compte. */
const offreAdaptee = (texte: string) => /adaptation de l.offre|offre[^.]{0,30} adaptée/i.test(texte) && !/grève|mouvement social|incident|panne/i.test(texte);

const BIENTOT = 7 * 24 * 3600_000;
const ORDRE: Niveau[] = ["bloque", "perturbe", "info"];

/** Ce qui touche la ligne en ce moment, et ce qui arrive dans les 7 jours. Les pannes d'ascenseur ne disent rien du trafic. */
export function etatLigne(brut: Brut, maintenant: number): Etat {
  const infos: Info[] = [], avenir: Info[] = [];
  for (const d of liste(brut?.disruptions)) {
    if (liste(d?.tags).some((t) => /ascenseur/i.test(String(t)))) continue;
    const messages = liste(d?.messages);
    const lu = (canal: string) => texteSeul(String(messages.find((m) => m?.channel?.name === canal)?.text ?? ""));
    const premier = texteSeul(String(messages[0]?.text ?? ""));
    const titre = lu("titre") || premier.split("\n")[0].slice(0, 160) || "Information trafic";
    const texte = lu("moteur") || premier;
    const periodes = liste(d?.application_periods).map((p) => ({ debut: depuisParis(p?.begin), fin: depuisParis(p?.end) }));
    const enCours = periodes.find((p) => (!p.debut || Date.parse(p.debut) <= maintenant) && (!p.fin || Date.parse(p.fin) > maintenant));
    const suivante = periodes.filter((p) => p.debut && Date.parse(p.debut) > maintenant).sort((a, b) => Date.parse(a.debut!) - Date.parse(b.debut!))[0];
    const grave: Niveau = niveau(d?.severity) === "perturbe" && offreAdaptee(`${titre} ${texte}`) ? "info" : niveau(d?.severity);
    const info = (p?: { debut: string | null; fin: string | null }): Info => ({
      id: String(d?.id ?? titre), titre, texte: texte === titre ? "" : texte.slice(0, 2000), niveau: grave,
      travaux: /travaux|works/i.test(`${d?.cause ?? ""} ${d?.category ?? ""}`), debut: p?.debut ?? null, fin: p?.fin ?? null,
    });
    if (enCours || (!periodes.length && d?.status === "active")) infos.push(info(enCours));
    else if (suivante && Date.parse(suivante.debut!) - maintenant < BIENTOT && grave !== "info") avenir.push(info(suivante));
  }
  infos.sort((a, b) => ORDRE.indexOf(a.niveau) - ORDRE.indexOf(b.niveau));
  avenir.sort((a, b) => Date.parse(a.debut!) - Date.parse(b.debut!));
  const pire = infos[0]?.niveau;
  return { etat: !pire || pire === "info" ? "normal" : pire, infos, avenir };
}

/* ---------- Prochains trains ---------- */

/** Trajets directs prévus (calculateur) : eux seuls savent quels trains desservent la gare d'arrivée. */
export function trajetsPrevus(brut: Brut, ligne: string): Prevu[] {
  const vus = new Map<string, Prevu>();
  for (const j of liste(brut?.journeys)) {
    const trains = liste(j?.sections).filter((s) => s?.type === "public_transport");
    if (trains.length !== 1) continue;
    const s = trains[0];
    const lien = liste(s.links).find((l) => l?.type === "line")?.id;
    if (lien && lien !== `line:IDFM:${ligne}`) continue;
    const depart = depuisParis(s.base_departure_date_time ?? s.departure_date_time), arrivee = depuisParis(s.base_arrival_date_time ?? s.arrival_date_time);
    if (depart && arrivee) vus.set(depart, { depart, arrivee, destination: String(s.display_informations?.direction ?? "").replace(/ \([^()]*\)$/, "") });
  }
  return [...vus.values()].sort((a, b) => Date.parse(a.depart) - Date.parse(b.depart));
}

/** « 2 », « 35 », « 2B »… Une voie pas encore connue arrive écrite « unknown ». */
const voie = (x: unknown) => (typeof x === "string" && /^(\d{1,3}[A-Z]?|[A-Z]{1,2})$/i.test(x.trim()) ? x.trim() : "");

/** Passages en direct annoncés à la gare de départ. */
export function passages(brut: Brut, ligne: string): Passage[] {
  return liste(brut?.Siri?.ServiceDelivery?.StopMonitoringDelivery).flatMap((l) => liste(l?.MonitoredStopVisit)).flatMap((v) => {
    const t = v?.MonitoredVehicleJourney, a = t?.MonitoredCall;
    if (!a || (t.LineRef?.value && !String(t.LineRef.value).includes(ligne))) return [];
    const attendu = iso(a.ExpectedDepartureTime) ?? iso(a.ExpectedArrivalTime), prevu = iso(a.AimedDepartureTime) ?? iso(a.AimedArrivalTime);
    if (!attendu && !prevu) return [];
    return [{
      prevu, attendu, supprime: [a.DepartureStatus, a.ArrivalStatus].includes("cancelled"),
      voie: voie(a.DeparturePlatformName?.value) || voie(a.ArrivalPlatformName?.value),
      destination: String(t.DestinationName?.[0]?.value ?? a.DestinationDisplay?.[0]?.value ?? ""),
    }];
  });
}

const MINUTE = 60_000;
/** Plus tôt, la voie donnée est celle d'habitude, pas celle du jour : dans les petites gares elle est remplie des heures à l'avance. */
const VOIE_SURE = 20 * MINUTE;
/**
 * Le calculateur donne les bons trains, le direct donne leur heure réelle. Sans direct, l'heure prévue est annoncée comme telle.
 * Un train vu seulement en direct n'est pas montré : même vers le bon terminus, il peut passer par une autre branche (Persan par Valmondois).
 */
export function prochains(prevus: Prevu[], direct: Passage[], maintenant: number, combien = 6): Train[] {
  const reste = new Set(direct);
  const trains: Train[] = prevus.map((p) => {
    const depart = Date.parse(p.depart);
    const proche = [...reste].filter((d) => d.prevu && Math.abs(Date.parse(d.prevu) - depart) <= MINUTE && memeNom(d.destination, p.destination))
      .sort((a, b) => Math.abs(Date.parse(a.prevu!) - depart) - Math.abs(Date.parse(b.prevu!) - depart))[0];
    if (!proche) return { prevu: p.depart, attendu: p.depart, etat: "prevu", voie: "", destination: p.destination, arrivee: p.arrivee };
    reste.delete(proche);
    const attendu = proche.attendu ?? p.depart, ecart = Date.parse(attendu) - depart;
    return {
      prevu: p.depart, attendu, etat: proche.supprime ? "supprime" : ecart >= 2 * MINUTE ? "retard" : "heure",
      voie: Date.parse(attendu) - maintenant <= VOIE_SURE ? proche.voie : "",
      destination: proche.destination || p.destination, arrivee: new Date(Date.parse(p.arrivee) + ecart).toISOString(),
    };
  });
  return trains.filter((t) => Date.parse(t.attendu) > maintenant - MINUTE / 2).sort((a, b) => Date.parse(a.attendu) - Date.parse(b.attendu)).slice(0, combien);
}
const nom = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
/** « Gare du Nord » et « Paris Gare du Nord » ; un nom absent ne contredit rien. */
const memeNom = (a: string, b: string) => nom(a).includes(nom(b)) || nom(b).includes(nom(a));
