import 'dart:io';

import 'package:auto_diag/app_state.dart';
import 'package:auto_diag/core/cable_type.dart';
import 'package:auto_diag/core/elm327.dart';
import 'package:auto_diag/core/obd_parser.dart';
import 'package:auto_diag/core/simulator_transport.dart';
import 'package:auto_diag/core/uds.dart';
import 'package:auto_diag/data/battery_test.dart';
import 'package:auto_diag/data/check_pdf.dart';
import 'package:auto_diag/data/cloud_sync.dart';
import 'package:auto_diag/data/full_check.dart';
import 'package:auto_diag/data/health.dart';
import 'package:auto_diag/data/known_issues.dart';
import 'package:auto_diag/data/maintenance.dart';
import 'package:auto_diag/data/storage.dart';
import 'package:auto_diag/data/vehicle.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

Vehicle mini() => Vehicle(id: 'm', make: 'Mini', model: '5 portes (F55)', engine: 'Cooper 1.5 136 ch', fuel: 'Essence', year: '2016', firstRegistration: '17/06/2016', mileage: 76187);

UdsModule mod(String a) => miniModules.firstWhere((m) => m.address == a);

CheckReport report({ScanResult? scan, List<ModuleScan> modules = const [], Map<String, DtcDetails> details = const {}, Map<String, String> vins = const {}, Map<int, double> values = const {}, DateTime? date, List<DueItem> due = const []}) =>
    buildFullCheck(vehicle: mini(), key: 'K', date: date ?? DateTime(2026, 12, 29), scan: scan, modules: modules, details: details, moduleVins: vins, values: values, statedKm: 76187, due: due);

Finding? find(CheckReport r, String t) => r.findings.where((f) => f.title.contains(t)).firstOrNull;

