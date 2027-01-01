import { createPortal } from 'react-dom';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as PE } from 'react';
import type { App, AppPref } from './portail';
import { PastilleApplis } from './Alertes';
import { deplacer, positionsPour, tuileApp, tuiles, type Tuile } from './tuiles';

/**
 * Accueil façon iPhone (demande de Max, 29/12) : icônes arrondies, dossiers pour les regroupements,
 * appui long (ou clic droit) pour les actions rapides, mode « Modifier » pour ranger en faisant glisser,
 * et un dock des applis mises « dans le menu » (aussi dans le menu latéral sur ordinateur).
 */

type Props = {
  apps: (App & { masquee: boolean })[];
  appPrefs: AppPref[];
  name: string;
  avatar: string;
  /** Tuiles mises dans le menu (et le dock), dans l'ordre. */
  menu: string[];
  onMenu: (ids: string[]) => void;
  onHide: (id: string, masquee: boolean) => void;
  onApps: (changes: AppPref[]) => void;
  onOuvrir: (t: Tuile) => void;
  /** Nouveautés dans Social (pour le widget). */
  social: number;
};

function salut() {
  const h = new Date().getHours();
  return h < 5 ? 'Bonne nuit' : h < 12 ? 'Bonjour' : h < 18 ? 'Bon après-midi' : 'Bonsoir';
}

/** L'icône d'une tuile : vignette de l'appli, emoji sur dégradé, ou dossier (mini-icônes de ses applis). */
export function IconeTuile({ t, taille = 'normale' }: { t: Tuile; taille?: 'normale' | 'petite' }) {
  const style = { '--c': t.couleur, '--cl': t.couleurClaire } as CSSProperties;
  if (t.groupe)
    return (
      <span className={`a-icone a-dossier ${taille}`} style={style} aria-hidden>
        {t.apps.slice(0, 4).map((a) => (
          <span key={a.id} className="a-mini" style={{ '--c': a.couleur, '--cl': a.couleurClaire } as CSSProperties}>
            {a.miniature ? <img src={a.miniature} alt="" loading="lazy" draggable={false} /> : a.icone}
          </span>
        ))}
      </span>
    );
  return (
    <span className={`a-icone ${taille}${t.miniature ? ' a-image' : ''}`} style={style} aria-hidden>
      {t.miniature ? <img src={t.miniature} alt="" loading="lazy" draggable={false} /> : <span className="a-emoji">{t.icone}</span>}
    </span>
  );
}

