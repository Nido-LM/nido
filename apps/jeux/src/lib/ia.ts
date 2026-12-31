import { supabase, SUPABASE_CLE, SUPABASE_URL } from './supabase'

/**
 * L'IA de la personne, avec la clé rangée dans Nido (Réglages › Clés API). La clé ne passe jamais par le navigateur :
 * l'Edge Function ia-relais l'ajoute côté serveur. Même principe que Recettes et Courses.
 */
type Fournisseur = 'gemini' | 'mistral' | 'openai' | 'anthropic'
const MODELES: Record<Fournisseur, string[]> = {
  gemini: ['gemini-flash-latest', 'gemini-3.5-flash-lite', 'gemini-2.5-flash'],
  mistral: ['mistral-small-latest', 'mistral-large-latest'],
  openai: ['gpt-5-mini', 'gpt-4.1-mini'],
  anthropic: ['claude-haiku-5-5', 'claude-sonnet-5-5'],
}
export const NOMS: Record<Fournisseur, string> = { gemini: 'Gemini', mistral: 'Mistral', openai: 'OpenAI', anthropic: 'Claude' }
const ORDRE: Fournisseur[] = ['gemini', 'mistral', 'openai', 'anthropic']
export type Source = { id: Fournisseur; nom: string }

/** La première IA dont la clé est rangée, Gemini d'abord ; null s'il n'y en a pas. */
export async function sourceIa(): Promise<Source | null> {
  const { data, error } = await supabase.from('portail_api_keys').select('fournisseur')
  if (error) throw new Error(error.message)
  const f = ORDRE.find((o) => data?.some((c: { fournisseur: string }) => c.fournisseur === o))
  return f ? { id: f, nom: NOMS[f] } : null
}

type Rep = { choices?: { message?: { content?: string } }[]; content?: { type: string; text?: string }[]; error?: { message?: string } }
/** Une question, une réponse en texte. Lève une erreur si l'IA refuse ou dépasse le délai. */
export async function demander(f: Fournisseur, consigne: string, texte: string, delai = 25_000): Promise<string> {
  const jeton = (await supabase.auth.getSession()).data.session?.access_token
  if (!jeton) throw new Error('Session expirée')
  const fin = AbortSignal.timeout(delai)
  let raison = ''
  for (const model of MODELES[f]) {
    const corps = f === 'anthropic'
      ? { model, max_tokens: 1500, system: consigne, messages: [{ role: 'user', content: texte }] }
      : { model, messages: [{ role: 'system', content: consigne }, { role: 'user', content: texte }] }
    const r = await fetch(`${SUPABASE_URL}/functions/v1/ia-relais/${f}/${f === 'anthropic' ? 'messages' : 'chat/completions'}`, {
      method: 'POST', signal: fin, body: JSON.stringify(corps),
      headers: { 'content-type': 'application/json', authorization: `Bearer ${jeton}`, apikey: SUPABASE_CLE },
    })
    const brut = (await r.json().catch(() => null)) as Rep | Rep[] | null
    const j = Array.isArray(brut) ? brut[0] : brut
    if (r.ok) return f === 'anthropic' ? (j?.content ?? []).map((c) => c.text ?? '').join('') : j?.choices?.[0]?.message?.content ?? ''
    raison = j?.error?.message ?? `erreur ${r.status}`
    // Clé absente ou session expirée : changer de modèle n'y changera rien.
    if ([400, 401, 403].includes(r.status) && !/model/i.test(raison)) break
  }
  throw new Error(raison)
}
