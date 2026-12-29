import 'maintenance.dart';
import 'vehicle.dart';

/// Points à contrôler à l'œil ou à l'oreille : la prise de diagnostic ne les voit pas.
class KnownIssue {
  const KnownIssue(this.title, this.check);
  final String title;
  final String check;
}

/// Points faibles connus d'un modèle. Pour l'instant : Mini essence de 2014 et
/// après, trois cylindres 1.5. Sources : carchecker.pro (Mini Cooper F56) et
/// carverif.fr (Mini Cooper 1.5 136), consultés en décembre 2026.
List<KnownIssue> knownIssuesFor(Vehicle v) {
  if (!isMiniF(v) || !RegExp(r'1[.,]5|cooper\b(?!\s*s\b)', caseSensitive: false).hasMatch('${v.engine} ${v.model}')) return const [];
  return const [
    KnownIssue('Support moteur', 'Usure fréquente, parfois avant 80 000 km : vibrations au ralenti, à-coup au démarrage et à l\'arrêt du moteur.'),
    KnownIssue('Fuite au couvre-culasse', 'Souvent entre 60 000 et 100 000 km : traces d\'huile en haut du moteur, odeur de brûlé.'),
    KnownIssue('Boîtier de thermostat et pompe à eau', 'Souvent entre 70 000 et 100 000 km : niveau de liquide qui baisse, traces blanches ou roses, moteur froid.'),
    KnownIssue('Eau dans l\'habitacle', 'Soulève les tapis avant : ils doivent être secs (évacuation de climatisation ou de toit ouvrant).'),
    KnownIssue('Train avant', 'Claquements sur les bosses ou pneus usés de travers : silentblocs de bras.'),
    KnownIssue('Turbo', 'Bruit métallique au démarrage à froid : jeu de la soupape de décharge.'),
    KnownIssue('Rappels constructeur', 'Demande à un atelier Mini, avec le VIN, si les rappels sont faits : airbag passager (certaines Mini de 2016) et coussinet de vilebrequin (décembre 2014 à juin 2015).'),
  ];
}
