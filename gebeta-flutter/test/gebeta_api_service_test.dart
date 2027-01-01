import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:gebeta_customer/core/api/api_client.dart';
import 'package:gebeta_customer/core/api/gebeta_api_service.dart';
import 'package:gebeta_customer/core/storage/token_store.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

void main() {
  test('mobile login stores tokens and logout clears them', () async {
    final store = MemoryTokenStore();
    final client = GebetaApiClient(
      tokenStore: store,
      baseUrl: 'http://localhost:3000/api/v1',
      httpClient: MockClient((request) async {
        if (request.url.path.endsWith('/auth/login')) {
          final body = jsonDecode(request.body) as Map<String, dynamic>;
          expect(body['clientType'], 'mobile');
          return http.Response(
            jsonEncode({
              'data': {
                'user': {'id': 'u1', 'email': 'customer@gebeta.com'},
                'accessToken': 'mobile-acc',
                'refreshToken': 'mobile-ref',
              },
              'requestId': 'r1',
            }),
            200,
          );
        }
        if (request.url.path.endsWith('/auth/logout')) {
          expect(request.headers['Authorization'], 'Bearer mobile-acc');
          return http.Response(
            jsonEncode({'data': {'loggedOut': true}, 'requestId': 'r2'}),
            200,
          );
        }
        return http.Response('{}', 404);
      }),
    );

    final api = GebetaApiService(client: client, tokenStore: store);
    await api.login(email: 'Customer@Gebeta.com', password: 'Password123!');
    expect(await store.readAccessToken(), 'mobile-acc');
    expect(await store.readRefreshToken(), 'mobile-ref');

    await api.logout();
    expect(await store.readAccessToken(), isNull);
    expect(await store.readRefreshToken(), isNull);
  });

  test('placeOrder sends Idempotency-Key header and listVendors parses list', () async {
    final store = MemoryTokenStore();
    await store.saveTokens(accessToken: 'acc', refreshToken: 'ref');

    final client = GebetaApiClient(
      tokenStore: store,
      baseUrl: 'http://localhost:3000/api/v1',
      httpClient: MockClient((request) async {
        if (request.url.path.endsWith('/vendors')) {
          return http.Response(
            jsonEncode({
              'data': {
                'vendors': [
                  {'id': 'v1', 'name': 'Burger House'},
                ],
              },
              'requestId': 'r1',
            }),
            200,
          );
        }
        if (request.url.path.endsWith('/orders') && request.method == 'POST') {
          expect(request.headers['Idempotency-Key'], 'req-order-1');
          return http.Response(
            jsonEncode({'data': {'orders': []}, 'requestId': 'r2'}),
            201,
          );
        }
        if (request.url.path.endsWith('/notifications/unread-count')) {
          return http.Response(
            jsonEncode({'data': {'unreadCount': 3}, 'requestId': 'r3'}),
            200,
          );
        }
        return http.Response('{}', 404);
      }),
    );

    final api = GebetaApiService(client: client, tokenStore: store);
    final vendors = await api.listVendors();
    expect(vendors, hasLength(1));

    await api.placeOrder(
      requestId: 'req-order-1',
      address: 'Bole Medhanialem',
      zone: 'Bole',
      customerName: 'Test Customer',
      customerPhone: '+251911223344',
      paymentMethod: 'Chapa',
      items: [
        {'productId': 'p1', 'quantity': 2},
      ],
    );

    expect(await api.unreadNotificationCount(), 3);
  });

  test('quoteCheckout, trackOrder, cancelOrder, submitReceipt, and requestRefund hit shared /api/v1 routes', () async {
    final store = MemoryTokenStore();
    await store.saveTokens(accessToken: 'acc', refreshToken: 'ref');
    final hitPaths = <String>[];

    final client = GebetaApiClient(
      tokenStore: store,
      baseUrl: 'http://localhost:3000/api/v1',
      httpClient: MockClient((request) async {
        hitPaths.add('${request.method} ${request.url.path}${request.url.hasQuery ? '?${request.url.query}' : ''}');
        return http.Response(jsonEncode({'data': {'ok': true}, 'requestId': 'r'}), 200);
      }),
    );

    final api = GebetaApiService(client: client, tokenStore: store);
    await api.quoteCheckout(zone: 'Bole', items: [{'productId': 'p1', 'quantity': 1}]);
    await api.trackOrder('GBT-123');
    await api.cancelOrder(orderOrCheckoutId: 'co-1', reason: 'Changed mind');
    await api.getPayment('pay-1');
    await api.submitReceipt(
      checkoutId: 'co-1',
      receiptBase64: 'ZmFrZQ==',
      mimeType: 'image/png',
      provider: 'telebirr',
    );
    await api.requestRefund(orderId: 'ord-1', paymentId: 'pay-1', amount: 150, reason: 'Late');

    expect(hitPaths, [
      'POST /api/v1/checkout/quote',
      'GET /api/v1/track?code=GBT-123',
      'POST /api/v1/orders/co-1/cancel',
      'GET /api/v1/payments/pay-1',
      'POST /api/v1/payments/receipt',
      'POST /api/v1/payments/refund',
    ]);
  });
}
