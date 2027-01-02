import { startAuthentication, startRegistration, browserSupportsWebAuthn, platformAuthenticatorIsAvailable } from '@simplewebauthn/browser';
import { DEFAULT_SUPABASE_URL } from '../config';
import { hub, hubAuth } from './auth';

/**
 * Porte blindée de Nido (voir la migration porte_blindee et la fonction « porte ») :
 * - entrer = mot de passe + clé de CET appareil (Face ID, Touch ID, Windows Hello) ou, en secours,
 *   un code de double authentification tout frais ;
 * - la porte se referme seule après quelques minutes sans activité (5 par défaut), et dès que Nido
 *   reste plus de 30 secondes en arrière-plan ; le serveur applique le délai de son côté.
 */

export type EtatPorte = {
  ouverte: boolean;
  jusqua: string | null;
  delai: number;
  approuves: number;
  en_attente: number;
  /** Comment cette session est entrée : clé de l'appareil, code, ou « cette fois seulement ». */
  methode?: 'cle' | 'code' | 'temporaire' | 'toujours' | null;
  /** Face ID ou code depuis moins de « delai » minutes sans activité (exigé pour l'administration). */
  forte?: boolean;
  /** Appareil de confiance : Nido reste ouvert sans Face ID jusqu'à cette date. */
  confiance_jusqua?: string | null;
  confiance_jours?: number;
};
export type Appareil = { id: string; nom: string; etat: 'en_attente' | 'approuve'; cree_le: string; approuve_le: string | null; vu_le: string | null };

/** Appareil enregistré dans CE navigateur (pour proposer Face ID tout de suite). */
const CLE_LOCALE = 'nido.appareil';
export const appareilLocal = (): { id: string; credential: string } | null => {
  try {
    return JSON.parse(localStorage.getItem(CLE_LOCALE) ?? 'null');
  } catch {
    return null;
  }
};
const retenirAppareil = (a: { id: string; credential: string } | null) =>
  a ? localStorage.setItem(CLE_LOCALE, JSON.stringify(a)) : localStorage.removeItem(CLE_LOCALE);

/** Événement envoyé quand le serveur répond « porte fermée » ou que le délai est passé. */
export const EVT_FERMEE = 'nido-porte-fermee';
export const signalerFermee = () => window.dispatchEvent(new Event(EVT_FERMEE));

export async function etatPorte(): Promise<EtatPorte> {
  const { data, error } = await hub().rpc('nido_porte_etat');
  if (error) throw error;
  return data as EtatPorte;
}

/**
 * Le navigateur sait-il créer une clé ? On ne se fie pas à platformAuthenticatorIsAvailable() :
 * certains iPhone répondent « non » alors que Face ID marche (constaté le 31/12). Si la création
 * échoue, le message d'erreur explique quoi vérifier.
 */
export async function cleDisponible(): Promise<boolean> {
  return browserSupportsWebAuthn();
}

/** Face ID / Windows Hello détecté sur l'appareil (simple indication pour les textes). */
export async function cleIntegree(): Promise<boolean> {
  if (!browserSupportsWebAuthn()) return false;
  try {
    return await platformAuthenticatorIsAvailable();
  } catch {
    return false;
  }
}

async function appelPorte<T>(corps: Record<string, unknown>): Promise<T> {
  const { data } = await hubAuth().getSession();
  const jeton = data.session?.access_token;
  if (!jeton) throw new Error('Session expirée, reconnecte-toi.');
  const r = await fetch(`${DEFAULT_SUPABASE_URL}/functions/v1/porte`, {
    method: 'POST',
    headers: { authorization: `Bearer ${jeton}`, 'content-type': 'application/json' },
    body: JSON.stringify(corps),
  });
  const j = (await r.json().catch(() => ({}))) as T & { erreur?: string };
  if (!r.ok) throw new Error(j.erreur ?? 'La porte ne répond pas, réessaie.');
  return j;
}

const traduire = (e: unknown): Error => {
  const n = (e as Error)?.name;
  if (n === 'NotAllowedError' || n === 'AbortError')
    return new Error(
      'Annulé ou refusé par l’appareil. Réessaie. Sur iPhone, il faut un code de déverrouillage et le trousseau iCloud activé (Réglages › ton nom › iCloud › Mots de passe).',
    );
  if (n === 'InvalidStateError') return new Error('Cet appareil est déjà enregistré sur ton compte.');
  if (n === 'SecurityError') return new Error('Face ID ou Windows Hello ne marche pas à cette adresse.');
  return e instanceof Error ? e : new Error(String(e));
};

/**
 * Enregistre la clé de cet appareil. La première clé du compte est acceptée tout de suite et ouvre
 * la porte (`ouverte`) ; les suivantes restent en attente d'un appareil déjà relié.
 */
