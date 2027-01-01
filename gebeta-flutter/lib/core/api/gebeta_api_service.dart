import '../storage/token_store.dart';
import 'api_client.dart';

/// Shared customer-facing API service for Gebeta's `/api/v1/*` backend.
/// Mirrors `gebeta-nextjs/src/lib/gebeta-api.ts` so Flutter and Next.js
/// share the exact same endpoints, auth lifecycle, and server authority.
class GebetaApiService {
  GebetaApiService({
    required this.client,
    required this.tokenStore,
  });

  final GebetaApiClient client;
  final TokenStore tokenStore;

  // --- Auth & Recovery ---

  Future<Map<String, dynamic>> register({
    required String name,
    required String email,
    String? phone,
    required String password,
  }) =>
      client.post(
        '/auth/register',
        auth: false,
        body: {
          'name': name.trim(),
          'email': email.trim().toLowerCase(),
          if (phone != null && phone.trim().isNotEmpty) 'phone': phone.trim(),
          'password': password,
        },
      );

  Future<Map<String, dynamic>> verifyEmail({
    required String email,
    required String code,
  }) =>
      client.post(
        '/auth/verify-email',
        auth: false,
        body: {
          'email': email.trim().toLowerCase(),
          'code': code.trim(),
        },
      );

  Future<Map<String, dynamic>> resendVerification(String email) => client.post(
        '/auth/resend-verification',
        auth: false,
        body: {'email': email.trim().toLowerCase()},
      );

  Future<Map<String, dynamic>> login({
    required String email,
    required String password,
    String? deviceInfo,
  }) async {
    final data = await client.post(
      '/auth/login',
      auth: false,
      body: {
        'email': email.trim().toLowerCase(),
        'password': password,
        'clientType': 'mobile',
        if (deviceInfo != null && deviceInfo.isNotEmpty) 'deviceInfo': deviceInfo,
      },
    );

    final accessToken = data['accessToken'];
    final refreshToken = data['refreshToken'];
    if (accessToken is String && refreshToken is String) {
      await tokenStore.saveTokens(
        accessToken: accessToken,
        refreshToken: refreshToken,
      );
    }
    return data;
  }

  Future<Map<String, dynamic>> loginWithGoogle({
    required String idToken,
    String? deviceInfo,
  }) async {
    final data = await client.post(
      '/auth/google',
      auth: false,
      body: {
        'idToken': idToken,
        'clientType': 'mobile',
        if (deviceInfo != null && deviceInfo.isNotEmpty) 'deviceInfo': deviceInfo,
      },
    );
    final accessToken = data['accessToken'];
    final refreshToken = data['refreshToken'];
    if (accessToken is String && refreshToken is String) {
      await tokenStore.saveTokens(
        accessToken: accessToken,
        refreshToken: refreshToken,
      );
    }
    return data;
  }

  Future<void> logout() async {
    try {
      await client.post('/auth/logout');
    } finally {
      await tokenStore.clear();
    }
  }

  Future<Map<String, dynamic>> me() => client.get('/auth/me');

  Future<Map<String, dynamic>> getCustomerSummary() =>
      client.get('/customer/summary');

  Future<List<dynamic>> listCustomerTransactions({int limit = 50}) async {
    final data = await client.get('/customer/transactions?limit=$limit');
    return (data['transactions'] as List<dynamic>?) ?? const [];
  }

  Future<Map<String, dynamic>> updateCustomerProfile({
    String? name,
    String? phone,
  }) =>
      client.post(
        '/customer/profile',
        body: {
          'name': ?name?.trim(),
          'phone': ?phone?.trim(),
        },
      );

  Future<Map<String, dynamic>> forgotPassword(String email) => client.post(
        '/auth/forgot-password',
        auth: false,
        body: {'email': email.trim().toLowerCase()},
      );

  Future<Map<String, dynamic>> resetPassword({
    required String email,
    required String code,
    required String newPassword,
  }) =>
      client.post(
        '/auth/reset-password',
        auth: false,
        body: {
          'email': email.trim().toLowerCase(),
          'code': code.trim(),
          'newPassword': newPassword,
        },
      );

