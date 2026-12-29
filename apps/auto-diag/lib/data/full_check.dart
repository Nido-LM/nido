/// Diagnostic complet : rassemble tout ce que la voiture a donné (moteur,
/// autres calculateurs, mesures, autotests), l'entretien et les diagnostics
/// précédents, puis en tire un bilan lisible. Aucun accès à la voiture ici.
library;

import 'dart:math' as math;

import '../core/elm327.dart';
import '../core/mode06.dart';
import '../core/obd_parser.dart';
import '../core/pids.dart';
import '../core/uds.dart';
import 'battery_test.dart';
import 'dtc_database.dart';
import 'health.dart';
import 'history.dart';
import 'known_issues.dart';
import 'maintenance.dart';
import 'storage.dart';
import 'vehicle.dart';

enum Area {
  engine('Codes du moteur'),
  modules('Autres calculateurs'),
  coherence('Ce que la voiture a gardé en mémoire'),
  measures('Mesures comparées aux valeurs normales'),
  battery('Batterie et alternateur'),
  selfTests('Autotests de la voiture'),
  service('Entretien');

  const Area(this.label);
  final String label;
}

/// Une constatation du bilan.
class Finding {
  const Finding(this.area, this.level, this.title, this.detail, {this.value = '', this.normal = '', this.todo = false});
  final Area area;
  final HealthLevel level;
  final String title;
  final String detail;
  final String value;
  final String normal;

  /// Simple information, mais à faire ou à vérifier un jour (récapitulatif).
  final bool todo;

  Map<String, dynamic> toJson() => {
        'a': area.name,
        'l': level.name,
        't': title,
        'd': detail,
        if (value.isNotEmpty) 'v': value,
        if (normal.isNotEmpty) 'n': normal,
        if (todo) 'x': true,
      };

  factory Finding.fromJson(Map<String, dynamic> j) => Finding(
        Area.values.firstWhere((a) => a.name == j['a'], orElse: () => Area.measures),
        HealthLevel.values.firstWhere((l) => l.name == j['l'], orElse: () => HealthLevel.info),
        '${j['t']}',
        '${j['d']}',
        value: '${j['v'] ?? ''}',
        normal: '${j['n'] ?? ''}',
        todo: j['x'] as bool? ?? false,
      );
}

/// Un tableau de données brutes du rapport : la première ligne est l'en-tête.
class ReportTable {
  const ReportTable(this.title, this.rows);
  final String title;
  final List<List<String>> rows;

  Map<String, dynamic> toJson() => {'t': title, 'r': rows};
  factory ReportTable.fromJson(Map<String, dynamic> j) =>
      ReportTable('${j['t']}', [for (final r in j['r'] as List) [for (final c in r as List) '$c']]);
}

/// Ce que la prise de diagnostic ne peut pas voir, quelle que soit la voiture.
const notTestable = <String>[
  'Capacité réelle de la batterie : le test de tension ne la mesure pas. Un magasin auto peut le faire avec un testeur.',
  'Usure des plaquettes, des disques et des pneus.',
  'Embrayage, amortisseurs, rotules et silentblocs : à sentir pendant un essai sur route.',
  'Compression du moteur, fuites, bruits, carrosserie, traces d\'accident et corrosion.',
];

/// Test batterie en constatations, et ce qui manque pour conclure.
({List<Finding> findings, List<String> missing}) batteryPart(BatteryTest? t, Vehicle v) {
  if (t == null) {
    return (findings: const [], missing: const ['Batterie et alternateur : test guidé pas fait. Lance « Test batterie et alternateur », il s\'ajoute tout seul à ce rapport.']);
  }
  final list = evaluateBattery(rest: t.rest, crankMin: t.crank, running: t.running, loaded: t.loaded, smartCharge: HealthContext(const {}, v).bmwGroup);
  final skipped = [
    if (t.rest == null) 'au repos',
    if (t.crank == null) 'pendant le démarrage',
    if (t.running == null) 'au ralenti',
    if (t.loaded == null) 'avec consommateurs',
  ];
  return (
    findings: [for (final b in list) if (b.level != HealthLevel.info) Finding(Area.battery, b.level, b.title, b.advice, value: b.value, normal: b.normal)],
    missing: [
      for (final b in list) if (b.level == HealthLevel.info) 'Batterie, ${b.title.toLowerCase()} : ${b.advice}',
      if (skipped.isNotEmpty) 'Batterie : mesure non faite ${skipped.join(', ')}.',
    ],
  );
}

