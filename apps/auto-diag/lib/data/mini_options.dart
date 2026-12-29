// Options cachées des Mini F54 à F60 (dont la F55), et apprentissage de leur
// position dans le codage.
//
// La liste vient des options publiées par BimmerCode pour ces Mini
// (bimmercode.app/vehicles/f56) et par Carista. Aucune source publique ne donne
// leur position exacte dans le codage, qui change selon la version du
// calculateur. Le logiciel ne devine donc pas : il la repère en comparant deux
// lectures de la voiture, avant et après avoir changé l'option.

import '../core/uds.dart';
import 'storage.dart';

class MiniOption {
  const MiniOption(this.id, this.module, this.category, this.name, this.description);
  final String id;

  /// Adresse du calculateur (« 40 » = habitacle, « 60 » = tableau de bord…).
  final String module;
  final String category;
  final String name;
  final String description;
}

const miniOptions = <MiniOption>[
  MiniOption('start_stop_memoire', '40', 'Moteur', 'Start & Stop : garder le dernier réglage', 'Si tu le coupes, il reste coupé au prochain démarrage.'),
  MiniOption('start_stop_off', '40', 'Moteur', 'Start & Stop coupé par défaut', 'Il est coupé à chaque démarrage ; le bouton le rallume.'),
  MiniOption('vitesse_numerique', '60', 'Tableau de bord', 'Vitesse en chiffres', 'Ajoute la vitesse en chiffres à l\'ordinateur de bord.'),
  MiniOption('date', '60', 'Tableau de bord', 'Date dans l\'ordinateur de bord', 'Affiche la date dans les menus du compteur.'),
  MiniOption('alerte_carburant', '60', 'Tableau de bord', 'Seuil d\'alerte carburant', 'Change l\'autonomie à laquelle l\'alerte apparaît.'),
  MiniOption('moyennes', '60', 'Tableau de bord', 'Remise à zéro des moyennes', 'Choisit quand la consommation moyenne repart à zéro.'),
  MiniOption('bip_marche_arriere', '60', 'Tableau de bord', 'Bip en marche arrière', 'Un signal sonore quand tu passes la marche arrière.'),
  MiniOption('accueil_duree', '40', 'Éclairage', 'Durée de l\'éclairage d\'accueil', 'Combien de temps les feux restent allumés quand tu déverrouilles.'),
  MiniOption('accueil_nuit', '40', 'Éclairage', 'Éclairage d\'accueil seulement la nuit', 'Ne s\'allume plus en plein jour.'),
  MiniOption('poignees_marche_arriere', '40', 'Éclairage', 'Poignées éclairées en marche arrière', 'Éclaire le sol sur les côtés pendant la manœuvre.'),
  MiniOption('antibrouillards_position', '40', 'Éclairage', 'Antibrouillards avec les feux de position', 'Permet de les allumer sans les feux de croisement.'),
  MiniOption('clignotements_fermeture', '40', 'Verrouillage', 'Clignotements à la fermeture', 'Nombre de clignotements quand tu verrouilles.'),
  MiniOption('clignotements_ouverture', '40', 'Verrouillage', 'Clignotements à l\'ouverture', 'Nombre de clignotements quand tu déverrouilles.'),
  MiniOption('bip_verrouillage', '56', 'Verrouillage', 'Bip au verrouillage', 'Seulement si la voiture a l\'alarme.'),
  MiniOption('deverrouillage_auto', '40', 'Verrouillage', 'Déverrouillage automatique des portes', 'Les portes se déverrouillent quand tu coupes le contact.'),
  MiniOption('retros_fermeture', '40', 'Rétroviseurs et vitres', 'Rabattre les rétroviseurs à la fermeture', 'En maintenant le bouton de la clé. Il faut des rétroviseurs électriques rabattables.'),
  MiniOption('retros_vitesse', '40', 'Rétroviseurs et vitres', 'Déplier les rétroviseurs selon la vitesse', 'Vitesse à laquelle ils se déplient tout seuls.'),
  MiniOption('retro_trottoir', '40', 'Rétroviseurs et vitres', 'Rétroviseur vers le trottoir en marche arrière', 'Le rétroviseur passager s\'incline pour voir la roue.'),
  MiniOption('vitres_telecommande', '40', 'Rétroviseurs et vitres', 'Fermer les vitres avec la télécommande', 'En maintenant le bouton de fermeture.'),
  MiniOption('vitres_delai', '40', 'Rétroviseurs et vitres', 'Délai de fermeture des vitres', 'Temps d\'appui avant que les vitres bougent.'),
  MiniOption('essuie_final', '40', 'Essuie-glaces', 'Coup de balai final', 'Un dernier passage quelques secondes après le lave-glace.'),
  MiniOption('essuie_cycles', '40', 'Essuie-glaces', 'Nombre de passages après lavage', 'De 1 à 5 passages.'),
  MiniOption('capteur_pluie', '40', 'Essuie-glaces', 'Sensibilité du capteur de pluie', 'Seulement si la voiture a un capteur de pluie.'),
  MiniOption('volume_demarrage', '63', 'Écran central', 'Volume maximal au démarrage', 'Évite que la radio démarre trop fort.'),
  MiniOption('affichages_sport', '63', 'Écran central', 'Affichages sport', 'Jauges de puissance et de couple à l\'écran, selon l\'écran monté.'),
  MiniOption('animation_demarrage', '63', 'Écran central', 'Animation de démarrage', 'Change le logo au démarrage, selon l\'écran monté.'),
];

