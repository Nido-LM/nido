// Veille des machines : que dire, et quand regarder la prochaine fois. Aucune entrée-sortie ici.
import type { Appareil } from "../connect-relais/logique.ts";

/** `vu` : quand. `tours` : vérifications de suite tout près de la fin, pour ne pas insister si une machine reste bloquée à « 1 min ». */
export type Vue = { cycle: string; fin: string | null; vu: number; tours?: number };
export type Vues = Record<string, Vue>;
export type Annonce = { titre: string; corps: string; tag: string };

const MIN = 60_000;
/** Au-delà, ce qu'on savait ne prouve plus rien (veille arrêtée puis reprise). */
const OUBLI = 3 * 60 * MIN;

export const heure = (t: number) => new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" }).format(t).replace(":", "h");

/** Aucune machine en route : de quoi repérer un cycle lancé sans ouvrir Nido, sans fatiguer hOn. */
export function repos(maintenant: number): number {
  const h = Number(new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", hourCycle: "h23", timeZone: "Europe/Paris" }).format(maintenant).replace(/\D/g, ""));
  return h >= 23 || h < 7 ? 60 * MIN : 20 * MIN;
}

function prochaineDe(v: Vue, maintenant: number): number {
  if (v.cycle === "pause") return maintenant + 20 * MIN;
  if (v.cycle !== "en_cours") return maintenant + repos(maintenant);
  if (!v.fin) return maintenant + 10 * MIN;
  const reste = Date.parse(v.fin) - maintenant;
  // Loin de la fin : quelques coups d'œil, car la machine corrige son heure en route. Puis à l'heure dite.
  if (reste > 15 * MIN) return maintenant + Math.min(reste - 8 * MIN, 30 * MIN);
  return Math.max(Date.parse(v.fin), maintenant + ((v.tours ?? 0) > 8 ? 10 : 2) * MIN);
}

export function suite(appareils: Appareil[], avant: Vues, maintenant = Date.now()): { annonces: Annonce[]; vues: Vues; prochaine: number } {
  const annonces: Annonce[] = [];
  const vues: Vues = {};
  for (const a of appareils) {
    const connu = avant[a.id] && maintenant - avant[a.id].vu < OUBLI ? avant[a.id] : undefined;
    const marchait = connu?.cycle === "en_cours" || connu?.cycle === "pause";
    const fin = connu?.fin ? Date.parse(connu.fin) : null;
    const nom = a.type === "sechelinge" ? "🌬️ Sèche-linge" : "🧺 Lave-linge";
    const dire = (titre: string, corps: string) => annonces.push({ titre, corps, tag: `machine-${a.type}` });
    let vue: Vue = { cycle: a.cycle ?? "pret", fin: a.fin ?? null, vu: maintenant };

    if (a.cycle === "termine") {
      if (connu && connu.cycle !== "termine") dire(`${nom} terminé`, `Fin à ${heure(a.fin ? Date.parse(a.fin) : maintenant)}.`);
    } else if (a.cycle === "erreur") {
      if (marchait) dire(`${nom} arrêté`, "La machine signale un problème.");
    } else if (a.cycle === "pret" && marchait) {
      if (fin !== null && fin - maintenant < 10 * MIN) {
        dire(`${nom} terminé`, a.enligne === false ? `Fin prévue à ${heure(fin)}. La machine n’est plus connectée.` : `Fin à ${heure(Math.min(fin, maintenant))}.`);
      } else if (a.enligne === false && fin !== null) {
        // Wi-Fi coupé en plein cycle : elle tourne sûrement encore, on attend l'heure prévue.
        vue = { ...connu!, vu: maintenant };
      } else if (a.enligne !== false && connu!.cycle === "en_cours") dire(`${nom} arrêté`, "Le cycle s’est arrêté avant l’heure prévue.");
    }
    if (vue.cycle === "en_cours" && vue.fin && Date.parse(vue.fin) - maintenant < 5 * MIN) vue.tours = (connu?.tours ?? 0) + 1;
    vues[a.id] = vue;
  }
  const prochaine = Math.min(maintenant + repos(maintenant), ...Object.values(vues).map((v) => prochaineDe(v, maintenant)));
  return { annonces, vues, prochaine };
}

/** hOn n'a pas répondu : on réessaie bientôt si une machine tournait, sinon au rythme du repos. */
export const apresPanne = (vues: Vues, maintenant = Date.now()) =>
  maintenant + (Object.values(vues).some((v) => v.cycle === "en_cours" && maintenant - v.vu < OUBLI) ? 5 * MIN : repos(maintenant));