class CheckReport {
  CheckReport({
    required this.date,
    required this.key,
    required this.label,
    required this.score,
    required this.findings,
    this.vin = '',
    this.km,
    this.notRead = const [],
    this.values = const {},
    this.codes = const [],
    this.read = const [],
    this.inconclusive = const [],
    this.tables = const [],
  });

  final DateTime date;
  final String key;
  final String label;
  final String vin;
  final int? km;
  final int score;
  final List<Finding> findings;

  /// Ce qui n'a pas pu être vérifié : le bilan ne dit rien dessus.
  final List<String> notRead;

  /// Lu, mais pas assez de données pour conclure.
  final List<String> inconclusive;

  /// Toutes les données brutes du diagnostic, pour le rapport complet.
  final List<ReportTable> tables;
  final Map<int, double> values;

  /// Codes présents, sous la forme « calculateur|code » (moteur OBD : « obd|P0301 »).
  final List<String> codes;

  /// Calculateurs dont les codes ont bien été lus.
  final List<String> read;

  String get scoreLabel => HealthScore(score, const []).label;

  /// Récapitulatif, fait majeur : tout ce qui est anormal, plus les indices
  /// suspects gardés en mémoire (effacement récent, autre VIN…).
  List<Finding> get major => [for (final f in priorities) if (f.level == HealthLevel.alert || f.area == Area.coherence) f];

  /// Fait mineur : à surveiller, défauts mémorisés, entretien à faire ou à vérifier.
  List<Finding> get minor => [
        for (final f in priorities) if (f.level == HealthLevel.warn && f.area != Area.coherence) f,
        for (final f in findings) if (f.level == HealthLevel.info && f.todo) f,
      ];

  /// Rien n'a été oublié en silence : non lu, puis pas assez de données.
  List<String> get untested => [...notRead, ...inconclusive];

  /// Ajoute ou remplace le test batterie dans un bilan déjà fait.
  CheckReport withBattery(BatteryTest t, Vehicle v) {
    final b = batteryPart(t, v);
    final f = [...findings.where((x) => x.area != Area.battery), ...b.findings];
    return CheckReport(
      date: date, key: key, label: label, vin: vin, km: km, score: scoreOf(f), findings: f, notRead: notRead,
      inconclusive: [...inconclusive.where((x) => !x.startsWith('Batterie')), ...b.missing],
      values: values, codes: codes, read: read, tables: tables,
    );
  }

  /// À traiter d'abord : anormal, puis à surveiller.
  List<Finding> get priorities => [
        for (final l in [HealthLevel.alert, HealthLevel.warn])
          for (final f in findings)
            if (f.level == l) f,
      ];

  Map<String, dynamic> toJson() => {
        'date': date.toIso8601String(),
        'key': key,
        'label': label,
        'vin': vin,
        'km': km,
        'score': score,
        'findings': [for (final f in findings) f.toJson()],
        'notRead': notRead,
        'values': {for (final e in values.entries) '${e.key}': e.value},
        'codes': codes,
        'read': read,
        'inconclusive': inconclusive,
        'tables': [for (final t in tables) t.toJson()],
      };

  factory CheckReport.fromJson(Map<String, dynamic> j) => CheckReport(
        date: DateTime.parse(j['date'] as String),
        key: '${j['key']}',
        label: '${j['label']}',
        vin: '${j['vin'] ?? ''}',
        km: (j['km'] as num?)?.toInt(),
        score: (j['score'] as num).toInt(),
        findings: [for (final f in (j['findings'] as List? ?? const [])) Finding.fromJson(Map<String, dynamic>.from(f as Map))],
        notRead: [for (final x in (j['notRead'] as List? ?? const [])) '$x'],
        values: {for (final e in ((j['values'] as Map?) ?? const {}).entries) int.parse('${e.key}'): (e.value as num).toDouble()},
        codes: [for (final x in (j['codes'] as List? ?? const [])) '$x'],
        read: [for (final x in (j['read'] as List? ?? const [])) '$x'],
        inconclusive: [for (final x in (j['inconclusive'] as List? ?? const [])) '$x'],
        tables: [for (final t in (j['tables'] as List? ?? const [])) ReportTable.fromJson(Map<String, dynamic>.from(t as Map))],
      );
}

/// Calculateurs dont une panne touche la sécurité.
bool isSafetyModule(UdsModule m) => m.sensitive || RegExp('ABS|Airbag|Direction assist', caseSensitive: false).hasMatch(m.name);