void main() {
  late Directory tmp;
  setUp(() async {
    TestWidgetsFlutterBinding.ensureInitialized();
    SharedPreferences.setMockInitialValues({});
    tmp = await Directory.systemTemp.createTemp('autodiag_bilan');
    AppStorage.override = tmp;
  });
  tearDown(() => tmp.delete(recursive: true));

  test('données figées BMW : km le plus récent et code standard', () {
    List<int> rec(int n, int km) => [n, 3, 0x17, 0, km >> 16, (km >> 8) & 255, km & 255, 0x17, 1, 0x17, 0, 9, 9, 0x17, 2, 0x01, 0x71, 0];
    final r = parseBmwSnapshot([0x59, 4, 0x13, 0x0A, 2, 8, ...rec(1, 60000), ...rec(2, 74210)]);
    expect((r.km, r.sae), (74210, 'P0171'));
    final none = parseBmwSnapshot([0x59, 4, 1, 2, 3, 8, 1, 2, 0x17, 0, 255, 255, 255, 0x17, 1, 0, 0, 0, 0]);
    expect((none.km, none.sae), (null, null));
    expect(parseBmwSnapshot([0x7F, 0x19, 0x31]).km, isNull);
  });

  test('compteur, pièce d\'une autre voiture, effacement récent', () {
    final d = UdsDtc(0x80, 0x41, 0x4B, 0x08, bmw: true);
    final x = ModuleScan(mod('40'), present: true, dtcs: [d]);
    final y = ModuleScan(mod('60'), present: true);
    CheckReport at(int km) => report(modules: [x, y], details: {moduleCodeKey(x.module, d): DtcDetails(mileageKm: km)}, vins: {'40': 'A' * 17, '60': 'A' * 17});
    expect(find(at(112000), 'Kilométrage incohérent')!.level, HealthLevel.alert);
    expect(find(at(76000), 'Kilométrage cohérent')!.level, HealthLevel.ok);
    expect(find(at(1), 'Même numéro de châssis'), isNotNull);

    final other = report(modules: [x, y, ModuleScan(mod('29'), present: true)], vins: {'40': 'A' * 17, '60': 'A' * 17, '29': 'B' * 17});
    expect(find(other, 'autre numéro de châssis')!.title, contains('ABS'));

    ScanResult scan(int km, {bool complete = false}) =>
        ScanResult([], MilStatus(false, 0, monitors: [ReadinessMonitor('Catalyseur', complete: complete)]), [], kmSinceClear: km);
    expect(find(report(scan: scan(12)), 'Codes effacés')!.level, HealthLevel.warn);
    expect(find(report(scan: scan(12, complete: true)), 'Codes effacés')!.level, HealthLevel.info);
    expect(find(report(scan: scan(4000, complete: true)), 'Pas d\'effacement')!.level, HealthLevel.ok);
  });

  test('gravité : freins actifs, défaut du moteur compté une seule fois', () {
    final d = UdsDtc(1, 2, 3, 0x09, bmw: true);
    CheckReport of(String a, {String? sae, List<DtcReading> obd = const []}) => report(
        scan: ScanResult(obd, MilStatus(false, 0), []),
        modules: [ModuleScan(mod(a), present: true, dtcs: [d])],
        details: {moduleCodeKey(mod(a), d): DtcDetails(saeCode: sae)});
    expect(find(of('29'), 'ABS')!.level, HealthLevel.alert);
    expect(find(of('78'), 'Climatisation')!.level, HealthLevel.warn);
    final obd = [DtcReading('P0171', 'Moteur', DtcStatus.stored), DtcReading('P0171', 'Moteur', DtcStatus.permanent)];
    final r = of('12', sae: 'P0171', obd: obd);
    expect(find(r, 'équivalent P0171')!.level, HealthLevel.info);
    expect(r.score, 85);
  });

  test('ce qui n\'est pas lu n\'est jamais annoncé sain', () {
    final r = report(modules: [ModuleScan(mod('29'), present: true, error: 'Lecture refusée.')]);
    expect(r.notRead.single, contains('ABS'));
    expect(find(r, 'sans défaut'), isNull);
    expect(find(r, 'Aucun code défaut'), isNull);
    expect(r.read, isEmpty);
  });

  test('évolution : un calculateur muet ne fait pas disparaître ses codes', () {
    CheckReport r(List<String> read, List<String> codes, double trim) => CheckReport(
        date: DateTime(2026), key: 'K', label: '', score: 90, findings: const [], read: read, codes: codes, values: {0x05: 90, 0x0C: 800, 0x0D: 0, 0x07: trim});
    final e = compareReports(r(['obd', '40'], ['obd|P0301', '40|80414B'], 7), r(['obd', '29'], ['obd|P0171', '29|480001'], 1));
    expect(e.newCodes, ['P0301']);
    expect(e.goneCodes, ['P0171']);
    expect(e.drifts.single.$4, isTrue);
  });

  test('repères propres à la Mini', () {
    final v = {0x05: 100.0, 0x0C: 800.0, 0x0D: 0.0, 0x0B: 95.0, 0x42: 12.8, 0x34: 1.0};
    expect(evaluateLive(v, mini()).map((c) => c.level).toSet(), isNot(contains(HealthLevel.warn)));
    expect(evaluateLive(v, mini()).map((c) => c.level).toSet(), isNot(contains(HealthLevel.alert)));
    final clio = evaluateLive(v, Vehicle(make: 'Renault', fuel: 'Essence'));
    expect(clio.where((c) => c.level == HealthLevel.alert || c.level == HealthLevel.warn), hasLength(2));
    expect(evaluateLive({...v, 0x34: 1.2}, mini()).last.advice, isNotEmpty);
    expect(evaluateLive({0x05: 120}, mini()).single.level, HealthLevel.alert);
  });

  test('entretien de la Mini : chaîne, pas de courroie ; factures à vérifier', () {
    final plan = MaintenanceStore().planFor(mini());
    expect(plan.map((p) => p.id), isNot(contains('distribution')));
    expect(plan.map((p) => p.id), contains('mini_chaine'));
    expect(defaultPlanFor(Vehicle(make: 'Mini', model: 'Cooper', year: '2008')).any((p) => p.id == 'distribution'), isTrue);
    expect(defaultPlanFor(Vehicle(make: 'Mini', model: 'Cooper D (F55)', fuel: 'Diesel', year: '2016')).any((p) => p.id == 'mini_chaine'), isFalse);
    expect(knownIssuesFor(mini()), isNotEmpty);
    expect(knownIssuesFor(Vehicle(make: 'Seat', year: '2016')), isEmpty);

    final due = computeDue(mini(), plan, const [], now: DateTime(2026, 12, 29));
    final r = report(due: due);
    expect(find(r, 'factures')!.level, HealthLevel.info);
    expect(r.score, 100);
  });

  test('diagnostic complet au simulateur, enregistré en mémoire, PDF', () async {
    final s = AppState();
    await s.load();
    s.setCable(CableType.simulator);
    final v = await s.addVehicle();
    v
      ..make = 'Mini'
      ..model = 'Cooper 1.5 5 portes (F55)'
      ..vin = SimulatorTransport.vin
      ..fuel = 'Essence'
      ..year = '2016'
      ..mileage = 70000;
    await s.saveVehicle(v);
    await s.connect();
    while (s.busy || s.live.supported.isEmpty) {
      await Future<void>.delayed(const Duration(milliseconds: 20));
    }
    final car = (s.elm!.transport as SimulatorTransport).mini;
    car.moduleVins[0x29] = 'WMWXS510X02A99999';
    final r = (await s.runFullCheck(measure: const Duration(milliseconds: 600)))!;
    expect(s.error, isNull);
    expect(s.busy, isFalse);
    expect(r.read, containsAll(['obd', '12', '40', '60']));
    expect(r.codes, containsAll(['obd|P0301', '12|130A02', '40|80414B']));
    expect(find(r, 'équivalent P0171')!.detail, contains('74'));
    expect(find(r, 'autre numéro de châssis')!.title, contains('ABS'));
    expect(r.findings.map((f) => f.area).toSet(), containsAll(Area.values.where((a) => a != Area.battery)));
    expect(car.writes, isEmpty);
    expect(car.session, 1);

    // Deuxième diagnostic après effacement d'un calculateur.
    expect(await s.clearModuleCodes(mod('40')), isNull);
    final r2 = (await s.runFullCheck(measure: const Duration(milliseconds: 600)))!;
    expect(compareReports(r2, r).goneCodes, contains('80414B'));
    expect(s.reports, hasLength(2));
    final t = s.allTracks.firstWhere((t) => t.code == '80414B');
    expect(t.clearedOn, hasLength(1));
    expect(t.state.label, 'Effacé');

    // Les essais au simulateur ne vont ni sur le disque ni sur le compte.
    expect(File('${tmp.path}/bilans.json').readAsStringSync(), isNot(contains('SIMULATEUR')));

    final back = CheckReport.fromJson(r.toJson());
    expect(reportText(back), reportText(r));

    // Test batterie fait après : ajouté au dernier rapport, la note suit.
    expect(s.reports.first.untested.join(), contains('test guidé pas fait'));
    await s.saveBatteryTest(BatteryTest(DateTime.now(), s.codingKey, rest: 11.9, crank: 9.0, running: 14.1));
    final full = s.reports.first;
    expect(full.score, r2.score - 30);
    expect(full.major.map((f) => f.title), contains('Pendant le démarrage'));
    expect(full.untested.where((x) => x.startsWith('Batterie')).single, contains('avec consommateurs'));
    expect(full.tables.map((t) => t.title), containsAll(['Toutes les mesures', 'Tous les autotests', 'Tous les calculateurs', 'Plan d\'entretien']));
    final pdf = await buildCheckPdf(full, v, evolution: compareReports(full, r), tracks: s.allTracks);
    expect(pdf.length, greaterThan(5000));
    final keep = Platform.environment['PDF_ESSAI'];
    if (keep != null) File(keep).writeAsBytesSync(pdf);

    // Arrêt demandé : rien d'enregistré.
    final run = s.runFullCheck(measure: const Duration(milliseconds: 300));
    s.stopFullCheck();
    expect(await run, isNull);
    expect(s.error, contains('arrêté'));
    expect(s.reports, hasLength(2));
    await s.disconnect();
  });

  test('batterie : démarrage non capté, charge pilotée, test trop ancien', () {
    final b = batteryPart(BatteryTest(DateTime(2026), 'K', rest: 12.6, crank: 12.5, running: 12.8, loaded: 13.9), mini());
    expect(b.findings.map((f) => f.level).toSet(), {HealthLevel.ok});
    expect(b.missing.single, contains('pas été capté'));
    expect(batteryPart(BatteryTest(DateTime(2026), 'K', running: 12.8), Vehicle(make: 'Seat')).findings.single.level, HealthLevel.alert);
    final old = buildFullCheck(vehicle: mini(), key: 'K', date: DateTime(2026, 5, 3), battery: BatteryTest(DateTime(2026, 5, 1), 'K', rest: 11));
    expect(old.findings.where((f) => f.area == Area.battery), isEmpty);
    expect(old.untested.join(), contains('test guidé pas fait'));
  });

  test('récapitulatif : majeur, mineur, non testé', () {
    final d = UdsDtc(1, 2, 3, 0x08, bmw: true);
    final r = report(
      scan: ScanResult([], MilStatus(false, 0, monitors: [ReadinessMonitor('Catalyseur', complete: false)]), [], kmSinceClear: 5),
      modules: [ModuleScan(mod('78'), present: true, dtcs: [d])],
      due: computeDue(mini(), defaultMiniPlan(), const [], now: DateTime(2026, 12, 29)),
    );
    expect(r.major.map((f) => f.title), ['Codes effacés il y a peu']);
    expect(r.minor, hasLength(2));
    expect(r.untested.join(), allOf(contains('Catalyseur'), contains('010203')));
  });

  test('bilans : enregistrés, relus, fusionnés entre appareils', () async {
    final store = CheckStore();
    await store.add(report(date: DateTime(2026, 1, 1)));
    await store.add(report(date: DateTime(2026, 2, 1)));
    await store.addReads([ModuleRead(DateTime(2026), 'K', '40', 'Habitacle', [['80414B', 'Actif']])]);
    final again = CheckStore();
    await again.load();
    expect(again.reportsFor('K').first.date.month, 2);
    expect(again.tracksFor('K').single.code, '80414B');

    Map<String, dynamic> doc(String d) => {'reports': [{'date': d, 'key': 'K'}, {'date': '2026-01-01', 'key': 'K'}], 'reads': [{'date': d, 'key': 'K', 'address': '40'}]};
    final m = CloudSync.mergeDocs('bilans.json', doc('2026-02-01'), doc('2026-03-01')) as Map;
    expect((m['reports'] as List).map((r) => r['date']), ['2026-03-01', '2026-02-01', '2026-01-01']);
    expect(m['reads'], hasLength(2));
  });
}
