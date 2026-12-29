import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../app_state.dart';
import '../data/desktop_backup.dart';
import 'layout.dart';

String backupDate(DateTime d) {
  String p(int x) => '$x'.padLeft(2, '0');
  return '${p(d.day)}/${p(d.month)}/${d.year} ${p(d.hour)}:${p(d.minute)}';
}

Future<bool> confirmDialog(BuildContext context, String title, String text, String action) async =>
    await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(title),
        content: SizedBox(width: 520, child: Text(text)),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Annuler')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: Text(action)),
        ],
      ),
    ) ??
    false;

/// Un échec mérite une fenêtre : un message qui disparaît se rate facilement.
Future<void> showOutcome(BuildContext context, String? err, String ok) async {
  if (!context.mounted) return;
  if (err == null) {
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(ok)));
    return;
  }
  await showDialog<void>(
    context: context,
    builder: (ctx) => AlertDialog(
      content: SizedBox(width: 520, child: SelectableText(err)),
      actions: [FilledButton(onPressed: () => Navigator.pop(ctx), child: const Text('Fermer'))],
    ),
  );
}

/// Sauvegardes du bureau : les voir et les remettre dans la voiture.
class BackupsSection extends StatelessWidget {
  const BackupsSection({super.key, required this.state});
  final AppState state;

  Future<void> _restore(BuildContext context, CodingBackup b) async {
    final ok = await confirmDialog(
      context,
      'Remettre cette sauvegarde ?',
      '« ${b.label} », du ${backupDate(b.date)}.\n\nLes réglages actuels sont sauvegardés avant. '
          'Contact mis, moteur arrêté, batterie bien chargée. Ne débranche rien pendant l\'écriture.',
      'Remettre',
    );
    if (!ok || !context.mounted) return;
    final err = await state.restoreBackup(b);
    if (context.mounted) await showOutcome(context, err, 'Sauvegarde remise dans la voiture.');
  }

  @override
  Widget build(BuildContext context) {
    if (!DesktopBackups.available) return const SizedBox.shrink();
    final s = state;
    final folder = s.backupFolder;
    Widget tile(CodingBackup b) => ListTile(
          contentPadding: EdgeInsets.zero,
          title: Text(b.label),
          subtitle: Text(backupDate(b.date)),
          trailing: TextButton(onPressed: s.busy ? null : () => _restore(context, b), child: const Text('Remettre')),
        );
    List<CodingBackup> of(BackupKind k) => s.backups.where((b) => b.kind == k).toList();
    final all = of(BackupKind.all);
    return Section(title: 'Sauvegardes sur le bureau', children: [
      Card(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(folder == null
                ? 'Le dossier « save_[voiture] » sera créé sur ton bureau avant la première modification.'
                : 'Dossier : $folder'),
            const SizedBox(height: 8),
            for (final b in [...of(BackupKind.first), ...of(BackupKind.temporary)]) tile(b),
            if (all.isNotEmpty)
              ExpansionTile(
                tilePadding: EdgeInsets.zero,
                title: Text('${BackupKind.all.label} (${all.length})'),
                children: [for (final b in all) tile(b)],
              ),
            Wrap(spacing: 8, runSpacing: 8, children: [
              if (folder != null)
                OutlinedButton.icon(
                  onPressed: () => launchUrl(Uri.directory(folder)),
                  icon: const Icon(Icons.folder_open),
                  label: const Text('Ouvrir le dossier'),
                ),
              OutlinedButton.icon(
                onPressed: s.busy ? null : s.refreshBackups,
                icon: const Icon(Icons.refresh),
                label: const Text('Chercher les sauvegardes'),
              ),
            ]),
          ]),
        ),
      ),
    ]);
  }
}