String moduleCodeKey(UdsModule m, UdsDtc d) => '${m.address}|${d.code}';

/// Texte français d'un code constructeur. [sae] : code standard donné par la
/// voiture (Mini), seulement s'il est connu de la base.
String describeModuleDtc(UdsDtc d, {String? sae}) {
  final db = DtcDatabase.instance;
  if (sae != null && !(d.bmw && db.lookup(d.base).exact)) {
    final i = db.lookup(sae);
    if (i.exact) return '${i.phrase} (équivalent $sae)';
  }
  final known = udsCodeNames[d.base];
  if (known != null) return '$known : ${d.faultType}';
  final info = db.lookup(d.base);
  if (info.exact) return d.bmw ? info.phrase : '${info.title} : ${d.faultType}';
  return sae == null ? 'Code constructeur pas encore traduit' : 'Code constructeur pas encore traduit (équivalent $sae)';
}

/// Construit le bilan. [due] : échéances d'entretien. [scan] vaut null si le
/// moteur n'a pas répondu ; [modules] est vide si rien n'a été interrogé.
CheckReport buildFullCheck({
  required Vehicle vehicle,
  required String key,
  required DateTime date,
  ScanResult? scan,
  Map<int, double> values = const {},
  Map<int, List<double>> history = const {},
  List<MonitorTest> tests = const [],
  List<ModuleScan> modules = const [],
  Map<String, DtcDetails> details = const {},
  Map<String, String> moduleVins = const {},
  List<DueItem> due = const [],
  List<String> notRead = const [],
  int? statedKm,
  BatteryTest? battery,
  bool hasPrevious = true,
}) {
  final db = DtcDatabase.instance;
  final out = <Finding>[];
  final missing = [...notRead];
  final codes = <String>{};
  final read = <String>[];

  // --- Moteur ---------------------------------------------------------------
  final engineCodes = <String>{};
  if (scan != null) {
    read.add('obd');
    final byCode = <String, Set<DtcStatus>>{};
    for (final d in scan.dtcs) {
      byCode.putIfAbsent(d.code, () => {}).add(d.status);
    }
    byCode.forEach((code, st) {
      engineCodes.add(code);
      codes.add('obd|$code');
      final info = db.lookup(code);
      final onlyPending = st.length == 1 && st.first == DtcStatus.pending;
      out.add(Finding(Area.engine, onlyPending ? HealthLevel.warn : HealthLevel.alert, info.phrase,
          '$code : ${info.title}. ${st.map((s) => s.label).join(', ')}.'
          '${info.parts.isEmpty ? '' : ' À vérifier : ${info.parts.take(3).join(', ')}.'}'));
    });
    if (scan.mil?.milOn ?? false) {
      final km = scan.kmWithMil;
      out.add(Finding(Area.engine, HealthLevel.alert, 'Voyant moteur allumé', km == null || km == 0 ? 'Le calculateur demande une réparation.' : 'Allumé depuis $km km.'));
    }
    missing.addAll(scan.warnings.map((w) => 'Codes du moteur, $w'));
    if (engineCodes.isEmpty && scan.warnings.isEmpty) {
      out.add(const Finding(Area.engine, HealthLevel.ok, 'Aucun code défaut dans le moteur', 'Codes enregistrés, en attente et permanents lus.'));
    }
  }

  // --- Autres calculateurs --------------------------------------------------
  final present = modules.where((m) => m.present).toList();
  var maxDtcKm = 0;
  String maxDtcWhere = '';
  final untranslated = <String>{};
  for (final x in present) {
    final m = x.module;
    if (x.error != null) {
      missing.add('${m.name} : ${x.error}');
      continue;
    }
    read.add(m.address);
    for (final d in x.dtcs) {
      final k = moduleCodeKey(m, d);
      final info = details[k];
      codes.add(k);
      if (describeModuleDtc(d, sae: info?.saeCode).startsWith('Code constructeur pas')) untranslated.add('${d.code} (${m.name})');
      if ((info?.mileageKm ?? 0) > maxDtcKm) {
        maxDtcKm = info!.mileageKm!;
        maxDtcWhere = m.name;
      }
      final sae = info?.saeCode;
      // Le même défaut du moteur, lu aussi par le diagnostic standard.
      final duplicate = (sae != null && engineCodes.contains(sae)) || engineCodes.contains(d.base);
      final level = duplicate
          ? HealthLevel.info
          : d.active
              ? (isSafetyModule(m) ? HealthLevel.alert : HealthLevel.warn)
              : isSafetyModule(m) && d.confirmed
                  ? HealthLevel.warn
                  : HealthLevel.info;
      out.add(Finding(
        Area.modules,
        level,
        '${m.name} : ${describeModuleDtc(d, sae: sae)}',
        [
          'Code ${d.code}, ${d.statusLabel.toLowerCase()}.',
          if (info?.mileageKm != null) 'Relevé à ${fmtKm(info!.mileageKm!)} km.',
          if (info?.occurrences != null) 'Apparu ${info!.occurrences} fois.',
          if (duplicate) 'Déjà compté dans les codes du moteur.',
        ].join(' '),
        todo: !duplicate,
      ));
    }
  }
  final clean = present.where((x) => x.error == null && x.dtcs.isEmpty).map((x) => x.module.name).toList();
  if (clean.isNotEmpty) {
    out.add(Finding(Area.modules, HealthLevel.ok, '${clean.length} calculateur(s) sans défaut', '${clean.join(', ')}.'));
  }
  final silent = modules.where((x) => !x.present).map((x) => x.module.name).toList();
  if (silent.isNotEmpty && present.isNotEmpty) {
    out.add(Finding(Area.modules, HealthLevel.info, 'Sans réponse : ${silent.join(', ')}',
        'Souvent parce que la voiture n\'en est pas équipée. Si elle l\'est, ce calculateur n\'a pas été vérifié.'));
  }

  // --- Cohérence : effacement récent, compteur, pièces d'une autre voiture ----
  if (scan != null) {
    final km = scan.kmSinceClear;
    final starts = values[0x30]?.round();
    final incomplete = scan.mil?.incomplete ?? const <ReadinessMonitor>[];
    final recent = (km != null && km < 100) || (starts != null && starts < 5);
    final since = [if (km != null) '$km km', if (starts != null) '$starts démarrage(s) à froid'].join(' et ');
    if (recent) {
      out.add(Finding(
        Area.coherence,
        incomplete.isEmpty ? HealthLevel.info : HealthLevel.warn,
        'Codes effacés il y a peu',
        'Effacés il y a $since. ${incomplete.isEmpty ? 'La voiture a déjà refait tous ses autotests depuis.' : 'La voiture n\'a pas encore refait tous ses autotests (${incomplete.map((m) => m.name).join(', ')}) : une panne peut ne pas être encore revenue.'} '
        'Avant un achat, demande pourquoi, puis refais ce diagnostic après 100 à 200 km.',
      ));
    } else if (incomplete.isNotEmpty) {
      out.add(Finding(Area.coherence, HealthLevel.info, 'Autotests pas tous terminés',
          '${incomplete.map((m) => m.name).join(', ')}. ${since.isEmpty ? 'Batterie débranchée, codes effacés ou trajets trop courts.' : 'Codes effacés il y a $since.'}'));
    } else if (since.isNotEmpty) {
      out.add(Finding(Area.coherence, HealthLevel.ok, 'Pas d\'effacement récent des codes', 'Dernier effacement il y a $since, autotests terminés.'));
    }
  }
  final odo = scan?.odometer;
  final km = odo ?? statedKm;
  if (maxDtcKm > 0 && km != null) {
    out.add(maxDtcKm > km + 100
        ? Finding(Area.coherence, HealthLevel.alert, 'Kilométrage incohérent',
            '$maxDtcWhere a noté un défaut à ${fmtKm(maxDtcKm)} km, alors que ${odo != null ? 'le compteur donne' : 'la fiche indique'} ${fmtKm(km)} km. '
            'Vérifie d\'abord le compteur au tableau de bord. S\'il est bien plus bas, le compteur a pu être modifié ou ce calculateur vient d\'une autre voiture.')
        : Finding(Area.coherence, HealthLevel.ok, 'Kilométrage cohérent', 'Aucun défaut daté au-delà de ${fmtKm(km)} km.'));
  }
  if (moduleVins.length >= 2) {
    final count = <String, int>{};
    for (final v in moduleVins.values) {
      count[v] = (count[v] ?? 0) + 1;
    }
    final main = count.containsKey(vehicle.vin.toUpperCase())
        ? vehicle.vin.toUpperCase()
        : (count.entries.toList()..sort((a, b) => b.value.compareTo(a.value))).first.key;
    final others = [for (final x in present) if (moduleVins[x.module.address] != null && moduleVins[x.module.address] != main) x.module.name];
    out.add(others.isEmpty
        ? Finding(Area.coherence, HealthLevel.ok, 'Même numéro de châssis partout', '${moduleVins.length} calculateurs portent le VIN $main.')
        : Finding(Area.coherence, HealthLevel.warn, 'Calculateur avec un autre numéro de châssis : ${others.join(', ')}',
            'Pièce probablement montée d\'occasion. Demande la facture : cela peut suivre un accident ou une panne importante.'));
  }

  // --- Mesures ----------------------------------------------------------------
  for (final c in evaluateLive(values, vehicle, history: history)) {
    out.add(Finding(Area.measures, c.level, c.title, c.advice, value: c.value, normal: c.normal));
  }

  final power = batteryPart(battery != null && battery.validFor(date) ? battery : null, vehicle);
  out.addAll(power.findings);

  // --- Autotests ----------------------------------------------------------------
  var good = 0;
  for (final t in tests) {
    if (t.passed && t.margin >= 15) {
      good++;
      continue;
    }
    out.add(Finding(Area.selfTests, t.passed ? HealthLevel.warn : HealthLevel.alert, t.monitorName,
        t.passed ? '${t.testName} : réussi, mais proche de la limite. Une panne se prépare peut-être.' : '${t.testName} : hors limite.',
        value: t.fmt(t.value), normal: '${t.fmt(t.min)} à ${t.fmt(t.max)}'));
  }
  if (good > 0) out.add(Finding(Area.selfTests, HealthLevel.ok, '$good autotest(s) réussi(s)', 'Résultats loin des limites du constructeur.'));

  // --- Entretien ------------------------------------------------------------------
  final never = due.where((d) => d.lastDone == null && (d.state == DueState.overdue || d.state == DueState.soon)).toList();
  for (final d in due.where((d) => d.lastDone != null)) {
    if (d.state == DueState.overdue) {
      out.add(Finding(Area.service, HealthLevel.warn, '${d.item.name} : en retard', dueSummary(d)));
    } else if (d.state == DueState.soon) {
      out.add(Finding(Area.service, HealthLevel.info, '${d.item.name} : bientôt', dueSummary(d), todo: true));
    }
  }
  if (never.isNotEmpty) {
    out.add(Finding(Area.service, HealthLevel.info, 'À vérifier sur les factures',
        '${never.map((d) => d.item.name).join(' ; ')}. L\'âge ou le kilométrage de la voiture les demande, mais rien n\'est enregistré dans l\'appli.', todo: true));
  }
  if (due.isNotEmpty && due.every((d) => d.state == DueState.ok)) {
    out.add(const Finding(Area.service, HealthLevel.ok, 'Entretien à jour', 'D\'après ce qui est enregistré dans Travaux.'));
  }

  // --- Pas assez de données pour conclure ---------------------------------------
  final diesel = vehicle.fuel.toLowerCase().contains('diesel');
  final expected = <String, List<int>>{
    'Température du moteur': [0x05],
    'Température d\'huile': [0x5C],
    'Corrections du mélange': [0x07],
    'Débit ou pression d\'air': [0x10, 0x0B],
    if (!diesel) 'Sonde lambda amont': [0x14, 0x24, 0x34],
    if (!diesel) 'Sonde lambda aval': [0x15],
    if (diesel) 'Pression d\'injection': [0x23],
    'Tension du calculateur moteur': [0x42],
  };
  final unclear = <String>[
    ...power.missing,
    if (values.isNotEmpty)
      for (final e in expected.entries)
        if (!e.value.any(values.containsKey)) '${e.key} : la voiture ne donne pas cette mesure.',
    for (final f in out)
      if (f.area == Area.measures && f.level == HealthLevel.info && !f.detail.startsWith('Moteur froid')) '${f.title} (${f.value}) : ${f.detail}',
    for (final m in scan?.mil?.incomplete ?? const <ReadinessMonitor>[]) 'Autotest « ${m.name} » : la voiture ne l\'a pas encore terminé.',
    if (silent.isNotEmpty && present.isNotEmpty) 'Sans réponse, absents ou injoignables : ${silent.join(', ')}.',
    if (untranslated.isNotEmpty) 'Numéros de défaut constructeur sans traduction : ${untranslated.join(', ')}.',
    if (scan != null && scan.kmSinceClear == null && !values.containsKey(0x30)) 'Effacement récent des codes : la voiture ne donne pas cette information.',
    if (present.isNotEmpty && maxDtcKm == 0) 'Cohérence du kilométrage : aucun défaut daté pour comparer.',
    if (present.isNotEmpty && moduleVins.length < 2) 'Numéro de châssis des calculateurs : trop peu de réponses pour comparer.',
    if (km == null) 'Entretien au kilométrage : renseigne le kilométrage dans Mon garage.',
    if (!hasPrevious) 'Évolution : premier diagnostic complet de cette voiture, rien à comparer.',
  ];

  // --- Données brutes -------------------------------------------------------------
  final ff = scan?.freezeFrame;
  final tables = <ReportTable>[
    if (values.isNotEmpty)
      ReportTable('Toutes les mesures', [
        ['Mesure', 'Dernière', 'Mini', 'Maxi'],
        for (final p in pidDefs)
          if (values[p.pid] != null)
            [
              p.name,
              p.format(values[p.pid]!),
              for (final pick in [math.min<double>, math.max<double>]) p.format((history[p.pid] ?? [values[p.pid]!]).reduce(pick)),
            ],
      ]),
    if (tests.isNotEmpty)
      ReportTable('Tous les autotests', [
        ['Autotest', 'Mesuré', 'Mini', 'Maxi', 'Résultat'],
        for (final t in tests)
          ['${t.monitorName}, ${t.testName}', t.fmt(t.value), t.fmt(t.min), t.fmt(t.max), !t.passed ? 'Hors limite' : t.margin < 15 ? 'Proche de la limite' : 'Correct'],
      ]),
    if ((scan?.mil?.monitors ?? const []).isNotEmpty)
      ReportTable('Tests antipollution (contrôle technique)', [
        ['Test', 'État'],
        for (final m in scan!.mil!.monitors) [m.name, m.complete ? 'Terminé' : 'Pas terminé'],
      ]),
    if (ff != null && ff.values.isNotEmpty)
      ReportTable('État du moteur au moment du défaut${ff.dtc == null ? '' : ' ${ff.dtc}'}', [
        ['Mesure', 'Valeur'],
        for (final e in ff.values.entries)
          if (pidById[e.key] != null) [pidById[e.key]!.name, pidById[e.key]!.format(e.value)],
      ]),
    if (modules.isNotEmpty)
      ReportTable('Tous les calculateurs', [
        ['Calculateur', 'Réponse', 'Codes', 'Référence', 'VIN'],
        for (final x in modules)
          [
            '${x.module.address} ${x.module.name}',
            !x.present ? 'Sans réponse' : x.error != null ? 'Codes non lus' : 'Lu',
            x.present && x.error == null ? '${x.dtcs.length}' : '-',
            x.partNumber ?? '-',
            moduleVins[x.module.address] ?? '-',
          ],
      ]),
    if (due.isNotEmpty)
      ReportTable('Plan d\'entretien', [
        ['Opération', 'État', 'Détail'],
        for (final d in due)
          [d.item.name, d.lastDone == null && d.state == DueState.overdue ? 'À vérifier' : d.state.label, d.lastDone == null ? 'Aucune date enregistrée' : dueSummary(d)],
      ]),
  ];

  return CheckReport(
    inconclusive: unclear,
    tables: tables,
    date: date,
    key: key,
    label: vehicle.label,
    vin: vehicle.vin,
    km: km,
    score: scoreOf(out),
    findings: out,
    notRead: missing,
    values: Map.of(values),
    codes: codes.toList(),
    read: read,
  );
}

