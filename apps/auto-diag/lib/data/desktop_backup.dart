// Sauvegardes du codage sur le bureau, dans un dossier « save_[voiture] » :
//  - first save            : la voiture telle qu'elle était, jamais réécrit ;
//  - temporaire            : l'état juste avant la dernière modification,
//                            donc le dernier dont on sait qu'il fonctionnait ;
//  - toutes les sauvegardes : l'état après chaque modification, avec le nom
//                            de ce qui a été ajouté, retiré ou modifié.

import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';

import '../core/uds.dart';
import 'vehicle.dart';

enum BackupKind {
  first('first save', 'Voiture d\'origine'),
  temporary('temporaire', 'Dernier état qui fonctionnait'),
  all('toutes les sauvegardes', 'Toutes les sauvegardes');

  const BackupKind(this.folder, this.label);
  final String folder;
  final String label;
}

/// Une sauvegarde lue sur le disque.
class CodingBackup {
  CodingBackup({required this.path, required this.kind, required this.label, required this.date, required this.vin, required this.vehicleId, required this.key, required this.modules});
  final String path;
  final BackupKind kind;
  final String label;
  final DateTime date;
  final String vin;

  /// Véhicule du garage, quand le VIN était inconnu au moment de la sauvegarde.
  final String vehicleId;
  final String key;
  final List<BackupModule> modules;
}

class BackupModule {
  BackupModule(this.address, this.name, this.version, this.blocks);
  final String address;
  final String name;

  /// Référence du calculateur et version de son codage.
  final String version;
  final Map<String, List<int>> blocks;

  /// Même calculateur, même version, mêmes blocs ?
  bool matches(ModuleIdentity id) =>
      id.module.address == address &&
      moduleVersion(id) == version &&
      blocks.entries.every((e) => id.allBlocks[e.key]?.length == e.value.length);
}

String moduleVersion(ModuleIdentity id) => id.cafd ?? id.partNumber ?? '';

class DesktopBackups {
  /// Bureau imposé (tests).
  static Directory? desktopOverride;

  /// Pas de bureau dans la version en ligne.
  static bool get available => !kIsWeb;

  static final _sep = Platform.pathSeparator;

  static Future<Directory> desktop() async {
    if (desktopOverride != null) return desktopOverride!;
    if (Platform.isWindows) {
      // Le bureau peut être déplacé, par OneDrive par exemple.
      try {
        final r = await Process.run('powershell', [
          '-NoProfile',
          '-Command',
          '[Console]::OutputEncoding=[Text.Encoding]::UTF8;[Environment]::GetFolderPath("Desktop")',
        ], stdoutEncoding: utf8);
        final p = (r.stdout as String).trim();
        if (p.isNotEmpty && await Directory(p).exists()) return Directory(p);
      } catch (_) {}
    }
    var home = Platform.environment[Platform.isWindows ? 'USERPROFILE' : 'HOME'] ?? '';
    // Sur Mac, une application isolée voit son propre dossier à la place.
    final box = home.indexOf('/Library/Containers/');
    if (box > 0) home = home.substring(0, box);
    final d = Directory('$home${_sep}Desktop');
    if (home.isEmpty || !await d.exists()) throw const FileSystemException('Bureau introuvable');
    return d;
  }

  /// Nom utilisable pour un fichier ou un dossier Windows.
  static String safeName(String s) {
    final t = s.replaceAll(RegExp(r'[<>:"/\\|?*\x00-\x1F]'), ' ').replaceAll(RegExp(r'\s+'), ' ').trim();
    final cut = t.length > 80 ? t.substring(0, 80) : t;
    return cut.replaceAll(RegExp(r'[. ]+$'), '');
  }

  static bool _same(CodingBackup b, Vehicle v, String key) => b.vin.isNotEmpty && v.vin.isNotEmpty ? b.vin == v.vin : b.vehicleId == v.id || b.key == key;

  /// Toutes les sauvegardes de ce véhicule, même si le dossier a été renommé
  /// (il doit seulement commencer par « save_ »). Les plus récentes d'abord.
  static Future<List<CodingBackup>> list(Vehicle v, String key) async {
    final out = <CodingBackup>[];
    for (final d in await _folders()) {
      for (final k in BackupKind.values) {
        final sub = Directory('${d.path}$_sep${k.folder}');
        if (!await sub.exists()) continue;
        await for (final f in sub.list()) {
          if (f is! File || !f.path.endsWith('.json')) continue;
          final b = await read(f, k);
          if (b != null && _same(b, v, key)) out.add(b);
        }
      }
    }
    return out..sort((a, b) => b.date.compareTo(a.date));
  }

