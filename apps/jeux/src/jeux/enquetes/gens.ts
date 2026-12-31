/** Les habitués de Huis clos : des personnages inventés, dessinés par `Portrait.tsx`. */
export type Genre = 'h' | 'f'
export type Coiffe = 'court' | 'chauve' | 'raie' | 'boucles' | 'carre' | 'long' | 'chignon' | 'tresses' | 'crete' | 'afro' | 'couettes'
export type Personne = {
  nom: string; g: Genre; metier: string
  peau: string; cheveux: string; coiffe: Coiffe; habit: string
  plus?: ('barbe' | 'moustache' | 'lunettes' | 'beret' | 'chapeau' | 'foulard' | 'boucles' | 'casquette' | 'noeud')[]
}
const P = ['#f7d7bf', '#eebc97', '#d69a6c', '#a86f45', '#7a4a2c']
const C = { noir: '#2b2430', brun: '#5a3826', chatain: '#8a5a34', roux: '#c2562a', blond: '#e3b75a', gris: '#a9a7b3', blanc: '#efeae2', prune: '#7b3f73' }
const p = (nom: string, g: Genre, metier: string, peau: number, cheveux: keyof typeof C, coiffe: Coiffe, habit: string, plus?: Personne['plus']): Personne => ({ nom, g, metier, peau: P[peau], cheveux: C[cheveux], coiffe, habit, plus })
export const GENS: Personne[] = [
  p('Achille', 'h', 'antiquaire', 1, 'gris', 'raie', '#5b6b4f', ['moustache', 'noeud']),
  p('Amina', 'f', 'architecte', 3, 'noir', 'chignon', '#d9713b', ['boucles']),
  p('Basile', 'h', 'boulanger', 0, 'chatain', 'court', '#ded6c8', ['barbe']),
  p('Béa', 'f', 'botaniste', 0, 'roux', 'boucles', '#3f7d58', ['lunettes']),
  p('Célestin', 'h', 'croupier', 4, 'noir', 'court', '#8c2f39', ['noeud']),
  p('Clara', 'f', 'chimiste', 1, 'brun', 'carre', '#e9eef4', ['lunettes']),
  p('Diego', 'h', 'danseur', 2, 'noir', 'raie', '#31304d', ['moustache']),
  p('Delphine', 'f', 'détective privée', 0, 'blond', 'carre', '#4a4458', ['chapeau']),
  p('Edgar', 'h', 'écrivain', 0, 'noir', 'raie', '#2f3e46', ['foulard', 'lunettes']),
  p('Esther', 'f', 'électricienne', 3, 'noir', 'afro', '#e0a526'),
  p('Félix', 'h', 'facteur', 1, 'blond', 'boucles', '#2d5d8a', ['casquette']),
  p('Flore', 'f', 'fleuriste', 0, 'chatain', 'tresses', '#d5698c'),
  p('Gaspard', 'h', 'garagiste', 2, 'brun', 'court', '#4b6584', ['barbe', 'casquette']),
  p('Greta', 'f', 'gardienne', 0, 'blanc', 'chignon', '#6b5876', ['lunettes']),
  p('Hector', 'h', 'horloger', 1, 'blanc', 'chauve', '#6d4c3d', ['moustache', 'lunettes']),
  p('Hanaé', 'f', 'hôtesse', 1, 'noir', 'long', '#c8553d', ['foulard']),
  p('Ismaël', 'h', 'ingénieur', 3, 'noir', 'boucles', '#5f7f95', ['lunettes']),
  p('Iris', 'f', 'illustratrice', 0, 'prune', 'carre', '#f0c05a', ['beret']),
  p('Jules', 'h', 'jardinier', 2, 'chatain', 'court', '#6a8d4e', ['chapeau']),
  p('Joséphine', 'f', 'juge', 4, 'gris', 'afro', '#3a3042', ['boucles']),
  p('Kenzo', 'h', 'cuisinier', 1, 'noir', 'crete', '#f1f1ee'),
  p('Karine', 'f', 'cascadeuse', 0, 'roux', 'long', '#33333d'),
  p('Lucien', 'h', 'libraire', 0, 'gris', 'chauve', '#8b6f47', ['barbe']),
  p('Louison', 'f', 'luthière', 1, 'chatain', 'couettes', '#4f8a8b'),
  p('Marcel', 'h', 'magicien', 0, 'noir', 'raie', '#4a2c6d', ['moustache', 'chapeau']),
  p('Mona', 'f', 'mécène', 2, 'noir', 'chignon', '#b33951', ['boucles', 'foulard']),
  p('Nino', 'h', 'navigateur', 2, 'brun', 'boucles', '#e7e4da', ['barbe']),
  p('Ninon', 'f', 'notaire', 0, 'blond', 'chignon', '#44546a', ['lunettes']),
  p('Octave', 'h', 'organiste', 4, 'gris', 'court', '#5c4742', ['lunettes', 'barbe']),
  p('Odile', 'f', 'opticienne', 0, 'gris', 'boucles', '#7fa99b', ['lunettes']),
  p('Prosper', 'h', 'pâtissier', 1, 'roux', 'chauve', '#f3dfe3', ['moustache']),
  p('Paloma', 'f', 'pilote', 2, 'brun', 'tresses', '#4d6a50', ['foulard']),
  p('Rachid', 'h', 'reporter', 2, 'noir', 'court', '#96703f', ['barbe', 'beret']),
  p('Rose', 'f', 'retraitée', 0, 'blanc', 'boucles', '#c98bb0', ['boucles']),
  p('Samuel', 'h', 'sculpteur', 4, 'noir', 'afro', '#a8623a'),
  p('Suzanne', 'f', 'secrétaire', 1, 'brun', 'long', '#7d9d9c', ['noeud']),
  p('Théo', 'h', 'comédien', 0, 'chatain', 'boucles', '#a93f55', ['foulard']),
  p('Thaïs', 'f', 'trapéziste', 3, 'noir', 'couettes', '#3c91a5'),
  p('Victor', 'h', 'vigneron', 1, 'gris', 'court', '#6f2c42', ['casquette', 'moustache']),
  p('Violette', 'f', 'voyante', 1, 'prune', 'long', '#5b3b8c', ['foulard', 'boucles']),
  p('Zacharie', 'h', 'zoologue', 0, 'blond', 'raie', '#a08a5b', ['chapeau', 'barbe']),
  p('Zélie', 'f', 'chanteuse', 4, 'noir', 'boucles', '#d43f63', ['boucles']),
]
export const PAR_NOM: Record<string, Personne> = Object.fromEntries(GENS.map((x) => [x.nom, x]))
export const lettre = (nom: string) => nom.normalize('NFD').charAt(0).toUpperCase()