/// Note sur 100. Chaque domaine a un plafond, pour qu'une seule panne qui
/// déclenche dix codes n'écrase pas tout. L'entretien ne compte pas : il dit
/// ce qu'il faut faire, pas l'état du moment.
int scoreOf(List<Finding> f) {
  var score = 100;
  for (final a in Area.values) {
    if (a == Area.service) continue;
    final loss = f.where((x) => x.area == a).fold<int>(0, (n, x) => n + (x.level == HealthLevel.alert ? 15 : x.level == HealthLevel.warn ? 6 : 0));
    score -= math.min(loss, 40);
  }
  return math.max(0, score);
}

/// Ce qui a changé depuis le diagnostic précédent.
class CheckEvolution {
  CheckEvolution(this.previous, this.newCodes, this.goneCodes, this.drifts);
  final CheckReport previous;
  final List<String> newCodes;
  final List<String> goneCodes;

  /// (mesure, avant, maintenant, à surveiller)
  final List<(String, String, String, bool)> drifts;
}

/// Écart au-delà duquel une mesure a vraiment bougé.
const _driftLimits = <int, double>{0x07: 4, 0x09: 4, 0x34: 0.05, 0x24: 0.05};

CheckEvolution compareReports(CheckReport now, CheckReport before) {
  // Un calculateur muet cette fois-ci ne prouve pas que le défaut a disparu.
  bool both(String c) {
    final m = c.split('|').first;
    return now.read.contains(m) && before.read.contains(m);
  }

  bool idleWarm(CheckReport r) => (r.values[0x05] ?? 0) >= 75 && (r.values[0x0D] ?? 0) < 3 && (r.values[0x0C] ?? 0) > 300;
  return CheckEvolution(
    before,
    [for (final c in now.codes) if (both(c) && !before.codes.contains(c)) c.split('|').last],
    [for (final c in before.codes) if (both(c) && !now.codes.contains(c)) c.split('|').last],
    [
      if (idleWarm(now) && idleWarm(before))
        for (final e in now.values.entries)
          if (_driftLimits.containsKey(e.key) && before.values[e.key] != null)
            (
              pidById[e.key]!.label,
              pidById[e.key]!.format(before.values[e.key]!),
              pidById[e.key]!.format(e.value),
              (e.value - before.values[e.key]!).abs() >= _driftLimits[e.key]!,
            ),
    ],
  );
}

