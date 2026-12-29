// Remise à zéro de l'indicateur d'entretien. La commande OBD standard
// n'existe pas : chaque marque a sa méthode. Le logiciel donne donc la
// manipulation à faire au tableau de bord, selon la marque. La remise à zéro
// par la prise OBD sera ajoutée marque par marque, une fois vérifiée sur une
// vraie voiture.

/// Étapes de remise à zéro manuelle pour une marque (procédures générales,
/// à adapter selon l'année et le tableau de bord).
List<String> serviceResetSteps(String make) {
  final m = make.toLowerCase();
  if (['seat', 'cupra', 'volkswagen', 'vw', 'skoda', 'audi'].any(m.contains)) {
    return const [
      'Voitures avec écran multimédia (environ 2013 et après) : menu « Véhicule » (ou « Car ») > « Réglages » > « Entretien » > « Réinitialiser ». Choisis la vidange ou l\'inspection.',
      'Voitures plus anciennes : contact coupé, maintiens enfoncé le bouton de remise à zéro du compteur journalier (à côté du compteur de vitesse), mets le contact, puis relâche quand « Service » ou le compteur d\'entretien s\'affiche. Appuie une fois de plus pour valider.',
      'Coupe le contact puis remets-le : l\'indicateur doit afficher le nouvel intervalle.',
    ];
  }
  if (['peugeot', 'citroën', 'citroen', 'ds'].any(m.contains)) {
    return const [
      'Contact coupé, maintiens enfoncé le bouton de remise à zéro du compteur journalier.',
      'Mets le contact sans relâcher : le compteur d\'entretien décompte pendant une dizaine de secondes.',
      'Relâche quand il affiche « =0 » et que la clé disparaît.',
    ];
  }
  if (m.contains('renault') || m.contains('dacia')) {
    return const [
      'Contact mis, fais défiler l\'écran de l\'ordinateur de bord jusqu\'à l\'indicateur d\'entretien (« Vidange dans … km »).',
      'Maintiens le bouton de défilement (ou OK) enfoncé environ 10 secondes jusqu\'à ce que la valeur se remette à zéro.',
    ];
  }
  if (m.contains('ford')) {
    return const [
      'Contact mis, moteur arrêté : appuie en même temps à fond sur la pédale de frein et l\'accélérateur et maintiens-les environ 20 secondes.',
      'Le tableau de bord affiche « Remise à zéro de l\'entretien terminée ». Coupe le contact.',
      'Sur les modèles récents : menu « Réglages » > « Information » > « Huile » > maintenir OK.',
    ];
  }
  if (m.startsWith('mini')) {
    return const [
      'Mini de 2014 et après (F54 à F60). Mets le contact sans démarrer le moteur, portes fermées.',
      'Maintiens le bouton du compteur journalier (au tableau de bord) jusqu\'à ce que l\'écran d\'entretien s\'affiche, puis relâche.',
      'Appuie brièvement pour passer d\'un entretien à l\'autre : huile moteur, freins avant, freins arrière, liquide de frein…',
      'Sur celui que tu viens de faire, maintiens le bouton jusqu\'à la question de remise à zéro, relâche, puis maintiens encore pour confirmer.',
      'Si la remise à zéro est refusée, l\'entretien n\'est pas encore assez proche de son échéance.',
    ];
  }
  return const [
    'Cherche dans les menus de l\'ordinateur de bord une rubrique « Entretien » ou « Service ».',
    'Sinon, la méthode la plus courante : maintenir le bouton du compteur journalier enfoncé en mettant le contact, jusqu\'à ce que l\'indicateur se remette à zéro.',
    'La procédure exacte figure dans le carnet d\'entretien de la voiture.',
  ];
}
