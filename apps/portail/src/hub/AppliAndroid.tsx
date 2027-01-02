import { useCallback, useEffect, useState } from 'react';
import { Toggle } from './ui';

/**
 * Réglages › Appli Android : visible seulement dans l'appli Nido pour Android
 * (qui fournit `window.NidoAndroid`, voir apps/appli-mere/src-tauri/gen/android).
 *
 * - version de l'appli et bouton « Rechercher une mise à jour » ; si une version
 *   plus récente est publiée, bouton « Mise à jour disponible » : l'appli
 *   télécharge l'APK depuis le dépôt Nido, le vérifie, Android demande de
 *   confirmer, puis l'APK est supprimé ;
 * - mode tablette d'entrée (plein écran, écran allumé, écran d'entrée, relance au démarrage).
 */

type Pont = {
  infos(): string;
  verifierMaj(): void;
  installerMaj(): void;
  definirTablette(actif: boolean): void;
  demarrageAutorise(): boolean;
  autoriserDemarrage(): void;
};

type Infos = { version: string; code: number; tablette: boolean; demarrageAutorise: boolean };

type EtatMaj =
  | { etat: 'inconnu' }
  | { etat: 'verification' }
  | { etat: 'a-jour'; derniere: string }
  | { etat: 'disponible'; derniere: string; notes: string }
  | { etat: 'telechargement'; pourcent: number; derniere?: string }
  | { etat: 'autorisation' }
  | { etat: 'installation' }
  | { etat: 'aucune' }
  | { etat: 'erreur'; message: string };

export function pontAndroid(): Pont | null {
  const p = (window as unknown as { NidoAndroid?: Pont }).NidoAndroid;
  return p && typeof p.infos === 'function' ? p : null;
}

function lireInfos(p: Pont): Infos | null {
  try {
    return JSON.parse(p.infos()) as Infos;
  } catch {
    return null;
  }
}

export function ReglagesAndroid() {
  const pont = pontAndroid();
  const [infos, setInfos] = useState<Infos | null>(() => (pont ? lireInfos(pont) : null));
  const [maj, setMaj] = useState<EtatMaj>({ etat: 'inconnu' });

  const verifier = useCallback(() => {
    if (!pont) return;
    setMaj({ etat: 'verification' });
    pont.verifierMaj();
  }, [pont]);

  useEffect(() => {
    if (!pont) return;
    const ecoute = (e: Event) => {
      const d = (e as CustomEvent).detail as Record<string, unknown>;
      if (d.type === 'maj') {
        switch (d.etat) {
          case 'a-jour':
            setMaj({ etat: 'a-jour', derniere: String(d.derniere ?? '') });
            break;
          case 'disponible':
            setMaj({ etat: 'disponible', derniere: String(d.derniere ?? ''), notes: String(d.notes ?? '') });
            break;
          case 'autorisation':
            setMaj({ etat: 'autorisation' });
            break;
          case 'installation':
            setMaj({ etat: 'installation' });
            break;
          default: {
            const message = String(d.message ?? 'Erreur inconnue.');
            // Tant qu'aucune version officielle n'est publiée, le fichier de version n'existe pas : ce n'est pas une panne.
            setMaj(message.includes('réponse 404') ? { etat: 'aucune' } : { etat: 'erreur', message });
          }
        }
      } else if (d.type === 'telechargement') {
        setMaj((m) => ({ etat: 'telechargement', pourcent: Number(d.pourcent ?? 0), derniere: 'derniere' in m ? m.derniere : undefined }));
      } else if (d.type === 'tablette') {
        setInfos(lireInfos(pont));
      }
    };
    window.addEventListener('nido-android', ecoute);
    // Vérification automatique à l'ouverture des réglages.
    verifier();
    // Retour depuis l'écran d'autorisation d'Android : relire l'état.
    const visible = () => document.visibilityState === 'visible' && setInfos(lireInfos(pont));
    document.addEventListener('visibilitychange', visible);
    return () => {
      window.removeEventListener('nido-android', ecoute);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [pont, verifier]);

  if (!pont || !infos) return null;

  const changerTablette = (actif: boolean) => {
    pont.definirTablette(actif);
    setInfos({ ...infos, tablette: actif });
  };

  return (
    <>
      <div className="p-row">
        <span className="p-row-label">Version de l’appli</span>
        <span className="p-muted">{infos.version}</span>
      </div>

      <div className="p-row">
        <span className="p-row-label">Mise à jour</span>
        {maj.etat === 'disponible' ? (
          <button className="p-btn small" onClick={() => pont.installerMaj()}>
            Mise à jour disponible ({maj.derniere})
          </button>
        ) : maj.etat === 'telechargement' ? (
          <span className="p-muted">Téléchargement… {maj.pourcent} %</span>
        ) : maj.etat === 'verification' ? (
          <span className="p-muted">Recherche…</span>
        ) : (
          <button className="p-btn small ghost" onClick={verifier}>
            Rechercher une mise à jour
          </button>
        )}
      </div>
      {maj.etat === 'a-jour' && <p className="p-ok">✓ Tu as la dernière version ({maj.derniere || infos.version}).</p>}
      {maj.etat === 'disponible' && maj.notes && <p className="p-muted">Nouveautés : {maj.notes}</p>}
      {maj.etat === 'autorisation' && (
        <p className="p-muted">
          Android demande d’autoriser Nido à installer des applis (une seule fois). Active l’interrupteur puis reviens : le téléchargement reprend tout seul.
        </p>
      )}
      {maj.etat === 'installation' && (
        <p className="p-muted">Fichier vérifié. Touche « Installer » dans la fenêtre d’Android ; Nido se fermera puis se rouvrira à jour.</p>
      )}
      {maj.etat === 'aucune' && (
        <p className="p-muted">Aucune mise à jour pour l’instant : la première version officielle n’est pas encore publiée.</p>
      )}
      {maj.etat === 'erreur' && <p className="p-error">{maj.message}</p>}

      <div className="p-row">
        <span className="p-row-label">Mode tablette d’entrée</span>
        <Toggle checked={infos.tablette} onChange={changerTablette} label="Mode tablette d’entrée" />
      </div>
      <p className="p-muted">
        Pour une tablette fixée au mur : plein écran, écran toujours allumé, ouverture sur l’écran d’entrée et relance quand la tablette redémarre.
        Pour revenir ici : touche l’écran, puis les réglages en haut à droite › Retour au menu Nido.
        Réglage propre à cet appareil.
      </p>
      {infos.tablette && (
        <>
          <div className="p-row">
            <a className="p-btn small" href="/entree/">
              Ouvrir l’écran d’entrée
            </a>
            {!infos.demarrageAutorise && (
              <button className="p-btn small ghost" onClick={() => pont.autoriserDemarrage()}>
                Autoriser la relance au démarrage
              </button>
            )}
          </div>
          {!infos.demarrageAutorise && (
            <p className="p-muted">
              Android ne laisse une appli s’ouvrir seule qu’avec « Afficher par-dessus les autres applis » : le bouton ouvre ce réglage, active-le pour Nido.
            </p>
          )}
        </>
      )}
    </>
  );
}
