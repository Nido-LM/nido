import type { Look } from './heros'
import { MONSTRE } from './monstres'
import { OBJET, type MetierId } from './objets'
import { SUITES } from './recits'

export type But =
  | { t: 'parler'; a: string }
  | { t: 'tuer'; m: string; n: number }
  /** Objets à rapporter : ils sont pris à la fin de l'étape, chez `a`. */
  | { t: 'donner'; o: string; n: number; a: string }
  | { t: 'voir'; carte: string; nom?: string }
  | { t: 'fabriquer'; o?: string; n: number }
  | { t: 'recolter'; o: string; n: number }
  | { t: 'porter'; n: number }
export type Quete = {
  id: string; nom: string; de: string; niveau: number; principale?: boolean; apres?: string[]
  /** Ce que dit la personne en proposant la quête, pendant, et à la fin. */
  debut: string; pendant: string; fin: string
  buts: But[]; rend: string
  /** L'histoire dont elle est un chapitre (voir SERIES). */
  serie: string
  /** Ce qu'on confie au joueur quand il accepte. */
  donne?: [string, number][]
  gain: { xp: number; lunes: number; objets?: [string, number][] }
}
export type Habitant = { id: string; nom: string; role: string; salut: string[]; look: Look & { c1: string; c2: string; coiffeC?: string; chapeau?: string }; boutique?: string[]; metier?: MetierId; soigne?: boolean; entraine?: boolean }

