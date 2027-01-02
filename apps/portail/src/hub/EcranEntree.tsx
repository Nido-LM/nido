import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { DEFAULT_SUPABASE_URL } from '../config';
import { hub } from './auth';
import { depuis, Segmented, Toggle } from './ui';

/**
 * Réglages › Écran d'entrée : relie la tablette de l'entrée (page /entree/) par un code, puis choisit ses photos,
 * leur affichage et l'agenda du jour. Les photos sont partagées avec le groupe choisi ; l'adresse de l'agenda
 * va dans le coffre du serveur et ne se relit plus d'ici. Voir supabase/migrations/20270102190000_entree_ecrans.sql.
 */

type Mode = 'fixe' | 'veille' | 'jour' | 'diapo';
type Ecran = { id: string; user_id: string; groupe_id: string | null; mode: Mode; fixe: string | null; agenda: 'aucun' | 'ok' | 'erreur'; vu_le: string | null };
type Photo = { nom: string; url: string };
type Groupe = { id: string; nom: string };

const MODES: { v: Mode; l: string; aide: string }[] = [
  { v: 'fixe', l: 'Fixe', aide: 'Toujours la même : touche la photo à garder.' },
  { v: 'veille', l: 'Aléatoire', aide: 'Une autre photo à chaque mise en veille.' },
  { v: 'jour', l: 'Par jour', aide: 'Une photo par jour, à tour de rôle.' },
  { v: 'diapo', l: 'Diapo', aide: 'Une nouvelle photo toutes les 30 secondes.' },
];
const MAX = 40;
const seau = () => hub().storage.from('entree');

/** Photo du téléphone, réduite et sans ses données cachées (lieu, appareil). */
async function reduire(f: File): Promise<Blob> {
  const url = URL.createObjectURL(f);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k);
    c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((ok, ko) => c.toBlob((b) => (b ? ok(b) : ko(new Error('photo'))), 'image/jpeg', 0.82));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function ReglagesEcranEntree({ userId }: { userId: string }) {
  const [ecrans, setEcrans] = useState<Ecran[] | null>(null);
  const [groupes, setGroupes] = useState<Groupe[]>([]);
  const [code, setCode] = useState('');
  const [ajout, setAjout] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const relire = useCallback(async () => {
    const [e, g] = await Promise.all([
      hub().from('entree_ecrans').select('id, user_id, groupe_id, mode, fixe, agenda, vu_le').order('cree_le'),
      hub().from('core_groupes').select('id, nom').order('cree_le'),
    ]);
    if (e.error) return setErr('Impossible de lire l’écran d’entrée. Vérifie ta connexion.');
    setEcrans(e.data as Ecran[]);
    setGroupes((g.data as Groupe[]) ?? []);
  }, []);
  useEffect(() => {
    void relire();
    const visible = () => document.visibilityState === 'visible' && void relire();
    document.addEventListener('visibilitychange', visible);
    return () => document.removeEventListener('visibilitychange', visible);
  }, [relire]);

  const relier = async () => {
    setOccupe(true);
    setErr(null);
    const { error } = await hub().rpc('entree_relier', { p_code: code });
    setOccupe(false);
    if (error) return setErr(error.message);
    setCode('');
    setAjout(false);
    await relire();
  };

  if (!ecrans) return err ? <p className="p-error">{err}</p> : <p className="p-muted">Chargement…</p>;
  return (
    <>
      {ecrans.map((e) => (
        <UnEcran key={e.id} ecran={e} moi={e.user_id === userId} groupes={groupes} relire={relire} />
      ))}
      {!ecrans.length || ajout ? (
        <>
          <p className="p-muted">Sur la tablette : touche le cadre photo, puis la roue, puis « Afficher un code ».</p>
          <form className="p-row" onSubmit={(ev) => (ev.preventDefault(), void relier())}>
            <input className="p-input" value={code} onChange={(ev) => setCode(ev.target.value.toUpperCase())} placeholder="Code de la tablette" aria-label="Code de la tablette" maxLength={8} autoCapitalize="characters" autoComplete="off" />
            <button className="p-btn small" disabled={occupe || code.replace(/[^A-Z0-9]/g, '').length !== 6}>
              Relier
            </button>
          </form>
        </>
      ) : (
        <button className="p-link" onClick={() => setAjout(true)}>
          Relier une autre tablette
        </button>
      )}
      {err && <p className="p-error">{err}</p>}
    </>
  );
}

