import { createContext, useContext, useEffect } from 'react';
import { hub } from './auth';
import { useServeur } from '../lib/serveur';
import './pastille.css';

/**
 * Alertes envoyées par le serveur et pas encore vues (table nido_alertes : une machine a fini…), par appli.
 * Elles font la pastille sur la vignette de l'appli (avec le petit dessin par lequel commence leur titre : 🧺) et le rond rouge sur l'icône de Nido. Ouvrir l'appli vaut lecture.
 */
type ParAppli = Record<string, string[]>;
const Contexte = createContext<ParAppli>({});
export const AlertesApplis = Contexte.Provider;

export function useAlertesApplis(userId: string, actives: boolean): ParAppli {
  const { donnees } = useServeur<ParAppli>(
    userId,
    async () => {
      const { data, error } = await hub()
        .from('nido_alertes')
        .select('appli, titre')
        .is('vue_le', null)
        .gt('cree_le', new Date(Date.now() - 24 * 3600_000).toISOString());
      if (error) throw error;
      return (data as { appli: string; titre: string }[]).reduce<ParAppli>((n, a) => ({ ...n, [a.appli]: [...(n[a.appli] ?? []), a.titre] }), {});
    },
    { sujets: ['nido.alertes'] },
  );
  const total = actives && donnees ? Object.values(donnees).flat().length : donnees ? 0 : null;
  useEffect(() => {
    if (total !== null && 'setAppBadge' in navigator) void navigator.setAppBadge(total).catch(() => {});
  }, [total]);
  return actives ? (donnees ?? {}) : {};
}

/** Pastille d'une vignette : l'appli, ou toutes celles d'un dossier. */
export function PastilleApplis({ ids }: { ids: string[] }) {
  const alertes = useContext(Contexte);
  const titres = ids.flatMap((id) => alertes[id] ?? []);
  if (!titres.length) return null;
  const dessins = [...new Set(titres.map((t) => t.match(/^\p{Extended_Pictographic}\uFE0F?/u)?.[0] ?? ''))].join('');
  return (
    <span className="p-vignette-pastille">
      <span className="nido-pastille" title={titres.join(', ')} aria-label={titres.join(', ')}>
        {dessins}
        {titres.length > 1 || !dessins ? ` ${titres.length}` : ''}
      </span>
    </span>
  );
}
