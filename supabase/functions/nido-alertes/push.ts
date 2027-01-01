// Web Push : chiffrer un message pour un appareil (RFC 8291, aes128gcm) et le signer (VAPID, RFC 8292), sans bibliothèque.
import { b64url } from "../connect-relais/logique.ts";

export type Abonne = { endpoint: string; p256dh: string; auth: string };
/** `rond` : nombre dans le rond rouge de l'icône (l'iPhone n'y accepte qu'un nombre, pas un dessin). */
export type Message = { titre: string; corps: string; url: string; tag: string; rond?: number };
export type Cle = { publique: string; jwk: JsonWebKey };

const APPLI = "https://diay-ten.vercel.app";
const octets = (s: string) => Uint8Array.from(atob(s.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0));
const texte = new TextEncoder();
const coller = (...m: Uint8Array[]) => new Uint8Array(m.flatMap((x) => [...x]));
const COURBE = { name: "ECDH", namedCurve: "P-256" };

/** Mêmes adresses que nido_push_abonner : on n'écrit qu'aux vrais services de notification. */
export const adresseConnue = (u: string) =>
  /^https:\/\/([a-z0-9-]+\.push\.apple\.com|fcm\.googleapis\.com|[a-z0-9.-]+\.push\.services\.mozilla\.com|[a-z0-9.-]+\.notify\.windows\.com)\//.test(u);

async function deriver(sel: Uint8Array, cle: Uint8Array, info: Uint8Array, taille: number): Promise<Uint8Array> {
  const k = await crypto.subtle.importKey("raw", cle as BufferSource, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: sel as BufferSource, info: info as BufferSource }, k, taille * 8));
}

/** `fixe` ne sert qu'aux tests (exemple de la RFC). */
export async function chiffrer(clair: string, a: Pick<Abonne, "p256dh" | "auth">, fixe?: { sel: Uint8Array; cles: CryptoKeyPair }): Promise<Uint8Array> {
  const sel = fixe?.sel ?? crypto.getRandomValues(new Uint8Array(16));
  const cles = fixe?.cles ?? await crypto.subtle.generateKey(COURBE, true, ["deriveBits"]) as CryptoKeyPair;
  const nous = new Uint8Array(await crypto.subtle.exportKey("raw", cles.publicKey));
  const eux = octets(a.p256dh);
  const cleEux = await crypto.subtle.importKey("raw", eux, COURBE, false, []);
  const commun = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: cleEux }, cles.privateKey, 256));
  const base = await deriver(octets(a.auth), commun, coller(texte.encode("WebPush: info\0"), eux, nous), 32);
  const cle = await deriver(sel, base, texte.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await deriver(sel, base, texte.encode("Content-Encoding: nonce\0"), 12);
  const aes = await crypto.subtle.importKey("raw", cle as BufferSource, "AES-GCM", false, ["encrypt"]);
  const boite = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce as BufferSource }, aes, coller(texte.encode(clair), new Uint8Array([2])) as BufferSource));
  return coller(sel, new Uint8Array([0, 0, 16, 0, nous.length]), nous, boite);
}

export async function creerCle(): Promise<Cle> {
  const k = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign"]) as CryptoKeyPair;
  return { publique: b64url(new Uint8Array(await crypto.subtle.exportKey("raw", k.publicKey))), jwk: await crypto.subtle.exportKey("jwk", k.privateKey) };
}

export async function signer(endpoint: string, cle: Cle, maintenant = Date.now()): Promise<string> {
  const partie = (o: unknown) => b64url(texte.encode(JSON.stringify(o)));
  const corps = `${partie({ typ: "JWT", alg: "ES256" })}.${partie({ aud: new URL(endpoint).origin, exp: Math.floor(maintenant / 1000) + 12 * 3600, sub: APPLI })}`;
  const k = await crypto.subtle.importKey("jwk", cle.jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const s = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, k, texte.encode(corps)));
  return `vapid t=${corps}.${b64url(s)}, k=${cle.publique}`;
}

/** Format « declarative web push » : l'iPhone récent l'affiche même sans service worker, les autres passent par apps/portail/public/sw.js. */
export const contenu = (m: Message) =>
  JSON.stringify({ web_push: 8030, notification: { title: m.titre, body: m.corps, lang: "fr", tag: m.tag, navigate: new URL(m.url, APPLI).href, ...(m.rond ? { app_badge: String(m.rond) } : {}) } });

/** « parti » : l'appareil n'existe plus (Nido retiré de l'écran d'accueil, notifications coupées), il faut l'oublier. */
export async function envoyer(a: Abonne, m: Message, cle: Cle): Promise<"ok" | "parti" | "rate"> {
  if (!adresseConnue(a.endpoint)) return "parti";
  for (const essai of [1, 2]) {
    try {
      const res = await fetch(a.endpoint, {
        method: "POST",
        redirect: "error",
        headers: {
          authorization: await signer(a.endpoint, cle), "content-encoding": "aes128gcm", "content-type": "application/octet-stream",
          ttl: String(4 * 3600), urgency: "high",
        },
        body: await chiffrer(contenu(m), a) as BodyInit,
        signal: AbortSignal.timeout(10_000),
      });
      await res.body?.cancel();
      if (res.ok) return "ok";
      if (res.status === 404 || res.status === 410) return "parti";
      if (res.status < 500) {
        console.error(`notification refusée : ${new URL(a.endpoint).host} ${res.status}`);
        return "rate";
      }
    } catch {
      // Service injoignable : un deuxième essai, puis tant pis.
    }
    if (essai === 1) await new Promise((r) => setTimeout(r, 1500));
  }
  return "rate";
}