  static Future<List<Directory>> _folders() async => [
        await for (final d in (await desktop()).list())
          if (d is Directory && d.path.split(_sep).last.startsWith('save_')) d,
      ];

  static Future<CodingBackup?> read(File f, BackupKind kind) async {
    try {
      final j = jsonDecode(await f.readAsString()) as Map<String, dynamic>;
      if (j['format'] != 'autodiag-codage') return null;
      return CodingBackup(
        path: f.path,
        kind: kind,
        label: j['label'] as String,
        date: DateTime.parse(j['date'] as String),
        vin: j['vin'] as String,
        vehicleId: j['vehicleId'] as String,
        key: j['key'] as String,
        modules: [
          for (final m in (j['modules'] as List).cast<Map<String, dynamic>>())
            BackupModule(m['address'] as String, m['name'] as String, m['version'] as String,
                {for (final e in (m['blocks'] as Map<String, dynamic>).entries) e.key: bytesOf(e.value as String)}),
        ],
      );
    } catch (_) {
      return null; // fichier étranger ou abîmé : ignoré
    }
  }

  /// Dossier du véhicule : celui qui existe déjà, sinon « save_[voiture] ».
  static Future<Directory> folderFor(Vehicle v, String key) async {
    final mine = await list(v, key);
    if (mine.isNotEmpty) return File(mine.first.path).parent.parent;
    final base = '${(await desktop()).path}${_sep}save_${safeName(v.label)}';
    var d = Directory(base);
    // Deux voitures du même nom : la seconde a son propre dossier.
    for (var n = 2; await d.exists(); n++) {
      d = Directory('$base ($n)');
    }
    return d;
  }

  /// Avant une modification : état d'origine (une seule fois) et temporaire.
  static Future<void> before(Vehicle v, String key, List<ModuleIdentity> ids) async {
    final dir = await folderFor(v, key);
    final known = {
      for (final b in await list(v, key))
        if (b.kind == BackupKind.first) ...b.modules.map((m) => m.address),
    };
    // Un calculateur absent de la première lecture est ajouté dans un fichier
    // à part : ceux qui existent ne sont jamais touchés.
    final missing = ids.where((i) => i.hasCoding && !known.contains(i.module.address)).toList();
    if (missing.isNotEmpty) {
      final name = known.isEmpty ? 'first save' : 'first save complement ${missing.map((i) => i.module.address).join(' ')}';
      final f = await _write(dir, BackupKind.first, name, 'Voiture d\'origine', v, key, missing, replace: false);
      if (Platform.isWindows) await Process.run('attrib', ['+R', f.path]);
    }
    await _write(dir, BackupKind.temporary, 'derniere sauvegarde fonctionnelle', 'Dernier état qui fonctionnait', v, key, ids, replace: true);
  }

  /// Après une modification réussie.
  static Future<void> after(Vehicle v, String key, List<ModuleIdentity> ids, String label) async {
    final n = DateTime.now();
    String p(int x) => '$x'.padLeft(2, '0');
    final stamp = '${n.year}-${p(n.month)}-${p(n.day)} ${p(n.hour)}h${p(n.minute)}m${p(n.second)}';
    await _write(await folderFor(v, key), BackupKind.all, '${safeName(label)} ($stamp)', label, v, key, ids, replace: false);
  }

  static Future<File> _write(Directory dir, BackupKind kind, String name, String label, Vehicle v, String key, List<ModuleIdentity> ids,
      {required bool replace}) async {
    final sub = await Directory('${dir.path}$_sep${kind.folder}').create(recursive: true);
    var f = File('${sub.path}$_sep$name.json');
    if (!replace) {
      for (var n = 2; await f.exists(); n++) {
        f = File('${sub.path}$_sep$name ($n).json');
      }
    }
    final text = const JsonEncoder.withIndent('  ').convert({
      'format': 'autodiag-codage',
      'label': label,
      'date': DateTime.now().toIso8601String(),
      'vehicle': v.label,
      'vehicleId': v.id,
      'vin': v.vin,
      'key': key,
      'modules': [
        for (final i in ids.where((i) => i.hasCoding))
          {
            'address': i.module.address,
            'name': i.module.name,
            'version': moduleVersion(i),
            'blocks': {for (final e in i.allBlocks.entries) e.key: hexOf(e.value)},
          },
      ],
    });
    final tmp = File('${f.path}.tmp');
    await tmp.writeAsString(text, flush: true);
    // Relecture avant de compter dessus.
    if (await tmp.readAsString() != text) throw const FileSystemException('Sauvegarde illisible après écriture');
    await tmp.rename(f.path);
    return f;
  }
}
