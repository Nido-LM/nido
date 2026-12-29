import 'dart:async';
import 'dart:io';

import 'transport.dart';

/// Câble ENET (prise OBD vers Ethernet) des BMW et Mini des séries F.
///
/// La passerelle de la voiture parle HSFZ sur TCP 6801 : longueur (4 octets),
/// type (2 octets), adresse source, adresse cible, puis la requête UDS.
/// Cette classe répond aux mêmes commandes texte qu'un ELM327, pour que le
/// reste du logiciel n'ait pas à connaître le câble utilisé.
///
/// Format vérifié dans deux projets publics : scapy (contrib/automotive/bmw/
/// hsfz.py) et ediabaslib (EdInterfaceEnet.cs).
class EnetTransport implements Transport {
  EnetTransport({this.host, this.port = 6801});

  /// Adresse de la passerelle, ou null pour la chercher.
  final String? host;
  final int port;

  static const tester = 0xF4;
  static const discoveryPort = 6811;

  Socket? _socket;
  StreamSubscription<List<int>>? _sub;
  final _buffer = <int>[];
  final _frames = StreamController<({int control, List<int> body})>.broadcast();

  int _target = _engine;
  bool _module = false;
  static const _engine = 0x12;

  @override
  bool get isOpen => _socket != null;

  /// Cherche la passerelle sur chaque carte réseau (diffusion UDP).
  static Future<String?> discover({Duration timeout = const Duration(seconds: 3)}) async {
    final sockets = <RawDatagramSocket>[];
    final found = Completer<String?>();
    try {
      final interfaces = await NetworkInterface.list(includeLinkLocal: true, type: InternetAddressType.IPv4);
      for (final a in interfaces.expand((i) => i.addresses)) {
        try {
          final s = await RawDatagramSocket.bind(a, 0);
          sockets.add(s);
          s.broadcastEnabled = true;
          s.listen((e) {
            if (e != RawSocketEvent.read) return;
            final d = s.receive();
            if (d != null && isIdentification(d.data) && !found.isCompleted) found.complete(d.address.address);
          }, onError: (_) {});
          for (final to in ['255.255.255.255', '169.254.255.255']) {
            try {
              s.send(const [0, 0, 0, 0, 0, 0x11], InternetAddress(to), discoveryPort);
            } catch (_) {}
          }
        } catch (_) {}
      }
      return await found.future.timeout(timeout, onTimeout: () => null);
    } finally {
      for (final s in sockets) {
        s.close();
      }
    }
  }

  static bool isIdentification(List<int> d) => d.length > 6 && d[4] == 0 && d[5] == 0x11;

  @override
  Future<void> open() async {
    final h = host ?? await discover();
    if (h == null) {
      throw TransportException('Voiture introuvable par le câble ENET. Vérifie que le câble est branché des deux côtés, '
          'que le contact est mis, puis attends 30 secondes que Windows reconnaisse le réseau.');
    }
    try {
      final s = await Socket.connect(h, port, timeout: const Duration(seconds: 5));
      s.setOption(SocketOption.tcpNoDelay, true);
      _socket = s;
      _sub = s.listen(_onData, onDone: _lost, onError: (_) => _lost());
    } on SocketException catch (e) {
      throw TransportException('Connexion ENET refusée par la voiture ($h) : ${e.message}');
    }
  }

  void _lost() {
    _socket?.destroy();
    _socket = null;
    // Débloque tout de suite une requête en cours.
    if (!_frames.isClosed) _frames.add((control: -1, body: const []));
  }

  void _onData(List<int> data) {
    _buffer.addAll(data);
    while (_buffer.length >= 6) {
      final len = (_buffer[0] << 24) | (_buffer[1] << 16) | (_buffer[2] << 8) | _buffer[3];
      if (len > 0x10000) {
        _lost();
        return;
      }
      if (_buffer.length < 6 + len) return;
      final control = (_buffer[4] << 8) | _buffer[5];
      final body = _buffer.sublist(6, 6 + len);
      _buffer.removeRange(0, 6 + len);
      if (control == 0x12) {
        _socket?.add(const [0, 0, 0, 2, 0, 0x13, 0, tester]); // test de présence
      } else {
        _frames.add((control: control, body: body));
      }
    }
  }

