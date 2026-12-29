import 'dart:async';
import 'dart:io' show File;

import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'data/pricing.dart';
import 'data/autotest_store.dart';
import 'data/battery_test.dart';
import 'data/coding_store.dart';
import 'data/desktop_backup.dart';
import 'data/full_check.dart';
import 'data/mini_options.dart';
import 'core/mode06.dart';
import 'core/uds.dart';
import 'data/identify.dart';
import 'data/car_photo.dart';
import 'data/cloud_sync.dart';
import 'data/vehicle_docs.dart';
import 'data/storage.dart';

import 'ai/providers.dart';
import 'core/cable_type.dart';
import 'core/elm327.dart';
import 'core/enet_transport.dart';
import 'core/obd_parser.dart';
import 'core/ports_native.dart' if (dart.library.js_interop) 'core/ports_web.dart';
import 'core/simulator_transport.dart';
import 'core/transport.dart';
import 'data/history.dart';
import 'data/garage.dart';
import 'data/maintenance.dart';
import 'data/dtc_database.dart';
import 'data/vehicle.dart';
import 'live_controller.dart';

enum ConnState { disconnected, connecting, connected }

/// État global du logiciel : connexion, véhicule, résultats de lecture.
class AppState extends ChangeNotifier {
  CableType cable = CableType.elm327Bluetooth;
  List<PortInfo> ports = [];
  String? portName;

  /// 0 = détection automatique.
  int baud = 0;

  ConnState conn = ConnState.disconnected;
  Elm327? elm;
  String? error;
  String battery = '';
  final List<String> log = [];

  /// Véhicules de l'utilisateur.
  final Garage garage = Garage();

  /// Entretien et interventions.
  final MaintenanceStore maintenance = MaintenanceStore();

  final Vehicle _empty = Vehicle(id: 'aucun');

  /// Question préparée pour l'assistant IA depuis un autre écran.
  String? assistantDraft;

  /// Boutique : codes choisis -> pièces cochées (gardé pendant la session).
  final Map<String, Set<String>> shop = {};

  /// Réglages de l'IA et conversation en cours.
  AiSettings ai = AiSettings();
  final List<ChatMessage> chat = [];

  Future<void> saveAi(AiSettings s) async {
    ai = s;
    await s.save();
    notifyListeners();
  }

  /// Véhicule sélectionné (fiche vide si le garage est vide).
  Vehicle get vehicle => garage.selected ?? _empty;

  /// Les codes P1xxx, P3xxx et U1xxx n'ont pas le même sens selon la marque.
  @override
  void notifyListeners() {
    DtcDatabase.instance.bmw = isBmwGroup(vehicle);
    super.notifyListeners();
  }

  /// Données en direct.
  final LiveController live = LiveController();

  /// Historique des diagnostics.
  final HistoryStore history = HistoryStore();

  ScanResult? scan;

  /// Autotests embarqués (service 06) et leur historique limité.
  final AutotestStore autotests = AutotestStore();
  final CodingStore coding = CodingStore();

  /// Fiches des calculateurs (références et codage), lues à la demande.
  List<ModuleIdentity> identities = [];
  bool expertMode = false;
  List<MonitorTest> monitorTests = [];
  DateTime? monitorTestsAt;

  /// Diagnostic constructeur : résultat du scan des calculateurs.
  List<ModuleScan> moduleScans = [];
  DateTime? moduleScanAt;
  String? moduleProgress;

  /// Dernier bilan santé : valeurs et petites séries (pour les sondes lambda).
  Map<int, double> healthValues = {};
  Map<int, List<double>> healthHistory = {};
  DateTime? healthAt;

  static const healthPids = [
    0x0C, 0x0D, 0x05, 0x04, 0x06, 0x07, 0x08, 0x09, 0x10, 0x0B,
    0x0F, 0x46, 0x14, 0x15, 0x24, 0x34, 0x42, 0x5C, 0x23, 0x2F, 0x1F, 0x30,
  ];
  bool _busy = false;

  /// Occupé : une lecture, ou le diagnostic complet entre deux lectures.
  bool get busy => _busy || checking;
  set busy(bool v) => _busy = v;

  /// Diagnostic complet en cours : étape (1 à [checkSteps]) et son nom.
  bool checking = false;
  bool _stopCheck = false;
  int checkStep = 0;
  String checkLabel = '';
  static const checkSteps = 4;

  /// Bilans complets et historique des codes des calculateurs.
  final CheckStore checks = CheckStore();
  DateTime? lastScan;

  /// Synchronisation avec la version en ligne (même compte que dIAy).
  late final CloudSync sync = CloudSync(onRemoteChange: reloadSyncedData);

  /// Documents de Nido du compte connecté (photo, carte grise, factures…), ou null.
  VehicleDocs? get docs {
    final c = sync.connectedClient;
    final u = sync.userId;
    return c == null || u == null ? null : VehicleDocs(c, u);
  }

  /// Version en ligne (navigateur, téléphone) : compagnon du logiciel du PC.
  static const online = kIsWeb;

  /// Une vraie interface peut être branchée : logiciel PC, ou version en ligne
  /// ouverte dans l'appli mère « Nido » sur ordinateur (pont natif).
  static final bool hasCable = !kIsWeb || bridgeAvailable;