const H = (id: string, nom: string, role: string, salut: string[], look: Habitant['look'], plus: Partial<Habitant> = {}): Habitant => ({ id, nom, role, salut, look, ...plus })
export const HABITANTS: Record<string, Habitant> = Object.fromEntries([
  H('loupiote', 'Mamie Loupiote', 'Gardienne du phare', ['Le phare a connu mieux. Moi aussi. On fait une bonne équipe.', 'La nuit tombe toujours du même côté : dessus.'], { corps: 1, peau: 1, coiffe: 3, cheveux: 5, tenue: 0, c1: '#7a4a8c', c2: '#f7c544' }, { soigne: true }),
  H('zelie', 'Zélie', 'Colporteuse', ['Tout doit partir ! Enfin, sauf l’étal, il est loué.', 'Un prix d’ami ? Volontiers, dès qu’on sera amis.'], { corps: 1, peau: 3, coiffe: 2, cheveux: 1, tenue: 0, c1: '#d9574a', c2: '#f3e2b0' }, { boutique: ['pain', 'tisane', 'friture', 'galette', 'elixir', 'chapeau_grelot', 'cape_grelot', 'maillet', 'arc_noisetier', 'baton_saule', 'cloche_fele', 'masse_cuivre', 'arc_cuivre', 'baton_perle', 'cloche_cuivre'] }),
  H('pistache', 'Pistache', 'Gamin du village', ['T’as vu un Toupin ? Moi j’en ai vu douze. Ou un douze fois.', 'Quand je serai grand, je serai grand.'], { corps: 0, peau: 2, coiffe: 1, cheveux: 2, tenue: 0, c1: '#6f9a3c', c2: '#f7c544' }),
  H('tilleul', 'Tilleul', 'Maître d’armes à la retraite', ['On ne frappe pas plus fort, on frappe de mieux placé.', 'Regarde tes PM avant tes pieds.'], { corps: 0, peau: 0, coiffe: 0, cheveux: 5, tenue: 0, c1: '#3f6a8a', c2: '#d9b98a' }),
  H('mannequin', 'L’Épouvantail', 'Mannequin d’entraînement', ['… (Il a l’air prêt. Il a toujours l’air prêt.)', '… (Quelqu’un a dessiné une cible sur son ventre. Pistache, sûrement.)'], { corps: 0, peau: 0, coiffe: 0, cheveux: 0, tenue: 0, c1: '#5a3a2e', c2: '#d98a4a' }, { entraine: true }),
  H('basile', 'Basile', 'Forgeron', ['Si ça sonne, c’est cuit.', 'Le cuivre, c’est comme les gens : ça se travaille chaud.'], { corps: 0, peau: 3, coiffe: 0, cheveux: 0, tenue: 0, c1: '#5a3a2e', c2: '#d98a4a' }, { metier: 'mineur' }),
  H('perrine', 'Perrine', 'Couturière', ['Bouge pas. Voilà. Tu bougeais.', 'La peluche de Toupin, c’est chaud et ça ricane quand on la plie.'], { corps: 1, peau: 0, coiffe: 4, cheveux: 3, tenue: 0, c1: '#c06a9a', c2: '#fff3cf' }, { metier: 'tailleur' }),
  H('gaspard', 'Gaspard', 'Meunier', ['Le vent est à l’heure aujourd’hui. Ça change.', 'Le blé d’abord, le reste est du pain.'], { corps: 0, peau: 1, coiffe: 0, cheveux: 4, tenue: 0, c1: '#efe6cf', c2: '#a87646', chapeau: 'chapeau_epi' }, { metier: 'paysan' }),
  H('nenesse', 'Nénesse', 'Pêcheur optimiste', ['Ça mord. Pas le poisson, les Gobulles.', 'Chut. Là, j’ai une touche. Depuis mardi.'], { corps: 0, peau: 2, coiffe: 2, cheveux: 0, tenue: 0, c1: '#4f86a8', c2: '#f7c544' }, { metier: 'pecheur' }),
  H('odette', 'Odette', 'Herboriste', ['Celle-ci soigne. Celle-là aussi, mais elle râle.', 'Respire. Non, pas la Pollinette, malheureux.'], { corps: 1, peau: 4, coiffe: 5, cheveux: 0, tenue: 0, c1: '#5c8f5a', c2: '#e8c0d8' }, { metier: 'herboriste' }),
  H('firmin', 'Firmin', 'Bûcheron', ['Un pin, ça se demande poliment.', 'J’ai une dent contre les Souchards. C’est réciproque, ils ont une hache.'], { corps: 0, peau: 1, coiffe: 4, cheveux: 2, tenue: 0, c1: '#b5432f', c2: '#3b2a26' }, { metier: 'bucheron' }),
  H('bertille', 'Bertille', 'Exploratrice coincée', ['La grille du Terrier est fermée. J’ai essayé poliment, puis pas du tout poliment.', 'Il ronfle, là-dessous. Tu l’entends ?'], { corps: 1, peau: 2, coiffe: 1, cheveux: 4, tenue: 0, c1: '#c9853f', c2: '#3f5a4a' }, { boutique: ['galette', 'elixir', 'carpe_roti'], soigne: true }),
  H('rosalie', 'Capitaine Rosalie', 'Capitaine sans vent', ['Le bateau est prêt. La mer aussi. C’est l’horizon qui n’est pas fini.', 'Reviens quand la lune sera en un seul morceau.'], { corps: 1, peau: 3, coiffe: 0, cheveux: 1, tenue: 0, c1: '#2f4672', c2: '#f2a52c' }),
].map((h) => [h.id, h]))

