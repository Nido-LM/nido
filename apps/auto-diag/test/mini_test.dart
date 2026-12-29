import 'dart:io';

import 'package:auto_diag/app_state.dart';
import 'package:auto_diag/core/cable_type.dart';
import 'package:auto_diag/core/elm327.dart';
import 'package:auto_diag/core/enet_transport.dart';
import 'package:auto_diag/core/obd_parser.dart';
import 'package:auto_diag/core/simulated_mini.dart';
import 'package:auto_diag/core/simulator_transport.dart';
import 'package:auto_diag/core/uds.dart';
import 'package:auto_diag/data/desktop_backup.dart';
import 'package:auto_diag/data/mini_options.dart';
import 'package:auto_diag/data/storage.dart';
import 'package:auto_diag/data/vehicle.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

UdsModule module(String a) => miniModules.firstWhere((m) => m.address == a);

/// Passerelle ENET locale : accusé de réception, test de présence, puis
/// réponse coupée en deux paquets.
Future<ServerSocket> gateway(SimulatedMini car, List<int> alive) async {
  final server = await ServerSocket.bind(InternetAddress.loopbackIPv4, 0);
  server.listen((s) {
    s.setOption(SocketOption.tcpNoDelay, true);
    final buf = <int>[];
    s.listen((d) async {
      buf.addAll(d);
      while (buf.length >= 6 && buf.length >= 6 + buf[3] + (buf[2] << 8)) {
        final n = buf[3] + (buf[2] << 8);
        final f = buf.sublist(0, 6 + n);
        buf.removeRange(0, 6 + n);
        if (f[5] == 0x13) {
          alive.addAll(f);
          continue;
        }
        s.add([...f]..[5] = 2);
        s.add([0, 0, 0, 0, 0, 0x12]);
        List<int> frame(List<int> r) => [0, 0, (r.length + 2) >> 8, (r.length + 2) & 0xFF, 0, 1, f[7], f[6], ...r];
        final r = car.handle(f[7], f.sublist(8));
        if (r == null) {
          s.add([0, 0, 0, 2, 0, 0x43, f[7], f[6]]);
          continue;
        }
        s.add(frame([0x7F, f[8], 0x78])); // réponse en attente
        final out = frame(r);
        s.add(out.sublist(0, 5));
        await s.flush();
        await Future<void>.delayed(const Duration(milliseconds: 1));
        s.add(out.sublist(5));
      }
    });
  });
  return server;
}

