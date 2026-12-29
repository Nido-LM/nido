// ignore_for_file: invalid_use_of_visible_for_testing_member
// Captures du diagnostic complet sur la fausse Mini (PC et téléphone).
// flutter test tool/bilan_captures_test.dart --update-goldens
import 'dart:io';

import 'package:auto_diag/app_state.dart';
import 'package:auto_diag/core/cable_type.dart';
import 'package:auto_diag/core/simulator_transport.dart';
import 'package:auto_diag/core/uds.dart';
import 'package:auto_diag/data/storage.dart';
import 'package:auto_diag/main.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  testWidgets('captures du diagnostic complet', (tester) async {
    const fonts = '/opt/flutter/bin/cache/artifacts/material_fonts';
    Future<void> font(String family, List<String> files) async {
      final l = FontLoader(family);
      for (final f in files) {
        l.addFont(Future.value(ByteData.sublistView(File('$fonts/$f').readAsBytesSync())));
      }
      await l.load();
    }

    await tester.runAsync(() async {
      await font('Roboto', ['Roboto-Regular.ttf', 'Roboto-Medium.ttf', 'Roboto-Bold.ttf']);
      await font('MaterialIcons', ['MaterialIcons-Regular.otf']);
    });
    SimulatorTransport.warmStart = true;
    SharedPreferences.setMockInitialValues({'adapterGuideSeen': true});
    AppStorage.override = await tester.runAsync(() => Directory.systemTemp.createTemp('autodiag_bilan_shots'));
    tester.view.physicalSize = const Size(3200, 2000);
    tester.view.devicePixelRatio = 2.0;
    addTearDown(tester.view.reset);

    final s = AppState();
    await tester.runAsync(() async {
      await s.load();
      s.setCable(CableType.simulator);
      final v = await s.addVehicle();
      v
        ..make = 'Mini'
        ..model = '5 portes (F55)'
        ..engine = 'Cooper 1.5 136 ch'
        ..fuel = 'Essence'
        ..year = '2016'
        ..firstRegistration = '17/06/2016'
        ..vin = SimulatorTransport.vin
        ..mileage = 76187;
      await s.saveVehicle(v);
      await s.connect();
      while (s.busy || s.live.supported.isEmpty) {
        await Future<void>.delayed(const Duration(milliseconds: 20));
      }
      v
        ..fuel = 'Essence'
        ..mileage = 76187;
      await s.saveVehicle(v);
    });
    await tester.pumpWidget(AutoDiagApp(state: s));
    await tester.pumpAndSettle();

    Future<void> shot(String name) async {
      await tester.pumpAndSettle();
      await expectLater(find.byType(MaterialApp), matchesGoldenFile('shots/$name.png'));
    }

    await tester.tap(find.text('Diagnostic').first);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Bilan santé').first);
    await shot('23_diagnostic_avant');
    await tester.runAsync(() async {
      await s.runFullCheck(measure: const Duration(seconds: 1));
      await s.clearModuleCodes(miniModules.firstWhere((m) => m.address == '40'));
      await s.runFullCheck(measure: const Duration(seconds: 1));
    });
    await shot('24_diagnostic_complet');
    final page = find.descendant(of: find.byType(TabBarView), matching: find.byType(SingleChildScrollView)).first;
    await tester.drag(page, const Offset(0, -900));
    await shot('25_diagnostic_complet_suite');
    await tester.drag(page, const Offset(0, -900));
    await shot('26_diagnostic_complet_fin');
    await tester.runAsync(s.scanModules);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Options').first);
    await shot('28_options_mini');
    await tester.tap(find.text('Bilan santé').first);
    await tester.pumpAndSettle();
    // Téléphone : la page Codes défaut et la barre du haut débordent, sans rapport avec cette page.
    final onError = FlutterError.onError;
    FlutterError.onError = (d) => '${d.exception}'.contains('overflowed') ? debugPrint('Débordement ignoré') : onError?.call(d);
    tester.view.physicalSize = const Size(780, 1688);
    await tester.pumpAndSettle();
    await tester.tap(find.byIcon(Icons.favorite).first);
    await tester.pumpAndSettle();
    FlutterError.onError = (d) => '${d.exception}'.contains('overflowed') && !'$d'.contains('full_check') ? debugPrint('Débordement ignoré') : onError?.call(d);
    await shot('27_diagnostic_telephone');
    FlutterError.onError = onError;
    await tester.runAsync(s.disconnect);
    await tester.pump();
  });
}
