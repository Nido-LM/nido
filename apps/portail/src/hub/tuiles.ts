import type { App, AppPref } from './portail';
import { regrouper, type Regroupement } from './regroupements';

/**
 * Tuiles de l'accueil : une par appli, ou une par regroupement (dossier « Atelier », « Détente »…).
 * L'ordre vient des positions des applis (portail_app_prefs, suivies sur tous les appareils) ;
 * une tuile de regroupement prend la place de sa première appli.
 */
export type Tuile = {
  id: string; // id de l'appli, ou « groupe:<id> »
  nom: string;
  icone: string;
  couleur: string;
  couleurClaire: string;
  miniature: string | null;
  apps: App[];
  groupe: Regroupement | null;
};

/** Tuile d'une seule appli (recherche, applis masquées, intérieur d'un dossier). */
export const tuileApp = (a: App): Tuile => ({
  id: a.id,
  nom: a.nom,
  icone: a.icone,
  couleur: a.couleur,
  couleurClaire: a.couleurClaire,
  miniature: a.miniature ?? null,
  apps: [a],
  groupe: null,
});

export function tuiles(apps: App[]): Tuile[] {
  return regrouper(apps).map((v) =>
    v.type === 'app' || v.apps.length === 1
      ? tuileApp(v.type === 'app' ? v.app : v.apps[0])
      : {
          id: `groupe:${v.groupe.id}`,
          nom: v.groupe.nom,
          icone: v.groupe.icone,
          couleur: v.groupe.couleur,
          couleurClaire: v.groupe.couleurClaire,
          miniature: null,
          apps: v.apps,
          groupe: v.groupe,
        },
  );
}

/**
 * Nouvelles positions des applis pour un nouvel ordre de tuiles (les applis masquées gardent leur place relative,
 * à la fin). Rend seulement les préférences qui changent.
 */
export function positionsPour(ordre: Tuile[], toutes: (App & { masquee: boolean })[], actuelles: AppPref[]): AppPref[] {
  const vues = new Set<string>();
  const suite: (App & { masquee: boolean })[] = [];
  for (const t of ordre)
    for (const a of t.apps) {
      const app = toutes.find((x) => x.id === a.id);
      if (app && !vues.has(app.id)) (vues.add(app.id), suite.push(app));
    }
  for (const a of toutes) if (!vues.has(a.id)) suite.push(a);
  const par = new Map(actuelles.map((p) => [p.app_id, p]));
  return suite
    .map((a, k) => ({ app_id: a.id, masquee: par.get(a.id)?.masquee ?? a.masquee, position: k * 10 }))
    .filter((p) => par.get(p.app_id)?.position !== p.position);
}

/** Déplace l'élément d'index `de` à l'index `vers`. */
export function deplacer<T>(liste: T[], de: number, vers: number): T[] {
  const l = [...liste];
  const [x] = l.splice(de, 1);
  l.splice(Math.max(0, Math.min(vers, l.length)), 0, x);
  return l;
}