/// Bilan en texte : PDF et question à l'assistant.
String reportText(CheckReport r, {Vehicle? vehicle, CheckEvolution? evolution}) {
  final b = StringBuffer()
    ..writeln('VÉHICULE')
    ..writeln(vehicle?.detailsText ?? '${r.label}${r.vin.isEmpty ? '' : '\nVIN : ${r.vin}'}')
    ..writeln()
    ..writeln('RÉSULTAT')
    ..writeln('Note : ${r.score} sur 100, ${r.scoreLabel.toLowerCase()}${r.notRead.isEmpty ? '' : ' (note partielle, voir la fin)'}');
  if (evolution != null) {
    b
      ..writeln('Diagnostic précédent : ${evolution.previous.score} sur 100')
      ..writeln('Nouveaux codes : ${evolution.newCodes.isEmpty ? 'aucun' : evolution.newCodes.join(', ')}')
      ..writeln('Codes disparus : ${evolution.goneCodes.isEmpty ? 'aucun' : evolution.goneCodes.join(', ')}');
  }
  for (final a in Area.values) {
    final list = r.findings.where((f) => f.area == a).toList()..sort((x, y) => y.level.index.compareTo(x.level.index));
    if (list.isEmpty) continue;
    b
      ..writeln()
      ..writeln(a.label.toUpperCase());
    for (final f in list) {
      b.writeln('[${f.level.label}] ${f.title}${f.value.isEmpty ? '' : ' : ${f.value} (normal : ${f.normal})'}. ${f.detail}');
    }
  }
  final issues = vehicle == null ? const <KnownIssue>[] : knownIssuesFor(vehicle);
  if (issues.isNotEmpty) {
    b
      ..writeln()
      ..writeln('À CONTRÔLER À L\'OEIL SUR CE MODÈLE');
    for (final i in issues) {
      b.writeln('${i.title} : ${i.check}');
    }
  }
  void recap(String title, Iterable<String> lines, String none) {
    b
      ..writeln()
      ..writeln(title);
    if (lines.isEmpty) b.writeln(none);
    for (final l in lines) {
      b.writeln('- $l');
    }
  }

  recap('RÉCAPITULATIF : MAJEUR, À REGARDER TOUT DE SUITE', r.major.map((f) => f.title), 'Rien dans ce qui a été lu.');
  recap('RÉCAPITULATIF : MINEUR, À FAIRE', r.minor.map((f) => f.title), 'Rien dans ce qui a été lu.');
  recap('NON VÉRIFIÉ OU PAS ASSEZ DE DONNÉES', r.untested, 'Tout ce que l\'appli sait lire a répondu.');
  return b.toString().trimRight();
}

