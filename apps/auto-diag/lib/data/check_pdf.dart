import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;

import 'dtc_database.dart';
import 'full_check.dart';
import 'health.dart';
import 'history.dart';
import 'known_issues.dart';
import 'pdf_report.dart';
import 'vehicle.dart';

PdfColor _color(HealthLevel l) => switch (l) {
      HealthLevel.ok => PdfColors.green700,
      HealthLevel.info => PdfColors.blueGrey600,
      HealthLevel.warn => PdfColors.orange800,
      HealthLevel.alert => PdfColors.red700,
    };

/// Rapport du diagnostic complet : résultat, détail par domaine, données
/// brutes, puis récapitulatif (majeur, mineur, non testé) sur sa propre page.
Future<List<int>> buildCheckPdf(CheckReport r, Vehicle vehicle, {CheckEvolution? evolution, List<CodeTrack> tracks = const []}) async {
  final doc = pw.Document(title: 'Diagnostic complet', author: 'Auto dIAg');
  final bold = pw.TextStyle(fontWeight: pw.FontWeight.bold);
  pw.Widget t(String s, [pw.TextStyle? style]) => pw.Text(pdfSafe(s), style: style);
  pw.Widget h(String s) => pw.Padding(
        padding: const pw.EdgeInsets.only(top: 14, bottom: 6),
        child: t(s, pw.TextStyle(fontSize: 14, fontWeight: pw.FontWeight.bold)),
      );
  pw.Widget table(List<List<String>> rows, {Map<int, pw.TableColumnWidth>? widths}) => pw.TableHelper.fromTextArray(
        headers: [for (final c in rows.first) pdfSafe(c)],
        data: [for (final x in rows.skip(1)) [for (final c in x) pdfSafe(c)]],
        columnWidths: widths,
        cellStyle: const pw.TextStyle(fontSize: 8),
        headerStyle: pw.TextStyle(fontSize: 8, fontWeight: pw.FontWeight.bold),
        headerDecoration: const pw.BoxDecoration(color: PdfColors.blueGrey50),
        border: pw.TableBorder.all(color: PdfColors.grey400, width: 0.5),
      );
  pw.Widget finding(Finding f) => pw.Padding(
        padding: const pw.EdgeInsets.only(bottom: 7),
        child: pw.Column(crossAxisAlignment: pw.CrossAxisAlignment.start, children: [
          pw.RichText(
            text: pw.TextSpan(children: [
              pw.TextSpan(text: pdfSafe('${f.level.label} : '), style: bold.copyWith(color: _color(f.level), fontSize: 10)),
              pw.TextSpan(text: pdfSafe(f.title), style: bold.copyWith(fontSize: 10)),
              if (f.value.isNotEmpty) pw.TextSpan(text: pdfSafe(' : ${f.value} (normal : ${f.normal})'), style: const pw.TextStyle(fontSize: 10)),
            ]),
          ),
          t(f.detail, const pw.TextStyle(fontSize: 9)),
        ]),
      );
  pw.Widget bullet(String s) => pw.Padding(padding: const pw.EdgeInsets.only(bottom: 4, left: 6), child: t('- $s', const pw.TextStyle(fontSize: 9)));
  pw.Widget band(String s, PdfColor c) => pw.Container(
        width: double.infinity,
        margin: const pw.EdgeInsets.only(top: 12, bottom: 8),
        padding: const pw.EdgeInsets.all(8),
        color: c,
        child: t(s, bold.copyWith(color: PdfColors.white, fontSize: 12)),
      );

  final issues = knownIssuesFor(vehicle);
  doc.addPage(pw.MultiPage(
    theme: pw.ThemeData.withFont(base: pw.Font.helvetica(), bold: pw.Font.helveticaBold()),
    pageFormat: PdfPageFormat.a4,
    margin: const pw.EdgeInsets.all(36),
    maxPages: 100,
    footer: (c) => pw.Container(
      alignment: pw.Alignment.centerRight,
      child: t('Auto dIAg, ${r.label}, page ${c.pageNumber} sur ${c.pagesCount}', const pw.TextStyle(fontSize: 8, color: PdfColors.grey700)),
    ),
    build: (_) => [
      t('Diagnostic complet du ${formatDate(r.date)}', pw.TextStyle(fontSize: 20, fontWeight: pw.FontWeight.bold)),
      pw.SizedBox(height: 8),
      t(vehicle.detailsText),
      pw.SizedBox(height: 10),
      t('${r.score} sur 100 : ${r.scoreLabel}', pw.TextStyle(fontSize: 16, fontWeight: pw.FontWeight.bold)),
      if (r.notRead.isNotEmpty) t('Note partielle : tout n\'a pas pu être lu.'),
      t('${r.major.length} point(s) majeur(s), ${r.minor.length} mineur(s), ${r.untested.length} non testé(s) ou incertain(s). Récapitulatif en dernière partie.'),
      if (evolution != null) ...[
        h('Depuis le diagnostic du ${formatDate(evolution.previous.date)} (${evolution.previous.score} sur 100)'),
        t('Nouveaux codes : ${evolution.newCodes.isEmpty ? 'aucun' : evolution.newCodes.join(', ')}'),
        t('Codes disparus : ${evolution.goneCodes.isEmpty ? 'aucun' : evolution.goneCodes.join(', ')}'),
        for (final (name, a, b, moved) in evolution.drifts) t('$name : $a, puis $b${moved ? ' (changement notable)' : ''}'),
      ],
      for (final a in Area.values)
        if (r.findings.any((f) => f.area == a)) ...[
          pw.NewPage(freeSpace: 80),
          h(a.label),
          for (final f in r.findings.where((f) => f.area == a).toList()..sort((x, y) => y.level.index.compareTo(x.level.index))) finding(f),
        ],
      if (tracks.isNotEmpty) ...[
        pw.NewPage(freeSpace: 100),
        h('Historique des erreurs'),
        table(widths: const {
          0: pw.FlexColumnWidth(1.2),
          1: pw.FlexColumnWidth(2.6),
          2: pw.FlexColumnWidth(1.5),
          3: pw.FlexColumnWidth(1),
          4: pw.FlexColumnWidth(1.7),
          5: pw.FlexColumnWidth(1.7),
          6: pw.FlexColumnWidth(1.1),
          7: pw.FlexColumnWidth(3),
        }, [
          ['Code', 'Calculateur', 'Situation', 'Lu', 'Première fois', 'Dernière fois', 'Effacé', 'Intitulé'],
          for (final x in tracks)
            [
              x.code,
              x.ecu,
              x.state.label,
              '${x.timesSeen} fois',
              x.firstSeen == null ? '-' : formatDate(x.firstSeen!),
              x.lastSeen == null ? '-' : formatDate(x.lastSeen!),
              x.clearedOn.isEmpty ? 'Non' : '${x.clearedOn.length} fois',
              DtcDatabase.instance.lookup(x.code).exact || RegExp(r'^[PCBU]').hasMatch(x.code) ? DtcDatabase.instance.lookup(x.code).title : 'Pas encore traduit',
            ],
        ]),
      ],
      for (final x in r.tables) ...[pw.NewPage(freeSpace: 100), h(x.title), table(x.rows)],
      if (issues.isNotEmpty) ...[
        h('À contrôler à l\'œil sur ce modèle'),
        for (final i in issues) bullet('${i.title} : ${i.check}'),
      ],
      pw.NewPage(),
      t('Récapitulatif', pw.TextStyle(fontSize: 20, fontWeight: pw.FontWeight.bold)),
      band('Majeur : à regarder tout de suite', PdfColors.red700),
      if (r.major.isEmpty) bullet('Rien de majeur dans ce qui a été lu.'),
      for (final f in r.major) finding(f),
      band('Mineur : à faire ou à surveiller', PdfColors.orange800),
      if (r.minor.isEmpty) bullet('Rien de mineur dans ce qui a été lu.'),
      for (final f in r.minor) finding(f),
      band('Non testé, ou pas assez de données pour conclure', PdfColors.blueGrey600),
      for (final n in r.untested) bullet(n),
      pw.SizedBox(height: 6),
      t('Impossible à tester par la prise de diagnostic :', bold.copyWith(fontSize: 10)),
      pw.SizedBox(height: 4),
      for (final n in notTestable) bullet(n),
    ],
  ));
  return doc.save();
}
