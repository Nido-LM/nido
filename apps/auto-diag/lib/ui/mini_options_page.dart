import 'package:flutter/material.dart';

import '../app_state.dart';
import '../data/mini_options.dart';
import 'backup_card.dart';
import 'layout.dart';

/// Options cachées de la Mini : un interrupteur par option déjà repérée, et
/// le repérage guidé pour les autres.
class MiniOptionsPage extends StatelessWidget {
  const MiniOptionsPage({super.key, required this.state});
  final AppState state;

  static const _care = 'Contact mis, moteur arrêté, batterie bien chargée. Ne débranche rien pendant l\'écriture.';

  static String _source(LearnedOption l) => 'Position publiée par ${l.published == 1 ? 'un seul passionné' : '${l.published} passionnés'}, '
      'jamais essayée avec ce logiciel sur une vraie Mini. Vérifie l\'effet sur la voiture, et annule si ce n\'est pas le bon.';

  Future<void> _toggle(BuildContext context, MiniOption o, LearnedOption l, bool on) async {
    final ok = await confirmDialog(
      context,
      '${on ? 'Activer' : 'Désactiver'} : ${o.name}',
      '${state.codingRecord.hasBackup ? '' : 'C\'est ta première modification : la voiture telle qu\'elle est va être sauvegardée sur ton bureau avant.\n\n'}${l.published > 0 ? '${_source(l)}\n\n' : ''}$_care',
      'Écrire',
    );
    if (!ok || !context.mounted) return;
    final err = await state.setMiniOption(o, l, on);
    if (context.mounted) await showOutcome(context, err, 'Modification écrite et vérifiée.');
  }

  Future<void> _learn(BuildContext context, MiniOption o) async {
    final ok = await confirmDialog(
      context,
      'Repérer : ${o.name}',
      '1. Le logiciel lit la voiture maintenant.\n'
          '2. Tu débranches ce câble et tu changes cette option, et seulement elle, avec une application qui la connaît (BimmerCode par exemple, avec un adaptateur qu\'elle accepte).\n'
          '3. Tu rebranches ce câble, tu te reconnectes, et le logiciel relit la voiture pour trouver ce qui a changé.\n\n'
          'Laisse le logiciel ouvert entre les deux lectures. Ce repérage ne modifie rien dans la voiture.',
      'Lire la voiture',
    );
    if (!ok || !context.mounted) return;
    final err = await state.startLearning(o);
    if (context.mounted) await showOutcome(context, err, 'Première lecture faite. Change l\'option, puis reviens ici.');
  }

  Future<void> _finish(BuildContext context, bool activated) async {
    final err = await state.finishLearning(activated: activated);
    if (context.mounted) await showOutcome(context, err, 'Option repérée : elle a maintenant son interrupteur.');
  }

  Widget _learning(BuildContext context, ThemeData theme) {
    final connected = state.conn == ConnState.connected && !state.busy;
    return Card(
      color: theme.colorScheme.secondaryContainer,
      margin: const EdgeInsets.only(bottom: 16),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text('Repérage en cours : ${state.learning!.$1.name}', style: theme.textTheme.titleMedium),
          const SizedBox(height: 8),
          const Text('Change cette option avec l\'autre application, rebranche ce câble, reconnecte-toi, puis dis ce que tu as fait.'),
          const SizedBox(height: 12),
          Wrap(spacing: 8, runSpacing: 8, children: [
            FilledButton(onPressed: connected ? () => _finish(context, true) : null, child: const Text('Je l\'ai activée ou réglée')),
            FilledButton.tonal(onPressed: connected ? () => _finish(context, false) : null, child: const Text('Je l\'ai désactivée')),
            TextButton(onPressed: state.busy ? null : state.cancelLearning, child: const Text('Abandonner')),
          ]),
        ]),
      ),
    );
  }

  static String _text(MiniOption o) => o.already.isEmpty ? o.description : '${o.description} ${o.already}';

  Widget _tile(BuildContext context, ThemeData theme, MiniOption o) {
    const pad = EdgeInsets.symmetric(horizontal: 20, vertical: 6);
    final l = state.learned.find(o, state.identities);
    final id = l == null ? null : state.identities.firstWhere(l.appliesTo);
    final busy = state.busy || state.conn != ConnState.connected;
    if (l != null) {
      final on = l.stateIn(id!);
      return SwitchListTile(
        contentPadding: pad,
        title: Text(o.name, style: theme.textTheme.titleMedium),
        subtitle: Text(on == null ? '${_text(o)} Réglée sur une autre valeur que celles connues.' : _text(o)),
        value: on ?? false,
        onChanged: busy ? null : (v) => _toggle(context, o, l, v),
      );
    }
    final present = state.identities.any((i) => i.module.address == o.module && i.hasCoding);
    return ListTile(
      contentPadding: pad,
      title: Text(o.name, style: theme.textTheme.titleMedium),
      subtitle: Text(present ? _text(o) : '${_text(o)} Le calculateur concerné n\'a pas répondu sur cette voiture.'),
      trailing: present
          ? OutlinedButton(onPressed: busy || state.learning != null ? null : () => _learn(context, o), child: const Text('Repérer'))
          : null,
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final s = state;
    final r = s.codingRecord;
    final last = r.changes.lastOrNull;
    final busy = s.busy || s.conn != ConnState.connected;
    return PageFrame(
      title: 'Options de la Mini',
      subtitle: '${miniOptions.where((o) => s.learned.find(o, s.identities) != null).length} option(s) prête(s) sur ${miniOptions.length}.',
      error: s.error,
      left: [
        if (s.moduleProgress != null) Padding(padding: const EdgeInsets.only(bottom: 12), child: Text(s.moduleProgress!)),
        if (s.learning != null) _learning(context, theme),
        for (final cat in {for (final o in miniOptions) o.category})
          Section(title: cat, children: [
            Card(child: Column(children: [for (final o in miniOptions.where((o) => o.category == cat)) _tile(context, theme, o)])),
          ]),
      ],
      right: [
        Section(title: 'Pourquoi « Repérer » ?', children: [
          const Text('Les options avec un interrupteur se règlent directement : leur position est publiée par des passionnés. '
              'Pour les autres, je n\'ai trouvé aucune source fiable. Plutôt que d\'écrire au hasard, le logiciel trouve l\'endroit en comparant la voiture avant et après un changement. '
              'Une fois repérée, l\'option se règle ici directement.'),
        ]),
        Section(title: 'Retour en arrière', children: [
          Text(last == null ? 'Aucune modification faite avec ce logiciel.' : 'Dernière modification : ${last.label} (${backupDate(last.at)})'),
          const SizedBox(height: 12),
          Wrap(spacing: 8, runSpacing: 8, children: [
            OutlinedButton.icon(
              onPressed: busy || last == null
                  ? null
                  : () async {
                      if (!await confirmDialog(context, 'Annuler la dernière modification', 'Remettre comme avant « ${last.label} » ?\n\n$_care', 'Remettre')) return;
                      final err = await s.undoLastCoding();
                      if (context.mounted) await showOutcome(context, err, 'Dernière modification annulée.');
                    },
              icon: const Icon(Icons.undo),
              label: const Text('Annuler la dernière modification'),
            ),
            OutlinedButton.icon(
              onPressed: busy || !r.hasBackup
                  ? null
                  : () async {
                      if (!await confirmDialog(context, 'Revenir à l\'origine', 'Toutes les options retrouvent leur réglage d\'origine.\n\n$_care', 'Tout remettre')) return;
                      final err = await s.restoreOriginalCoding();
                      if (context.mounted) await showOutcome(context, err, 'Réglages d\'origine remis.');
                    },
              icon: const Icon(Icons.restore),
              label: const Text('Revenir à l\'origine'),
            ),
          ]),
        ]),
        BackupsSection(state: s),
        Text('Moteur, freins, direction et airbags sont en lecture seule : le logiciel refuse de les modifier.', style: theme.textTheme.bodySmall),
      ],
    );
  }
}