/// Lecture (ou effacement) des codes d'un calculateur, gardée pour l'historique.
class ModuleRead {
  ModuleRead(this.date, this.key, this.address, this.name, this.codes, {this.cleared = false});
  final DateTime date;
  final String key;
  final String address;
  final String name;

  /// [code, état]
  final List<List<String>> codes;
  final bool cleared;

  factory ModuleRead.fromScan(DateTime date, String key, ModuleScan x, {bool cleared = false}) =>
      ModuleRead(date, key, x.module.address, x.module.name, [for (final d in x.dtcs) [d.code, d.statusLabel]], cleared: cleared);

  Map<String, dynamic> toJson() => {
        'date': date.toIso8601String(),
        'key': key,
        'address': address,
        'name': name,
        'codes': codes,
        if (cleared) 'cleared': true,
      };

  factory ModuleRead.fromJson(Map<String, dynamic> j) => ModuleRead(
        DateTime.parse(j['date'] as String),
        '${j['key']}',
        '${j['address']}',
        '${j['name']}',
        [for (final c in (j['codes'] as List? ?? const [])) [for (final x in c as List) '$x']],
        cleared: j['cleared'] as bool? ?? false,
      );
}

/// Bilans complets et lectures des calculateurs, dans bilans.json.
class CheckStore {
  static const fileName = 'bilans.json';