export async function enregistrerAppareil(nom: string): Promise<string> {
  return (await enregistrerCle(nom)).id;
}
export async function enregistrerCle(nom: string): Promise<{ id: string; ouverte: boolean }> {
  try {
    const { options } = await appelPorte<{ options: Parameters<typeof startRegistration>[0]['optionsJSON'] }>({ action: 'options-inscription' });
    const reponse = await startRegistration({ optionsJSON: options });
    const { appareil, ouverte } = await appelPorte<{ appareil: { id: string; credential_id: string }; ouverte?: boolean }>({ action: 'inscrire', reponse, nom });
    retenirAppareil({ id: appareil.id, credential: appareil.credential_id });
    return { id: appareil.id, ouverte: !!ouverte };
  } catch (e) {
    throw traduire(e);
  }
}

/** Ouvre la porte avec Face ID / Windows Hello. */
export async function ouvrirAvecCle(): Promise<void> {
  try {
    const { options } = await appelPorte<{ options: Parameters<typeof startAuthentication>[0]['optionsJSON'] }>({ action: 'options-ouverture' });
    const reponse = await startAuthentication({ optionsJSON: options });
    const r = await appelPorte<{ appareil: string }>({ action: 'ouvrir', reponse });
    retenirAppareil({ id: r.appareil, credential: reponse.id });
  } catch (e) {
    throw traduire(e);
  }
}

/** Secours : code de double authentification (la session passe en aal2, puis la porte s'ouvre). */
export async function ouvrirAvecCode(code: string): Promise<void> {
  const { data, error } = await hubAuth().mfa.listFactors();
  if (error) throw error;
  const facteur = data.totp.find((f) => f.status === 'verified');
  if (!facteur) throw new Error('Ce compte n’a pas de code de double authentification.');
  const v = await hubAuth().mfa.challengeAndVerify({ factorId: facteur.id, code });
  if (v.error) throw new Error(/invalid|expired/i.test(v.error.message) ? 'Code incorrect ou expiré.' : v.error.message);
  const { error: e2 } = await hub().rpc('nido_porte_ouvrir_par_code');
  if (e2) throw new Error(e2.message);
}

export async function aUnCode(): Promise<boolean> {
  const { data } = await hubAuth().mfa.listFactors();
  return !!data?.totp.some((f) => f.status === 'verified');
}

/**
 * Verrou d'inactivité : referme la porte « forte ». L'appareil de confiance reste ouvert (sans Face ID)
 * jusqu'à la fin de ses jours de confiance. tout = verrouiller pour de bon (Face ID à la prochaine ouverture).
 */
export const fermerPorte = async (tout = false) => {
  await hub().rpc('nido_porte_fermer', tout ? { p_tout: true } : undefined);
};

/**
 * Actions sensibles (réglages de la porte, approuver un appareil, répondre à une demande) : la base exige
 * un Face ID récent. Si la porte n'est ouverte que par la confiance, on lance Face ID puis on réessaie.
 */
export async function avecFaceId<T>(f: () => Promise<T>): Promise<T> {
  try {
    return await f();
  } catch (e) {
    if (!/confirme d.abord/i.test((e as Error)?.message ?? '')) throw e;
    await ouvrirAvecCle();
    return f();
  }
}

export async function mesAppareils(): Promise<Appareil[]> {
  const { data, error } = await hub().from('nido_appareils').select('id, nom, etat, cree_le, approuve_le, vu_le').order('cree_le');
  if (error) throw error;
  return (data ?? []) as Appareil[];
}

export async function approuverAppareil(id: string) {
  await avecFaceId(async () => {
    const { error } = await hub().rpc('nido_appareil_approuver', { p_id: id });
    if (error) throw new Error(error.message);
  });
}

export async function retirerAppareil(id: string) {
  const { error } = await hub().rpc('nido_appareil_retirer', { p_id: id });
  if (error) throw new Error(error.message);
  if (appareilLocal()?.id === id) retenirAppareil(null);
}

export async function renommerAppareil(id: string, nom: string) {
  const { error } = await hub().rpc('nido_appareil_renommer', { p_id: id, p_nom: nom });
  if (error) throw new Error(error.message);
}

export async function reglerDelai(minutes: number) {
  await avecFaceId(async () => {
    const { error } = await hub().rpc('nido_porte_regler', { p_minutes: minutes });
    if (error) throw new Error(error.message);
  });
}

/** Jours pendant lesquels cet appareil reste ouvert sans Face ID (0 = Face ID à chaque ouverture). */
export async function reglerConfiance(jours: number) {
  await avecFaceId(async () => {
    const { error } = await hub().rpc('nido_porte_regler_confiance', { p_jours: jours });
    if (error) throw new Error(error.message);
  });
}

/** Nom proposé pour l'appareil (« iPhone », « PC Windows »…). */
export function nomParDefaut(): string {
  const ua = navigator.userAgent;
  if (/iPhone/.test(ua)) return 'iPhone';
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'iPad';
  if (/Android/.test(ua)) return /Mobile/.test(ua) ? 'Téléphone Android' : 'Tablette Android';
  if (/Windows/.test(ua)) return 'PC Windows';
  if (/Macintosh/.test(ua)) return 'Mac';
  return 'Appareil';
}

