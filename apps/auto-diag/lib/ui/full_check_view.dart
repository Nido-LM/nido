import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../app_state.dart';
import '../data/dtc_database.dart';
import '../data/full_check.dart';
import '../data/health.dart';
import '../data/history.dart';
import '../data/known_issues.dart';
import '../data/check_pdf.dart';
import '../data/pdf_report.dart';
import 'health_page.dart';
import 'layout.dart';

/// Avant le premier diagnostic complet : ce qu'il fait et comment s'y prendre.
class FullCheckIntro extends StatelessWidget {
  const FullCheckIntro({super.key, required this.state, required this.connected});
  final AppState state;
  final bool connected;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Card(
      margin: const EdgeInsets.only(bottom: 24),
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text('Diagnostic complet', style: theme.textTheme.titleLarge),
          const SizedBox(height: 8),
          const Text('En un clic : codes du moteur et des autres calculateurs, mesures comparées aux valeurs normales, '
              'autotests, traces d\'un effacement récent, cohérence du kilométrage, entretien et évolution depuis la dernière fois.'),
          const SizedBox(height: 12),
          const Text('Pour un résultat fiable : moteur chaud (15 minutes de route), au ralenti, au point mort, frein à main serré, dehors. '
              'Compte quelques minutes. Rien n\'est modifié dans la voiture.'),
          if (!connected) ...[
            const SizedBox(height: 12),
            Text('Connecte-toi à la voiture pour le lancer.', style: theme.textTheme.bodySmall),
          ],
        ]),
      ),
    );
  }
}

/// Pendant le diagnostic : étape en cours et bouton d'arrêt.
class FullCheckProgress extends StatelessWidget {
  const FullCheckProgress({super.key, required this.state});
  final AppState state;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final s = state;
    return Card(
      margin: const EdgeInsets.only(bottom: 24),
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Text(s.checkStep == 0 ? s.checkLabel : 'Étape ${s.checkStep} sur ${AppState.checkSteps} : ${s.checkLabel}', style: theme.textTheme.titleLarge),
          const SizedBox(height: 4),
          Text(s.moduleProgress ?? 'Laisse le contact et ne débranche pas l\'adaptateur.'),
          const SizedBox(height: 16),
          LinearProgressIndicator(value: s.checkStep == 0 ? null : (s.checkStep - 0.5) / AppState.checkSteps),
          const SizedBox(height: 12),
          Align(
            alignment: Alignment.centerRight,
            child: TextButton.icon(onPressed: s.stopFullCheck, icon: const Icon(Icons.stop), label: const Text('Arrêter')),
          ),
        ]),
      ),
    );
  }
}

/// Résultat d'un diagnostic complet, avec les précédents au choix.
class FullCheckView extends StatefulWidget {
  const FullCheckView({super.key, required this.state, required this.reports, required this.askAssistant});
  final AppState state;
  final List<CheckReport> reports;
  final void Function(String question) askAssistant;

  @override
  State<FullCheckView> createState() => _FullCheckViewState();
}

class _FullCheckViewState extends State<FullCheckView> {
  int _index = 0;

