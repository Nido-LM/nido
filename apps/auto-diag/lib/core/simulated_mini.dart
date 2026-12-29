/// Fausse Mini F55 : calculateurs, codes défaut et codage, pour les tests et
/// le simulateur. Les octets de codage sont inventés.
class SimulatedMini {
  static const vin = 'WMWXS510X02A12345';

  final Map<int, Map<int, List<int>>> blocks = {
    0x40: {
      0x3000: [for (var i = 0; i < 40; i++) i],
      0x3001: [0x00, 0x11, 0x22],
      0x3023: [0x00, 0x00],
      0x3050: [0x01],
      0x3062: List.filled(90, 0x32),
      0x3070: List.filled(140, 0x10),
    },
    0x60: {0x3000: [for (var i = 0; i < 24; i++) 0x80 + i]},
    0x63: {0x3003: [1, 2, 3, 4]},
  };

  final Map<int, List<List<int>>> dtcs = {
    0x12: [[0x13, 0x0A, 0x02, 0x08]],
    0x40: [[0x80, 0x41, 0x4B, 0x09]],
  };

  /// Km et code standard donnés avec chaque défaut (données figées).
  final Map<int, (int, int)> snapshots = {0x12: (74210, 0x0171), 0x40: (75980, 0)};

  /// VIN enregistré dans un calculateur, s'il n'est pas celui de la voiture.
  final Map<int, String> moduleVins = {};

  /// Type de codage donné par un calculateur, s'il n'est pas inventé.
  final Map<int, List<int>> cafds = {0x40: [0x17, 0xBE]};

  static const present = [0x12, 0x29, 0x01, 0x30, 0x10, 0x40, 0x60, 0x63, 0x78];

  int session = 1;

  /// Écritures acceptées (vérifications des tests).
  final writes = <String>[];

  /// Refuse une fois la n-ième écriture, pour tester le retour arrière.
  int? failAfter;

  List<int>? handle(int address, List<int> q) {
    if (!present.contains(address) || q.isEmpty) return null;
    List<int> no(int nrc) => [0x7F, q[0], nrc];
    final did = q.length >= 3 ? (q[1] << 8) | q[2] : 0;
    switch (q[0]) {
      case 0x10:
        session = q[1];
        return [0x50, q[1], 0, 0x32, 1, 0xF4];
      case 0x11:
        session = 1;
        return [0x51, q[1]];
      case 0x14:
        dtcs.remove(address);
        return [0x54];
      case 0x19:
        final s = snapshots[address];
        if (q[1] == 0x04 && s != null) {
          final (km, sae) = s;
          return [
            0x59, 0x04, ...q.sublist(2, 5), 0x08, 1, 3, //
            0x17, 0x00, km >> 16, (km >> 8) & 0xFF, km & 0xFF, 0x17, 0x01, 0, 1, 2, 3, 0x17, 0x02, sae >> 8, sae & 0xFF, 0,
          ];
        }
        if (q[1] != 0x02) return no(0x12);
        return [0x59, 0x02, 0xFF, for (final d in dtcs[address] ?? const <List<int>>[]) ...d];
      case 0x22:
        if (did == 0xF190) return [0x62, 0xF1, 0x90, ...(moduleVins[address] ?? vin).codeUnits];
        if (did == 0xF101) {
          return [
            0x62, 0xF1, 0x01, 1, 1, 0, 2, 0x15, 0x06, 0x16, 0, 0, 0, 0, //
            0x01, 0, 0, 0x0F, address, 1, 0, 0, //
            0x05, 0, 0, ...(cafds[address] ?? [0x17, address]), 5, 12, 3,
          ];
        }
        final b = blocks[address]?[did];
        return b == null ? no(0x31) : [0x62, q[1], q[2], ...b];
      case 0x2E:
        final b = blocks[address]?[did];
        if (b == null) return no(0x31);
        if (session == 1) return no(0x7F);
        if (q.length - 3 != b.length) return no(0x13);
        if (failAfter == writes.length) {
          failAfter = null;
          return no(0x72);
        }
        blocks[address]![did] = q.sublist(3);
        writes.add('${address.toRadixString(16)}:${did.toRadixString(16)}');
        return [0x6E, q[1], q[2]];
    }
    return no(0x11);
  }
}