export function Accueil(p: Props) {
  const visibles = useMemo(() => p.apps.filter((a) => !a.masquee), [p.apps]);
  const masquees = p.apps.filter((a) => a.masquee);
  const base = useMemo(() => tuiles(visibles), [visibles]);
  const [ordre, setOrdre] = useState<Tuile[]>(base);
  const [modifier, setModifier] = useState(false);
  const [actions, setActions] = useState<{ t: Tuile; x: number; y: number } | null>(null);
  const [glisse, setGlisse] = useState<string | null>(null);
  const [q, setQ] = useState('');
  // Dossier ouvert (Atelier, Détente…) : il s'ouvre par-dessus l'accueil, comme un dossier d'iPhone.
  const [dossier, setDossier] = useState<Tuile | null>(null);
  const ouvrir = (t: Tuile) => (t.groupe && t.apps.length > 1 ? setDossier(t) : p.onOuvrir(t));
  const [voirMasquees, setVoirMasquees] = useState(false);
  const suivre = useRef<{ bouge: (e: PointerEvent) => void; fin: (t: Tuile) => void }>({ bouge: () => {}, fin: () => {} });
  const appui = useRef<{ id: string; x: number; y: number; minuterie: number; bouge: boolean; long: boolean } | null>(null);

  // Le serveur a raison : l'ordre affiché suit les préférences dès qu'elles changent (hors glisser en cours).
  useEffect(() => {
    if (!glisse) setOrdre(base);
  }, [base, glisse]);
  useEffect(() => {
    if (!modifier && !actions && !dossier) return;
    const echap = (e: KeyboardEvent) => e.key === 'Escape' && (setActions(null), setModifier(false), setDossier(null));
    window.addEventListener('keydown', echap);
    return () => window.removeEventListener('keydown', echap);
  }, [modifier, actions, dossier]);

  const dansMenu = (id: string) => p.menu.includes(id);
  const basculerMenu = (id: string) => p.onMenu(dansMenu(id) ? p.menu.filter((x) => x !== id) : [...p.menu, id]);
  const dock = p.menu.map((id) => ordre.find((t) => t.id === id)).filter((t): t is Tuile => !!t);
  const recherche = q.trim().toLowerCase();
  const montrees = recherche ? visibles.filter((a) => `${a.nom} ${a.atelier} ${a.description}`.toLowerCase().includes(recherche)).map(tuileApp) : ordre;
  const today = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

  /* ----- Appui long, glisser pour ranger ----- */
  const debut = (e: PE<HTMLElement>, t: Tuile) => {
    if (e.button !== 0) return;
    const id = window.setTimeout(() => {
      if (!appui.current || appui.current.bouge) return;
      appui.current.long = true;
      if (!modifier) setActions({ t, x: appui.current.x, y: appui.current.y });
    }, 520);
    appui.current = { id: t.id, x: e.clientX, y: e.clientY, minuterie: id, bouge: false, long: false };
    if (modifier) {
      e.preventDefault();
      // En mode Modifier, on suit le doigt sur toute la page jusqu'au lâcher (plus sûr qu'une capture du pointeur).
      const m = (ev: PointerEvent) => suivre.current.bouge(ev);
      const f = () => (window.removeEventListener('pointermove', m), window.removeEventListener('pointerup', f), window.removeEventListener('pointercancel', f), suivre.current.fin(t));
      window.addEventListener('pointermove', m);
      window.addEventListener('pointerup', f);
      window.addEventListener('pointercancel', f);
    }
  };
  const bouge = (e: { clientX: number; clientY: number }) => {
    const a = appui.current;
    if (!a) return;
    if (!a.bouge && Math.hypot(e.clientX - a.x, e.clientY - a.y) > 8) {
      a.bouge = true;
      window.clearTimeout(a.minuterie);
      if (modifier) setGlisse(a.id);
    }
    if (!modifier || !a.bouge) return;
    const sous = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-tuile]');
    const cible = sous?.dataset.tuile;
    if (!cible || cible === a.id) return;
    setOrdre((o) => deplacer(o, o.findIndex((t) => t.id === a.id), o.findIndex((t) => t.id === cible)));
  };
  const fin = (t: Tuile) => {
    const a = appui.current;
    appui.current = null;
    if (!a) return;
    window.clearTimeout(a.minuterie);
    if (glisse) {
      setGlisse(null);
      const changes = positionsPour(ordre, p.apps, p.appPrefs);
      if (changes.length) p.onApps(changes);
      return;
    }
    if (!a.bouge && !a.long && !modifier) ouvrir(t);
  };
  const annuler = () => {
    if (appui.current) window.clearTimeout(appui.current.minuterie);
    appui.current = null;
  };
  suivre.current = { bouge, fin };

  return (
    <div className={`a-accueil${modifier ? ' a-modifier' : ''}`}>
      <header className="a-entete">
        <div>
          <p className="a-date">{today}</p>
          <h1>
            {salut()}
            {p.name && <>, {p.name}</>}
          </h1>
        </div>
        <button className={`a-bouton${modifier ? ' a-plein' : ''}`} onClick={() => (setModifier((m) => !m), setActions(null))}>
          {modifier ? 'Terminé' : 'Modifier'}
        </button>
      </header>

      {!modifier && (
        <div className="a-widgets">
          <a className="a-widget a-widget-moi" href="#reglages">
            <span className="a-widget-avatar" aria-hidden>
              {p.avatar || '🙂'}
            </span>
            <span>
              <strong>{visibles.length} applis</strong>
              <small>{dock.length ? `${dock.length} dans ton menu` : 'Appui long sur une icône pour la mettre dans ton menu'}</small>
            </span>
          </a>
          <a className={`a-widget a-widget-social${p.social ? ' actif' : ''}`} href="#social">
            <span className="a-widget-chiffre">{p.social || '✓'}</span>
            <span>
              <strong>Social</strong>
              <small>{p.social ? `${p.social} nouveauté${p.social > 1 ? 's' : ''}` : 'Rien de neuf'}</small>
            </span>
          </a>
        </div>
      )}

      {!modifier && visibles.length > 6 && (
        <label className="a-recherche">
          <span aria-hidden>⌕</span>
          <input type="search" placeholder="Rechercher" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
      )}

      {modifier && <p className="a-aide">Fais glisser les icônes pour les ranger. « − » masque une appli. Appuie sur Terminé quand c’est bon.</p>}

      {p.apps.length === 0 ? (
        <div className="a-grille">
          {Array.from({ length: 8 }, (_, i) => (
            <span key={i} className="a-tuile a-fantome">
              <span className="a-icone" />
            </span>
          ))}
        </div>
      ) : montrees.length === 0 ? (
        <p className="a-vide">{recherche ? 'Aucune appli ne correspond.' : 'Toutes tes applis sont masquées.'}</p>
      ) : (
        <ul className="a-grille" aria-label="Mes applis">
          {montrees.map((t, i) => (
            <li
              key={t.id}
              data-tuile={t.id}
              className={`a-tuile${glisse === t.id ? ' a-glisse' : ''}`}
              style={{ '--i': i } as CSSProperties}
              onPointerDown={(e) => debut(e, t)}
              onPointerMove={(e) => !modifier && bouge(e)}
              onPointerUp={() => !modifier && fin(t)}
              onPointerCancel={() => !modifier && annuler()}
              onDragStart={(e) => e.preventDefault()}
              onPointerLeave={() => !modifier && annuler()}
              onContextMenu={(e) => {
                e.preventDefault();
                if (!modifier) setActions({ t, x: e.clientX, y: e.clientY });
              }}
            >
              <button
                className="a-tuile-bouton"
                aria-label={t.groupe ? `Ouvrir le dossier ${t.nom}` : `Ouvrir ${t.nom}`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') (e.preventDefault(), !modifier && ouvrir(t));
                  if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
                    const r = e.currentTarget.getBoundingClientRect();
                    setActions({ t, x: r.left + r.width / 2, y: r.bottom });
                  }
                }}
              >
                <IconeTuile t={t} />
                <PastilleApplis ids={t.apps.map((a) => a.id)} />
                <span className="a-nom">{t.nom}</span>
              </button>
              {modifier && !t.groupe && (
                <button className="a-moins" aria-label={`Masquer ${t.nom}`} onPointerDown={(e) => e.stopPropagation()} onClick={() => p.onHide(t.id, true)}>
                  −
                </button>
              )}
              {dansMenu(t.id) && !modifier && <span className="a-epingle" title="Dans ton menu" aria-label="Dans ton menu" />}
            </li>
          ))}
        </ul>
      )}

      {masquees.length > 0 && !recherche && (
        <section className="a-masquees">
          <button className="a-lien" onClick={() => setVoirMasquees((v) => !v)} aria-expanded={voirMasquees}>
            {masquees.length} appli{masquees.length > 1 ? 's' : ''} masquée{masquees.length > 1 ? 's' : ''} {voirMasquees ? '▴' : '▾'}
          </button>
          {voirMasquees && (
            <div className="a-masquees-liste">
              {masquees.map((a) => (
                <button key={a.id} className="a-masquee" onClick={() => p.onHide(a.id, false)}>
                  <IconeTuile t={tuileApp(a)} taille="petite" /> {a.nom} <span>Réafficher</span>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {dock.length > 0 && !modifier && createPortal(
        <nav className="a-dock" aria-label="Mon menu">
          {dock.map((t) => (
            <button key={t.id} className="a-dock-bouton" onClick={() => ouvrir(t)} aria-label={`Ouvrir ${t.nom}`} title={t.nom}>
              <IconeTuile t={t} taille="petite" />
            </button>
          ))}
        </nav>,
        document.querySelector('.p-shell') ?? document.body,
      )}

      {dossier &&
        createPortal(
          <div className="a-dossier-voile" onClick={() => setDossier(null)} role="presentation">
            <div className="a-dossier-ouvert" role="dialog" aria-modal="true" aria-label={`Dossier ${dossier.nom}`} onClick={(e) => e.stopPropagation()}>
              <h2 className="a-dossier-titre">{dossier.nom}</h2>
              <ul className="a-dossier-grille">
                {dossier.apps.map((a, i) => {
                  const t = tuileApp(a);
                  return (
                    <li key={a.id} style={{ '--i': i } as CSSProperties}>
                      <button className="a-tuile-bouton" onClick={() => (setDossier(null), p.onOuvrir(t))} aria-label={`Ouvrir ${a.nom}`}>
                        <IconeTuile t={t} />
                        <PastilleApplis ids={[a.id]} />
                        <span className="a-nom">{a.nom}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>,
          document.querySelector('.p-shell') ?? document.body,
        )}

      {actions && createPortal(
        <div className="a-voile" onClick={() => setActions(null)} role="presentation">
          <div
            className="a-actions"
            role="menu"
            aria-label={actions.t.nom}
            style={{ '--x': `${actions.x}px`, '--y': `${actions.y}px` } as CSSProperties}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="a-actions-tete">
              <IconeTuile t={actions.t} taille="petite" />
              <strong>{actions.t.nom}</strong>
            </div>
            <button role="menuitem" onClick={() => (setActions(null), ouvrir(actions.t))}>
              Ouvrir <span aria-hidden>↗</span>
            </button>
            <button role="menuitem" onClick={() => (basculerMenu(actions.t.id), setActions(null))}>
              {dansMenu(actions.t.id) ? 'Retirer de mon menu' : 'Mettre dans mon menu'} <span aria-hidden>{dansMenu(actions.t.id) ? '✕' : '＋'}</span>
            </button>
            {!actions.t.groupe && (
              <button role="menuitem" onClick={() => (p.onHide(actions.t.id, true), setActions(null))}>
                Masquer l’appli <span aria-hidden>◌</span>
              </button>
            )}
            <button role="menuitem" onClick={() => (setActions(null), setModifier(true))}>
              Modifier l’écran d’accueil <span aria-hidden>⠿</span>
            </button>
          </div>
        </div>,
        document.querySelector('.p-shell') ?? document.body,
      )}
    </div>
  );
}