  Future<Map<String, dynamic>> changePassword({
    required String currentPassword,
    required String newPassword,
  }) =>
      client.post(
        '/auth/change-password',
        body: {
          'currentPassword': currentPassword,
          'newPassword': newPassword,
        },
      );

  // --- Catalog ---

  Future<List<dynamic>> listVendors() async {
    final data = await client.get('/vendors', auth: false);
    return (data['vendors'] as List<dynamic>?) ?? const [];
  }

  Future<Map<String, dynamic>> applySeller({
    required String businessName,
    String? description,
  }) =>
      client.post(
        '/vendors/apply',
        body: {
          'businessName': businessName.trim(),
          if (description != null && description.trim().isNotEmpty) 'description': description.trim(),
        },
      );

  Future<List<dynamic>> listProducts({
    String? businessId,
    String? categoryId,
  }) async {
    final params = <String, String>{};
    if (businessId != null && businessId.isNotEmpty) params['businessId'] = businessId;
    if (categoryId != null && categoryId.isNotEmpty) params['categoryId'] = categoryId;
    final query = params.isEmpty
        ? ''
        : '?${params.entries.map((e) => '${Uri.encodeQueryComponent(e.key)}=${Uri.encodeQueryComponent(e.value)}').join('&')}';
    final data = await client.get('/products$query', auth: false);
    return (data['products'] as List<dynamic>?) ?? const [];
  }

  // --- Orders & Tracking ---

  Future<Map<String, dynamic>> quoteCheckout({
    required String zone,
    required List<Map<String, dynamic>> items,
    String? promoCode,
  }) =>
      client.post(
        '/checkout/quote',
        auth: false,
        body: {
          'zone': zone.trim(),
          'items': items,
          if (promoCode != null && promoCode.trim().isNotEmpty) 'promoCode': promoCode.trim(),
        },
      );

  Future<Map<String, dynamic>> listMyOrders() => client.get('/orders');

  Future<Map<String, dynamic>> getOrder(String orderOrCheckoutId) =>
      client.get('/orders/${Uri.encodeComponent(orderOrCheckoutId)}');

  Future<Map<String, dynamic>> getOrderTracking(String orderOrCheckoutId) =>
      client.get('/orders/${Uri.encodeComponent(orderOrCheckoutId)}/tracking');

  Future<Map<String, dynamic>> cancelOrder({
    required String orderOrCheckoutId,
    required String reason,
  }) =>
      client.post(
        '/orders/${Uri.encodeComponent(orderOrCheckoutId)}/cancel',
        body: {'reason': reason.trim()},
      );

  Future<Map<String, dynamic>> trackOrder(String code) =>
      client.get('/track?code=${Uri.encodeQueryComponent(code.trim())}', auth: false);

  Future<Map<String, dynamic>> placeOrder({
    required String requestId,
    required String address,
    required String zone,
    required String customerName,
    required String customerPhone,
    required String paymentMethod,
    String? paymentProvider,
    Map<String, double>? location,
    required List<Map<String, dynamic>> items,
    String? promoCode,
  }) =>
      client.post(
        '/orders',
        idempotencyKey: requestId,
        body: {
          'requestId': requestId,
          'address': address.trim(),
          'zone': zone.trim(),
          'customerName': customerName.trim(),
          'customerPhone': customerPhone.trim(),
          'paymentMethod': paymentMethod,
          if (paymentProvider != null && paymentProvider.trim().isNotEmpty)
            'paymentProvider': paymentProvider.trim(),
          'location': ?location,
          'items': items,
          if (promoCode != null && promoCode.trim().isNotEmpty) 'promoCode': promoCode.trim(),
        },
      );

  // --- Payments & Refunds ---

  Future<List<dynamic>> listPaymentAccounts() async {
    final data = await client.get('/payments/accounts', auth: false);
    return (data['accounts'] as List<dynamic>?) ?? const [];
  }

  Future<Map<String, dynamic>> getPayment(String paymentId) =>
      client.get('/payments/${Uri.encodeComponent(paymentId)}');

  Future<Map<String, dynamic>> initializeChapaPayment({
    required String checkoutId,
    String? returnUrl,
  }) =>
      client.post(
        '/payments/chapa/initialize',
        body: {
          'checkoutId': checkoutId,
          if (returnUrl != null && returnUrl.trim().isNotEmpty)
            'returnUrl': returnUrl.trim(),
        },
      );