  /// Clé des essais au simulateur : gardés en mémoire, jamais enregistrés.
  static const demoPrefix = 'SIMULATEUR:';
  static const maxReports = 30;
  static const maxReadsPerModule = 40;

  List<CheckReport> _reports = [];
  List<ModuleRead> _reads = [];

  /// Dernier test batterie de chaque véhicule.
  Map<String, BatteryTest> _battery = {};
  BatteryTest? batteryFor(String key) => _battery[key];

  /// Garde le test et complète le dernier bilan s'il date de moins d'un jour.
  Future<void> addBattery(BatteryTest t, Vehicle v) async {
    _battery[t.key] = t;
    final i = _reports.indexWhere((r) => r.key == t.key);
    if (i >= 0 && t.validFor(_reports[i].date)) _reports[i] = _reports[i].withBattery(t, v);
    await _save();
  }

  /// Du plus récent au plus ancien.
  List<CheckReport> reportsFor(String key) => _reports.where((r) => r.key == key).toList();

  /// Suivi de chaque code des calculateurs (présent, effacé, revenu, disparu).
  /// Chaque calculateur est suivi à part : un muet ne fait pas disparaître ses codes.
  List<CodeTrack> tracksFor(String key) => buildCodeTracks([
        for (final r in _reads)
          if (r.key == key)
            HistoryEntry(
              date: r.date,
              vehicleKey: '$key#${r.address}',
              vehicleLabel: r.name,
              vin: '',
              codes: [for (final c in r.codes) [...c, r.name]],
              milOn: false,
              cleared: r.cleared,
            ),
      ]);

