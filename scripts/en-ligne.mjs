#!/usr/bin/env node
/**
 * Met en ligne seulement les applis qui ont changé. Lancé par .github/workflows/en-ligne.yml après chaque fusion dans main.
 *
 *   node scripts/en-ligne.mjs            dit ce qui partirait, sans rien envoyer
 *   node scripts/en-ligne.mjs --envoyer  avance les branches, donc met en ligne
 *
 * Chaque appli a sa branche « en-ligne/<appli> », la seule que son projet Vercel écoute (voir son vercel.json).
 * Avant, Vercel écoutait main : chaque fusion comptait une mise en ligne par projet, même annulée, et la limite de
 * 100 par jour sautait. Aucune dépendance, aucun secret : git, et `gh` pour repérer un refus de Vercel.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = join(dirname(fileURLToPath(import.meta.url)), '..');
const envoyer = process.argv.includes('--envoyer');
/** Applis servies par le projet Vercel d'une autre (voir apps/connect/fabriquer-site.sh). */
const AVEC = { connect: ['remote', 'transports'] };

const git = (args, env) => execFileSync('git', args, { cwd: racine, encoding: 'utf8', env: { ...process.env, ...env } }).trim();

/** Vrai si git trouve une différence ; une vraie erreur git arrête tout. */
function change(de, a, dossiers) {
  try {
    git(['diff', '--quiet', de, a, '--', ...dossiers]);
    return false;
  } catch (e) {
    if (e.status === 1) return true;
    throw e;
  }
}

/** Vrai si Vercel a refusé ce commit à cause de la limite du jour : il faut le renvoyer. */
function refuse(sha) {
  if (!process.env.GITHUB_REPOSITORY) return false;
  const etats = execFileSync('gh', ['api', `repos/${process.env.GITHUB_REPOSITORY}/commits/${sha}/status`], { encoding: 'utf8' });
  return JSON.parse(etats).statuses.some((s) => s.state === 'failure' && /rate limited/i.test(s.description ?? ''));
}

const main = git(['rev-parse', 'refs/remotes/origin/main']);
let erreurs = 0;

for (const appli of readdirSync(join(racine, 'apps')).sort()) {
  const config = join(racine, 'apps', appli, 'vercel.json');
  if (appli.startsWith('_') || !existsSync(config)) continue;
  const branche = `en-ligne/${appli}`;
  if (JSON.parse(readFileSync(config, 'utf8')).git?.deploymentEnabled?.[branche] !== true) {
    console.log(`${appli} : suit encore main directement, rien à faire ici.`);
    continue;
  }
  try {
    const dossiers = [appli, ...(AVEC[appli] ?? [])].map((d) => `apps/${d}`);
    const avant = git(['for-each-ref', '--format=%(objectname)', `refs/remotes/origin/${branche}`]);
    const raison = !avant ? 'première fois' : change(avant, main, dossiers) ? 'modifiée' : refuse(avant) ? 'refusée par Vercel, nouvel essai' : '';
    if (!raison) {
      console.log(`${appli} : rien de neuf.`);
      continue;
    }
    console.log(`${appli} : ${raison}${envoyer ? ', envoi' : ' (essai, rien n’est envoyé)'}.`);
    if (!envoyer) continue;
    // Un commit propre à l'appli, avec exactement le contenu de main : Vercel y note l'état de cette appli seule.
    const [nom, mail] = git(['log', '-1', '--format=%an%n%ae', main]).split('\n');
    const commit = git(
      ['commit-tree', `${main}^{tree}`, ...(avant ? ['-p', avant] : []), '-p', main, '-m', `${appli}: mise en ligne de ${main.slice(0, 7)}`],
      { GIT_AUTHOR_NAME: nom, GIT_AUTHOR_EMAIL: mail, GIT_COMMITTER_NAME: nom, GIT_COMMITTER_EMAIL: mail },
    );
    git(['push', '--quiet', 'origin', `${commit}:refs/heads/${branche}`]);
  } catch (e) {
    erreurs += 1;
    console.error(`::error::${appli} : ${e.stderr || e.message}`);
  }
}
process.exit(erreurs ? 1 : 0);