  /// Envoie une requête UDS et renvoie la réponse finale (null : silence).
  /// « Réponse en attente » (7F xx 78) prolonge l'attente.
  Future<List<int>?> uds(int target, List<int> request, {Duration timeout = const Duration(seconds: 3)}) async {
    final s = _socket;
    if (s == null) throw TransportException('Câble ENET déconnecté.');
    final done = Completer<List<int>?>();
    late Timer timer;
    void arm(Duration d) => timer = Timer(d, () => done.isCompleted ? null : done.complete(null));
    arm(timeout);
    final sub = _frames.stream.listen((f) {
      if (done.isCompleted) return;
      if (f.control == -1) {
        done.completeError(TransportException('Connexion ENET perdue.'));
      } else if (f.control == 1 && f.body.length > 2 && f.body[0] == target && f.body[1] == tester) {
        final r = f.body.sublist(2);
        // Réponse tardive à une demande précédente : ignorée.
        final sid = r[0] == 0x7F && r.length > 1 ? r[1] : r[0] - 0x40;
        if (sid != request[0]) return;
        if (r.length >= 3 && r[0] == 0x7F && r[2] == 0x78) {
          timer.cancel();
          arm(const Duration(seconds: 10));
          return;
        }
        done.complete(r);
      } else if (f.control >= 0x40) {
        done.complete(null); // calculateur absent ou adresse refusée
      }
    });
    final n = request.length + 2;
    s.add([n >> 24 & 0xFF, n >> 16 & 0xFF, n >> 8 & 0xFF, n & 0xFF, 0, 1, tester, target, ...request]);
    try {
      return await done.future;
    } finally {
      timer.cancel();
      await sub.cancel();
    }
  }

  static String _hex(int v) => v.toRadixString(16).padLeft(2, '0').toUpperCase();

  /// Réponse mise au format texte d'un ELM327 (trames ISO-TP).
  static String frames(List<int> payload, String header, {int? ext}) {
    final lines = <String>[];
    final prefix = [?ext];
    final room = 8 - prefix.length;
    String line(List<int> b) => '$header ${[...prefix, ...b].map(_hex).join(' ')}';
    if (payload.length < room) return line([payload.length, ...payload]);
    lines.add(line([0x10 | payload.length >> 8, payload.length & 0xFF, ...payload.take(room - 2)]));
    var seq = 1;
    for (var i = room - 2; i < payload.length; i += room - 1) {
      lines.add(line([0x20 | (seq++ & 0x0F), ...payload.skip(i).take(room - 1)]));
    }
    return lines.join('\r');
  }

  @override
  Future<String> send(String command, {Duration timeout = const Duration(seconds: 5)}) async {
    final c = command.trim().toUpperCase();
    if (c.startsWith('AT')) {
      if (c.startsWith('ATCEA')) {
        _module = c.length == 7;
        _target = _module ? int.parse(c.substring(5), radix: 16) : _engine;
      }
      return switch (c) {
        'ATZ' => 'Câble ENET',
        'ATDPN' => 'E',
        'ATRV' => '', // le câble ENET ne mesure pas la batterie
        _ => 'OK',
      };
    }
    final request = [for (var i = 0; i + 1 < c.length; i += 2) int.parse(c.substring(i, i + 2), radix: 16)];
    if (request.isEmpty) return '?';
    final r = await uds(_target, request, timeout: timeout);
    if (r == null) return 'NO DATA';
    return _module ? frames(r, '6${_hex(_target)}', ext: 0xF1) : frames(r, '7E8');
  }

  @override
  Future<void> close() async {
    await _sub?.cancel();
    _sub = null;
    _socket?.destroy();
    _socket = null;
  }
}
