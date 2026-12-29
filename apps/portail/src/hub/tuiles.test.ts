import { describe, expect, it } from 'vitest';
import type { App } from './portail';
import { deplacer, positionsPour, tuiles } from './tuiles';

const app = (id: string, masquee = false) => ({ id, nom: id, atelier: '', categorie: 'autres', description: '', icone: '•', couleur: '#000', couleurClaire: '#fff', adresse: '/', masquee }) as unknown as App & { masquee: boolean };

describe('tuiles de l’accueil', () => {
  it('regroupe Atelier et garde une appli seule hors dossier', () => {
    const t = tuiles([app('homy'), app('menuiserie'), app('mecanique'), app('recettes')]);
    expect(t.map((x) => x.id)).toEqual(['homy', 'groupe:atelier', 'recettes']);
  });
  it('déplacer met l’élément à sa nouvelle place', () => {
    expect(deplacer(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b']);
  });
  it('les positions suivent l’ordre des tuiles, applis masquées à la fin', () => {
    const toutes = [app('menuiserie'), app('mecanique'), app('homy'), app('banque', true)];
    const ordre = deplacer(tuiles(toutes.filter((a) => !a.masquee)), 1, 0);
    const ch = positionsPour(ordre, toutes, []);
    expect(ch.map((c) => c.app_id)).toEqual(['homy', 'menuiserie', 'mecanique', 'banque']);
    expect(ch.find((c) => c.app_id === 'banque')?.masquee).toBe(true);
  });
});