  Future<Map<String, dynamic>> verifyChapaPayment({
    String? txRef,
    String? checkoutId,
  }) =>
      client.post(
        '/payments/chapa/verify',
        body: {
          if (txRef != null && txRef.trim().isNotEmpty) 'txRef': txRef.trim(),
          if (checkoutId != null && checkoutId.trim().isNotEmpty)
            'checkoutId': checkoutId.trim(),
        },
      );

  Future<Map<String, dynamic>> submitReceipt({
    required String checkoutId,
    required String receiptBase64,
    required String mimeType,
    String? provider,
    String? reference,
  }) =>
      client.post(
        '/payments/receipt',
        body: {
          'checkoutId': checkoutId,
          'receiptBase64': receiptBase64,
          'mimeType': mimeType,
          if (provider != null && provider.trim().isNotEmpty) 'provider': provider.trim(),
          if (reference != null && reference.trim().isNotEmpty) 'reference': reference.trim(),
        },
      );

  Future<Map<String, dynamic>> requestRefund({
    required String orderId,
    String? paymentId,
    required int amount,
    required String reason,
  }) =>
      client.post(
        '/payments/refund',
        body: {
          'orderId': orderId,
          'paymentId': ?paymentId,
          'amount': amount,
          'reason': reason.trim(),
        },
      );

  // --- Reviews & Promotions ---

  Future<List<dynamic>> listApprovedReviews({
    required String targetType,
    required String targetId,
  }) async {
    final data = await client.get(
      '/reviews?targetType=${Uri.encodeQueryComponent(targetType)}&targetId=${Uri.encodeQueryComponent(targetId)}',
      auth: false,
    );
    return (data['reviews'] as List<dynamic>?) ?? const [];
  }

  Future<Map<String, dynamic>> submitReview({
    required String targetType,
    required String targetId,
    required int rating,
    required String text,
  }) =>
      client.post(
        '/reviews',
        body: {
          'targetType': targetType,
          'targetId': targetId,
          'rating': rating,
          'text': text.trim(),
        },
      );

  Future<Map<String, dynamic>> redeemPromotion({
    required String code,
    required int subtotal,
    String? orderId,
  }) =>
      client.post(
        '/promotions/redeem',
        body: {
          'code': code.trim(),
          'subtotal': subtotal,
          'orderId': ?orderId,
        },
      );

  // --- Campaigns & Banners ---

  Future<List<dynamic>> listCampaigns() async {
    final data = await client.get('/campaigns', auth: false);
    return (data['campaigns'] as List<dynamic>?) ?? const [];
  }

  Future<List<dynamic>> listBanners({String? placement}) async {
    final query = placement != null && placement.isNotEmpty
        ? '?placement=${Uri.encodeQueryComponent(placement)}'
        : '';
    final data = await client.get('/banners$query', auth: false);
    return (data['banners'] as List<dynamic>?) ?? const [];
  }

  // --- Centralized Cloudinary Uploads ---

  Future<Map<String, dynamic>> uploadFile({
    required List<int> bytes,
    required String filename,
    required String ownerType,
    String? ownerId,
  }) =>
      client.uploadMultipart(
        url: client.rootApiUrl('/uploads'),
        bytes: bytes,
        filename: filename,
        ownerType: ownerType,
        ownerId: ownerId,
      );

  // --- Support & Notifications ---

  Future<Map<String, dynamic>> createSupportTicket({
    required String subject,
    required String message,
  }) =>
      client.post(
        '/support/tickets',
        body: {'subject': subject.trim(), 'message': message.trim()},
      );

  Future<Map<String, dynamic>> listNotifications({int limit = 20}) =>
      client.get('/notifications?limit=$limit');

  Future<int> unreadNotificationCount() async {
    final data = await client.get('/notifications/unread-count');
    return (data['unreadCount'] as num?)?.toInt() ?? 0;
  }

  Future<void> markNotificationRead(String notificationId) async {
    await client.post('/notifications/${Uri.encodeComponent(notificationId)}/read');
  }

  Future<void> markAllNotificationsRead() async {
    await client.post('/notifications/read-all');
  }
}
