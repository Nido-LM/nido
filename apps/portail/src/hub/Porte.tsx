import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { hub } from './auth';
import {
  aUnCode,
  appareilLocal,
  approuverAppareil,
  cleDisponible,
  decrireNavigateur,
  demanderAuTelephone,
  demandesEnAttente,
  enregistrerAppareil,
  enregistrerCle,
  etatDemande,
  etatPorte,
  mesAppareils,
  nomParDefaut,
  ouvrirAvecCle,
  ouvrirAvecCode,
  fermerPorte,
  appareilsToujours,
  retirerToujours,
  type AppareilToujours,
  reglerConfiance,
  signalerFermee,
  reglerDelai,
  renommerAppareil,
  repondreDemande,
  retirerAppareil,
  type Appareil,
  type Choix,
  type Demande,
  type EtatPorte,
} from './acces';

/** Nom de la clé selon l'appareil, pour les boutons. */
export function nomCle(): string {
  const ua = navigator.userAgent;
  if (/iPhone|iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'Face ID';
  if (/Windows/.test(ua)) return 'Windows Hello';
  if (/Macintosh/.test(ua)) return 'Touch ID';
  return 'la clé de l’appareil';
}

const date = (d: string | null) => (d ? new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

/**
 * Écran de la porte : affiché après le mot de passe et chaque fois que Nido se verrouille.
 * Ouvre avec la clé de l'appareil ; sinon enregistre l'appareil (en attente d'approbation) ; en
 * secours, ouvre avec le code de double authentification (et approuve alors cet appareil).
 */
export function EcranPorte({ etat, onOuverte, onSortir }: { etat: EtatPorte; onOuverte: () => void; onSortir: () => void }) {
  const [appareils, setAppareils] = useState<Appareil[] | null>(null);
  const [cle, setCle] = useState<boolean | null>(null);
  const [code, setCode] = useState<boolean>(false);
  const [vue, setVue] = useState<'principal' | 'code' | 'demande'>('principal');
  const [demande, setDemande] = useState<{ id: string; nombre: number } | null>(null);
  const [saisie, setSaisie] = useState('');
  const [nom, setNom] = useState(nomParDefaut());
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);

  const relire = useCallback(async () => {
    const [a, c, k] = await Promise.all([mesAppareils().catch(() => []), cleDisponible(), aUnCode().catch(() => false)]);
    setAppareils(a);
    setCle(c);
    setCode(k);
  }, []);
  useEffect(() => void relire(), [relire]);

  const local = appareilLocal();
  const ici = appareils?.find((a) => a.id === local?.id) ?? null;

  // Appareil déjà accepté : Face ID / Windows Hello se lance tout seul à l'ouverture (une fois).
  // Si le navigateur exige un toucher d'abord, l'essai échoue sans bruit et le bouton reste là.
  const autoEssaye = useRef(false);
  useEffect(() => {
    if (autoEssaye.current || !cle || ici?.etat !== 'approuve') return;
    autoEssaye.current = true;
    setBusy(true);
    ouvrirAvecCle().then(onOuverte, () => setBusy(false));
  }, [cle, ici, onOuverte]);

  // Demande au téléphone relié : on suit la réponse toutes les 2 secondes.
  useEffect(() => {
    if (!demande) return;
    let fini = false;
    const id = window.setInterval(() => {
      void etatDemande(demande.id).then(async (e) => {
        if (fini || e === 'attente') return;
        fini = true;
        window.clearInterval(id);
        if (e === 'cle' || e === 'temporaire' || e === 'toujours') {
          if ((await etatPorte()).ouverte) return onOuverte();
        }
        setDemande(null);
        setVue('principal');
        setMsg({ ok: false, t: e === 'refusee' ? 'Demande refusée depuis ton téléphone.' : 'Pas de réponse à temps. Tu peux redemander.' });
        void relire();
      }, () => undefined);
    }, 2000);
    return () => {
      fini = true;
      window.clearInterval(id);
    };
  }, [demande, onOuverte, relire]);

  const demander = () => agir(async () => {
    let appareilId = ici?.etat === 'en_attente' ? ici.id : null;
    // Pas encore de clé ici : on la crée d'abord (le téléphone pourra l'ajouter). Sans Face ID, on demande sans clé.
    if (!appareilId && cle && !ici) appareilId = await enregistrerAppareil(nom.trim() || nomParDefaut()).catch(() => null);
    setDemande(await demanderAuTelephone(nom.trim() || nomParDefaut(), appareilId));
    setVue('demande');
  });

  const demanderSansCle = () => agir(async () => {
    setDemande(await demanderAuTelephone(nom.trim() || nomParDefaut(), null));
    setVue('demande');
  });

  const agir = async (f: () => Promise<void>) => {
    setBusy(true);
    setMsg(null);
    try {
      await f();
    } catch (e) {
      setMsg({ ok: false, t: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const ouvrir = () => agir(async () => {
    await ouvrirAvecCle();
    onOuverte();
  });
  const enregistrer = () => agir(async () => {
    const r = await enregistrerCle(nom.trim() || nomParDefaut());
    if (r.ouverte) return onOuverte(); // première clé du compte : acceptée tout de suite
    await relire();
    setMsg({ ok: true, t: 'Appareil enregistré. Approuve-le depuis ton téléphone déjà relié.' });
  });
  const parCode = (e: FormEvent) => {
    e.preventDefault();
    void agir(async () => {
      await ouvrirAvecCode(saisie);
      // Le code vient du téléphone : il approuve aussi cet appareil s'il attendait.
      if (ici?.etat === 'en_attente') await approuverAppareil(ici.id).catch(() => undefined);
      onOuverte();
    });
  };

  if (!appareils || cle === null) return <div className="p-boot" aria-busy="true" />;

  return (
    <div className="p-auth solo">
      <div className="p-aurora" aria-hidden>
        <span />
        <span />
        <span />
      </div>
      <div className="p-auth-card p-porte">
        <div className="p-porte-icone" aria-hidden>
          🔒
        </div>
        {vue === 'demande' && demande ? (
          <>
            <h2>Regarde ton téléphone</h2>
            <p className="p-sub">Ouvre Nido sur ton téléphone déjà relié. Vérifie que ce numéro s’y affiche, puis choisis « Ajouter une clé » ou « Cette fois seulement ».</p>
            <div className="p-porte-nombre" aria-label={`Numéro ${demande.nombre}`}>{demande.nombre}</div>
            <p className="p-muted p-petit">En attente de la réponse (5 minutes au plus)…</p>
            <button type="button" className="p-btn ghost" onClick={() => { setDemande(null); setVue('principal'); }}>
              Annuler
            </button>
          </>
        ) : vue === 'code' ? (
          <form onSubmit={parCode}>
            <h2>Code de vérification</h2>
            <p className="p-sub">Ouvre ton appli d’authentification et saisis le code à 6 chiffres affiché pour Nido.</p>
            <label className="p-field">
              <span>Code</span>
              <input
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                required
                autoFocus
                value={saisie}
                onChange={(e) => setSaisie(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />
            </label>
            <button className="p-btn big" type="submit" disabled={busy || saisie.length !== 6}>
              {busy ? <span className="p-spin" /> : 'Déverrouiller'}
            </button>
            <button type="button" className="p-btn ghost" onClick={() => setVue('principal')}>
              Retour
            </button>
          </form>
        ) : ici?.etat === 'approuve' ? (
          <>
            <h2>Nido est verrouillé</h2>
            <p className="p-sub">Déverrouille avec {nomCle()} pour continuer.</p>
            <button className="p-btn big" onClick={() => void ouvrir()} disabled={busy}>
              {busy ? <span className="p-spin" /> : `Déverrouiller avec ${nomCle()}`}
            </button>
          </>
        ) : ici?.etat === 'en_attente' ? (
          <>
            <h2>Appareil en attente</h2>
            <p className="p-sub">
              {etat.approuves > 0
                ? 'Demande l’entrée à ton téléphone déjà relié : une fenêtre s’y ouvrira.'
                : 'Touche « C’est approuvé, vérifier » ou utilise ton code.'}
              {code && ' Ou utilise ton code de double authentification.'}
            </p>
            {etat.approuves > 0 ? (
              <button className="p-btn big" onClick={() => void demander()} disabled={busy}>
                {busy ? <span className="p-spin" /> : 'Demander à mon téléphone'}
              </button>
            ) : (
              <button className="p-btn big" onClick={() => void agir(relire)} disabled={busy}>
                {busy ? <span className="p-spin" /> : 'C’est approuvé, vérifier'}
              </button>
            )}
          </>
        ) : cle ? (
          <>
            <h2>{etat.approuves > 0 ? 'Nouvel appareil' : 'Enregistrer cet appareil'}</h2>
            <p className="p-sub">
              {etat.approuves > 0
                ? `Ton téléphone déjà relié va recevoir la demande. Il pourra ajouter la clé de cet appareil (${nomCle()}) ou l’autoriser cette fois seulement.`
                : `Crée la clé de cet appareil : Nido s’ouvrira ensuite avec ${nomCle()}. Les appareils suivants s’ajouteront depuis celui-ci.`}
            </p>
            <label className="p-field">
              <span>Nom de l’appareil</span>
              <input value={nom} maxLength={60} onChange={(e) => setNom(e.target.value)} />
            </label>
            {etat.approuves > 0 ? (
              <button className="p-btn big" onClick={() => void demander()} disabled={busy}>
                {busy ? <span className="p-spin" /> : 'Demander à mon téléphone'}
              </button>
            ) : (
              <>
                <button className="p-btn big" onClick={() => void enregistrer()} disabled={busy}>
                  {busy ? <span className="p-spin" /> : `Enregistrer avec ${nomCle()}`}
                </button>
                <button className="p-btn ghost" onClick={() => void demanderSansCle()} disabled={busy}>
                  Pas de clé possible ? Demander l’accès à l’administrateur
                </button>
              </>
            )}
          </>
        ) : (
          <>
            <h2>Nido est verrouillé</h2>
            <p className="p-sub">
              Cet appareil ne sait pas créer de clé.{' '}
              {etat.approuves > 0
                ? 'Demande l’entrée à ton téléphone déjà relié : il pourra faire confiance à cet appareil pour toujours.'
                : 'Demande l’entrée : l’administrateur pourra faire confiance à cet appareil pour toujours.'}
              {code ? ' Ou déverrouille avec ton code de double authentification.' : ''}
            </p>
            <label className="p-field">
              <span>Nom de l’appareil</span>
              <input value={nom} maxLength={60} onChange={(e) => setNom(e.target.value)} />
            </label>
            <button className="p-btn big" onClick={() => void demander()} disabled={busy}>
              {busy ? <span className="p-spin" /> : etat.approuves > 0 ? 'Demander à mon téléphone' : 'Demander l’accès'}
            </button>
          </>
        )}
        {msg && <p className={msg.ok ? 'p-ok' : 'p-error'}>{msg.t}</p>}
        {vue === 'principal' && code && (
          <button type="button" className="p-btn ghost" onClick={() => setVue('code')}>
            Utiliser mon code de double authentification
          </button>
        )}
        <button type="button" className="p-btn ghost" onClick={onSortir}>
          Se déconnecter
        </button>
      </div>
    </div>
  );
}

/** Réglages › Sécurité : délai de verrouillage et appareils (approuver, renommer, retirer). */
export function ReglagesPorte() {
  const [etat, setEtat] = useState<EtatPorte | null>(null);
  const [appareils, setAppareils] = useState<Appareil[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [cle, setCle] = useState(false);

  const relire = useCallback(async () => {
    const [e, a, c] = await Promise.all([etatPorte(), mesAppareils(), cleDisponible()]);
    setEtat(e);
    setAppareils(a);
    setCle(c);
  }, []);
  useEffect(() => {
    void relire().catch(() => undefined);
    // Le serveur a raison : une approbation faite ailleurs apparaît d'elle-même.
    const id = window.setInterval(() => void relire().catch(() => undefined), 20_000);
    return () => window.clearInterval(id);
  }, [relire]);

  const [toujours, setToujours] = useState<AppareilToujours[]>([]);
  useEffect(() => {
    void appareilsToujours().then(setToujours);
  }, []);
  const agir = async (cleBusy: string, f: () => Promise<unknown>, ok?: string) => {
    setBusy(cleBusy);
    setMsg(null);
    try {
      await f();
      await relire();
      if (ok) setMsg({ ok: true, t: ok });
    } catch (e) {
      setMsg({ ok: false, t: (e as Error).message });
    } finally {
      setBusy(null);
    }
  };

  const local = appareilLocal();
  const iciEnregistre = appareils.some((a) => a.id === local?.id);

  return (
    <div className="p-porte-reglages">
      <div className="p-row">
        <span className="p-row-label">Verrouiller après</span>
        <select
          className="p-select"
          value={etat?.delai ?? 5}
          aria-label="Délai avant verrouillage"
          onChange={(e) => void agir('delai', () => reglerDelai(Number(e.target.value)), 'Délai enregistré.')}
        >
          {[1, 2, 5, 10, 15, 30].map((m) => (
            <option key={m} value={m}>
              {m} min sans activité
            </option>
          ))}
        </select>
      </div>
      <p className="p-muted p-petit">Nido se verrouille aussi dès qu’il reste plus de 30 secondes en arrière-plan.</p>
      <div className="p-row">
        <span className="p-row-label">Appareil de confiance</span>
        <select
          className="p-select"
          value={etat?.confiance_jours ?? 7}
          aria-label="Durée de confiance de l'appareil"
          onChange={(e) => void agir('confiance', () => reglerConfiance(Number(e.target.value)), 'Durée enregistrée.')}
        >
          {[0, 1, 3, 7, 14, 30].map((j) => (
            <option key={j} value={j}>
              {j === 0 ? 'Face ID à chaque fois' : j === 1 ? '1 jour sans Face ID' : `${j} jours sans Face ID`}
            </option>
          ))}
        </select>
      </div>
      <p className="p-muted p-petit">
        {etat?.confiance_jusqua
          ? `Sur cet appareil, Nido s’ouvre sans Face ID jusqu’au ${date(etat.confiance_jusqua)}. `
          : 'Après un Face ID, Nido s’ouvre ensuite directement sur cet appareil pendant cette durée. '}
        L’administration et l’ajout d’un appareil redemandent toujours Face ID.
      </p>
      {etat?.confiance_jusqua && (
        <button
          className="p-btn ghost"
          disabled={!!busy}
          onClick={() => void fermerPorte(true).finally(signalerFermee)}
        >
          Verrouiller maintenant (Face ID à la prochaine ouverture)
        </button>
      )}
      {toujours.length > 0 && (
        <>
          <p className="p-row-label">Appareils sans clé acceptés pour toujours</p>
          <ul className="p-appareils">
            {toujours.map((t) => (
              <li key={t.session}>
                <div>
                  <strong>{t.nom}</strong>
                  {t.ici && <span className="p-tag">cet appareil</span>}
                  <small className="p-muted">
                    {t.compte ? `Compte ${t.compte} · ` : ''}depuis le {date(t.depuis)}
                  </small>
                </div>
                <div className="p-appareil-actions">
                  <button
                    className="p-btn small ghost danger"
                    disabled={!!busy}
                    onClick={() => void agir('toujours', () => retirerToujours(t.session).then(() => appareilsToujours().then(setToujours)), 'Appareil retiré.')}
                  >
                    Retirer
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      <ul className="p-appareils">
        {appareils.map((a) => (
          <li key={a.id} className={a.etat === 'en_attente' ? 'attente' : ''}>
            <div>
              <strong>{a.nom}</strong>
              {a.id === local?.id && <span className="p-tag">cet appareil</span>}
              <small className="p-muted">
                {a.etat === 'en_attente'
                  ? `En attente depuis le ${date(a.cree_le)}`
                  : `Approuvé${a.approuve_le ? ` le ${date(a.approuve_le)}` : ''}${a.vu_le ? ` · utilisé le ${date(a.vu_le)}` : ''}`}
              </small>
            </div>
            <div className="p-appareil-actions">
              {a.etat === 'en_attente' && (
                <button className="p-btn small" disabled={!!busy} onClick={() => void agir(a.id, () => approuverAppareil(a.id), `« ${a.nom} » approuvé.`)}>
                  Approuver
                </button>
              )}
              <button
                className="p-btn small ghost"
                disabled={!!busy}
                onClick={() => {
                  const n = prompt('Nouveau nom de l’appareil', a.nom);
                  if (n && n.trim()) void agir(a.id, () => renommerAppareil(a.id, n));
                }}
              >
                Renommer
              </button>
              <button
                className="p-btn small ghost danger"
                disabled={!!busy}
                onClick={() => {
                  if (confirm(`Retirer « ${a.nom} » ? Il devra être enregistré et approuvé de nouveau.`)) void agir(a.id, () => retirerAppareil(a.id), 'Appareil retiré.');
                }}
              >
                Retirer
              </button>
            </div>
          </li>
        ))}
        {!appareils.length && <li className="p-muted">Aucun appareil enregistré.</li>}
      </ul>
      {!iciEnregistre && cle && (
        <button className="p-btn" disabled={!!busy} onClick={() => void agir('ici', async () => {
          const id = await enregistrerAppareil(nomParDefaut());
          await approuverAppareil(id); // porte déjà passée ici : approuvé tout de suite
        }, 'Cet appareil s’ouvrira désormais avec ' + nomCle() + '.')}>
          Enregistrer cet appareil ({nomCle()})
        </button>
      )}
      {msg && <p className={msg.ok ? 'p-ok' : 'p-error'}>{msg.t}</p>}
    </div>
  );
}

type EnAttente = { id: string; user_id: string; nom: string; cree_le: string; email: string; nom_affiche: string | null; premier: boolean };

/** Admin › Inscriptions : appareils en attente (premier appareil d'un compte, ou téléphone perdu). */
export function AppareilsEnAttente() {
  const [liste, setListe] = useState<EnAttente[] | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const relire = useCallback(async () => {
    const { data, error } = await hub().rpc('portail_admin_appareils');
    if (error) setMsg(error.message);
    else setListe(data as EnAttente[]);
  }, []);
  useEffect(() => {
    void relire();
    const id = window.setInterval(() => void relire(), 30_000);
    return () => window.clearInterval(id);
  }, [relire]);
  const agir = async (f: () => Promise<void>) => {
    setMsg(null);
    try {
      await f();
    } catch (e) {
      setMsg((e as Error).message);
    }
    await relire();
  };
  if (!liste) return null;
  return (
    <section className="p-card p-social-bloc p-appareils-admin">
      <h2>Appareils en attente</h2>
      <p className="p-muted p-petit">
        Chacun crée seul la clé de son premier appareil ; les suivants s’approuvent depuis son téléphone. Ici : les appareils en attente, si quelqu’un a perdu le sien.
      </p>
      {!liste.length && <p className="p-muted">Aucun appareil en attente.</p>}
      <ul className="p-appareils">
        {liste.map((a) => (
          <li key={a.id} className="attente">
            <div>
              <strong>{a.nom}</strong>
              <small className="p-muted">
                {a.nom_affiche || a.email} · {a.premier ? 'premier appareil du compte' : 'nouvel appareil'} · demandé le {date(a.cree_le)}
              </small>
            </div>
            <div className="p-appareil-actions">
              <button className="p-btn small" onClick={() => void agir(() => approuverAppareil(a.id))}>
                Approuver
              </button>
              <button className="p-btn small ghost danger" onClick={() => void agir(() => retirerAppareil(a.id))}>
                Refuser
              </button>
            </div>
          </li>
        ))}
      </ul>
      {msg && <p className="p-error">{msg}</p>}
    </section>
  );
}

/**
 * Sur le téléphone relié (porte ouverte avec sa clé ou un code) : quand un autre appareil demande
 * l'entrée, une fenêtre s'ouvre avec le numéro à comparer et trois choix.
 */
export function DemandesConnexion({ methode }: { methode: EtatPorte['methode'] }) {
  const [liste, setListe] = useState<Demande[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const peut = methode === 'cle' || methode === 'code';
  const relire = useCallback(() => {
    void demandesEnAttente().then(setListe, () => undefined);
  }, []);
  useEffect(() => {
    if (!peut) return;
    relire();
    // Temps réel sur ses demandes + relecture de secours toutes les 15 s et au retour sur l'appli.
    const canal = hub()
      .channel('nido-porte-demandes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'nido_porte_demandes' }, relire)
      .subscribe();
    const id = window.setInterval(() => document.visibilityState === 'visible' && relire(), 15_000);
    const vis = () => document.visibilityState === 'visible' && relire();
    document.addEventListener('visibilitychange', vis);
    return () => {
      void hub().removeChannel(canal);
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', vis);
    };
  }, [peut, relire]);

  const d = liste[0];
  useEffect(() => {
    if (!d || typeof Notification === 'undefined' || Notification.permission !== 'granted' || document.visibilityState === 'visible') return;
    try {
      new Notification('Nido : demande de connexion', { body: `${d.nom} veut entrer. Numéro ${d.nombre}.`, tag: `porte-${d.id}` });
    } catch {
      /* notifications indisponibles : la fenêtre suffit */
    }
  }, [d]);

  if (!peut || !d) return null;
  const repondre = async (choix: Choix) => {
    setBusy(true);
    setMsg(null);
    try {
      await repondreDemande(d.id, choix);
      setListe((l) => l.filter((x) => x.id !== d.id));
    } catch (e) {
      setMsg((e as Error).message);
      relire();
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="p-modal-back p-porte-demande" role="dialog" aria-modal="true" aria-labelledby="porte-demande-titre">
      <div className="p-modal">
        <div className="p-porte-icone" aria-hidden>🔐</div>
        <h2 id="porte-demande-titre">Un appareil veut entrer</h2>
        <p className="p-sub">
          {d.compte && (
            <>
              Compte <strong>{d.compte}</strong>
              <br />
            </>
          )}
          <strong>{d.nom}</strong>
          <br />
          {decrireNavigateur(d.navigateur)}
          {d.ip && <> · adresse {d.ip}</>}
        </p>
        <div className="p-porte-nombre" aria-label={`Numéro ${d.nombre}`}>{d.nombre}</div>
        <p className="p-muted p-petit">Accepte seulement si ce numéro s’affiche sur l’écran que tu es en train d’utiliser.</p>
        {d.avec_cle && (
          <button className="p-btn big" disabled={busy} onClick={() => void repondre('cle')}>
            Ajouter une clé
          </button>
        )}
        {!d.avec_cle && (
          <button className="p-btn big" disabled={busy} onClick={() => void repondre('toujours')}>
            Toujours sur cet appareil
          </button>
        )}
        <button className="p-btn" disabled={busy} onClick={() => void repondre('temporaire')}>
          Cette fois seulement
        </button>
        <button className="p-btn ghost danger" disabled={busy} onClick={() => void repondre('refuser')}>
          Refuser
        </button>
        {msg && <p className="p-error">{msg}</p>}
      </div>
    </div>
  );
}
