import type { Meuble } from './plan'

/** Les lieux. Chaque pièce : son nom, « dans la cuisine », son sol, et les meubles qu'on y trouve (répétés = plus fréquents). */
export type Sol = 'parquet' | 'carrelage' | 'pierre' | 'herbe' | 'sable' | 'neige' | 'moquette' | 'pave' | 'planches'
export type Piece = { nom: string; dans: string; sol: Sol; meubles: Meuble[] }
export type Theme = { id: string; nom: string; emoji: string; pieces: Piece[]; /** Titre et accroche de secours, quand aucune IA n'écrit l'histoire. */ histoires: [string, string][] }

const M: Record<string, Meuble> = { t: 'table', e: 'etagere', a: 'arbre', b: 'buisson', c: 'caisse', o: 'tonneau', r: 'rocher', u: 'fauteuil', i: 'tapis', l: 'lit' }
const S: Record<string, Sol> = { p: 'parquet', c: 'carrelage', i: 'pierre', h: 'herbe', s: 'sable', n: 'neige', m: 'moquette', v: 'pave', l: 'planches' }
const z = (nom: string, dans: string, sol: string, meubles: string): Piece => ({ nom, dans, sol: S[sol], meubles: [...meubles].map((x) => M[x]) })

export const THEMES: Theme[] = [
  { id: 'jardin', nom: 'La maison du jardinier', emoji: '🌻', pieces: [
    z('Potager', 'dans le potager', 'h', 'bbco'), z('Cabane', 'dans la cabane', 'l', 'ectu'), z('Cuisine', 'dans la cuisine', 'c', 'ttuu'), z('Chambre', 'dans la chambre', 'p', 'lieu'), z('Salon', 'dans le salon', 'p', 'uuitue'), z('Verger', 'dans le verger', 'h', 'aabr'), z('Serre', 'dans la serre', 'v', 'bbtc'), z('Cave', 'dans la cave', 'i', 'ooec'),
  ], histoires: [['Un râteau de trop', 'Les tomates étaient mûres. La vengeance aussi.'], ['La dernière courgette', 'Au concours du plus gros légume, quelqu’un a vu trop grand.']] },
  { id: 'phare', nom: 'Le phare', emoji: '🗼', pieces: [
    z('Lanterne', 'dans la lanterne', 'l', 'ceiu'), z('Cuisine', 'dans la cuisine', 'c', 'ttuue'), z('Dortoir', 'dans le dortoir', 'p', 'llci'), z('Bureau', 'dans le bureau', 'p', 'etuui'), z('Plage', 'sur la plage', 's', 'rrro'), z('Ponton', 'sur le ponton', 'l', 'ccoi'), z('Réserve', 'dans la réserve', 'i', 'occe'), z('Falaise', 'sur la falaise', 'h', 'rrab'),
  ], histoires: [['Extinction des feux', 'La lampe s’est éteinte onze secondes. C’était assez.'], ['Marée basse', 'La mer a tout effacé, sauf un détail.']] },
  { id: 'train', nom: 'Le train de nuit', emoji: '🚂', pieces: [
    z('Wagon-lit A', 'dans le wagon-lit A', 'm', 'llci'), z('Wagon-lit B', 'dans le wagon-lit B', 'm', 'llcu'), z('Restaurant', 'au restaurant', 'm', 'ttuuu'), z('Bar', 'au bar', 'p', 'tuuo'), z('Locomotive', 'dans la locomotive', 'i', 'ccou'), z('Bagages', 'aux bagages', 'l', 'ccceo'), z('Quai', 'sur le quai', 'v', 'cbco'), z('Salon', 'dans le salon', 'm', 'uuitue'),
  ], histoires: [['Terminus anticipé', 'Prochain arrêt : la vérité.'], ['Billet sans retour', 'Le contrôleur a compté les passagers. Il en manque un.']] },
  { id: 'fournil', nom: 'La boulangerie', emoji: '🥐', pieces: [
    z('Fournil', 'dans le fournil', 'c', 'ttcoe'), z('Boutique', 'dans la boutique', 'c', 'tteu'), z('Salon de thé', 'au salon de thé', 'p', 'ttuuu'), z('Réserve', 'dans la réserve', 'i', 'ccoe'), z('Cour', 'dans la cour', 'v', 'bbco'), z('Logement', 'dans le logement', 'p', 'litu'), z('Bureau', 'dans le bureau', 'p', 'etui'), z('Rue', 'dans la rue', 'v', 'abbt'),
  ], histoires: [['Pétrin fatal', 'La recette était secrète. Le mobile, un peu moins.'], ['Quatre heures du matin', 'À cette heure-là, seuls les croissants auraient dû dorer.']] },
  { id: 'chalet', nom: 'Le chalet', emoji: '🏔️', pieces: [
    z('Séjour', 'dans le séjour', 'l', 'uuiiet'), z('Cuisine', 'dans la cuisine', 'c', 'ttuue'), z('Mezzanine', 'sur la mezzanine', 'l', 'lieu'), z('Chambre', 'dans la chambre', 'l', 'liu'), z('Sauna', 'dans le sauna', 'p', 'iiot'), z('Terrasse', 'sur la terrasse', 'n', 'uutc'), z('Local à skis', 'dans le local à skis', 'i', 'eci'), z('Forêt', 'dans la forêt', 'n', 'aarb'),
  ], histoires: [['Fondue au noir', 'Celui qui perd son pain a un gage. Celui-ci était sévère.'], ['Hors-piste', 'La neige est tombée toute la nuit. Personne n’a pu sortir.']] },
  { id: 'theatre', nom: 'Le théâtre', emoji: '🎭', pieces: [
    z('Scène', 'sur la scène', 'l', 'tuici'), z('Parterre', 'au parterre', 'm', 'uuuu'), z('Loge A', 'dans la loge A', 'm', 'uiet'), z('Loge B', 'dans la loge B', 'm', 'uitu'), z('Coulisses', 'dans les coulisses', 'l', 'ccei'), z('Foyer', 'au foyer', 'p', 'tuuie'), z('Atelier', 'dans l’atelier', 'i', 'tteu'), z('Balcon', 'au balcon', 'm', 'uuut'),
  ], histoires: [['Rideau !', 'Le public a applaudi. Il croyait que c’était dans la pièce.'], ['Trois coups', 'Deux pour le spectacle. Le troisième n’était pas prévu.']] },
  { id: 'peniche', nom: 'La péniche', emoji: '⛴️', pieces: [
    z('Timonerie', 'dans la timonerie', 'l', 'uetu'), z('Pont avant', 'sur le pont avant', 'l', 'coci'), z('Pont arrière', 'sur le pont arrière', 'l', 'ooct'), z('Cabine A', 'dans la cabine A', 'p', 'lie'), z('Cabine B', 'dans la cabine B', 'p', 'liu'), z('Carré', 'dans le carré', 'p', 'ttuuu'), z('Cale', 'dans la cale', 'i', 'coocc'), z('Quai', 'sur le quai', 'v', 'abbo'),
  ], histoires: [['Au fil de l’eau', 'Le canal est calme. Trop calme.'], ['L’écluse de minuit', 'Dix minutes pour passer l’écluse. Une seule a suffi.']] },
  { id: 'musee', nom: 'Le musée', emoji: '🏛️', pieces: [
    z('Salle antique', 'dans la salle antique', 'i', 'ccit'), z('Galerie', 'dans la galerie', 'p', 'iiut'), z('Salon rouge', 'dans le salon rouge', 'm', 'uuiti'), z('Réserves', 'dans les réserves', 'i', 'cccee'), z('Bibliothèque', 'à la bibliothèque', 'p', 'eettuu'), z('Accueil', 'à l’accueil', 'c', 'ttue'), z('Café', 'au café', 'c', 'ttuuu'), z('Patio', 'dans le patio', 'h', 'babiu'),
  ], histoires: [['Nature morte', 'Le tableau n’avait pas bougé. Le conservateur non plus.'], ['La nuit au musée', 'Toutes les statues ont un alibi.']] },
  { id: 'camping', nom: 'Le camping', emoji: '⛺', pieces: [
    z('Tente rouge', 'dans la tente rouge', 'm', 'lic'), z('Tente bleue', 'dans la tente bleue', 'm', 'liu'), z('Plage du lac', 'sur la plage du lac', 's', 'rrrb'), z('Buvette', 'à la buvette', 'l', 'ttuuo'), z('Sous-bois', 'dans le sous-bois', 'h', 'aarb'), z('Sanitaires', 'aux sanitaires', 'c', 'ecit'), z('Aire de jeux', 'à l’aire de jeux', 's', 'ccabr'), z('Barbecue', 'au barbecue', 'h', 'ttuuo'),
  ], histoires: [['Sardine manquante', 'Une tente s’est effondrée. Ce n’était pas le vent.'], ['Feu de camp', 'L’histoire qui fait peur est devenue vraie avant la fin.']] },
  { id: 'domaine', nom: 'Le domaine viticole', emoji: '🍇', pieces: [
    z('Chai', 'dans le chai', 'i', 'ooooe'), z('Vignes', 'dans les vignes', 'h', 'bbbaa'), z('Dégustation', 'à la dégustation', 'p', 'ttuuo'), z('Salle à manger', 'dans la salle à manger', 'p', 'ttuuu'), z('Suite', 'dans la suite', 'm', 'liue'), z('Bureau', 'dans le bureau', 'p', 'euti'), z('Cour', 'dans la cour', 'v', 'abbo'), z('Pressoir', 'dans le pressoir', 'i', 'coco'),
  ], histoires: [['Lie-de-vin', 'Grand cru, petit meurtre.'], ['Vendanges tardives', 'Le raisin était prêt. La victime, pas du tout.']] },
  { id: 'hotel', nom: 'L’hôtel des Embruns', emoji: '🛎️', pieces: [
    z('Réception', 'à la réception', 'c', 'tteuu'), z('Chambre 7', 'dans la chambre 7', 'm', 'lui'), z('Chambre 8', 'dans la chambre 8', 'm', 'lite'), z('Restaurant', 'au restaurant', 'p', 'ttuuu'), z('Piscine', 'à la piscine', 'c', 'uubi'), z('Buanderie', 'à la buanderie', 'c', 'ecce'), z('Salon de lecture', 'au salon de lecture', 'p', 'eueui'), z('Jardin', 'dans le jardin', 'h', 'abbu'),
  ], histoires: [['Ne pas déranger', 'La pancarte était sur la porte. Quelqu’un ne sait pas lire.'], ['Petit déjeuner inclus', 'Le café était servi à sept heures. Le poison aussi.']] },
  { id: 'observatoire', nom: 'L’observatoire', emoji: '🔭', pieces: [
    z('Coupole', 'dans la coupole', 'l', 'ctuie'), z('Laboratoire', 'au laboratoire', 'c', 'ttuue'), z('Archives', 'aux archives', 'p', 'eeecu'), z('Salle de repos', 'en salle de repos', 'm', 'liuu'), z('Cantine', 'à la cantine', 'c', 'ttuu'), z('Terrasse', 'sur la terrasse', 'v', 'uutb'), z('Planétarium', 'au planétarium', 'm', 'uuuui'), z('Lande', 'sur la lande', 'h', 'rrab'),
  ], histoires: [['Étoile filante', 'Fais un vœu. Quelqu’un a fait le sien.'], ['Angle mort', 'Dix télescopes, et personne n’a rien vu.']] },
  { id: 'manoir', nom: 'Le manoir', emoji: '🏚️', pieces: [
    z('Bibliothèque', 'à la bibliothèque', 'p', 'eeuui'), z('Salon de musique', 'au salon de musique', 'p', 'tuuii'), z('Salle à manger', 'dans la salle à manger', 'p', 'ttuuu'), z('Cuisine', 'dans la cuisine', 'c', 'ttuue'), z('Chambre bleue', 'dans la chambre bleue', 'm', 'lie'), z('Chambre verte', 'dans la chambre verte', 'm', 'liut'), z('Crypte', 'dans la crypte', 'i', 'ccio'), z('Parc', 'dans le parc', 'h', 'aabbr'), z('Hall', 'dans le hall', 'c', 'uiiet'),
  ], histoires: [['L’héritage', 'Le testament avait été relu à voix haute. Erreur.'], ['Minuit moins une', 'L’horloge du hall retarde. C’est important.']] },
  { id: 'marche', nom: 'Le marché de Noël', emoji: '🎄', pieces: [
    z('Vin chaud', 'au vin chaud', 'n', 'ttoou'), z('Crèche', 'à la crèche', 'l', 'ccib'), z('Patinoire', 'sur la patinoire', 'n', 'bbir'), z('Artisans', 'chez les artisans', 'l', 'ttceu'), z('Manège', 'au manège', 'v', 'uuci'), z('Sapins', 'dans les sapins', 'n', 'aaab'), z('Fontaine', 'à la fontaine', 'v', 'bbra'), z('Chalet du Père Noël', 'au chalet du Père Noël', 'l', 'uicie'),
  ], histoires: [['Vilain sur la liste', 'Quelqu’un n’aura rien dans ses souliers cette année.'], ['Douce nuit', 'La chorale chantait fort. Très fort.']] },
  { id: 'plateau', nom: 'Le studio de télévision', emoji: '🎬', pieces: [
    z('Plateau', 'sur le plateau', 'm', 'tuuii'), z('Gradins', 'dans les gradins', 'l', 'uuuu'), z('Régie', 'en régie', 'm', 'ttuue'), z('Maquillage', 'au maquillage', 'c', 'uuet'), z('Loge', 'dans la loge', 'm', 'uilt'), z('Décors', 'aux décors', 'i', 'cccie'), z('Cafétéria', 'à la cafétéria', 'c', 'ttuuu'), z('Parking', 'sur le parking', 'v', 'cocb'),
  ], histoires: [['Coupez !', 'Et cette fois, le mot a été pris au pied de la lettre.'], ['En direct', 'Trois millions de témoins, tous devant la publicité.']] },
]
export const PAR_THEME: Record<string, Theme> = Object.fromEntries(THEMES.map((t) => [t.id, t]))