export const QUETES: Quete[] = [
  {
    id: 'm1', serie: 'lune', nom: 'Une lanterne sans lumière', de: 'loupiote', niveau: 1, principale: true, rend: 'tilleul',
    debut: 'Il me faut un Veilleur pour rallumer le phare, et je n’ai plus que toi. Va voir Tilleul, au Pré aux Grelots, à l’ouest. Il refusera de t’apprendre à te battre. Insiste.',
    pendant: 'Le pré est juste à l’ouest de la place. Suis le chemin.', fin: 'Montre tes mains. Tu trembles. Tant mieux : ceux qui ne tremblaient pas ne sont pas revenus. On commence tout de suite.',
    buts: [{ t: 'parler', a: 'tilleul' }], gain: { xp: 15, lunes: 5 },
  },
  {
    id: 'm2', serie: 'lune', nom: 'Première leçon', de: 'tilleul', niveau: 1, principale: true, apres: ['m1'], rend: 'tilleul',
    debut: 'Un combat, c’est simple. Les PM servent à marcher, les PA à lancer tes sorts, et tout revient au tour suivant. Touche un groupe de Toupins dans le pré et montre-moi. Prends-en un petit.',
    pendant: 'Deux Toupins, ce n’est pas la mer à boire. Ils tournent, attends qu’ils aient le vertige.', fin: 'Pas mal. Tu as fermé les yeux à la fin, mais pas mal.',
    buts: [{ t: 'tuer', m: 'toupin', n: 2 }], gain: { xp: 30, lunes: 10, objets: [['pain', 3]] },
  },
  {
    id: 'm3', serie: 'lune', nom: 'S’habiller, c’est survivre', de: 'tilleul', niveau: 2, principale: true, apres: ['m2'], rend: 'tilleul',
    debut: 'Tu te bats en chemise ? Les Toupins perdent de la peluche. Porte-la à Perrine, rue des Ateliers, à l’est de la place : sa table à couture est à tout le monde. Fabrique-toi quelque chose et mets-le.',
    pendant: 'Cinq touffes de peluche et deux grelots font un bonnet très convenable.', fin: 'Voilà quelqu’un de présentable. Et de plus solide.',
    buts: [{ t: 'fabriquer', n: 1 }, { t: 'porter', n: 2 }], gain: { xp: 50, lunes: 15, objets: [['anneau_grelot', 1]] },
  },
  {
    id: 'm4', serie: 'lune', nom: 'Ça sent le roussi aux champs', de: 'tilleul', niveau: 3, principale: true, apres: ['m3'], rend: 'gaspard',
    debut: 'Gaspard, le meunier, a vu tomber un éclat de lune dans ses blés, au sud de la place. Depuis, ses hérissons se prennent pour des gerbes. Va l’aider.',
    pendant: 'Les Gerbeux n’aiment pas le feu. Et ils se hérissent : tape quand ça redescend.', fin: 'Mes champs respirent. Tiens, regarde ce que l’un d’eux avait dans les piquants : une lentille de verre !',
    buts: [{ t: 'parler', a: 'gaspard' }, { t: 'tuer', m: 'epilou', n: 4 }], gain: { xp: 110, lunes: 25, objets: [['lentille', 1], ['pain', 3]] },
  },
  {
    id: 'm5', serie: 'lune', nom: 'La lentille de la lanterne', de: 'gaspard', niveau: 4, principale: true, apres: ['m4'], rend: 'loupiote',
    debut: 'Une lentille pareille, ça vient du phare, pas de mon moulin. Rapporte-la à Loupiote avant que je m’en serve pour lire.',
    pendant: 'Le phare est au milieu du village. Tu ne peux pas le rater, il est grand.', fin: 'Ma lentille ! Il y a un œil derrière, maintenant. Il manque encore le feu.',
    buts: [{ t: 'donner', o: 'lentille', n: 1, a: 'loupiote' }], gain: { xp: 60, lunes: 20, objets: [['chapeau_epi', 1]] },
  },
  {
    id: 'm6', serie: 'lune', nom: 'De la lumière en bocal', de: 'loupiote', niveau: 5, principale: true, apres: ['m5'], rend: 'loupiote',
    debut: 'Pour l’allumage, rien ne vaut les ailes de Lumiole. Il y en a au Sentier des Pins, au nord, et au Verger. Rapporte-m’en quatre. Sans les fâcher. Enfin, essaie.',
    pendant: 'Les Lumioles tirent de loin. Rapproche-toi, ou cache-toi derrière un arbre.', fin: 'Elles chauffent encore. Une étincelle, et… presque. Il manque l’essentiel : de l’ambre de lune.',
    buts: [{ t: 'donner', o: 'aile', n: 4, a: 'loupiote' }], gain: { xp: 230, lunes: 35, objets: [['tisane', 5]] },
  },
  {
    id: 'm7', serie: 'lune', nom: 'Ambre de lune', de: 'loupiote', niveau: 7, principale: true, apres: ['m6'], rend: 'basile',
    debut: 'Au nord-est, la Carrière en est pleine depuis la chute. Trois morceaux suffiront. Porte-les à Basile : il saura les tailler.',
    pendant: 'On le creuse, ou on le reprend aux Cailloutins qui se sont assis dessus.', fin: 'Joli grain. Mais regarde ces marques : des dents ! Quelque chose, là-haut, mange la lune.',
    buts: [{ t: 'voir', carte: 'carriere' }, { t: 'donner', o: 'ambre_brut', n: 3, a: 'basile' }], gain: { xp: 420, lunes: 50, objets: [['ceinture_mousse', 1]] },
  },
  {
    id: 'm8', serie: 'lune', nom: 'Des traces de dents', de: 'basile', niveau: 8, principale: true, apres: ['m7'], rend: 'bertille',
    debut: 'Va jusqu’aux Éboulis, tout au bout, à l’est de la Carrière. Une exploratrice y est partie et n’en revient pas. Et méfie-toi des Taupinots : ils travaillent pour quelqu’un.',
    pendant: 'Bertille doit être près de la grande gueule de pierre.', fin: 'Du secours ! Enfin, un secours. Ils sont des dizaines à creuser là-dessous. Leur chef avale la lune morceau par morceau.',
    buts: [{ t: 'parler', a: 'bertille' }, { t: 'tuer', m: 'taupinot', n: 4 }], gain: { xp: 600, lunes: 70, objets: [['cle_terrier', 1], ['bottes_mousse', 1]] },
  },
  {
    id: 'm9', serie: 'lune', nom: 'Le Terrier royal', de: 'bertille', niveau: 9, principale: true, apres: ['m8'], rend: 'bertille',
    debut: 'J’ai chipé une clé à un Taupinot distrait. Quatre salles, et le gros au fond. N’y va pas affamé, et prends de quoi manger. Si la clé casse, Basile a le moule : trois griffes et du cuivre.',
    pendant: 'L’Avale-Lune attire tout ce qui est en face de lui. Ne reste jamais dans sa ligne.', fin: 'On ne l’entend plus ronfler. Tu l’as fait ! Et ça, c’est son morceau préféré ? Rapporte-le vite au phare.',
    buts: [{ t: 'tuer', m: 'avalelune', n: 1 }], gain: { xp: 900, lunes: 120, objets: [['carpe_roti', 3]] },
  },
  {
    id: 'm10', serie: 'lune', nom: 'Que la lumière revienne', de: 'bertille', niveau: 10, principale: true, apres: ['m9'], rend: 'loupiote',
    debut: 'File voir Loupiote avec le Cœur de lune. Je te suis. De loin. Je connais la fin, je veux voir ta tête.',
    pendant: 'Le Cœur de lune doit retourner au phare.', fin: 'Regarde ! Le phare voit de nouveau la mer. Le Val-Berceau a son Veilleur, et la lune a retrouvé un morceau. Les autres sont tombés plus loin, au-delà de l’eau. Rosalie saura, quand le vent tournera.',
    buts: [{ t: 'donner', o: 'coeur_ambre', n: 1, a: 'loupiote' }], gain: { xp: 800, lunes: 200, objets: [['cape_ambre', 1]] },
  },
  // Quêtes secondaires.
  {
    id: 's1', serie: 'treize', nom: 'La collection de Pistache', de: 'pistache', niveau: 1, rend: 'pistache',
    debut: 'Je collectionne les grelots. J’en ai un. Avec six de plus, j’en aurai… plus !', pendant: 'Les Toupins les perdent en tournant.', fin: 'Sept ! Je les ai comptés deux fois et ça a fait sept une fois.',
    buts: [{ t: 'donner', o: 'grelot', n: 6, a: 'pistache' }], gain: { xp: 45, lunes: 25 },
  },
  {
    id: 's2', serie: 'moulin', nom: 'Le pain de Gaspard', de: 'gaspard', niveau: 2, rend: 'gaspard',
    debut: 'Fauche-moi six gerbes de blé, puis cuis un pain au fournil de la rue des Ateliers. Tu verras, on ne regarde plus une tartine pareil.', pendant: 'Touche un épi mûr pour le faucher.', fin: 'Croustillant dehors, vivant dedans. Tu as le geste.',
    buts: [{ t: 'recolter', o: 'ble', n: 6 }, { t: 'fabriquer', o: 'pain', n: 1 }], gain: { xp: 70, lunes: 15, objets: [['pain', 5]] },
  },
  {
    id: 's3', serie: 'mare', nom: 'Ça mord', de: 'nenesse', niveau: 4, rend: 'nenesse',
    debut: 'Les Gobulles me crèvent le bouchon toutes les deux minutes. Calme-m’en cinq, et je t’apprends un coin.', pendant: 'Elles repoussent. Garde un arbre dans ton dos, ou évite, justement.', fin: 'Écoute. Rien. Le plus beau bruit du monde.',
    buts: [{ t: 'tuer', m: 'gobulle', n: 5 }, { t: 'recolter', o: 'ablette', n: 3 }], gain: { xp: 170, lunes: 40, objets: [['bottes_epi', 1]] },
  },
  {
    id: 's4', serie: 'remedes', nom: 'Tisane pour tout le monde', de: 'odette', niveau: 3, rend: 'odette',
    debut: 'Il me faut trois tisanes de menthe pour la veillée. La menthe grelotte pousse au Pré, à la Mare et ici même.', pendant: 'L’alambic est rue des Ateliers.', fin: 'Parfaites. Un peu fortes. Tu as goûté ? Assieds-toi.',
    buts: [{ t: 'donner', o: 'tisane', n: 3, a: 'odette' }], gain: { xp: 100, lunes: 30, objets: [['anneau_epi', 1]] },
  },
  {
    id: 's5', serie: 'racines', nom: 'Trois cents ans de rancune', de: 'firmin', niveau: 6, rend: 'firmin',
    debut: 'Cinq Souchards se sont installés sur ma coupe. Ils disent qu’ils étaient là avant. C’est vrai, mais quand même.', pendant: 'Lents, mais ils cognent. Reste à trois cases.', fin: 'Bon. Je leur planterai quelque chose. En excuse.',
    buts: [{ t: 'tuer', m: 'souchard', n: 5 }], gain: { xp: 380, lunes: 55, objets: [['cape_mousse', 1]] },
  },
  {
    id: 's6', serie: 'vent', nom: 'Du vent dans les voiles', de: 'rosalie', niveau: 8, rend: 'rosalie',
    debut: 'Il me faut huit plumes de Ventrillon pour recoudre ma voile. Ils nichent aux Falaises, au nord d’ici.', pendant: 'Ne te mets pas dos au vide avec eux.', fin: 'Avec ça, elle volerait presque. Quand la lune sera prête, tu auras ta place à bord.',
    buts: [{ t: 'donner', o: 'plume', n: 8, a: 'rosalie' }], gain: { xp: 520, lunes: 80, objets: [['amulette_mousse', 1]] },
  },
  // Les suites, série par série.
  ...SUITES,
]
export const QUETE = Object.fromEntries(QUETES.map((q) => [q.id, q])) as Record<string, Quete>

export const dispo = (h: { niveau: number; finies: string[]; quetes: Record<string, number[]> }, q: Quete) =>
  !h.finies.includes(q.id) && !h.quetes[q.id] && h.niveau >= q.niveau - (q.principale ? 2 : 0) && (q.apres ?? []).every((x) => h.finies.includes(x))
export const cible = (b: But) => ('n' in b ? b.n : 1)
export function texteBut(b: But): string {
  switch (b.t) {
    case 'parler': return `Parler à ${HABITANTS[b.a].nom}`
    case 'tuer': return `Vaincre : ${MONSTRE[b.m].nom}`
    case 'donner': return `Rapporter à ${HABITANTS[b.a].nom} : ${OBJET[b.o].nom}`
    case 'voir': return `Trouver ${b.nom ?? 'la Carrière d’ambre'}`
    case 'fabriquer': return b.o ? `Fabriquer : ${OBJET[b.o].nom}` : 'Fabriquer un objet dans un atelier'
    case 'recolter': return `Récolter : ${OBJET[b.o].nom}`
    case 'porter': return 'Porter deux pièces d’équipement'
  }
}