  Future<void> _pdf(CheckReport r, CheckEvolution? evo) async {
    final messenger = ScaffoldMessenger.of(context);
    try {
      final path = await savePdf(await buildCheckPdf(r, widget.state.vehicle, evolution: evo, tracks: widget.state.allTracks), 'diagnostic_complet');
      if (path.isNotEmpty) await launchUrl(Uri.file(path));
    } catch (e) {
      messenger.showSnackBar(SnackBar(content: Text('PDF impossible : $e')));
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final reports = widget.reports;
    final i = _index.clamp(0, reports.length - 1);
    final r = reports[i];
    final before = i + 1 < reports.length ? reports[i + 1] : null;
    final evo = before == null ? null : compareReports(r, before);
    final color = r.score >= 85 ? levelColor(HealthLevel.ok) : r.score >= 65 ? levelColor(HealthLevel.warn) : levelColor(HealthLevel.alert);
    final todo = r.priorities;
    final issues = knownIssuesFor(widget.state.vehicle);
    final tracks = widget.state.allTracks;

    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Card(
        margin: const EdgeInsets.only(bottom: 24),
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Wrap(spacing: 20, runSpacing: 8, crossAxisAlignment: WrapCrossAlignment.center, children: [
              Text('${r.score}', style: theme.textTheme.displayMedium?.copyWith(color: color, fontWeight: FontWeight.bold)),
              Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
                Text(r.scoreLabel, style: theme.textTheme.headlineSmall),
                Text([
                  'sur 100, le ${formatDate(r.date)}',
                  if (before != null) 'contre ${before.score} la fois d\'avant',
                ].join(', ')),
              ]),
            ]),
            if (r.notRead.isNotEmpty) ...[
              const SizedBox(height: 16),
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(color: theme.colorScheme.tertiaryContainer, borderRadius: BorderRadius.circular(8)),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text('Note partielle : tout n\'a pas pu être vérifié', style: theme.textTheme.titleSmall),
                  for (final n in r.notRead) Text(n),
                ]),
              ),
            ],
            const SizedBox(height: 16),
            Text(todo.isEmpty ? 'Rien d\'anormal dans ce qui a été lu.' : 'À regarder en premier', style: theme.textTheme.titleMedium),
            for (final f in todo.take(6)) _FindingTile(f),
            if (todo.length > 6) Text('Et ${todo.length - 6} autre(s) point(s) plus bas.', style: theme.textTheme.bodySmall),
            const SizedBox(height: 12),
            Wrap(spacing: 8, runSpacing: 8, crossAxisAlignment: WrapCrossAlignment.center, children: [
              OutlinedButton.icon(onPressed: () => _pdf(r, evo), icon: const Icon(Icons.picture_as_pdf), label: const Text('Rapport complet en PDF')),
              OutlinedButton.icon(
                onPressed: () => widget.askAssistant('Voici le diagnostic complet de ma voiture.\n\n${reportText(r, evolution: evo)}\n\n'
                    'Explique-moi simplement son état, ce qui est urgent, ce qui peut attendre, et le budget à prévoir.'),
                icon: const Icon(Icons.smart_toy),
                label: const Text('Demander à l\'assistant'),
              ),
              if (reports.length > 1)
                DropdownButton<int>(
                  value: i,
                  items: [
                    for (final (n, x) in reports.indexed) DropdownMenuItem(value: n, child: Text('${formatDate(x.date)} : ${x.score} sur 100')),
                  ],
                  onChanged: (n) => setState(() => _index = n ?? 0),
                ),
            ]),
          ]),
        ),
      ),
      if (evo != null) _Evolution(evo),
      for (final a in Area.values)
        if (r.findings.any((f) => f.area == a))
          Section(title: a.label, children: [
            for (final f in r.findings.where((f) => f.area == a).toList()..sort((x, y) => y.level.index.compareTo(x.level.index))) _FindingTile(f),
          ]),
      if (tracks.isNotEmpty)
        Section(
          title: 'Historique des erreurs',
          subtitle: 'Tous les codes déjà lus sur cette voiture, moteur et autres calculateurs.',
          children: [for (final t in tracks) _TrackTile(t)],
        ),
      if (issues.isNotEmpty)
        Section(
          title: 'À contrôler à l\'œil sur ce modèle',
          subtitle: 'Points faibles connus, que la prise de diagnostic ne voit pas. Ils ne comptent pas dans la note.',
          children: [
            for (final k in issues)
              ListTile(contentPadding: EdgeInsets.zero, leading: const Icon(Icons.visibility_outlined), title: Text(k.title), subtitle: Text(k.check)),
          ],
        ),
      Section(
        title: 'Non testé ou pas assez de données',
        subtitle: 'Le bilan ne dit rien de ces points, ni en bien ni en mal.',
        children: [
          for (final n in [...r.untested, ...notTestable])
            ListTile(contentPadding: EdgeInsets.zero, dense: true, leading: const Icon(Icons.help_outline), title: Text(n)),
        ],
      ),
    ]);
  }
}

class _FindingTile extends StatelessWidget {
  const _FindingTile(this.f);
  final Finding f;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return ListTile(
      contentPadding: EdgeInsets.zero,
      leading: Icon(levelIcon(f.level), color: levelColor(f.level), semanticLabel: f.level.label),
      title: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Expanded(child: Text(f.title)),
        if (f.value.isNotEmpty) Text(f.value, style: theme.textTheme.titleSmall?.copyWith(color: levelColor(f.level))),
      ]),
      subtitle: Text('${f.normal.isEmpty ? '' : 'Normal : ${f.normal}. '}${f.detail}'),
    );
  }
}

class _Evolution extends StatelessWidget {
  const _Evolution(this.e);
  final CheckEvolution e;

  @override
  Widget build(BuildContext context) {
    final moved = e.drifts.where((d) => d.$4).toList();
    return Section(
      title: 'Depuis le diagnostic précédent',
      subtitle: 'Comparé à celui du ${formatDate(e.previous.date)}.',
      children: [
        Text('Nouveaux codes : ${e.newCodes.isEmpty ? 'aucun' : e.newCodes.join(', ')}.'),
        Text('Codes disparus : ${e.goneCodes.isEmpty ? 'aucun' : e.goneCodes.join(', ')}.'),
        for (final (name, a, b, _) in moved) Text('$name a nettement changé : $a la fois d\'avant, $b maintenant.'),
        if (moved.isEmpty && e.drifts.isNotEmpty) const Text('Dosage du mélange : pas de changement notable.'),
      ],
    );
  }
}

class _TrackTile extends StatelessWidget {
  const _TrackTile(this.t);
  final CodeTrack t;

  @override
  Widget build(BuildContext context) {
    final color = switch (t.state) {
      TrackState.active => levelColor(HealthLevel.warn),
      TrackState.returned => levelColor(HealthLevel.alert),
      TrackState.cleared => levelColor(HealthLevel.info),
      TrackState.gone => levelColor(HealthLevel.ok),
    };
    final info = DtcDatabase.instance.lookup(t.code);
    return ListTile(
      contentPadding: EdgeInsets.zero,
      leading: Icon(Icons.history, color: color),
      title: Text('${t.code} : ${t.state.label.toLowerCase()}'),
      subtitle: Text([
        if (RegExp(r'^[PCBU]').hasMatch(t.code) && info.exact) info.title,
        if (t.ecu.isNotEmpty) t.ecu,
        'lu ${t.timesSeen} fois${t.firstSeen == null ? '' : ', la première le ${formatDate(t.firstSeen!)}'}',
        if (t.clearedOn.isNotEmpty) 'effacé ${t.clearedOn.length} fois',
        if (t.timesReturned > 0) 'revenu ${t.timesReturned} fois',
      ].join(' · ')),
    );
  }
}
