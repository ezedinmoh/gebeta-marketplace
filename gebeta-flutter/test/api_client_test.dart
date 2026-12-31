import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:gebeta_customer/core/api/api_client.dart';
import 'package:gebeta_customer/core/storage/token_store.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

void main() {
  test('attaches Bearer token and parses { data } envelope', () async {
    final store = MemoryTokenStore();
    await store.saveTokens(accessToken: 'acc-1', refreshToken: 'ref-1');

    final client = GebetaApiClient(
      tokenStore: store,
      baseUrl: 'http://localhost:3000/api/v1',
      httpClient: MockClient((request) async {
        expect(request.headers['Authorization'], 'Bearer acc-1');
        expect(request.url.toString(), 'http://localhost:3000/api/v1/auth/me');
        return http.Response(
          jsonEncode({
            'data': {'user': {'id': 'u1', 'email': 'customer@gebeta.com'}},
            'requestId': 'req-1',
          }),
          200,
        );
      }),
    );

    final data = await client.get('/auth/me');
    expect((data['user'] as Map<String, dynamic>)['id'], 'u1');
  });

  test('refreshes expired token on 401 and retries request once', () async {
    final store = MemoryTokenStore();
    await store.saveTokens(accessToken: 'expired', refreshToken: 'ref-1');
    var meCalls = 0;

    final client = GebetaApiClient(
      tokenStore: store,
      baseUrl: 'http://localhost:3000/api/v1',
      httpClient: MockClient((request) async {
        if (request.url.path.endsWith('/auth/refresh')) {
          return http.Response(
            jsonEncode({
              'data': {'accessToken': 'acc-2', 'refreshToken': 'ref-2'},
              'requestId': 'req-refresh',
            }),
            200,
          );
        }
        meCalls++;
        if (meCalls == 1) {
          return http.Response(
            jsonEncode({'code': 'UNAUTHENTICATED', 'message': 'Expired', 'requestId': 'r1'}),
            401,
          );
        }
        expect(request.headers['Authorization'], 'Bearer acc-2');
        return http.Response(
          jsonEncode({'data': {'ok': true}, 'requestId': 'r2'}),
          200,
        );
      }),
    );

    final data = await client.get('/auth/me');
    expect(data['ok'], true);
    expect(meCalls, 2);
    expect(await store.readAccessToken(), 'acc-2');
    expect(await store.readRefreshToken(), 'ref-2');
  });
}