  Future<void> load() async {
    final j = await AppStorage.readJson(fileName);
    if (j is! Map) return;
    try {
      final reports = [for (final r in (j['reports'] as List? ?? const [])) CheckReport.fromJson(Map<String, dynamic>.from(r as Map))];
      final reads = [for (final r in (j['reads'] as List? ?? const [])) ModuleRead.fromJson(Map<String, dynamic>.from(r as Map))];
      final battery = {
        for (final x in (j['battery'] as List? ?? const []))
          '${(x as Map)['key']}': BatteryTest.fromJson(Map<String, dynamic>.from(x)),
      };
      _battery = {for (final e in _battery.entries) if (e.key.startsWith(demoPrefix)) e.key: e.value, ...battery};
      _reports = [..._reports.where((r) => r.key.startsWith(demoPrefix)), ...reports];
      _reads = [..._reads.where((r) => r.key.startsWith(demoPrefix)), ...reads];
    } catch (_) {
      // Fichier abîmé : on garde ce qui est déjà en mémoire.
    }
  }

  Future<void> add(CheckReport r) async {
    _reports.insert(0, r);
    var n = 0;
    _reports.removeWhere((x) => x.key == r.key && ++n > maxReports);
    await _save();
  }

  Future<void> remove(CheckReport r) async {
    _reports.remove(r);
    await _save();
  }

  Future<void> addReads(List<ModuleRead> list) async {
    _reads.insertAll(0, list);
    final seen = <String, int>{};
    _reads.removeWhere((x) => (seen['${x.key}#${x.address}'] = (seen['${x.key}#${x.address}'] ?? 0) + 1) > maxReadsPerModule);
    await _save();
  }

  Future<void> _save() async {
    final reports = _reports.where((r) => !r.key.startsWith(demoPrefix));
    final reads = _reads.where((r) => !r.key.startsWith(demoPrefix));
    try {
      await AppStorage.writeJson(fileName, {
        'reports': [for (final r in reports) r.toJson()],
        'reads': [for (final r in reads) r.toJson()],
        'battery': [for (final t in _battery.values) if (!t.key.startsWith(demoPrefix)) t.toJson()],
      });
    } catch (_) {}
  }
}
