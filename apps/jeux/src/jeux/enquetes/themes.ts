import type { Meuble } from './plan'

/** Les lieux. Chaque pièce : son nom, « dans la cuisine », son sol, et les meubles qu'on y trouve (répétés = plus fréquents). */
export type Sol = 'parquet' | 'carrelage' | 'pierre' | 'herbe' | 'sable' | 'neige' | 'moquette' | 'pave' | 'planches'
export type Piece = { nom: string; dans: string; sol: Sol; meubles: Meuble[] }
export type Theme = { id: string; nom: string; emoji: string; pieces: Piece[]; /** Titre et accroche de secours, quand aucune IA n'écrit l'histoire. */ histoires: [string, string][] }

const M: Record<string, Meuble> = { t: 'table', k: 'comptoir', p: 'plante', e: 'etagere', o: 'tonneau', c: 'caisse', r: 'rocher', a: 'arbre', b: 'bassin', f: 'cheminee', s: 'statue', n: 'piano', g: 'fourneau', h: 'chaise', u: 'fauteuil', l: 'lit', i: 'tapis', q: 'banc', w: 'flaque' }
const S: Record<string, Sol> = { p: 'parquet', c: 'carrelage', i: 'pierre', h: 'herbe', s: 'sable', n: 'neige', m: 'moquette', v: 'pave', l: 'planches' }
const z = (nom: string, dans: string, sol: string, meubles: string): Piece => ({ nom, dans, sol: S[sol], meubles: [...meubles].map((x) => M[x]) })