  /// Données arrivées d'un autre appareil : on relit les fichiers.
  Future<void> reloadSyncedData() async {
    await garage.load();
    await maintenance.load();
    await history.load();
    await checks.load();
    notifyListeners();
  }

  Future<void> load() async {
    final prefs = await SharedPreferences.getInstance();
    final c = prefs.getString('cable');
    cable = CableType.values.firstWhere((e) => e.name == c, orElse: () => CableType.elm327Bluetooth);
    if (!hasCable) cable = CableType.simulator;
    portName = prefs.getString('port');
    baud = prefs.getInt('baud') ?? 0;
    garageHourlyRate = prefs.getDouble('hourlyRate') ?? garageHourlyRate;
    await garage.load();
    AiSettings.portalKeyPreview = sync.portalKeyPreview;
    AiSettings.portalToken = sync.accessToken;
    AiSettings.relayUrl = CloudSync.relayUrl;
    AiSettings.relayHeaders = CloudSync.relayHeaders;
    ai = await AiSettings.load();
    await maintenance.load();
    await autotests.load();
    await checks.load();
    await coding.load();
    await learned.load();
    await live.loadPrefs();
    await history.load();
    refreshPorts();
    AppStorage.onWrite = sync.markDirty;
    // Photo et documents du véhicule : Documents de Nido, quand on est connecté.
    CarPhotos.cloud = () => docs;
    await sync.init();
    // Connecté : la clé API peut venir de « Nido ».
    if (sync.signedIn) {
      ai = await AiSettings.load();
      notifyListeners();
    }
    // Connexion ou déconnexion pendant l'utilisation : la clé du portail apparaît ou disparaît.
    var signedIn = sync.signedIn;
    sync.addListener(() async {
      if (sync.signedIn == signedIn) return;
      signedIn = sync.signedIn;
      ai = await AiSettings.load();
      notifyListeners();
    });
  }

  Future<void> setHourlyRate(double r) async {
    garageHourlyRate = r;
    (await SharedPreferences.getInstance()).setDouble('hourlyRate', r);
    notifyListeners();
  }