void main() {
  late Directory tmp;
  setUp(() async {
    TestWidgetsFlutterBinding.ensureInitialized();
    SharedPreferences.setMockInitialValues({});
    tmp = await Directory.systemTemp.createTemp('autodiag_mini');
    AppStorage.override = await Directory('${tmp.path}/app').create();
    DesktopBackups.desktopOverride = await Directory('${tmp.path}/Desktop').create();
  });
  tearDown(() => tmp.delete(recursive: true));

  test('réponse étendue : octet du testeur retiré, trame perdue refusée', () {
    final data = [0x62, 0x30, 0x00, for (var i = 0; i < 40; i++) i];
    final raw = EnetTransport.frames(data, '640', ext: 0xF1);
    expect(parseResponse(raw, ProtocolFamily.can11, extended: true)['640']!.single, data);
    final lines = raw.split('\r');
    expect(() => parseResponse(([...lines]..removeAt(2)).join('\r'), ProtocolFamily.can11, extended: true), throwsA(isA<ObdException>()));
    expect(() => parseResponse(([...lines]..removeLast()).join('\r'), ProtocolFamily.can11, extended: true), throwsA(isA<ObdException>()));
  });

  for (final link in ['adaptateur OBD', 'câble ENET']) {
    test('$link : lecture, écriture vérifiée, calculateurs protégés', () async {
      final SimulatedMini car;
      final Elm327 elm;
      ServerSocket? server;
      final alive = <int>[];
      if (link == 'câble ENET') {
        car = SimulatedMini();
        server = await gateway(car, alive);
        elm = Elm327(EnetTransport(host: '127.0.0.1', port: server.port));
      } else {
        final sim = SimulatorTransport();
        car = sim.mini;
        elm = Elm327(sim);
      }
      await elm.transport.open();
      await elm.initialize();
      expect(elm.canUds, isTrue);
      expect(await elm.readBmwVin(), SimulatedMini.vin);
      final engine = await elm.scanModule(module('12'));
      expect(engine.dtcs.single.code, '130A02');
      expect((await elm.scanModule(module('18'))).present, isFalse);

      final body = (await elm.readBmwIdentity(module('40')))!;
      expect(body.cafd, '000017BE_005_012_003');
      expect(body.blocks.keys, ['3000', '3001', '3023', '3050', '3062', '3070']);
      expect(body.blocks['3062'], hasLength(90));

      final data = List.of(body.blocks['3062']!)..[68] = 0x64;
      expect(await elm.writeBlock(module('40'), '3062', data), isNull);
      expect(car.blocks[0x40]![0x3062], data);
      expect(await elm.writeBlock(module('40'), '3062', [1, 2]), contains('rien n\'a été écrit'));
      expect(await elm.writeBlock(module('01'), '3000', [1]), contains('lecture seule'));
      expect(car.writes, hasLength(1));
      if (server != null) expect(alive.sublist(0, 8), [0, 0, 0, 2, 0, 0x13, 0, 0xF4]);
      await elm.close();
      await server?.close();
    });
  }

  test('repérage : une seule option, même version, bits voisins intacts', () {
    ModuleIdentity id(List<int> b, [String cafd = 'A']) => ModuleIdentity(module('40'), cafd: cafd, blocks: {'3000': b});
    final o = miniOptions.first;
    final r = learnOption(o, [id([0xF0, 1, 2])], [id([0xF4, 1, 2])], activated: true);
    final l = LearnedOption.fromJson(r.found!.toJson());
    final now = id([0x03, 9, 9]);
    expect(l.stateIn(now), isFalse);
    expect(l.blocksFor(now, true), {'3000': [0x07, 9, 9]});
    expect(l.stateIn(id([0x07, 9, 9])), isTrue);
    expect(l.appliesTo(id([0, 0, 0], 'B')), isFalse);
    expect(learnOption(o, [id([1])], [id([1])], activated: true).error, contains('Aucune différence'));
    expect(learnOption(o, [id([1])], [id([2], 'B')], activated: true).error, contains('version'));
    expect(learnOption(o, [id(List.filled(9, 0))], [id(List.filled(9, 1))], activated: true).error, contains('une seule option'));
    final off = learnOption(o, [id([1])], [id([0])], activated: false).found!;
    expect(off.stateIn(id([1])), isTrue);
  });

  test('dossier save_ : first save figé, temporaire, toutes les sauvegardes, import', () async {
    final s = AppState();
    await s.load();
    s.setCable(CableType.simulator);
    final v = await s.addVehicle();
    v
      ..make = 'Mini'
      ..model = 'Cooper'
      ..vin = SimulatorTransport.vin;
    await s.saveVehicle(v);
    await s.connect();
    while (s.busy || s.live.supported.isEmpty) {
      await Future<void>.delayed(const Duration(milliseconds: 20));
    }
    await s.scanModules();
    expect(s.error, isNull);
    final car = (s.elm!.transport as SimulatorTransport).mini;
    final origin = List.of(car.blocks[0x40]![0x3000]!);
    final startStop = miniOptions.first;

    // Repérage : l'option est changée « par une autre application ».
    expect(await s.startLearning(startStop), isNull);
    car.blocks[0x40]![0x3000]![7] ^= 0x10;
    expect(await s.finishLearning(activated: true), isNull);
    final l = s.learned.find(startStop, s.identities)!;
    expect(DesktopBackups.desktopOverride!.listSync(), isEmpty, reason: 'lire ne crée rien');

    expect(await s.setMiniOption(startStop, l, false), isNull);
    expect(car.blocks[0x40]![0x3000], origin);
    final dir = DesktopBackups.desktopOverride!.listSync().single as Directory;
    expect(dir.path, endsWith('save_Simulateur Mini'));
    File only(String sub) => Directory('${dir.path}/$sub').listSync().single as File;
    final first = only('first save').readAsStringSync();
    expect(only('toutes les sauvegardes').path, contains('retrait Start & Stop garder le dernier réglage'));

    // Deuxième modification : first save intact, temporaire = état d'avant.
    expect(await s.setMiniOption(startStop, l, true), isNull);
    expect(only('first save').readAsStringSync(), first);
    final temp = s.backups.firstWhere((b) => b.kind == BackupKind.temporary);
    expect(temp.modules.firstWhere((m) => m.address == '40').blocks['3000'], origin);
    expect(s.backups.where((b) => b.kind == BackupKind.all), hasLength(2));

    // Écriture refusée au 2e bloc : le premier est remis.
    final before = List.of(car.blocks[0x40]![0x3001]!);
    car.failAfter = car.writes.length + 1;
    final err = await s.applyBlocks({
      '40': {'3001': [9, 9, 9], '3000': List.filled(40, 0)},
    }, 'essai');
    expect(err, allOf(contains('Écriture refusée'), contains('remis comme avant')));
    expect(car.blocks[0x40]![0x3001], before);
    expect(s.backups.where((b) => b.label == 'essai'), isEmpty);

    // Dossier renommé : toujours retrouvé, et importable.
    dir.renameSync('${DesktopBackups.desktopOverride!.path}/save_la mini de mon pote');
    await s.refreshBackups();
    expect(await s.restoreBackup(s.backups.firstWhere((b) => b.label.startsWith('retrait'))), isNull);
    expect(car.blocks[0x40]![0x3000], origin);

    // Option à position publiée : réglée sans repérage, puis annulée.
    final window = miniOptions.firstWhere((o) => o.id == 'vitres_porte');
    final pub = s.learned.find(window, s.identities)!;
    expect(pub.published, 3);
    expect(await s.setMiniOption(window, pub, true), isNull);
    expect(car.blocks[0x40]![0x3050], [0x00]);
    expect(await s.undoLastCoding(), isNull);
    expect(car.blocks[0x40]![0x3050], [0x01]);

    // Une autre version de calculateur bloque l'import.
    final b = s.backups.firstWhere((b) => b.kind == BackupKind.first);
    s.identities = [for (final i in s.identities) ModuleIdentity(i.module, cafd: 'autre', blocks: i.blocks)];
    expect(await s.restoreBackup(b), contains('changé de version'));

    // Bureau inaccessible : pas d'écriture.
    await s.readIdentities();
    final n = car.writes.length;
    DesktopBackups.desktopOverride = Directory('${tmp.path}/absent');
    expect(await s.setMiniOption(startStop, l, true), contains('Sauvegarde impossible'));
    expect(car.writes, hasLength(n));
  });

  test('deux voitures du même nom ont chacune leur dossier', () async {
    final id = ModuleIdentity(module('40'), cafd: 'A', blocks: {'3000': [1]});
    final a = Vehicle(make: 'Mini', vin: 'A' * 17, id: 'a'), b = Vehicle(make: 'Mini', vin: 'B' * 17, id: 'b');
    await DesktopBackups.before(a, 'VIN:a', [id]);
    await DesktopBackups.before(b, 'VIN:b', [id]);
    await DesktopBackups.before(a, 'VIN:a', [id]);
    expect(DesktopBackups.desktopOverride!.listSync(), hasLength(2));
    expect(await DesktopBackups.list(a, 'VIN:a'), hasLength(2));
  });
}
