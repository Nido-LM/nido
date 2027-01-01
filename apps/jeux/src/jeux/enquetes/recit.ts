import type { Alea } from '../../noyau/alea'
import { PAR_NOM } from './gens'
import { de, piece, que, type Enquete } from './indices'
import { coupable } from './logique'
import { PAR_THEME } from './themes'

/** L'habillage d'une enquête. Il ne change jamais la grille ni les indices : une IA peut donc l'écrire sans risque. */
export type Recit = { titre: string; accroche: string; metiers: string[]; aveu: string; ia?: boolean }

export const AVEUX: ((c: string, v: string, ou: string) => string)[] = [
  (c, v, ou) => `${c} a tout avoué ${ou}, entre deux sanglots : ${v} avait mangé la dernière part de tarte. Sans demander.`,
  (c, v) => `« ${v} trichait aux cartes depuis neuf ans », a soupiré ${c}. L’inspecteur a hoché la tête. Il jouait aussi.`,
  (c, v) => `Une vieille dette, un sourire de trop, et ${c} a perdu patience. ${v} n’a jamais rendu la perceuse.`,
  (c, v, ou) => `L’alibi ${de(c)} tenait debout, sauf ${ou}. ${v} avait découvert le pot aux roses. Littéralement : il était faux.`,
  (c, v) => `${c} voulait récupérer une lettre. ${v} voulait la lire à voix haute, au dessert. Il n’y a pas eu de dessert.`,
  (c, v) => `« Je recommencerais », a dit ${c} sans ciller. ${v} racontait la fin de tous les films.`,
  (c, v) => `${c} et ${v} visaient le même héritage : une collection de cuillères. Elle est aujourd’hui sous scellés.`,
  (c, v, ou) => `Un seul bouton manquait à la veste ${de(c)}. L’inspecteur l’a retrouvé ${ou}, dans la main ${de(v)}.`,
  (c, v) => `${v} avait changé le code du Wi-Fi. ${c} n’a pas supporté.`,
  (c, v) => `Tout le monde savait ${que(v)} chantait faux. ${c} a été la seule personne à agir.`,
  (c, v) => `${c} avait un secret, ${v} avait un prix. Ils ne sont pas tombés d’accord.`,
  (c, v, ou) => `« J’étais seulement ${ou} par hasard », a tenté ${c}. Personne n’y est jamais par hasard avec un chandelier.`,
  (c, v) => `${v} corrigeait les fautes de tout le monde, à table comme par écrit. ${c} a mis un point final.`,
  (c, v) => `Le testament ${de(v)} tenait en une ligne : « Rien pour ${c} ». La ligne était de trop.`,
  (c, v, ou) => `Des miettes ${ou}, un sourire gêné : ${c} a craqué au bout de quatre minutes. ${v} avait vendu la recette de famille.`,
  (c, v) => `« C’était ça ou l’écouter raconter ses vacances une cinquième fois », a plaidé ${c}. ${v} avait apporté les diapositives.`,
  (c, v) => `${v} savait pour le faux diplôme. ${c} savait ${que(v)} savait. L’inspecteur, lui, l’a appris en dernier.`,
  (c, v) => `${c} avait tout prévu, sauf la météo et les empreintes. ${v} gagnait au loto depuis des mois, avec le ticket ${de(c)}.`,
  (c, v) => `Un chat, deux maîtres : ${c} et ${v} se disputaient la garde de Moustache. Moustache se porte bien.`,
  (c, v) => `« ${v} a dit que mon gâteau était sec », a murmuré ${c}. Dans la salle, trois personnes ont compris.`,
  (c, v, ou) => `L’arme était ${ou}, derrière le radiateur, avec un ruban cadeau. ${c} offrait toujours quelque chose. ${v} n’a pas dit merci.`,
  (c, v) => `${c} a perdu aux échecs contre ${v}, 212 fois. Il n’y aura pas de 213e.`,
  (c, v) => `Quinze ans ${que(v)} garait sa voiture devant le portail ${de(c)}. Quinze ans, c’est long.`,
  (c, v) => `${v} avait promis de garder le secret. ${c} a préféré s’en assurer.`,
]
export function recitMaison(e: Enquete, h: Alea, aveu = h.choix(AVEUX)): Recit {
  const [titre, accroche] = h.choix(PAR_THEME[e.plan.theme].histoires)
  const c = coupable(e)
  return { titre, accroche, metiers: e.gens.map((g) => PAR_NOM[g].metier), aveu: aveu(e.gens[c], e.gens[e.victime], piece(e.plan, e.plan.zones[e.solution[c]]).dans) }
}

/* ---------- Par une IA ---------- */
export const CONSIGNE = `Tu écris l'habillage d'un petit jeu d'enquête en français, dans le ton d'un roman policier léger et malicieux, façon soirée entre amis. Jamais de description sanglante, rien de sexuel, aucune personne réelle ni marque.
Réponds uniquement par un objet JSON, sans texte autour :
{"titre": "2 à 5 mots", "accroche": "une phrase d'ambiance, 110 caractères au plus, qui ne nomme personne et ne révèle rien", "metiers": {"Prénom": "métier ou rôle dans ce lieu, 1 à 3 mots, en minuscules, accordé au genre"}, "aveu": "1 ou 2 phrases, 240 caractères au plus : le coupable avoue, avec un mobile drôle ou inattendu"}
Les métiers ne doivent pas trahir le coupable. N'invente ni indice, ni emplacement.`
export function demande(e: Enquete): string {
  const c = coupable(e)
  return JSON.stringify({
    lieu: PAR_THEME[e.plan.theme].nom, pieces: e.plan.pieces.map((_, z) => piece(e.plan, z).nom),
    personnages: e.gens.map((g) => ({ prenom: g, genre: PAR_NOM[g].g === 'f' ? 'femme' : 'homme' })),
    victime: e.gens[e.victime], coupable: e.gens[c], piece_du_crime: piece(e.plan, e.plan.zones[e.solution[c]]).nom,
  })
}
const net = (x: unknown, max: number): string | null => {
  if (typeof x !== 'string') return null
  const t = x.replace(/[*_`#<>]/g, '').replace(/\s+/g, ' ').trim()
  return t.length >= 3 && t.length <= max ? t : null
}
/** Lit la réponse de l'IA. Ce qui est absent, trop long ou qui vend la mèche est remplacé par le texte de secours ; null si rien n'est bon. */
export function lireReponse(texte: string, e: Enquete, secours: Recit): Recit | null {
  let j: Record<string, unknown>
  try { j = JSON.parse(texte.slice(texte.indexOf('{'), texte.lastIndexOf('}') + 1)) as Record<string, unknown> } catch { return null }
  if (!j || typeof j !== 'object') return null
  const nomme = (t: string | null) => (t && e.gens.some((g) => new RegExp(`(^|[^\\p{L}])${g}([^\\p{L}]|$)`, 'u').test(t)) ? null : t)
  const titre = nomme(net(j.titre, 48)), accroche = nomme(net(j.accroche, 170)), aveu = net(j.aveu, 380)
  if (!titre || !accroche || !aveu || !aveu.includes(e.gens[coupable(e)])) return null
  const m = (j.metiers && typeof j.metiers === 'object' ? j.metiers : {}) as Record<string, unknown>
  const louche = /coupable|meurtri|assassin|tueu|victime|suspect/i
  return { titre, accroche, aveu, ia: true, metiers: e.gens.map((g, i) => { const t = net(m[g], 32); return t && !louche.test(t) ? t : secours.metiers[i] }) }
}