  Future<void> _save() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('cable', cable.name);
    if (portName != null) await prefs.setString('port', portName!);
    await prefs.setInt('baud', baud);
  }

  Future<void> refreshPorts() async {
    try {
      ports = await listSerialPortsAsync();
    } catch (e) {
      ports = [];
      error = 'Impossible de lister les ports : $e';
    }
    if (portName != null && !ports.any((p) => p.name == portName)) {
      portName = null;
    }
    portName ??= _preferredPort();
    notifyListeners();
  }

  String? _preferredPort() {
    if (ports.isEmpty) return null;
    if (cable == CableType.elm327Bluetooth) {
      return ports.firstWhere((p) => p.isBluetooth, orElse: () => ports.first).name;
    }
    return ports.firstWhere((p) => !p.isBluetooth, orElse: () => ports.first).name;
  }

  void setCable(CableType c) {
    cable = c;
    portName = _preferredPort();
    _save();
    notifyListeners();
  }

  void setPort(String? p) {
    portName = p;
    _save();
    notifyListeners();
  }

  void setBaud(int b) {
    baud = b;
    _save();
    notifyListeners();
  }

  void _log(String line) {
    log.add(line);
    if (log.length > 500) log.removeRange(0, log.length - 500);
    notifyListeners();
  }

  Future<void> connect() async {
    error = null;
    if (!cable.supported) {
      error = cable.help;
      notifyListeners();
      return;
    }
    if (cable.usesSerialPort && portName == null) {
      error = 'Choisis un port COM.';
      notifyListeners();
      return;
    }
    if (cable == CableType.enet && kIsWeb) {
      error = 'Le câble ENET marche seulement avec le logiciel du PC.';
      notifyListeners();
      return;
    }
    conn = ConnState.connecting;
    notifyListeners();

    final rates = cable == CableType.simulator || cable == CableType.kklVag || cable == CableType.enet
        ? [0]
        : (baud == 0 ? autoBaudRates : [baud]);
    Object? lastError;
    for (final rate in rates) {
      final Transport t = switch (cable) {
        CableType.simulator => SimulatorTransport(),
        CableType.kklVag => KklTransport(portName!),
        CableType.enet => EnetTransport(),
        _ => SerialTransport(portName!, baudRate: rate),
      };
      final candidate = Elm327(t, log: _log);
      try {
        if (rate != 0) _log('— Essai à $rate bauds sur $portName');
        await t.open();
        await candidate.initialize();
        elm = candidate;
        try {
          battery = await candidate.batteryVoltage();
        } catch (_) {
          battery = '';
        }
        conn = ConnState.connected;
        if (rate != 0 && baud == 0) {
          _log('— Adaptateur trouvé à $rate bauds');
        }
        notifyListeners();
        // Les lectures se suivent : d'abord les PIDs disponibles, puis la fiche véhicule.
        unawaited(() async {
          await live.attach(candidate);
          // Démo en ligne : la fausse voiture ne doit pas modifier le vrai garage.
          if (hasCable) await identifyVehicle();
        }());
        return;
      } catch (e) {
        lastError = e;
        _log('— Échec : $e');
        await t.close();
        // Une erreur de véhicule (contact coupé…) ne dépend pas de la vitesse.
        if (e is ObdException) break;
      }
    }
    conn = ConnState.disconnected;
    error = 'Connexion impossible : $lastError';
    notifyListeners();
  }

  Future<void> disconnect() async {
    await live.detach();
    await elm?.close();
    elm = null;
    conn = ConnState.disconnected;
    notifyListeners();
  }

  /// Mesure les valeurs du bilan santé pendant [duration].
  Future<void> sampleHealth({Duration duration = const Duration(seconds: 12)}) async {
    final e = elm;
    if (e == null) return;
    await live.stop();
    busy = true;
    error = null;
    notifyListeners();
    try {
      final pids = live.supported.isEmpty ? healthPids : healthPids.where(live.supported.contains).toList();
      final values = <int, double>{};
      final hist = <int, List<double>>{};
      final end = DateTime.now().add(duration);
      while (DateTime.now().isBefore(end)) {
        final v = await e.readPids(pids);
        values.addAll(v);
        v.forEach((k, x) => hist.putIfAbsent(k, () => []).add(x));
        healthValues = Map.of(values);
        healthHistory = hist;
        healthAt = DateTime.now();
        notifyListeners();
      }
    } catch (err) {
      error = 'Bilan interrompu : $err';
    } finally {
      busy = false;
      notifyListeners();
    }
  }

  /// Enregistre des valeurs en direct pendant [seconds] secondes (tests
  /// guidés). [progress] reçoit la part écoulée et les dernières valeurs.
  Future<Map<int, List<double>>> recordPids(List<int> pids, int seconds,
      {void Function(double done, Map<int, double> last)? progress}) async {
    final e = elm;
    final hist = <int, List<double>>{};
    if (e == null) return hist;
    await live.stop();
    busy = true;
    error = null;
    notifyListeners();
    try {
      final start = DateTime.now();
      final total = Duration(seconds: seconds);
      while (DateTime.now().difference(start) < total) {
        final v = await e.readPids(pids);
        v.forEach((k, x) => hist.putIfAbsent(k, () => []).add(x));
        progress?.call(DateTime.now().difference(start).inMilliseconds / total.inMilliseconds, v);
        if (v.isEmpty) await Future<void>.delayed(const Duration(milliseconds: 200));
      }
    } catch (err) {
      error = 'Mesure interrompue : $err';
    } finally {
      busy = false;
      notifyListeners();
    }
    return hist;
  }

  /// Valeurs du moment pour l'assistant IA : le direct s'il tourne, sinon une
  /// lecture rapide des valeurs utiles.
  Future<Map<int, double>> snapshotForAi() async {
    if (live.running && live.values.isNotEmpty) return Map.of(live.values);
    final e = elm;
    if (e == null || conn != ConnState.connected || busy) return healthValues;
    try {
      final pids = live.supported.isEmpty ? healthPids : healthPids.where(live.supported.contains).toList();
      final v = await e.readPids(pids);
      healthValues = {...healthValues, ...v};
      healthAt = DateTime.now();
      return v;
    } catch (_) {
      return healthValues;
    }
  }

  /// Ce que la dernière connexion a rempli dans la fiche (affiché dans Mon garage).
  String? identifyInfo;

  void dismissIdentifyInfo() {
    identifyInfo = null;
    notifyListeners();
  }

  /// Change à chaque remplissage automatique, pour rafraîchir le formulaire.
  int garageRevision = 0;

  /// Lit VIN, compteur, carburant, moteur et boîte, choisit le bon véhicule
  /// du garage et complète sa fiche.
  Future<void> identifyVehicle() async {
    final e = elm;
    if (e == null || busy) return;
    busy = true;
    notifyListeners();
    try {
      String? vin;
      int? odo;
      int? fuel;
      String? engineName, gearboxName;
      try {
        vin = await e.readVin();
      } catch (_) {}
      // Mini : la passerelle donne aussi le VIN (indispensable par le câble ENET).
      if (vin == null && e.canUds && (e.enet || isMini(vehicle.make))) {
        try {
          vin = await e.readBmwVin();
        } catch (_) {}
      }
      try {
        odo = (await e.readPids(const [0xA6]))[0xA6]?.round();
      } catch (_) {}
      fuel = await e.readFuelType();

      // Quel véhicule ? Celui du garage qui a ce VIN, sinon un nouveau si le
      // véhicule choisi a déjà un autre VIN.
      final v17 = vin?.trim().toUpperCase();
      String? switched;
      if (v17 != null && v17.length == 17) {
        final match = garage.vehicles.where((x) => x.vin.toUpperCase() == v17).toList();
        if (match.isNotEmpty) {
          if (garage.selected?.id != match.first.id) {
            await garage.select(match.first.id);
            shop.clear();
            switched = 'Véhicule reconnu par son VIN : ${match.first.label}.';
          }
        } else if (garage.selected == null || garage.selected!.vin.isNotEmpty) {
          await garage.add(Vehicle());
          switched = 'Nouveau véhicule détecté : ajouté à Mon garage.';
        }
      }
      final v = garage.selected;
      if (v == null) return;

      final make = v.make.isNotEmpty ? v.make : (decodeVin(v17 ?? '').make ?? '');
      final modules = modulesForMake(make);
      if (identical(modules, vagModules) && e.canUds) {
        engineName = await e.readUdsText(vagModules.firstWhere((m) => m.address == '01'), 'F197');
        gearboxName = await e.readUdsText(vagModules.firstWhere((m) => m.address == '02'), 'F197');
        try {
          await e.restoreObd();
        } catch (_) {}
      }
      final changes = applyIdentity(
        v,
        CarIdentity(vin: v17, odometerKm: odo, fuelCode: fuel, engineName: engineName, gearboxName: gearboxName),
      );
      if (changes.isNotEmpty) {
        await garage.update(v);
        garageRevision++;
      }
      final parts = [
        ?switched,
        if (changes.isNotEmpty) 'Mis à jour depuis la voiture : ${changes.join(', ')}.',
        if (odo == null) 'Cette voiture ne transmet pas son kilométrage par la prise OBD : saisis-le à la main.',
      ];
      identifyInfo = parts.isEmpty ? null : parts.join(' ');
      _log('— Fiche véhicule : ${identifyInfo ?? 'rien à mettre à jour'}');
      // Photo du modèle, téléchargée une fois (Wikipédia) si internet est là.
      if (v.make.isNotEmpty && v.model.isNotEmpty) {
        unawaited(() async {
          await CarPhotos().fetchModel(v);
        }());
      }
    } finally {
      busy = false;
      notifyListeners();
    }
  }

  /// Présence et codes de chaque calculateur, gardés dans l'historique.
  Future<void> _scanAll(Elm327 e, List<UdsModule> modules) async {
    for (final m in modules) {
      moduleProgress = 'Interrogation : ${m.name}…';
      notifyListeners();
      moduleScans = [...moduleScans, await e.scanModule(m)];
    }
    final now = moduleScanAt = DateTime.now();
    if (!hasCable) return;
    await checks.addReads([
      for (final x in moduleScans)
        if (x.present && x.error == null) ModuleRead.fromScan(now, codingKey, x),
    ]);
  }

  void stopFullCheck() {
    _stopCheck = true;
    notifyListeners();
  }

  /// Diagnostic complet : moteur, mesures, autotests, tous les calculateurs,
  /// puis bilan comparé à l'entretien et aux diagnostics précédents. Ne modifie
  /// rien dans la voiture. Une étape impossible est notée « non vérifiée ».
  /// Renvoie le bilan, ou null ([error] dit pourquoi).
  Future<CheckReport?> runFullCheck({Duration measure = const Duration(seconds: 12)}) async {
    final e = elm;
    if (e == null || busy) return null;
    checking = true;
    _stopCheck = false;
    error = null;
    scan = null;
    healthValues = {};
    healthHistory = {};
    monitorTests = [];
    moduleScans = [];
    final v = vehicle;
    final key = codingKey;
    final statedKm = v.mileage;
    final notRead = <String>[];
    final details = <String, DtcDetails>{};
    final vins = <String, String>{};

    bool stopped() {
      if (_stopCheck) error = 'Diagnostic arrêté : rien n\'a été enregistré.';
      if (vehicle.id != v.id) error = 'Le véhicule choisi a changé pendant le diagnostic : relance-le.';
      if (elm != e) error = 'La connexion a été coupée pendant le diagnostic.';
      return error != null;
    }

    /// Une étape : son erreur est notée, puis on continue.
    Future<bool> step(int n, String label, String what, Future<void> Function() run) async {
      checkStep = n;
      checkLabel = label;
      notifyListeners();
      try {
        await run();
      } catch (err) {
        error = '$err';
      }
      if (error != null) notRead.add('$what : $error');
      error = null;
      return !stopped();
    }

    try {
      if (!_simulated && v.vin.isNotEmpty) {
        checkLabel = 'Reconnaissance de la voiture';
        notifyListeners();
        String? car;
        try {
          car = await e.readVin();
        } catch (_) {}
        if (car == null && e.canUds && isMini(v.make)) car = await e.readBmwVin();
        if (car != null && car.trim().toUpperCase() != v.vin.toUpperCase()) {
          error = 'La voiture branchée n\'est pas « ${v.label} » : choisis la bonne dans Mon garage.';
          return null;
        }
      }
      if (!await step(1, 'Codes du moteur', 'Codes du moteur', readCodes)) return null;
      if (!await step(2, 'Mesures du moteur', 'Mesures du moteur', () => sampleHealth(duration: measure))) return null;
      if (healthValues.isEmpty) {
        if (!notRead.any((x) => x.startsWith('Mesures'))) notRead.add('Mesures du moteur : la voiture n\'a rien renvoyé.');
      } else if ((healthValues[0x0C] ?? 0) < 300) {
        notRead.add('Mesures moteur tournant : le moteur était coupé. Relance le diagnostic moteur chaud, au ralenti.');
      } else if ((healthValues[0x05] ?? 90) < 75) {
        notRead.add('Mesures moteur chaud : le moteur était encore froid. Relance le diagnostic après 15 minutes de route.');
      }
      if (!await step(3, 'Autotests de la voiture', 'Autotests', readMonitorTests)) return null;
      final modules = modulesForMake(v.make);
      final ok = await step(4, 'Tous les calculateurs', 'Autres calculateurs (freins, airbags, habitacle…)', () async {
        if (modules == null) throw 'disponible seulement pour $supportedMakesText';
        if (!e.canUds) throw 'impossible avec ce véhicule et cet adaptateur';
        await live.stop();
        try {
          await _scanAll(e, modules);
          for (final x in moduleScans.where((x) => x.present)) {
            if (_stopCheck) return;
            moduleProgress = 'Détails : ${x.module.name}…';
            notifyListeners();
            final vin = await e.readModuleVin(x.module);
            if (vin != null) vins[x.module.address] = vin;
            for (final d in x.dtcs.take(15)) {
              details[moduleCodeKey(x.module, d)] = await e.readDtcDetails(x.module, d);
            }
          }
          if (!moduleScans.any((x) => x.present)) throw 'aucun n\'a répondu';
        } finally {
          moduleProgress = null;
          try {
            await e.restoreObd();
          } catch (_) {}
        }
      });
      if (!ok) return null;
      if (scan == null && healthValues.isEmpty && !moduleScans.any((x) => x.present)) {
        error = 'La voiture ne répond pas : contact mis, adaptateur bien enfoncé, puis réessaie. ${notRead.first}';
        return null;
      }
      final report = buildFullCheck(
        vehicle: v,
        key: key,
        date: DateTime.now(),
        scan: scan,
        values: healthValues,
        history: healthHistory,
        tests: monitorTests,
        modules: moduleScans,
        details: details,
        moduleVins: vins,
        due: computeDue(v, maintenance.planFor(v), maintenance.jobsFor(v.id)),
        notRead: notRead,
        statedKm: statedKm,
        battery: checks.batteryFor(key),
        hasPrevious: checks.reportsFor(key).isNotEmpty,
      );
      await checks.add(report);
      return report;
    } finally {
      checking = false;
      checkLabel = '';
      moduleProgress = null;
      notifyListeners();
    }
  }

  /// Dernier bilan complet du véhicule choisi, et celui d'avant.
  /// Téléphone ou voiture débranchée : les vrais bilans d'abord, pas la démo.
  String get _checksKey {
    final real = HistoryEntry.keyFor(vehicle);
    return conn == ConnState.connected || checks.reportsFor(real).isEmpty ? codingKey : real;
  }

  List<CheckReport> get reports => checks.reportsFor(_checksKey);

  /// Historique des codes : moteur, puis chaque calculateur.
  List<CodeTrack> get allTracks => [
        if (!_checksKey.startsWith(CheckStore.demoPrefix)) ...history.tracks.where((t) => t.vehicleKey == _checksKey),
        ...checks.tracksFor(_checksKey),
      ];

  /// Résultat du test batterie guidé : ajouté au dernier diagnostic complet.
  Future<void> saveBatteryTest(BatteryTest t) async {
    if (t.key != codingKey) return; // autre véhicule choisi entre-temps
    await checks.addBattery(t, vehicle);
    notifyListeners();
  }

  Future<void> removeReport(CheckReport r) async {
    await checks.remove(r);
    notifyListeners();
  }

  /// Scanne tous les calculateurs connus pour la marque du véhicule.
  Future<void> scanModules() async {
    final e = elm;
    final modules = modulesForMake(vehicle.make);
    if (e == null || modules == null) return;
    if (!e.canUds) {
      error = 'Ce véhicule ne dialogue pas en CAN 11 bits : diagnostic constructeur impossible avec cet adaptateur.';
      notifyListeners();
      return;
    }
    await live.stop();
    busy = true;
    error = null;
    moduleScans = [];
    notifyListeners();
    try {
      await _scanAll(e, modules);
      // Fiche de chaque calculateur présent (références et codage) : sert à
      // savoir si des options sont disponibles.
      final ids = <ModuleIdentity>[];
      for (final x in moduleScans.where((x) => x.present)) {
        moduleProgress = 'Lecture de la fiche : ${x.module.name}…';
        notifyListeners();
        final id = await _identity(e, x.module);
        if (id != null) ids.add(id);
      }
      identities = ids;
      await refreshBackups();
    } catch (err) {
      error = '$err';
    } finally {
      moduleProgress = null;
      try {
        await e.restoreObd();
      } catch (_) {}
      busy = false;
      notifyListeners();
    }
  }

  /// Fiche d'un calculateur. Mini : la première lecture cherche les blocs de
  /// codage (quelques minutes), les suivantes relisent seulement ceux trouvés.
  Future<ModuleIdentity?> _identity(Elm327 e, UdsModule m) {
    if (!m.isBmw) return e.readIdentity(m);
    final known = identities.where((i) => i.module.address == m.address).firstOrNull?.blocks.keys.toList() ??
        codingRecord.originalBlocks(m.address).keys.toList();
    final ids = known.isEmpty ? Elm327.bmwBlockIds : known;
    return e.readBmwIdentity(m, ids: ids, progress: (n) {
      if (n % 16 != 0) return;
      moduleProgress = 'Lecture du codage : ${m.name}, $n sur ${ids.length}…';
      notifyListeners();
    });
  }

  bool get _simulated => cable == CableType.simulator;

  /// Le simulateur a ses propres sauvegardes : il ne doit jamais se mélanger
  /// à celles d'une vraie voiture.
  Vehicle get _backupVehicle =>
      _simulated ? Vehicle(id: 'simulateur-${vehicle.id}', make: 'Simulateur', model: vehicle.make) : vehicle;

  String get codingKey => _simulated ? '${CheckStore.demoPrefix}${vehicle.id}' : HistoryEntry.keyFor(vehicle);
  CodingRecord get codingRecord => coding.recordFor(codingKey);

  /// Exécute une opération sur les calculateurs (arrêt du direct, retour au
  /// dialogue OBD ensuite).
  Future<T?> _withModules<T>(Future<T> Function(Elm327 e) run) async {
    final e = elm;
    if (e == null) {
      error = 'Non connecté.';
      notifyListeners();
      return null;
    }
    await live.stop();
    busy = true;
    error = null;
    notifyListeners();
    try {
      return await run(e);
    } catch (err) {
      error = '$err';
      return null;
    } finally {
      moduleProgress = null;
      try {
        await e.restoreObd();
      } catch (_) {}
      busy = false;
      notifyListeners();
    }
  }

  /// Lit la fiche (références, codage) de chaque calculateur présent.
  Future<void> readIdentities() async {
    final modules = modulesForMake(vehicle.make);
    if (modules == null) return;
    final present = moduleScans.where((x) => x.present).map((x) => x.module).toList();
    await _withModules((e) async {
      final out = <ModuleIdentity>[];
      for (final m in present.isEmpty ? modules : present) {
        moduleProgress = 'Lecture de la fiche : ${m.name}…';
        notifyListeners();
        final id = await _identity(e, m);
        if (id != null) out.add(id);
      }
      identities = out;
      await refreshBackups();
    });
  }

  bool get hasCodableModules => identities.any((i) => i.hasCoding);

  /// Sauvegardes trouvées sur le bureau pour ce véhicule.
  List<CodingBackup> backups = [];
  String? backupFolder;

  Future<void> refreshBackups() async {
    if (!DesktopBackups.available) return;
    try {
      backups = await DesktopBackups.list(_backupVehicle, codingKey);
      backupFolder = backups.isEmpty ? null : File(backups.first.path).parent.parent.path;
    } catch (_) {
      backups = [];
      backupFolder = null;
    }
    notifyListeners();
  }

  /// Écrit de nouveaux blocs de codage, un calculateur après l'autre.
  ///
  /// Sauvegarde d'abord sur le bureau (sans sauvegarde, pas d'écriture). Si une
  /// écriture échoue, tout ce qui vient d'être écrit est remis comme avant.
  Future<String?> applyBlocks(Map<String, Map<String, List<int>>> changes, String label, {bool logChange = true}) async {
    final plan = <(ModuleIdentity, Map<String, List<int>>)>[];
    for (final e in changes.entries) {
      final id = identities.where((i) => i.module.address == e.key).firstOrNull;
      if (id == null) return 'Lis d\'abord les calculateurs (bouton « Lire les calculateurs »).';
      final diff = {
        for (final b in e.value.entries)
          if (id.allBlocks[b.key] != null && hexOf(id.allBlocks[b.key]!) != hexOf(b.value)) b.key: b.value,
      };
      if (diff.isEmpty) continue;
      if (!id.writable) return '${id.module.name} : ce calculateur est en lecture seule.';
      if (diff.entries.any((b) => id.allBlocks[b.key]!.length != b.value.length)) return '${id.module.name} : longueur de codage différente, rien n\'a été écrit.';
      plan.add((id, diff));
    }
    if (plan.isEmpty) return null;
    if (!DesktopBackups.available && plan.any((p) => p.$1.module.isBmw)) {
      return 'Les options de la Mini se modifient avec le logiciel du PC, qui garde les sauvegardes sur le bureau.';
    }
    final v = _backupVehicle;
    final key = codingKey;
    final failure = await _withModules<String>((e) async {
      // La voiture branchée est-elle bien celle choisie dans le garage ?
      if (!_simulated && v.vin.isNotEmpty) {
        final car = plan.first.$1.module.isBmw ? await e.readBmwVin() : await e.readVin();
        if (car != null && car.trim().toUpperCase() != v.vin.toUpperCase()) {
          return 'La voiture branchée n\'est pas « ${v.label} » : choisis la bonne dans Mon garage. Rien n\'a été modifié.';
        }
      }
      if (DesktopBackups.available) {
        try {
          await DesktopBackups.before(v, key, identities);
        } catch (err) {
          return 'Sauvegarde impossible sur le bureau, rien n\'a été modifié : $err';
        }
      }
      await coding.saveOriginal(key, [for (final i in identities) if (i.hasCoding) i.toJson()]);

      final done = <(ModuleIdentity, String)>[];
      String? problem;
      Future<String?> write(ModuleIdentity id, String did, List<int> data) async {
        if (id.module.isBmw) return e.writeBlock(id.module, did, data);
        return (await e.writeCoding(id.module, data)).error;
      }

      outer:
      for (final (id, blocks) in plan) {
        for (final b in blocks.entries) {
          done.add((id, b.key)); // même en cas d'échec : l'état réel est incertain
          try {
            problem = await write(id, b.key, b.value);
          } catch (err) {
            problem = '$err';
          }
          if (problem != null) {
            problem = '${id.module.name} : $problem';
            break outer;
          }
        }
      }
      if (problem != null) {
        final stuck = <String>{};
        for (final (id, did) in done.reversed) {
          try {
            if (await write(id, did, id.allBlocks[did]!) != null) stuck.add(id.module.name);
          } catch (_) {
            stuck.add(id.module.name);
          }
        }
        problem += stuck.isEmpty
            ? '\nTout a été remis comme avant.'
            : '\nAttention, retour en arrière non confirmé pour : ${stuck.join(', ')}. Relis les calculateurs, puis restaure « ${BackupKind.temporary.label} ».';
      }
      for (final (id, _) in plan) {
        if (id.module.isBmw) await e.resetModule(id.module);
      }
      return problem ?? '';
    });
    if (failure == null) return '${error ?? 'Échec.'}\nRelis les calculateurs pour vérifier leur état.';
    if (failure.isNotEmpty) return failure;

    for (final (id, blocks) in plan) {
      if (logChange) {
        await coding.addChange(
            key,
            CodingChange(
                id.module.address,
                CodingChange.encode({for (final k in blocks.keys) k: hexOf(id.allBlocks[k]!)}),
                CodingChange.encode({for (final b in blocks.entries) b.key: hexOf(b.value)}),
                label,
                DateTime.now()));
      }
      identities = [
        for (final i in identities) i.module.address == id.module.address ? i.withBlocks({...i.allBlocks, ...blocks}) : i,
      ];
    }
    String? warning;
    if (DesktopBackups.available) {
      try {
        await DesktopBackups.after(v, key, identities, label);
      } catch (e) {
        warning = 'Modification écrite, mais sa sauvegarde sur le bureau a échoué : $e';
      }
    }
    await refreshBackups();
    return warning;
  }

  /// Écrit un nouveau codage long (VAG).
  Future<String?> writeModuleCoding(ModuleIdentity id, List<int> newCoding, String label, {bool logChange = true}) async {
    if (id.coding == null) return 'Ce calculateur ne donne pas de codage.';
    return applyBlocks({id.module.address: {'0600': newCoding}}, label, logChange: logChange);
  }

  /// Change un bit du codage (interrupteur d'une option).
  Future<String?> setCodingBit(ModuleIdentity id, int byte, int bit, bool on, String label) {
    final c = List<int>.of(id.coding!);
    c[byte] = on ? c[byte] | (1 << bit) : c[byte] & ~(1 << bit);
    return writeModuleCoding(id, c, '${on ? 'ajout' : 'retrait'} $label');
  }

  /// Annule la dernière modification de codage.
  Future<String?> undoLastCoding() async {
    final last = codingRecord.changes.isEmpty ? null : codingRecord.changes.last;
    if (last == null) return 'Aucune modification à annuler.';
    final blocks = {for (final e in CodingChange.decode(last.before).entries) e.key: bytesOf(e.value)};
    final err = await applyBlocks({last.address: blocks}, 'annulation ${last.label}', logChange: false);
    if (err == null) await coding.popChange(codingKey);
    notifyListeners();
    return err;
  }

  /// Remet tous les calculateurs modifiés dans leur codage d'origine.
  Future<String?> restoreOriginalCoding() async {
    final r = codingRecord;
    if (!r.hasBackup) return 'Aucune sauvegarde : rien n\'a encore été modifié.';
    final err = await applyBlocks({
      for (final id in identities.where((i) => i.writable))
        id.module.address: {for (final e in r.originalBlocks(id.module.address).entries) e.key: bytesOf(e.value)},
    }, 'retour origine', logChange: false);
    if (err == null) {
      r.changes.clear();
      await coding.save();
    }
    notifyListeners();
    return err;
  }

  /// Remet la voiture dans l'état d'une sauvegarde du bureau.
  Future<String?> restoreBackup(CodingBackup b) async {
    if (identities.isEmpty) return 'Lis d\'abord les calculateurs.';
    if (b.vin.isNotEmpty && vehicle.vin.isNotEmpty && b.vin != vehicle.vin) return 'Cette sauvegarde vient d\'une autre voiture.';
    final changes = <String, Map<String, List<int>>>{};
    for (final m in b.modules) {
      final id = identities.where((i) => i.module.address == m.address).firstOrNull;
      if (id == null) return '${m.name} ne répond pas : rien n\'a été modifié.';
      if (!m.matches(id)) return '${m.name} a changé de version depuis cette sauvegarde : rien n\'a été modifié.';
      if (id.writable) changes[m.address] = m.blocks;
    }
    return applyBlocks(changes, b.kind == BackupKind.first ? 'retour origine' : 'retour a ${b.label}');
  }

  /// Positions des options de la Mini repérées sur la voiture.
  final LearnedOptions learned = LearnedOptions();

  /// Repérage en cours : option et lecture faite avant de la changer.
  (MiniOption, List<ModuleIdentity>)? learning;

  /// Étape 1 : lire la voiture avant de changer l'option.
  Future<String?> startLearning(MiniOption o) async {
    await readIdentities();
    if (error != null) return error;
    learning = (o, identities);
    notifyListeners();
    return null;
  }

  /// Étape 2 : relire, comparer et retenir la position de l'option.
  Future<String?> finishLearning({required bool activated}) async {
    final (o, before) = learning!;
    await readIdentities();
    if (error != null) return error;
    final r = learnOption(o, before, identities, activated: activated);
    if (r.found == null) return r.error;
    await learned.add(r.found!);
    learning = null;
    notifyListeners();
    return null;
  }

  void cancelLearning() {
    learning = null;
    notifyListeners();
  }

  Future<String?> setMiniOption(MiniOption o, LearnedOption l, bool on) async {
    final id = identities.where(l.appliesTo).firstOrNull;
    if (id == null) return 'Lis d\'abord les calculateurs.';
    return applyBlocks({id.module.address: l.blocksFor(id, on)}, '${on ? 'ajout' : 'retrait'} ${o.name}');
  }

  Future<DtcDetails?> dtcDetails(UdsModule m, UdsDtc d) => _withModules((e) => e.readDtcDetails(m, d));

  Future<({List<int>? data, String? error})?> readModuleDid(UdsModule m, String did) => _withModules((e) => e.readDid(m, did));

  void setExpertMode(bool v) {
    expertMode = v;
    notifyListeners();
  }

  /// Efface les codes d'un calculateur puis le relit.
  Future<String?> clearModuleCodes(UdsModule m) async {
    final e = elm;
    if (e == null) return 'Non connecté.';
    await live.stop();
    busy = true;
    notifyListeners();
    String? result;
    try {
      final before = moduleScans.where((x) => x.module.address == m.address).firstOrNull;
      result = await e.clearModule(m);
      final again = await e.scanModule(m);
      if (hasCable) {
        final now = DateTime.now();
        await checks.addReads([
          if (again.present && again.error == null) ModuleRead.fromScan(now.add(const Duration(milliseconds: 1)), codingKey, again),
          if (result == null && before != null)
            ModuleRead.fromScan(now, codingKey, before, cleared: true),
        ]);
      }
      moduleScans = [for (final x in moduleScans) x.module.address == m.address ? again : x];
      if (result == null && again.dtcs.isNotEmpty) {
        result = 'Codes effacés, mais ${again.dtcs.length} code(s) revenu(s) aussitôt : le défaut est toujours présent.';
      }
    } catch (err) {
      result = '$err';
    } finally {
      try {
        await e.restoreObd();
      } catch (_) {}
      busy = false;
      notifyListeners();
    }
    return result;
  }

  /// Lit les autotests embarqués et les ajoute à l'historique.
  Future<void> readMonitorTests() async {
    final e = elm;
    if (e == null) return;
    await live.stop();
    busy = true;
    error = null;
    notifyListeners();
    try {
      monitorTests = await e.readMonitorTests();
      monitorTestsAt = DateTime.now();
      if (monitorTests.isEmpty) {
        error = e.family == ProtocolFamily.legacy
            ? 'Autotests non disponibles : ce véhicule n\'utilise pas le réseau CAN.'
            : 'Le véhicule n\'a renvoyé aucun autotest.';
      } else {
        await autotests.add(HistoryEntry.keyFor(vehicle), monitorTests);
      }
    } catch (err) {
      error = 'Autotests : $err';
    } finally {
      busy = false;
      notifyListeners();
    }
  }

  Future<void> readCodes() async {
    final e = elm;
    if (e == null) return;
    await live.stop();
    busy = true;
    error = null;
    notifyListeners();
    try {
      final got = await e.scan();
      // Aucune réponse n'est pas « aucun défaut » (câble ENET, contact coupé…).
      if (got.mil == null && got.dtcs.isEmpty) throw ObdException('le calculateur moteur ne répond pas aux demandes OBD standard.');
      scan = got;
      lastScan = DateTime.now();
      if (hasCable) await history.add(HistoryEntry.fromScan(vehicle, scan!));
      final odo = scan!.odometer;
      if (hasCable && odo != null && garage.selected != null && (vehicle.mileage == null || odo >= vehicle.mileage!)) {
        vehicle
          ..mileage = odo
          ..mileageDate = DateTime.now();
        await garage.save();
      }
    } catch (ex) {
      error = 'Lecture impossible : $ex';
    } finally {
      busy = false;
      notifyListeners();
    }
  }

  /// Renvoie `true` si l'effacement a réussi.
  Future<bool> clearCodes() async {
    final e = elm;
    if (e == null) return false;
    await live.stop();
    busy = true;
    error = null;
    notifyListeners();
    try {
      final before = scan;
      await e.clearDtcs();
      if (before != null && hasCable) {
        await history.add(HistoryEntry.fromScan(vehicle, before, cleared: true));
      }
      scan = await e.scan();
      lastScan = DateTime.now();
      return true;
    } catch (ex) {
      error = 'Effacement impossible : $ex';
      return false;
    } finally {
      busy = false;
      notifyListeners();
    }
  }

  Future<String?> readVinFromCar() async {
    final e = elm;
    if (e == null) return null;
    await live.stop();
    try {
      return await e.readVin();
    } catch (ex) {
      error = 'Lecture du VIN impossible : $ex';
      notifyListeners();
      return null;
    }
  }

  Future<void> saveVehicle(Vehicle v) async {
    await garage.update(v);
    notifyListeners();
  }

  Future<void> selectVehicle(String id) async {
    identities = [];
    learning = null;
    moduleScans = [];
    backups = [];
    backupFolder = null;
    await garage.select(id);
    shop.clear();
    notifyListeners();
  }

  Future<Vehicle> addVehicle() async {
    final v = await garage.add();
    notifyListeners();
    return v;
  }

  Future<void> removeVehicle(String id) async {
    await garage.remove(id);
    notifyListeners();
  }

  Future<void> saveJob(Job j) async {
    await maintenance.upsertJob(j);
    notifyListeners();
  }

  Future<void> removeJob(String id) async {
    await maintenance.removeJob(id);
    notifyListeners();
  }

  Future<void> savePlan(List<PlanItem> plan) async {
    await maintenance.savePlan(vehicle.id, plan);
    notifyListeners();
    notifyListeners();
  }
}