export const THEMES: Theme[] = [
  { id: 'jardin', nom: 'La maison du jardinier', emoji: '🌻', pieces: [
    z('Potager', 'dans le potager', 'h', 'pcow'), z('Cabane', 'dans la cabane', 'l', 'ehtc'), z('Cuisine', 'dans la cuisine', 'c', 'tthhgp'), z('Chambre', 'dans la chambre', 'p', 'llieu'), z('Salon', 'dans le salon', 'p', 'uufitp'), z('Verger', 'dans le verger', 'h', 'aaqw'), z('Serre', 'dans la serre', 'v', 'pppht'), z('Cave', 'dans la cave', 'i', 'ooew'),
  ], histoires: [['Un râteau de trop', 'Les tomates étaient mûres. La vengeance aussi.'], ['La dernière courgette', 'Au concours du plus gros légume, quelqu’un a vu trop grand.']] },
  { id: 'phare', nom: 'Le phare', emoji: '🗼', pieces: [
    z('Lanterne', 'dans la lanterne', 'l', 'chei'), z('Cuisine', 'dans la cuisine', 'c', 'tthhg'), z('Dortoir', 'dans le dortoir', 'p', 'lllci'), z('Bureau', 'dans le bureau', 'p', 'ethui'), z('Plage', 'sur la plage', 's', 'rrwq'), z('Ponton', 'sur le ponton', 'l', 'ccowq'), z('Réserve', 'dans la réserve', 'i', 'oocce'), z('Falaise', 'sur la falaise', 'h', 'rrqa'),
  ], histoires: [['Extinction des feux', 'La lampe s’est éteinte onze secondes. C’était assez.'], ['Marée basse', 'La mer a tout effacé, sauf un détail.']] },
  { id: 'train', nom: 'Le train de nuit', emoji: '🚂', pieces: [
    z('Wagon-lit A', 'dans le wagon-lit A', 'm', 'lllci'), z('Wagon-lit B', 'dans le wagon-lit B', 'm', 'lllcu'), z('Restaurant', 'au restaurant', 'm', 'tthhhk'), z('Bar', 'au bar', 'p', 'kuunp'), z('Locomotive', 'dans la locomotive', 'i', 'gcco'), z('Bagages', 'aux bagages', 'l', 'cccew'), z('Quai', 'sur le quai', 'v', 'qqpwc'), z('Salon', 'dans le salon', 'm', 'uuitp'),
  ], histoires: [['Terminus anticipé', 'Prochain arrêt : la vérité.'], ['Billet sans retour', 'Le contrôleur a compté les passagers. Il en manque un.']] },
  { id: 'fournil', nom: 'La boulangerie', emoji: '🥐', pieces: [
    z('Fournil', 'dans le fournil', 'c', 'ggtco'), z('Boutique', 'dans la boutique', 'c', 'kkep'), z('Salon de thé', 'au salon de thé', 'p', 'tthhhu'), z('Réserve', 'dans la réserve', 'i', 'ccoe'), z('Cour', 'dans la cour', 'v', 'qpwo'), z('Logement', 'dans le logement', 'p', 'lituh'), z('Bureau', 'dans le bureau', 'p', 'etui'), z('Rue', 'dans la rue', 'v', 'qwap'),
  ], histoires: [['Pétrin fatal', 'La recette était secrète. Le mobile, un peu moins.'], ['Quatre heures du matin', 'À cette heure-là, seuls les croissants auraient dû dorer.']] },
  { id: 'chalet', nom: 'Le chalet', emoji: '🏔️', pieces: [
    z('Séjour', 'dans le séjour', 'l', 'fuuiit'), z('Cuisine', 'dans la cuisine', 'c', 'gtthh'), z('Mezzanine', 'sur la mezzanine', 'l', 'llieu'), z('Chambre', 'dans la chambre', 'l', 'lliu'), z('Sauna', 'dans le sauna', 'p', 'qqwo'), z('Terrasse', 'sur la terrasse', 'n', 'hhtp'), z('Local à skis', 'dans le local à skis', 'i', 'ecqw'), z('Forêt', 'dans la forêt', 'n', 'aaar'),
  ], histoires: [['Fondue au noir', 'Celui qui perd son pain a un gage. Celui-ci était sévère.'], ['Hors-piste', 'La neige est tombée toute la nuit. Personne n’a pu sortir.']] },
  { id: 'theatre', nom: 'Le théâtre', emoji: '🎭', pieces: [
    z('Scène', 'sur la scène', 'l', 'tuisn'), z('Parterre', 'au parterre', 'm', 'hhhh'), z('Loge A', 'dans la loge A', 'm', 'uieh'), z('Loge B', 'dans la loge B', 'm', 'uiph'), z('Coulisses', 'dans les coulisses', 'l', 'ccesw'), z('Foyer', 'au foyer', 'p', 'kuups'), z('Atelier', 'dans l’atelier', 'i', 'ttceh'), z('Balcon', 'au balcon', 'm', 'uuup'),
  ], histoires: [['Rideau !', 'Le public a applaudi. Il croyait que c’était dans la pièce.'], ['Trois coups', 'Deux pour le spectacle. Le troisième n’était pas prévu.']] },
  { id: 'peniche', nom: 'La péniche', emoji: '⛴️', pieces: [
    z('Timonerie', 'dans la timonerie', 'l', 'huet'), z('Pont avant', 'sur le pont avant', 'l', 'copwq'), z('Pont arrière', 'sur le pont arrière', 'l', 'ooqwp'), z('Cabine A', 'dans la cabine A', 'p', 'llie'), z('Cabine B', 'dans la cabine B', 'p', 'lliu'), z('Carré', 'dans le carré', 'p', 'tthhhp'), z('Cale', 'dans la cale', 'i', 'coocw'), z('Quai', 'sur le quai', 'v', 'aqqw'),
  ], histoires: [['Au fil de l’eau', 'Le canal est calme. Trop calme.'], ['L’écluse de minuit', 'Dix minutes pour passer l’écluse. Une seule a suffi.']] },
  { id: 'musee', nom: 'Le musée', emoji: '🏛️', pieces: [
    z('Salle antique', 'dans la salle antique', 'i', 'sssq'), z('Galerie', 'dans la galerie', 'p', 'qqsp'), z('Salon rouge', 'dans le salon rouge', 'm', 'uuins'), z('Réserves', 'dans les réserves', 'i', 'cccse'), z('Bibliothèque', 'à la bibliothèque', 'p', 'eetthh'), z('Accueil', 'à l’accueil', 'c', 'kkpq'), z('Café', 'au café', 'c', 'tthhhp'), z('Patio', 'dans le patio', 'h', 'bpqs'),
  ], histoires: [['Nature morte', 'Le tableau n’avait pas bougé. Le conservateur non plus.'], ['La nuit au musée', 'Toutes les statues ont un alibi.']] },
  { id: 'camping', nom: 'Le camping', emoji: '⛺', pieces: [
    z('Tente rouge', 'dans la tente rouge', 'm', 'llic'), z('Tente bleue', 'dans la tente bleue', 'm', 'llih'), z('Plage du lac', 'sur la plage du lac', 's', 'rwqr'), z('Buvette', 'à la buvette', 'l', 'kkhht'), z('Sous-bois', 'dans le sous-bois', 'h', 'aaar'), z('Sanitaires', 'aux sanitaires', 'c', 'wwqe'), z('Aire de jeux', 'à l’aire de jeux', 's', 'qqac'), z('Barbecue', 'au barbecue', 'h', 'tthhg'),
  ], histoires: [['Sardine manquante', 'Une tente s’est effondrée. Ce n’était pas le vent.'], ['Feu de camp', 'L’histoire qui fait peur est devenue vraie avant la fin.']] },
  { id: 'domaine', nom: 'Le domaine viticole', emoji: '🍇', pieces: [
    z('Chai', 'dans le chai', 'i', 'ooooe'), z('Vignes', 'dans les vignes', 'h', 'ppwar'), z('Dégustation', 'à la dégustation', 'p', 'kkhho'), z('Salle à manger', 'dans la salle à manger', 'p', 'tthhhf'), z('Suite', 'dans la suite', 'm', 'lliu'), z('Bureau', 'dans le bureau', 'p', 'euti'), z('Cour', 'dans la cour', 'v', 'bqap'), z('Pressoir', 'dans le pressoir', 'i', 'cocw'),
  ], histoires: [['Lie-de-vin', 'Grand cru, petit meurtre.'], ['Vendanges tardives', 'Le raisin était prêt. La victime, pas du tout.']] },
  { id: 'hotel', nom: 'L’hôtel des Embruns', emoji: '🛎️', pieces: [
    z('Réception', 'à la réception', 'c', 'kkpu'), z('Chambre 7', 'dans la chambre 7', 'm', 'llui'), z('Chambre 8', 'dans la chambre 8', 'm', 'llhi'), z('Restaurant', 'au restaurant', 'p', 'tthhhp'), z('Piscine', 'à la piscine', 'c', 'bbwq'), z('Buanderie', 'à la buanderie', 'c', 'ecwc'), z('Salon de lecture', 'au salon de lecture', 'p', 'eufin'), z('Jardin', 'dans le jardin', 'h', 'aqpb'),
  ], histoires: [['Ne pas déranger', 'La pancarte était sur la porte. Quelqu’un ne sait pas lire.'], ['Petit déjeuner inclus', 'Le café était servi à sept heures. Le poison aussi.']] },
  { id: 'observatoire', nom: 'L’observatoire', emoji: '🔭', pieces: [
    z('Coupole', 'dans la coupole', 'l', 'chti'), z('Laboratoire', 'au laboratoire', 'c', 'tthhe'), z('Archives', 'aux archives', 'p', 'eeech'), z('Salle de repos', 'en salle de repos', 'm', 'lluu'), z('Cantine', 'à la cantine', 'c', 'tthhg'), z('Terrasse', 'sur la terrasse', 'v', 'qqpw'), z('Planétarium', 'au planétarium', 'm', 'uuuu'), z('Lande', 'sur la lande', 'h', 'rraq'),
  ], histoires: [['Étoile filante', 'Fais un vœu. Quelqu’un a fait le sien.'], ['Angle mort', 'Dix télescopes, et personne n’a rien vu.']] },
  { id: 'manoir', nom: 'Le manoir', emoji: '🏚️', pieces: [
    z('Bibliothèque', 'à la bibliothèque', 'p', 'eeuuf'), z('Salon de musique', 'au salon de musique', 'p', 'nuuih'), z('Salle à manger', 'dans la salle à manger', 'p', 'tthhhf'), z('Cuisine', 'dans la cuisine', 'c', 'ggthh'), z('Chambre bleue', 'dans la chambre bleue', 'm', 'llie'), z('Chambre verte', 'dans la chambre verte', 'm', 'lliu'), z('Crypte', 'dans la crypte', 'i', 'sscw'), z('Parc', 'dans le parc', 'h', 'aabsq'), z('Hall', 'dans le hall', 'c', 'siip'),
  ], histoires: [['L’héritage', 'Le testament avait été relu à voix haute. Erreur.'], ['Minuit moins une', 'L’horloge du hall retarde. C’est important.']] },
  { id: 'marche', nom: 'Le marché de Noël', emoji: '🎄', pieces: [
    z('Vin chaud', 'au vin chaud', 'n', 'kkoo'), z('Crèche', 'à la crèche', 'l', 'ssqc'), z('Patinoire', 'sur la patinoire', 'n', 'wwqq'), z('Artisans', 'chez les artisans', 'l', 'ttceh'), z('Manège', 'au manège', 'v', 'hhhs'), z('Sapins', 'dans les sapins', 'n', 'aaaq'), z('Fontaine', 'à la fontaine', 'v', 'bbqw'), z('Chalet du Père Noël', 'au chalet du Père Noël', 'l', 'uicif'),
  ], histoires: [['Vilain sur la liste', 'Quelqu’un n’aura rien dans ses souliers cette année.'], ['Douce nuit', 'La chorale chantait fort. Très fort.']] },
  { id: 'plateau', nom: 'Le studio de télévision', emoji: '🎬', pieces: [
    z('Plateau', 'sur le plateau', 'm', 'kuuip'), z('Gradins', 'dans les gradins', 'l', 'qqqq'), z('Régie', 'en régie', 'm', 'tthhe'), z('Maquillage', 'au maquillage', 'c', 'uuhe'), z('Loge', 'dans la loge', 'm', 'uilp'), z('Décors', 'aux décors', 'i', 'sccan'), z('Cafétéria', 'à la cafétéria', 'c', 'tthhk'), z('Parking', 'sur le parking', 'v', 'wwpc'),
  ], histoires: [['Coupez !', 'Et cette fois, le mot a été pris au pied de la lettre.'], ['En direct', 'Trois millions de témoins, tous devant la publicité.']] },
]
export const PAR_THEME: Record<string, Theme> = Object.fromEntries(THEMES.map((t) => [t.id, t]))
