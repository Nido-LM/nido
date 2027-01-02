import { expect, it } from 'vitest';

// Windows et Mac ne distinguent pas les majuscules : `./Porte` y trouve porte.ts avant Porte.tsx, et le logiciel
// dIAy ne se construit plus. La CI tourne sous Linux et ne le voit pas, d'où ce test.
it('deux fichiers d’un même dossier ne portent pas le même nom à une majuscule près', () => {
  const vus = new Map<string, string>();
  const doublons: string[] = [];
  for (const chemin of Object.keys(import.meta.glob('./**/*.{ts,tsx}'))) {
    const nom = chemin.replace(/\.tsx?$/, '');
    const autre = vus.get(nom.toLowerCase());
    if (autre && autre !== nom) doublons.push(`${autre} et ${nom}`);
    vus.set(nom.toLowerCase(), nom);
  }
  expect(vus.size).toBeGreaterThan(50);
  expect(doublons).toEqual([]);
});