function UnEcran({ ecran, moi, groupes, relire }: { ecran: Ecran; moi: boolean; groupes: Groupe[]; relire: () => Promise<void> }) {
  const [photos, setPhotos] = useState<Photo[] | null>(null);
  const [envoi, setEnvoi] = useState<string | null>(null);
  const [url, setUrl] = useState('');
  const [modifAgenda, setModifAgenda] = useState(false);
  const [info, setInfo] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const champ = useRef<HTMLInputElement>(null);

  const lirePhotos = useCallback(async () => {
    const { data, error } = await seau().list(ecran.id, { limit: MAX, sortBy: { column: 'created_at', order: 'asc' } });
    if (error) return setErr('Impossible de lire les photos.');
    const noms = data.filter((f) => f.id).map((f) => f.name);
    if (!noms.length) return setPhotos([]);
    const s = await seau().createSignedUrls(noms.map((n) => `${ecran.id}/${n}`), 3600);
    setPhotos(noms.map((nom, i) => ({ nom, url: s.data?.[i]?.signedUrl ?? '' })));
  }, [ecran.id]);
  useEffect(() => void lirePhotos(), [lirePhotos]);

  const regler = async (p: Partial<Pick<Ecran, 'mode' | 'fixe'>>) => {
    setErr(null);
    const { error } = await hub().from('entree_ecrans').update(p).eq('id', ecran.id);
    if (error) setErr('Pas enregistré. Vérifie ta connexion.');
    await relire();
  };

  const ajouter = async (fichiers: File[]) => {
    setErr(null);
    const place = MAX - (photos?.length ?? 0);
    const choix = fichiers.slice(0, place);
    let rate = 0;
    for (const [i, f] of choix.entries()) {
      setEnvoi(`Envoi ${i + 1} sur ${choix.length}…`);
      try {
        const { error } = await seau().upload(`${ecran.id}/${crypto.randomUUID()}.jpg`, await reduire(f), { contentType: 'image/jpeg' });
        if (error) rate++;
      } catch {
        rate++;
      }
    }
    setEnvoi(null);
    if (rate) setErr(rate === 1 ? 'Une photo n’est pas passée.' : `${rate} photos ne sont pas passées.`);
    else if (fichiers.length > place) setErr(`${MAX} photos au maximum.`);
    await lirePhotos();
  };

  const retirer = async (nom: string) => {
    const { error } = await seau().remove([`${ecran.id}/${nom}`]);
    if (error) setErr('La photo n’a pas été retirée.');
    await lirePhotos();
  };

  const agenda = async (adresse: string) => {
    setErr(null);
    setInfo(null);
    const u = adresse.trim();
    let n = 0;
    if (u) {
      setInfo('Vérification de l’agenda…');
      const { data } = await hub().auth.getSession();
      const r = await fetch(`${DEFAULT_SUPABASE_URL}/functions/v1/entree`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${data.session?.access_token ?? ''}` },
        body: JSON.stringify({ action: 'essai', url: u }),
      }).catch(() => null);
      setInfo(null);
      if (!r?.ok) return setErr(r?.status === 422 ? 'Google ne reconnaît pas cette adresse. Copie bien l’« Adresse secrète au format iCal », qui finit par basic.ics.' : 'Nido ne répond pas. Réessaie.');
      n = ((await r.json()) as { rappels: unknown[] }).rappels.length;
    }
    const { error } = await hub().rpc('entree_agenda', { p_ecran: ecran.id, p_url: u });
    if (error) return setErr(error.message);
    setUrl('');
    setModifAgenda(false);
    setInfo(u ? `Agenda relié : ${n === 0 ? 'rien aujourd’hui' : n === 1 ? '1 rappel aujourd’hui' : `${n} rappels aujourd’hui`}.` : 'Agenda retiré.');
    await relire();
  };

  const partager = async (groupe: string | null) => {
    const { error } = await hub().rpc('entree_partager', { p_ecran: ecran.id, p_groupe: groupe });
    if (error) setErr(error.message);
    await relire();
  };

  const delier = async () => {
    if (!confirm('Retirer cette tablette ? Ses photos partagées seront effacées de Nido.')) return;
    setErr(null);
    const { data } = await seau().list(ecran.id, { limit: 100 });
    const noms = (data ?? []).filter((f) => f.id).map((f) => `${ecran.id}/${f.name}`);
    if (noms.length) await seau().remove(noms);
    const { error } = await hub().from('entree_ecrans').delete().eq('id', ecran.id);
    if (error) setErr('La tablette n’a pas été retirée. Réessaie.');
    await relire();
  };

  const mode = MODES.find((m) => m.v === ecran.mode)!;
  const fixe = photos?.some((p) => p.nom === ecran.fixe) ? ecran.fixe : photos?.[0]?.nom;
  return (
    <>
      <div className="p-row">
        <span className="p-row-label">Tablette reliée</span>
        <span className="p-muted">{ecran.vu_le ? `vue ${depuis(ecran.vu_le)}` : 'pas encore vue'}</span>
      </div>

      <div className="p-row">
        <span className="p-row-label">Photos ({photos?.length ?? '…'})</span>
        <button className="p-btn small" disabled={!!envoi || !photos || photos.length >= MAX} onClick={() => champ.current?.click()}>
          {envoi ?? 'Ajouter des photos'}
        </button>
        <input ref={champ} type="file" accept="image/*" multiple hidden onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ''; if (f.length) void ajouter(f); }} />
      </div>
      {!!photos?.length && (
        <ul className="p-entree-photos">
          {photos.map((p, i) => {
            const on = ecran.mode === 'fixe' && p.nom === fixe;
            return (
              <li key={p.nom} className={on ? 'on' : ''}>
                <button className="photo" style={{ backgroundImage: `url("${p.url}")` } as CSSProperties} aria-label={`Garder la photo ${i + 1} en fond fixe`} aria-pressed={on} onClick={() => void regler({ mode: 'fixe', fixe: p.nom })} />
                <button className="retirer" aria-label={`Retirer la photo ${i + 1}`} onClick={() => void retirer(p.nom)}>
                  ×
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <div className="p-row">
        <span className="p-row-label">Affichage</span>
        <Segmented value={ecran.mode} onChange={(m) => void regler({ mode: m })} options={MODES} />
      </div>
      <p className="p-muted">{mode.aide}</p>

      <div className="p-row">
        <span className="p-row-label">Agenda Google</span>
        {ecran.agenda === 'aucun' || modifAgenda ? null : (
          <span className="p-row-gap">
            <span className={ecran.agenda === 'ok' ? 'p-ok' : 'p-error'}>{ecran.agenda === 'ok' ? '✓ Relié' : 'Google ne répond plus à cette adresse'}</span>{' '}
            <button className="p-link" onClick={() => setModifAgenda(true)}>Changer</button>
            <button className="p-link" onClick={() => void agenda('')}>Retirer</button>
          </span>
        )}
      </div>
      {(ecran.agenda === 'aucun' || modifAgenda) && (
        <>
          <p className="p-muted">
            Sur ordinateur, dans <a href="https://calendar.google.com/calendar/r/settings" target="_blank" rel="noreferrer">les paramètres de Google Agenda</a>, choisis votre agenda partagé à gauche, puis « Intégrer
            l’agenda », et copie l’<b>adresse secrète au format iCal</b>. Ne la donne à personne : elle permet de lire tout l’agenda.
          </p>
          <form className="p-row" onSubmit={(ev) => (ev.preventDefault(), void agenda(url))}>
            <input className="p-input" type="password" value={url} onChange={(ev) => setUrl(ev.target.value)} placeholder="Adresse secrète iCal" aria-label="Adresse secrète au format iCal" autoComplete="off" />
            <button className="p-btn small" disabled={!url.trim()}>Relier</button>
          </form>
        </>
      )}

      {moi && groupes.map((g) => (
        <div className="p-row" key={g.id}>
          <span className="p-row-label">Partager avec « {g.nom} »</span>
          <Toggle label={`Partager avec ${g.nom}`} checked={ecran.groupe_id === g.id} onChange={(v) => void partager(v ? g.id : null)} />
        </div>
      ))}
      {moi && <p className="p-muted">Les membres du groupe partagé voient les photos, en ajoutent et changent ces réglages.</p>}
      {info && <p className="p-ok" role="status">{info}</p>}
      {err && <p className="p-error" role="alert">{err}</p>}
      {moi && (
        <button className="p-btn small ghost danger" onClick={() => void delier()}>
          Retirer cette tablette
        </button>
      )}
    </>
  );
}
