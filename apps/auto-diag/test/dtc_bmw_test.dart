import 'package:auto_diag/core/uds.dart';
import 'package:auto_diag/data/dtc_bmw.dart';
import 'package:auto_diag/data/dtc_database.dart';
import 'package:auto_diag/data/full_check.dart';
import 'package:auto_diag/data/mini_options.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  final db = DtcDatabase.instance;
  tearDown(() => db.bmw = false);

  test('codes BMW et Mini : table complète et lisible', () {
    final hex = bmwCodes.keys.where((c) => c.length == 6);
    // ignore: avoid_print
    print('${hex.length} numéros, ${bmwCodes.length - hex.length} codes P et U');
    expect(hex.length, greaterThan(400));
    for (final e in bmwCodes.entries) {
      expect(e.key, matches(RegExp(r'^([0-9A-F]{6}|[PU][0-9A-F]{4})$')));
      expect(e.value.phrase, allOf(endsWith('.'), isNot(contains('{')), isNot(contains('  '))), reason: e.key);
      expect(e.value.title, contains(' – '), reason: e.key);
      expect(e.value.parts, isNotEmpty, reason: e.key);
    }
  });

  test('numéros confirmés par les bulletins Mini', () {
    expect(db.lookup('118001').phrase, contains('trop d\'air'));
    expect(db.lookup('160001').title, contains('vilebrequin'));
    expect(db.lookup('11A002').title, contains('Haute pression trop basse'));
    expect(db.lookup('140204').title, contains('Cylindre 2'));
    expect(db.lookup('110304').phrase, contains('cylindre 3'));
    expect(db.lookup('4806F0').title, contains('arrière gauche'));
    expect(db.lookup('123456').exact, isFalse);
  });

  test('P1xxx, P3xxx et U1xxx : sens BMW seulement pour une BMW ou une Mini', () {
    expect(db.lookup('P1250').exact, isFalse);
    db.bmw = true;
    expect(db.lookup('P1250').title, contains('Capteur de pression d\'admission'));
    expect(db.lookup('P3102').phrase, contains('cylindre 1'));
    expect(db.lookup('U1118').title, contains('Message absent'));
    expect(db.lookup('P0301').title, isNot(contains('Ratés, injection')));
    expect(describeModuleDtc(UdsDtc(0x13, 0x0E, 0x20, 8, bmw: true), sae: 'P0300'), contains('vilebrequin'));
  });

  group('positions publiées', () {
    MiniOption opt(String id) => miniOptions.firstWhere((o) => o.id == id);
    ModuleIdentity bdc(Map<String, List<int>> b, [String cafd = '000017BE_005_012_003']) =>
        ModuleIdentity(miniModules.firstWhere((m) => m.address == '40'), cafd: cafd, blocks: b);

    test('un seul bit change, et seulement sur le bon calculateur', () {
      final o = opt('start_stop_memoire');
      final id = bdc({'3023': [0x0F, 7]});
      final l = LearnedOptions().find(o, [id])!;
      expect(l.published, 3);
      expect(l.stateIn(id), isFalse);
      expect(l.blocksFor(id, true), {'3023': [0x2F, 7]});
      expect(LearnedOptions().find(o, [bdc({'3023': [0x0F, 7]}, '00000794_005_012_003')]), isNull);
      expect(LearnedOptions().find(o, [bdc({'3000': [0]})]), isNull);
      expect(LearnedOptions().find(opt('retour_maison'), [id]), isNull);
      final v = opt('vitres_porte');
      expect(publishedFor(v, bdc({'3050': [0x00]}))!.stateIn(bdc({'3050': [0x00]})), isTrue);
      for (final k in publishedOptions.keys) {
        expect(opt(k).module, publishedOptions[k]!.$1 == '000017BE' ? '40' : '60');
      }
    });

    test('feux de virage : sorties des antibrouillards de la voiture, sinon refus', () {
      final o = opt('feux_virage');
      Map<String, List<int>> blocks({int left = 0x0B, int right = 0x0C, int used = 0}) => {
            '3062': List.filled(200, 0)..[130] = 0xC0 | used,
            '3063': List.filled(100, 0)..[65] = left..[78] = right,
            '3066': List.filled(100, 0x10),
            '3073': List.filled(230, 0),
          };
      final id = bdc(blocks());
      final l = publishedFor(o, id)!;
      expect(l.stateIn(id), isFalse);
      final w = l.blocksFor(id, true);
      expect(w['3062']![130], 0xCB);
      expect(w['3062']![143], 0x0C);
      expect([w['3066']![0], w['3066']![80], w['3073']![218]], [0x11, 0x11, 0x02]);
      expect(l.blocksFor(bdc({...id.blocks, ...w}), false)['3062'], id.blocks['3062']);
      expect(publishedFor(o, bdc(blocks(left: 0))), isNull);
      expect(publishedFor(o, bdc(blocks(right: 0x0B))), isNull);
      expect(publishedFor(o, bdc(blocks(used: 5))), isNull);
    });
  });
}