/**
 * Surveille l'activité tant que la porte est ouverte : prolonge côté serveur (au plus une fois par
 * minute), referme après le délai sans activité ou après 30 s en arrière-plan. Rend la fonction d'arrêt.
 */
export function surveillerActivite(delaiMinutes: number, onFermee: () => void): () => void {
  let derniere = Date.now();
  let prolongee = Date.now();
  let cacheeLe: number | null = null;
  let finie = false;
  const fermer = () => {
    if (finie) return;
    finie = true;
    // Le serveur décide ensuite : porte refermée, ou appareil de confiance encore ouvert.
    void fermerPorte()
      .catch(() => undefined)
      .then(onFermee);
  };
  const actif = () => {
    derniere = Date.now();
  };
  const tic = async () => {
    if (finie || document.hidden) return;
    const maintenant = Date.now();
    if (maintenant - derniere >= delaiMinutes * 60_000) return fermer();
    if (derniere > prolongee && maintenant - prolongee >= 60_000) {
      prolongee = maintenant;
      const { data, error } = await hub().rpc('nido_porte_prolonger');
      if (!error && !data) {
        finie = true;
        onFermee();
      }
    }
  };
  const visibilite = () => {
    if (document.hidden) cacheeLe = Date.now();
    else if (cacheeLe !== null) {
      const absent = Date.now() - cacheeLe;
      cacheeLe = null;
      if (absent > 30_000) fermer();
      else void tic();
    }
  };
  const evts = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'] as const;
  evts.forEach((e) => window.addEventListener(e, actif, { passive: true, capture: true }));
  document.addEventListener('visibilitychange', visibilite);
  window.addEventListener('pagehide', visibilite);
  const minuterie = window.setInterval(() => void tic(), 15_000);
  return () => {
    finie = true;
    evts.forEach((e) => window.removeEventListener(e, actif, { capture: true }));
    document.removeEventListener('visibilitychange', visibilite);
    window.removeEventListener('pagehide', visibilite);
    window.clearInterval(minuterie);
  };
}

/* ---------------------------------------------------------------------------------------------
   Demander l'entrée au téléphone déjà relié (migration porte_demandes)
   --------------------------------------------------------------------------------------------- */

export type Demande = { id: string; nom: string; navigateur: string | null; ip: string | null; nombre: number; cree_le: string; avec_cle: boolean; compte?: string | null };
export type EtatDemande = 'attente' | 'cle' | 'temporaire' | 'toujours' | 'refusee' | 'annulee' | 'expiree';
export type Choix = 'cle' | 'temporaire' | 'toujours' | 'refuser';

/** Le nouvel appareil demande l'entrée ; sa clé en attente (s'il en a une) peut être ajoutée par le téléphone. */
export async function demanderAuTelephone(nom: string, appareilId: string | null): Promise<{ id: string; nombre: number }> {
  const { data, error } = await hub().rpc('nido_porte_demander', { p_nom: nom, p_appareil: appareilId });
  if (error) throw new Error(error.message);
  return data as { id: string; nombre: number };
}

export async function etatDemande(id: string): Promise<EtatDemande> {
  const { data, error } = await hub().rpc('nido_porte_demande_etat', { p_id: id });
  if (error) throw new Error(error.message);
  return (data ?? 'expiree') as EtatDemande;
}

/** Côté téléphone relié : demandes des 5 dernières minutes. */
export async function demandesEnAttente(): Promise<Demande[]> {
  const { data, error } = await hub().rpc('nido_porte_demandes_attente');
  if (error) throw error;
  return (data ?? []) as Demande[];
}

export async function repondreDemande(id: string, choix: Choix): Promise<void> {
  await avecFaceId(async () => {
    const { error } = await hub().rpc('nido_porte_repondre', { p_id: id, p_choix: choix });
    if (error) throw new Error(error.message);
  });
}

/** « Chrome sur Windows », « Safari sur iPhone »… à partir de l'identité du navigateur. */
export function decrireNavigateur(ua: string | null): string {
  if (!ua) return 'Appareil inconnu';
  const sys = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android'
    : /Windows/.test(ua) ? 'Windows' : /Mac OS X|Macintosh/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'appareil inconnu';
  const nav = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /wv\)|; wv/.test(ua) ? 'appli Nido'
    : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'navigateur';
  return `${nav} sur ${sys}`;
}

/** Appareils sans clé acceptés « pour toujours » (les siens ; tous pour l'administrateur). */
export type AppareilToujours = { session: string; nom: string; depuis: string; ici: boolean; compte: string | null };
export async function appareilsToujours(): Promise<AppareilToujours[]> {
  const { data, error } = await hub().rpc('nido_porte_toujours');
  if (error) return [];
  return (data ?? []) as AppareilToujours[];
}
export async function retirerToujours(session: string) {
  await avecFaceId(async () => {
    const { error } = await hub().rpc('nido_porte_toujours_retirer', { p_session: session });
    if (error) throw new Error(error.message);
  });
}
