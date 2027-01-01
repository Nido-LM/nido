import 'dart:convert';
import 'dart:io';

import 'package:auto_diag/ai/providers.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  tearDown(() {
    AiSettings.portalKeyPreview = null;
    AiSettings.relayUrl = '';
  });

  group('fournisseur par défaut', () {
    setUp(() => AiSettings.relayUrl = 'https://exemple.supabase.co/functions/v1/ia-relais');

    test('rien de choisi, clé Google dans Nido : Google, par le relais', () async {
      SharedPreferences.setMockInitialValues({});
      AiSettings.portalKeyPreview = (f) async => f == 'gemini' ? 'wxyz' : null;
      final a = await AiSettings.load();
      expect(a.kind, ProviderKind.gemini);
      expect(a.fromPortal, isTrue);
    });

    test('un choix déjà fait est gardé', () async {
      SharedPreferences.setMockInitialValues({'ai.kind': 'ollama'});
      AiSettings.portalKeyPreview = (f) async => 'wxyz';
      expect((await AiSettings.load()).kind, ProviderKind.ollama);
    });

    test('sans clé ou hors ligne : Ollama', () async {
      SharedPreferences.setMockInitialValues({});
      AiSettings.portalKeyPreview = (f) async => null;
      expect((await AiSettings.load()).kind, ProviderKind.ollama);
      AiSettings.portalKeyPreview = (f) async => throw const SocketException('hors ligne');
      expect((await AiSettings.load()).kind, ProviderKind.ollama);
    });
  });

  group('faux serveur Google', () {
    late HttpServer server;
    late OpenAiCompatibleClient client;
    late void Function(HttpRequest) answer;

    setUp(() async {
      server = await HttpServer.bind(InternetAddress.loopbackIPv4, 0);
      server.listen((r) => answer(r));
      client = OpenAiCompatibleClient('http://127.0.0.1:${server.port}', 'cle', ProviderKind.gemini.label);
    });
    tearDown(() => server.close(force: true));

    test('seuls les modèles qui discutent sont proposés, et un bon est choisi', () async {
      answer = (r) {
        r.response.write(jsonEncode({
          'data': [
            for (final m in [
              'aqa',
              'gemini-2.5-flash',
              'gemini-2.5-flash-image',
              'gemini-2.5-flash-preview-tts',
              'gemini-embedding-001',
              'gemini-flash-latest',
              'veo-3.0-generate-001',
            ])
              {'id': 'models/$m'},
          ],
        }));
        r.response.close();
      };
      final models = await client.listModels();
      expect(models, ['gemini-2.5-flash', 'gemini-flash-latest']);
      expect(chooseModel(ProviderKind.gemini, '', models), 'gemini-flash-latest');
      // Mauvais choix automatique d'une ancienne version : corrigé.
      expect(chooseModel(ProviderKind.gemini, 'models/aqa', models), 'gemini-flash-latest');
      // Choix valable de l'utilisateur : gardé.
      expect(chooseModel(ProviderKind.gemini, 'models/gemini-2.5-flash', models), 'gemini-2.5-flash');
    });

    test('erreur renvoyée dans une liste : message lisible', () async {
      answer = (r) {
        r.response.statusCode = 429;
        r.response.write(jsonEncode([
          {'error': {'code': 429, 'message': 'Quota dépassé'}},
        ]));
        r.response.close();
      };
      expect(client.chat('gemini-flash-latest', [ChatMessage('user', 'test')]).toList(),
          throwsA(predicate((e) => '$e'.contains('Erreur 429 : Quota dépassé'))));
    });

    test('réponse lue au fil de l\'eau, erreur en cours de route signalée', () async {
      answer = (r) {
        r.response.write('data: {"choices":[{"delta":{"content":"Bonjour"}}]}\n\n'
            'data: {"error":{"message":"Coupure"}}\n\n');
        r.response.close();
      };
      final got = <String>[];
      await expectLater(() async {
        await for (final t in client.chat('gemini-flash-latest', [ChatMessage('user', 'test')])) {
          got.add(t);
        }
      }(), throwsA(isA<OllamaException>()));
      expect(got, ['Bonjour']);
    });
  });

  test('autres fournisseurs : modèle conseillé, choix existant intact', () {
    expect(chooseModel(ProviderKind.openai, '', ['babbage-002', 'gpt-5-mini']), 'gpt-5-mini');
    expect(chooseModel(ProviderKind.openai, 'perso', ['gpt-5-mini']), 'perso');
    expect(chooseModel(ProviderKind.ollama, '', ['mistral', 'qwen']), 'mistral');
  });
}