/// Différences entre deux lectures : bloc -> positions -> (avant, après).
class LearnedByte {
  const LearnedByte(this.block, this.index, this.mask, this.off, this.on);
  final String block;
  final int index;

  /// Bits concernés : les autres ne sont jamais modifiés.
  final int mask;
  final int off;
  final int on;

  Map<String, dynamic> toJson() => {'block': block, 'index': index, 'mask': mask, 'off': off, 'on': on};
  factory LearnedByte.fromJson(Map<String, dynamic> j) =>
      LearnedByte(j['block'] as String, j['index'] as int, j['mask'] as int, j['off'] as int, j['on'] as int);
}

/// Position repérée d'une option, valable pour une version de calculateur.
class LearnedOption {
  LearnedOption(this.option, this.module, this.cafd, this.bytes);
  final String option;
  final String module;
  final String cafd;
  final List<LearnedByte> bytes;

  bool appliesTo(ModuleIdentity id) =>
      id.module.address == module && id.cafd == cafd && bytes.every((b) => b.index < (id.blocks[b.block]?.length ?? 0));

  /// true : activée, false : désactivée, null : autre valeur.
  bool? stateIn(ModuleIdentity id) {
    bool all(int Function(LearnedByte) want) => bytes.every((b) => id.blocks[b.block]![b.index] & b.mask == want(b));
    if (all((b) => b.on)) return true;
    if (all((b) => b.off)) return false;
    return null;
  }

  /// Blocs à écrire pour activer ou désactiver l'option.
  Map<String, List<int>> blocksFor(ModuleIdentity id, bool on) {
    final out = <String, List<int>>{};
    for (final b in bytes) {
      final data = out.putIfAbsent(b.block, () => List.of(id.blocks[b.block]!));
      data[b.index] = (data[b.index] & ~b.mask & 0xFF) | (on ? b.on : b.off);
    }
    return out;
  }

  Map<String, dynamic> toJson() => {
        'option': option,
        'module': module,
        'cafd': cafd,
        'bytes': [for (final b in bytes) b.toJson()],
      };
  factory LearnedOption.fromJson(Map<String, dynamic> j) => LearnedOption(j['option'] as String, j['module'] as String, j['cafd'] as String,
      [for (final b in j['bytes'] as List) LearnedByte.fromJson(b as Map<String, dynamic>)]);
}

/// Au-delà, plusieurs options ont sans doute été changées à la fois.
const maxLearnedBytes = 8;

/// Compare deux lectures du calculateur de l'option. Renvoie la position
/// trouvée, ou la raison pour laquelle elle n'est pas sûre.
({LearnedOption? found, String? error}) learnOption(MiniOption o, List<ModuleIdentity> before, List<ModuleIdentity> after, {required bool activated}) {
  ModuleIdentity? of(List<ModuleIdentity> l) => l.where((i) => i.module.address == o.module).firstOrNull;
  final a = of(before), b = of(after);
  if (a == null || b == null) return (found: null, error: 'Le calculateur de cette option n\'a pas répondu.');
  if (a.cafd == null || a.cafd != b.cafd) {
    return (found: null, error: 'La version du calculateur est inconnue ou a changé entre les deux lectures : position non enregistrée.');
  }
  if (a.blocks.length != b.blocks.length || a.blocks.keys.any((k) => b.blocks[k]?.length != a.blocks[k]!.length)) {
    return (found: null, error: 'Les deux lectures n\'ont pas les mêmes blocs : recommence.');
  }
  final bytes = <LearnedByte>[];
  for (final e in a.blocks.entries) {
    final x = e.value, y = b.blocks[e.key]!;
    for (var i = 0; i < x.length; i++) {
      final mask = x[i] ^ y[i];
      if (mask == 0) continue;
      final (off, on) = activated ? (x[i], y[i]) : (y[i], x[i]);
      bytes.add(LearnedByte(e.key, i, mask, off & mask, on & mask));
    }
  }
  if (bytes.isEmpty) return (found: null, error: 'Aucune différence trouvée : l\'option n\'a pas changé dans ce calculateur.');
  if (bytes.length > maxLearnedBytes) {
    return (found: null, error: '${bytes.length} valeurs ont changé : il ne faut modifier qu\'une seule option entre les deux lectures.');
  }
  return (found: LearnedOption(o.id, o.module, a.cafd!, bytes), error: null);
}

class LearnedOptions {
  static const fileName = 'options_mini.json';
  final List<LearnedOption> items = [];

  LearnedOption? find(MiniOption o, List<ModuleIdentity> ids) =>
      items.where((l) => l.option == o.id && ids.any(l.appliesTo)).firstOrNull;

  Future<void> load() async {
    items.clear();
    try {
      final j = await AppStorage.readJson(fileName);
      if (j is List) items.addAll([for (final e in j) LearnedOption.fromJson(e as Map<String, dynamic>)]);
    } catch (_) {}
  }

  Future<void> add(LearnedOption l) async {
    items
      ..removeWhere((x) => x.option == l.option && x.module == l.module && x.cafd == l.cafd)
      ..add(l);
    await AppStorage.writeJson(fileName, [for (final x in items) x.toJson()]);
  }
}
