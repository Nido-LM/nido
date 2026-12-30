import { useCallback, useEffect, useState } from 'react';
import { hub } from '../auth';
import { surveiller } from '../../lib/serveur';
import { depuis, fmtDate } from '../ui';
import { banIp } from './data';

/**
 * Console admin › Alertes IP (demande de Max, 30/12) : toute connexion et toute visite de l'accueil qui ne vient pas
 * d'une adresse connue (le wifi de la maison…). Les adresses sont lues par le serveur, jamais par le navigateur.
 */
export type AlerteIp = { type: 'connexion' | 'visite'; ip: string; quand: string; qui: string | null; appareil: string | null; nouvelle: boolean };
export type EtatAlertesIp = {
  ip_actuelle: string | null;
  actuelle_connue: boolean;
  connues: { ip: string; nom: string | null; ajoute_le: string }[];
  non_vues: number;
  alertes: AlerteIp[];
};

export async function lireAlertesIp(): Promise<EtatAlertesIp> {
  const { data, error } = await hub().rpc('portail_admin_alertes_ip', { p_jours: 30 });
  if (error) throw error;
  return data as EtatAlertesIp;
}

/** Appareil lisible à partir de ce que le navigateur annonce. */
function appareilLisible(ua: string | null) {
  if (!ua) return 'Appareil inconnu';
  const s = ua.toLowerCase();
  const sys = /iphone/.test(s) ? 'iPhone' : /ipad/.test(s) ? 'iPad' : /android/.test(s) ? 'Android' : /windows/.test(s) ? 'Windows' : /mac os|macintosh/.test(s) ? 'Mac' : /linux/.test(s) ? 'Linux' : '';
  const nav = /bot|crawl|spider|curl|python|wget/.test(s) ? 'robot' : /edg\//.test(s) ? 'Edge' : /firefox/.test(s) ? 'Firefox' : /chrome|crios/.test(s) ? 'Chrome' : /safari/.test(s) ? 'Safari' : '';
  return [sys, nav].filter(Boolean).join(' · ') || ua.slice(0, 40);
}

export function AlertesIpTab({ onVu }: { onVu: () => void }) {
  const [etat, setEtat] = useState<EtatAlertesIp | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [nom, setNom] = useState('');
  const refresh = useCallback(() => {
    void lireAlertesIp().then(
      (e) => (setEtat(e), setErr(null)),
      (x) => setErr((x as Error).message),
    );
  }, []);
  useEffect(() => {
    const s = surveiller(refresh);
    return () => s.arreter();
  }, [refresh]);
  // Ouvrir l'onglet vaut lecture : la pastille repart de zéro.
  useEffect(() => {
    void hub()
      .rpc('portail_admin_alertes_ip_vues')
      .then(() => onVu());
  }, [onVu]);

  const ajouter = async (ip?: string, n?: string) => {
    const { error } = await hub().rpc('portail_admin_ip_ajouter', { p_ip: ip ?? null, p_nom: n ?? null });
    if (error) setErr(error.message);
    setNom('');
    refresh();
  };
  const bannir = async (ip: string) => {
    try {
      await banIp(ip, 'Adresse inconnue (alerte IP)', 7);
    } catch (x) {
      setErr((x as Error).message);
    }
    refresh();
  };
  const retirer = async (ip: string) => {
    const { error } = await hub().rpc('portail_admin_ip_retirer', { p_ip: ip });
    if (error) setErr(error.message);
    refresh();
  };

  if (!etat && err && /portail_admin_alertes_ip|function|schema cache/i.test(err))
    return <p className="p-muted">Les alertes démarreront dès que la mise à jour de la base sera validée dans Supabase.</p>;
  if (!etat) return <div className="p-skeleton">{err && <p className="p-error">{err}</p>}</div>;
  return (
    <div className="p-alertes-ip">
      {err && <p className="p-error">{err}</p>}
      <section className="p-section">
        <div className="p-section-head">
          <h2>Ton adresse actuelle</h2>
        </div>
        <p className="p-alertes-actuelle">
          <code>{etat.ip_actuelle ?? 'inconnue'}</code>
          {etat.actuelle_connue ? <span className="p-tag ok">Connue</span> : <span className="p-tag alerte">Inconnue</span>}
        </p>
        {!etat.actuelle_connue && etat.ip_actuelle && (
          <form
            className="p-alertes-form"
            onSubmit={(e) => {
              e.preventDefault();
              void ajouter(undefined, nom || 'Wifi de la maison');
            }}
          >
            <input placeholder="Nom (ex. Wifi de la maison)" value={nom} onChange={(e) => setNom(e.target.value)} maxLength={60} />
            <button className="p-btn">Ajouter aux adresses connues</button>
          </form>
        )}
        <p className="p-muted">
          Une connexion ou une visite de l’accueil depuis une autre adresse apparaît ci-dessous. En 4G, l’adresse change souvent :
          tes propres connexions hors wifi peuvent donc s’afficher.
        </p>
      </section>

      <section className="p-section">
        <div className="p-section-head">
          <h2>Alertes des 30 derniers jours ({etat.alertes.length})</h2>
          <p>Connexions et visites de l’accueil depuis une adresse inconnue, les plus récentes d’abord.</p>
        </div>
        {etat.alertes.length === 0 ? (
          <p className="p-muted">Rien à signaler : tout vient d’adresses connues.</p>
        ) : (
          <ul className="p-alertes-liste">
            {etat.alertes.map((a, i) => (
              <li key={`${a.type}-${a.ip}-${a.quand}-${i}`} className={a.nouvelle ? 'nouvelle' : ''}>
                <span className="p-alertes-type" aria-hidden>
                  {a.type === 'connexion' ? '🔑' : '👀'}
                </span>
                <span className="p-alertes-txt">
                  <strong>
                    {a.type === 'connexion' ? `Connexion de ${a.qui ?? 'quelqu’un'}` : a.qui ? `Visite de l’accueil (${a.qui})` : 'Visite de l’accueil, sans compte'}
                  </strong>
                  <small>
                    <code>{a.ip}</code> · {appareilLisible(a.appareil)} · <span title={fmtDate(a.quand)}>{depuis(a.quand)}</span>
                  </small>
                </span>
                <span className="p-alertes-actions">
                  <button className="p-btn ghost small" onClick={() => void ajouter(a.ip, 'Ajoutée depuis une alerte')} title="Ne plus signaler cette adresse">
                    C’est connu
                  </button>
                  <button className="p-btn danger-fill small" onClick={() => void bannir(a.ip)} title="Bloquer toute connexion depuis cette adresse pendant 7 jours">
                    Bannir 7 j
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="p-section">
        <div className="p-section-head">
          <h2>Adresses connues ({etat.connues.length})</h2>
        </div>
        <ul className="p-alertes-liste">
          {etat.connues.map((c) => (
            <li key={c.ip}>
              <span className="p-alertes-type" aria-hidden>
                🏠
              </span>
              <span className="p-alertes-txt">
                <strong>{c.nom ?? 'Sans nom'}</strong>
                <small>
                  <code>{c.ip}</code> · ajoutée {depuis(c.ajoute_le)}
                </small>
              </span>
              <button className="p-btn ghost small" onClick={() => void retirer(c.ip)}>
                Retirer
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
