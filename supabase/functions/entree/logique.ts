// Lecture d'un agenda iCal : ce qui se passe aujourd'hui, à l'heure de Paris. Aucune requête réseau ici.
import ICAL from "npm:ical.js@2.1.0";

export type Rappel = { t: string; j: boolean; d: number; f: number }; // titre, journée entière, début et fin (secondes)

export const ADRESSE = /^https:\/\/calendar\.google\.com\/calendar\/ical\/[A-Za-z0-9%._+@-]{3,200}\/(private-[0-9a-f]{8,80}|public)\/basic\.ics$/;

const paris = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "medium" });
/** « 2027-01-02 » à Paris. */
export const jourParis = (d: Date) => paris.format(d).slice(0, 10);
/** Le moment où ce jour commence à Paris. */
function minuit(jour: string): number {
  const utc = Date.parse(`${jour}T00:00:00Z`);
  for (const h of [1, 2]) if (paris.format(new Date(utc - h * 3600_000)) === `${jour} 00:00:00`) return utc - h * 3600_000;
  return utc;
}
const lendemain = (jour: string) => new Date(Date.parse(`${jour}T12:00:00Z`) + 86400_000).toISOString().slice(0, 10);

// deno-lint-ignore no-explicit-any
type Objet = any;

export function rappels(ics: string, maintenant: Date): Rappel[] {
  const jour = jourParis(maintenant), debut = minuit(jour), fin = minuit(lendemain(jour));
  const cal: Objet = new ICAL.Component(ICAL.parse(ics));
  for (const z of cal.getAllSubcomponents("vtimezone")) ICAL.TimezoneService.register(z);

  const maitres: Objet[] = [], exceptions = new Map<string, Objet[]>();
  for (const v of cal.getAllSubcomponents("vevent")) {
    const e: Objet = new ICAL.Event(v);
    if (!e.startDate) continue;
    if (e.isRecurrenceException()) exceptions.set(e.uid, [...(exceptions.get(e.uid) ?? []), e]);
    else maitres.push(e);
  }
  const sortie: Rappel[] = [];
  const garder = (item: Objet, d: Objet, f: Objet) => {
    if (String(item.component.getFirstPropertyValue("status") ?? "").toUpperCase() === "CANCELLED") return;
    const t = String(item.summary ?? "").replace(/\s+/g, " ").trim().slice(0, 120) || "Sans titre";
    const moment = (x: Objet) => x.isDate ? minuit(x.toString().slice(0, 10)) : x.toJSDate().getTime();
    const a = moment(d), b = Math.max(a, moment(f));
    if (a < fin && (b > debut || a >= debut)) sortie.push({ t, j: !!d.isDate, d: a / 1000, f: b / 1000 });
  };
  for (const e of maitres) {
    const exs = exceptions.get(e.uid) ?? [];
    exceptions.delete(e.uid);
    if (!e.isRecurring()) { garder(e, e.startDate, e.endDate); continue; }
    for (const x of exs) garder(x, x.startDate, x.endDate);
    const deplaces = new Set(exs.map((x) => x.recurrenceId.toJSDate().getTime()));
    const duree = e.duration, suite = e.iterator();
    for (let n = 0, o: Objet; n < 20_000 && (o = suite.next()); n++) {
      if (o.toJSDate().getTime() >= fin + 86400_000) break;
      if (deplaces.has(o.toJSDate().getTime())) continue;
      const f = o.clone();
      f.addDuration(duree);
      garder(e, o, f);
    }
  }
  for (const exs of exceptions.values()) for (const x of exs) garder(x, x.startDate, x.endDate);
  return sortie.sort((a, b) => Number(b.j) - Number(a.j) || a.d - b.d).slice(0, 20);
}
