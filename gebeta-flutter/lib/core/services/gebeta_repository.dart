import 'dart:convert';
import 'dart:math';

import 'package:http/http.dart' as http;

import '../api/api_client.dart';
import '../api/gebeta_api_service.dart';
import '../config/app_config.dart';
import '../data/catalog_data.dart';
import '../data/demo_seed.dart';
import '../data/placeholder_data.dart';
import '../models/models.dart';
import '../storage/app_storage.dart';
import '../storage/secure_token_store.dart';
import '../storage/token_store.dart';
import '../utils/commerce.dart';
import '../utils/gebeta_images.dart';

/// Shared repository bridging the existing UI state with the centralized
/// `/api/v1/*` backend (`GebetaApiService`).
class GebetaRepository {
  GebetaRepository._();
  static final GebetaRepository instance = GebetaRepository._();

  final TokenStore tokenStore = SecureTokenStore();
  late final GebetaApiClient apiClient = GebetaApiClient(tokenStore: tokenStore);
  late final GebetaApiService api = GebetaApiService(
    client: apiClient,
    tokenStore: tokenStore,
  );

  /// Fetches live active vendors from `/api/v1/vendors` and syncs into local cache.
  Future<List<Vendor>> syncVendorsFromApi() async {
    final rawList = await api.listVendors();
    final vendors = rawList.whereType<Map<String, dynamic>>().map((v) {
      final name = (v['name'] as String?) ?? '';
      final initials = name
          .split(RegExp(r'\s+'))
          .where((part) => part.isNotEmpty)
          .take(2)
          .map((part) => part[0].toUpperCase())
          .join();
      final minutes = (v['deliveryMinutes'] as num?)?.toInt() ?? 25;
      return Vendor(
        id: (v['id'] as String?) ?? '',
        name: name,
        initials: initials.isEmpty ? 'G' : initials,
        cover: v['cover'] as String?,
        category: 'Marketplace',
        rating: 4.8,
        reviews: 0,
        followers: '0',
        deliveryTime: '$minutes min',
        hours: 'Open now',
        location: 'Addis Ababa',
        badge: 'Verified',
        tone: 'amber',
        description: (v['description'] as String?) ?? '',
        deliveryFee: (v['deliveryFee'] as num?) ?? 40,
        ownerId: v['ownerId'] as String?,
      );
    }).toList();
    if (vendors.isNotEmpty) {
      updateAppData((data) {
        data.vendors
          ..clear()
          ..addAll(vendors);
      });
    }
    return vendors;
  }

  /// Signs in against `POST /api/v1/auth/login` (`clientType: 'mobile'`).
  Future<Account> loginWithApi(String email, String password) async {
    final data = await api.login(email: email, password: password);
    final user = (data['user'] as Map<String, dynamic>?) ?? const {};
    final roles = ((user['roles'] as List<dynamic>?) ?? const ['customer'])
        .map((r) => r.toString())
        .toList();
    final account = Account(
      id: (user['id'] as String?) ?? '',
      email: (user['email'] as String?) ?? email.trim().toLowerCase(),
      password: '',
      name: (user['name'] as String?) ?? '',
      phone: (user['phone'] as String?) ?? '',
      roles: roles,
      verified: user['verified'] == true,
      createdAt: (user['createdAt'] as String?) ?? DateTime.now().toUtc().toIso8601String(),
    );
    updateAppData((appData) {
      appData.accounts.removeWhere((a) => a.id == account.id || a.email == account.email);
      appData.accounts.add(account);
    });
    _createSession(account.id, true);
    return account;
  }

  /// Signs in via `POST /api/v1/auth/google` using a verified Google ID token.
  Future<Account> loginWithGoogleIdToken(String idToken) async {
    final data = await api.loginWithGoogle(idToken: idToken, deviceInfo: 'gebeta-flutter');
    final user = (data['user'] as Map<String, dynamic>?) ?? const {};
    final roles = ((user['roles'] as List<dynamic>?) ?? const ['customer'])
        .map((r) => r.toString())
        .toList();
    final account = Account(
      id: (user['id'] as String?) ?? '',
      email: (user['email'] as String?) ?? '',
      password: '',
      name: (user['name'] as String?) ?? '',
      phone: (user['phone'] as String?) ?? '',
      roles: roles,
      verified: user['verified'] == true,
      createdAt: (user['createdAt'] as String?) ?? DateTime.now().toUtc().toIso8601String(),
    );
    updateAppData((appData) {
      appData.accounts.removeWhere((a) => a.id == account.id || a.email == account.email);
      appData.accounts.add(account);
    });
    _createSession(account.id, true);
    return account;
  }

  /// Revokes mobile session via `POST /api/v1/auth/logout` and clears local tokens.
  Future<void> signOutWithApi() async {
    try {
      await api.logout();
    } finally {
      signOut();
    }
  }

  /// Registers a customer account via `POST /api/v1/auth/register`.
  Future<Map<String, dynamic>> registerWithApi({
    required String fullName,
    required String email,
    String? phone,
    required String password,
  }) =>
      api.register(
        name: fullName,
        email: email,
        phone: phone,
        password: password,
      );

  /// Verifies email OTP via `POST /api/v1/auth/verify-email`.
  Future<Map<String, dynamic>> verifyEmailWithApi({
    required String email,
    required String code,
  }) =>
      api.verifyEmail(email: email, code: code);

  /// Fetches live products from `/api/v1/products` and syncs into local cache.
  Future<List<Product>> syncProductsFromApi({String? businessId}) async {
    final rawList = await api.listProducts(businessId: businessId);
    final products = rawList.whereType<Map<String, dynamic>>().map((p) {
      final categoryMap = p['category'] as Map<String, dynamic>?;
      final price = (p['price'] as num?) ?? 0;
      return Product(
        id: (p['id'] as String?) ?? '',
        name: (p['name'] as String?) ?? '',
        amharic: (p['amharicName'] as String?) ?? '',
        short: (p['description'] as String?) ?? '',
        ingredient: '',
        description: (p['description'] as String?) ?? '',
        price: price,
        originalPrice: p['originalPrice'] as num?,
        image: (p['image'] as String?) ?? '',
        vendorId: (p['businessId'] as String?) ?? '',
        category: (categoryMap?['name'] as String?) ?? 'General',
        family: (p['family'] as String?) ?? 'food',
        rating: (p['rating'] as num?)?.toDouble() ?? 4.8,
        reviews: (p['reviewCount'] as num?)?.toInt() ?? 0,
        sold: (p['sold'] as num?)?.toInt() ?? 0,
        deliveryTime: 25,
        freeDelivery: false,
        fasting: false,
        isNew: false,
        available: p['available'] != false,
        tone: 'amber',
        tint: '#FEF3C7',
        tintEnd: '#FDE68A',
        accent: '#B45309',
        ink: '#1F1F1F',
        nutrition: const Nutrition(calories: 0, protein: 0, carbs: 0, fibre: 0),
        sprites: const [],
        sized: false,
      );
    }).toList();

    updateAppData((data) {
      if (businessId != null && businessId.isNotEmpty) {
        data.products.removeWhere((item) => item.vendorId == businessId);
      } else {
        data.products.clear();
      }
      data.products.addAll(products);
    });
    return products;
  }

  /// Submits a review (pending moderation) via `POST /api/v1/reviews`.
  Future<Map<String, dynamic>> submitReviewWithApi({
    required String targetType,
    required String targetId,
    required int rating,
    required String text,
  }) =>
      api.submitReview(
        targetType: targetType,
        targetId: targetId,
        rating: rating,
        text: text,
      );

  /// Fetches approved shop/business reviews via `GET /api/v1/reviews?targetType=business`.
  Future<List<dynamic>> fetchApprovedShopReviewsFromApi(String businessId) =>
      api.listApprovedReviews(targetType: 'business', targetId: businessId);

  /// Requests a server-authoritative checkout quote via `POST /api/v1/checkout/quote`.
  Future<Map<String, dynamic>> quoteCheckoutWithApi({
    required String zone,
    required List<Map<String, dynamic>> items,
    String? promoCode,
  }) =>
      api.quoteCheckout(zone: zone, items: items, promoCode: promoCode);

  /// Fetches all authoritative customer checkouts from `GET /api/v1/orders`
  /// and replaces the local cache so Orders, OrderDetails, and Tracking stay in sync with Neon.
  Future<List<Order>> syncOrdersFromApi() async {
    final res = await api.listMyOrders();
    final checkouts = res['checkouts'] as List? ?? const [];
    final allMapped = <Order>[];
    for (final raw in checkouts) {
      if (raw is! Map) continue;
      final co = Map<String, dynamic>.from(raw);
      final rawOrders = co['orders'] as List? ?? const [];
      final payment = co['payment'] as Map?;
      final mapped = _mapApiCheckout(
        co,
        rawOrders,
        payment != null ? Map<String, dynamic>.from(payment) : null,
      );
      allMapped.addAll(mapped);
    }
    updateAppData((data) {
      data.orders
        ..clear()
        ..addAll(allMapped);
    });
    return allMapped;
  }

  List<Order> _mapApiCheckout(
    Map<String, dynamic> checkout,
    List rawOrders,
    Map<String, dynamic>? payment,
  ) {
    final checkoutId = '${checkout['id'] ?? ''}';
    final parentCode = '${checkout['parentCode'] ?? ''}'.trim();
    final rawPaymentStatus =
        '${payment?['status'] ?? checkout['paymentStatus'] ?? 'PENDING'}';
    final customerName = '${checkout['customerName'] ?? ''}';
    final customerPhone = '${checkout['customerPhone'] ?? ''}';
    final provider = (payment?['provider'] ?? checkout['paymentProvider'])?.toString();

    final mapped = <Order>[];
    for (final raw in rawOrders) {
      if (raw is! Map) continue;
      final o = Map<String, dynamic>.from(raw);
      final rawItems = o['items'] as List? ?? const [];
      final items = rawItems.whereType<Map>().map((it) {
        final m = Map<String, dynamic>.from(it);
        return OrderItem(
          productId: '${m['productId'] ?? ''}',
          name: '${m['name'] ?? ''}',
          size: ProductSizeX.fromCode(m['size']?.toString()),
          quantity: (m['quantity'] as num?)?.toInt() ?? 1,
          unitPrice: (m['unitPrice'] as num?) ?? 0,
        );
      }).toList();
      final createdAt =
          '${o['createdAt'] ?? checkout['createdAt'] ?? DateTime.now().toIso8601String()}';
      final statusTimes = <String, String>{'placed': createdAt};
      final rawEvents = o['statusEvents'] as List? ?? const [];
      for (final ev in rawEvents) {
        if (ev is Map && ev['status'] is String && ev['createdAt'] is String) {
          statusTimes.putIfAbsent(ev['status'] as String, () => ev['createdAt'] as String);
        }
      }

      mapped.add(Order(
        id: '${o['id'] ?? checkoutId}',
        customerId: '${o['customerId'] ?? checkout['customerId'] ?? ''}',
        shopId: '${o['businessId'] ?? ''}',
        items: items,
        status: '${o['status'] ?? 'placed'}',
        address: '${o['address'] ?? checkout['address'] ?? ''}',
        zone: '${o['zone'] ?? checkout['zone'] ?? 'Bole'}',
        paymentMethod:
            '${o['paymentMethod'] ?? checkout['paymentMethod'] ?? 'Direct Bank Transfer'}',
        subtotal: (o['subtotal'] as num?) ?? 0,
        deliveryFee: (o['deliveryFee'] as num?) ?? 0,
        deliveryMinutes: (o['deliveryMinutes'] as num?)?.toInt() ?? 25,
        requestId: checkoutId.isNotEmpty ? checkoutId : o['requestId']?.toString(),
        parentCode: parentCode.isNotEmpty ? parentCode : null,
        createdAt: createdAt,
        statusTimes: statusTimes,
        checkout: OrderCheckoutInfo(
          name: customerName,
          phone: customerPhone,
          provider: provider,
          paymentStatus: rawPaymentStatus,
        ),
      ));
    }
    return mapped;
  }

  /// Maps a `{ checkout, orders, payment }` API payload into local [Order]
  /// records so OrderPlaced, Orders, and Tracking immediately show real Neon orders.
  List<Order> cacheApiCheckout(Map<String, dynamic> apiResult) {
    final checkout = apiResult['checkout'] as Map<String, dynamic>?;
    final rawOrders = apiResult['orders'] as List? ??
        (checkout?['orders'] as List?) ??
        const [];
    final payment = apiResult['payment'] as Map<String, dynamic>?;
    if (checkout == null || rawOrders.isEmpty) return const [];

    final mapped = _mapApiCheckout(checkout, rawOrders, payment);
    if (mapped.isNotEmpty) {
      updateAppData((data) {
        final ids = mapped.map((e) => e.id).toSet();
        data.orders.removeWhere((e) => ids.contains(e.id));
        data.orders.insertAll(0, mapped);
      });
    }
    return mapped;
  }

  /// Places an idempotent order via `POST /api/v1/orders`.
  Future<Map<String, dynamic>> placeOrderWithApi({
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
      api.placeOrder(
        requestId: requestId,
        address: address,
        zone: zone,
        customerName: customerName,
        customerPhone: customerPhone,
        paymentMethod: paymentMethod,
        paymentProvider: paymentProvider,
        location: location,
        items: items,
        promoCode: promoCode,
      );

  /// Fetches order/checkout detail via `GET /api/v1/orders/{id}`.
  Future<Map<String, dynamic>> getOrderFromApi(String orderOrCheckoutId) =>
      api.getOrder(orderOrCheckoutId);

  /// Fetches authoritative tracking snapshot via `GET /api/v1/orders/{id}/tracking`.
  Future<Map<String, dynamic>> getOrderTrackingFromApi(String orderOrCheckoutId) =>
      api.getOrderTracking(orderOrCheckoutId);

  /// Cancels an order/checkout via `POST /api/v1/orders/{id}/cancel`.
  Future<Map<String, dynamic>> cancelOrderWithApi({
    required String orderOrCheckoutId,
    required String reason,
  }) =>
      api.cancelOrder(orderOrCheckoutId: orderOrCheckoutId, reason: reason);

  /// Tracks progress-only status via `GET /api/v1/track?code=...`.
  Future<Map<String, dynamic>> trackOrderFromApi(String code) =>
      api.trackOrder(code);

  /// Lists active receiving payment accounts configured by Gebeta Admins.
  Future<List<dynamic>> listPaymentAccountsFromApi() => api.listPaymentAccounts();

  /// Submits a payment receipt via `POST /api/v1/payments/receipt`.
  Future<Map<String, dynamic>> submitReceiptWithApi({
    required String checkoutId,
    required String receiptBase64,
    required String mimeType,
    String? provider,
    String? reference,
  }) =>
      api.submitReceipt(
        checkoutId: checkoutId,
        receiptBase64: receiptBase64,
        mimeType: mimeType,
        provider: provider,
        reference: reference,
      );

  /// Initializes a hosted Chapa checkout via `POST /api/v1/payments/chapa/initialize`.
  Future<Map<String, dynamic>> initializeChapaWithApi({
    required String checkoutId,
    String? returnUrl,
  }) =>
      api.initializeChapaPayment(checkoutId: checkoutId, returnUrl: returnUrl);

  /// Verifies a Chapa transaction via `POST /api/v1/payments/chapa/verify`.
  Future<Map<String, dynamic>> verifyChapaWithApi({
    String? txRef,
    String? checkoutId,
  }) =>
      api.verifyChapaPayment(txRef: txRef, checkoutId: checkoutId);

  /// Requests a refund via `POST /api/v1/payments/refund`.
  Future<Map<String, dynamic>> requestRefundWithApi({
    required String orderId,
    String? paymentId,
    required int amount,
    required String reason,
  }) =>
      api.requestRefund(
        orderId: orderId,
        paymentId: paymentId,
        amount: amount,
        reason: reason,
      );

  AppData createSeedData() {
    return AppData(
      version: 2,
      accounts: demoAccounts(),
      vendors: seedVendors.toList(),
      products: [],
      orders: demoOrders(),
      riders: demoRiders(),
      shoppingByUser: {},
      sellerApplications: [],
    );
  }

  static final Set<String> _legacySeedProductIds =
      seedProducts.map((p) => p.id).toSet();

  bool isLegacySeedProductId(String id) => _legacySeedProductIds.contains(id);

  AppData getAppData() {
    final stored = AppStorage.instance.readJson(AppConfig.storageDataKey);
    if (stored is Map && stored['version'] == 2 && stored['accounts'] is List) {
      final parsed = AppData.fromJson(Map<String, dynamic>.from(stored));
      final before = parsed.products.length;
      parsed.products.removeWhere((p) => _legacySeedProductIds.contains(p.id));
      if (parsed.products.length != before) {
        saveAppData(parsed);
      }
      return parsed;
    }
    final seed = createSeedData();
    saveAppData(seed);
    return seed;
  }

  void saveAppData(AppData data) {
    AppStorage.instance.writeJson(AppConfig.storageDataKey, data.toJson());
  }

  AppData updateAppData(void Function(AppData data) mutator) {
    final data = getAppData();
    mutator(data);
    saveAppData(data);
    return data;
  }

  // --- Preferences ---
  AppPreferences getPreferences() {
    final raw = AppStorage.instance.readJson(AppConfig.storagePreferencesKey);
    return AppPreferences.fromJson(raw is Map ? Map<String, dynamic>.from(raw) : null);
  }

  AppPreferences updatePreferences(AppPreferences next) {
    AppStorage.instance.writeJson(AppConfig.storagePreferencesKey, next.toJson());
    return next;
  }

  // --- Auth ---
  String? getCurrentSessionUserId() {
    final s1 = AppStorage.instance.readJson(AppConfig.storageSessionKey, session: true);
    if (s1 is Map && s1['userId'] is String) return s1['userId'] as String;
    final s2 = AppStorage.instance.readJson(AppConfig.storageSessionKey, session: false);
    if (s2 is Map && s2['userId'] is String) return s2['userId'] as String;
    return null;
  }

  Account? getCurrentAccount() {
    final userId = getCurrentSessionUserId();
    if (userId == null) return null;
    final accounts = getAppData().accounts;
    return accounts.cast<Account?>().firstWhere((a) => a!.id == userId, orElse: () => null);
  }

  void _createSession(String userId, bool remember) {
    AppStorage.instance.writeJson(
      AppConfig.storageSessionKey,
      {'userId': userId},
      session: !remember,
    );
    AppStorage.instance.remove(AppConfig.storageSessionKey, session: remember);
  }

  void signOut() {
    AppStorage.instance.remove(AppConfig.storageSessionKey, session: false);
    AppStorage.instance.remove(AppConfig.storageSessionKey, session: true);
  }

  Account login(String email, String password, bool remember) {
    final norm = email.trim().toLowerCase();
    final account = getAppData().accounts.cast<Account?>().firstWhere(
          (item) => item!.email.toLowerCase() == norm,
          orElse: () => null,
        );
    if (account == null || account.password != password) {
      throw Exception(
        'We couldn’t sign you in with those details. Check your email and password, then try again.',
      );
    }
    if (!account.verified) {
      throw Exception('Please verify your email first, then try signing in again.');
    }
    _createSession(account.id, remember);
    return account;
  }

  Account registerAccount({
    required String fullName,
    required String email,
    required String phone,
    required String password,
  }) {
    final norm = email.trim().toLowerCase();
    final data = getAppData();
    if (data.accounts.any((a) => a.email.toLowerCase() == norm)) {
      throw Exception('An account already uses this email. Try logging in instead.');
    }
    final account = Account(
      id: AppStorage.createId('user'),
      email: norm,
      password: password,
      name: fullName.trim(),
      phone: phone.trim(),
      roles: const ['customer'],
      verified: false,
      createdAt: DateTime.now().toIso8601String(),
    );
    data.accounts.add(account);
    saveAppData(data);
    return account;
  }

  Account verifyAccount(String email, String code, {bool remember = false}) {
    if (code != DemoCredentials.verificationCode) {
      throw Exception('That code is invalid. Check the six-digit code and try again.');
    }
    final norm = email.trim().toLowerCase();
    final data = getAppData();
    final idx = data.accounts.indexWhere((a) => a.email.toLowerCase() == norm);
    if (idx < 0) throw Exception('Create an account with this email first.');
    final updated = data.accounts[idx].copyWith(verified: true);
    data.accounts[idx] = updated;
    saveAppData(data);
    _createSession(updated.id, remember);
    return updated;
  }

  Account updateProfile(String userId, String name, String phone) {
    Account? updated;
    updateAppData((data) {
      final idx = data.accounts.indexWhere((a) => a.id == userId);
      if (idx < 0) {
        throw Exception('Your account could not be found. Sign in again or contact support.');
      }
      updated = data.accounts[idx].copyWith(name: name.trim(), phone: phone.trim());
      data.accounts[idx] = updated!;
    });
    return updated!;
  }

  void requestRecovery(String target) {
    final norm = target.trim().toLowerCase();
    final digits = norm.replaceAll(RegExp(r'\D'), '');
    final account = getAppData().accounts.cast<Account?>().firstWhere(
          (item) =>
              item!.email.toLowerCase() == norm ||
              (digits.isNotEmpty && item.phone.replaceAll(RegExp(r'\D'), '') == digits),
          orElse: () => null,
        );
    if (account == null) {
      throw Exception(
        'No account matches those details. Check your information or create an account first.',
      );
    }
    AppStorage.instance.writeJson(
      AppConfig.storageRecoveryKey,
      {'email': account.email, 'verified': false},
      session: true,
    );
  }

  Map<String, dynamic>? getRecoveryChallenge() {
    final raw = AppStorage.instance.readJson(AppConfig.storageRecoveryKey, session: true);
    return raw is Map ? Map<String, dynamic>.from(raw) : null;
  }

  void verifyRecovery(String code) {
    final challenge = getRecoveryChallenge();
    if (challenge == null) throw Exception('Start recovery with your account email or phone first.');
    if (code != DemoCredentials.verificationCode) {
      throw Exception('That code is invalid. Check the six-digit code and try again.');
    }
    AppStorage.instance.writeJson(
      AppConfig.storageRecoveryKey,
      {...challenge, 'verified': true},
      session: true,
    );
  }

  void resetPassword(String newPassword) {
    final challenge = getRecoveryChallenge();
    if (challenge == null || challenge['verified'] != true) {
      throw Exception('Verify the recovery code before choosing a password.');
    }
    final email = challenge['email'] as String?;
    updateAppData((data) {
      final idx = data.accounts.indexWhere((a) => a.email == email);
      if (idx < 0) throw Exception('The account could not be found.');
      data.accounts[idx] = data.accounts[idx].copyWith(password: newPassword);
    });
    AppStorage.instance.remove(AppConfig.storageRecoveryKey, session: true);
    signOut();
  }

  void changePassword(String userId, String current, String password, String confirm) {
    final account = getCurrentAccount();
    if (account == null || account.id != userId) throw Exception('Sign in to manage your profile.');
    if (account.password != current) throw Exception('Your current password is incorrect.');
    if (password.length < 8) throw Exception('Use at least 8 characters for your password.');
    if (password != confirm) throw Exception('The two passwords do not match.');
    updateAppData((data) {
      final idx = data.accounts.indexWhere((a) => a.id == userId);
      data.accounts[idx] = data.accounts[idx].copyWith(password: password);
    });
  }

  void updatePhone(String userId, String phone, String code) {
    final account = getCurrentAccount();
    if (account == null || account.id != userId) throw Exception('Sign in to manage your profile.');
    final normalized = normalizedEthiopianPhone(phone);
    if (code != DemoCredentials.verificationCode) {
      throw Exception('Enter the six-digit confirmation code.');
    }
    updateAppData((data) {
      final idx = data.accounts.indexWhere((a) => a.id == userId);
      data.accounts[idx] = data.accounts[idx].copyWith(phone: normalized);
    });
  }

  bool _isValidProfileImageUri(String value) {
    return value == GebetaImages.profileAvatar ||
        value == GebetaImages.profileCover ||
        value.startsWith('/assets/') ||
        RegExp(r'^data:image/(webp|png|jpeg);base64,').hasMatch(value);
  }

  void updateCover(String userId, String cover, {String? avatar}) {
    final account = getCurrentAccount();
    if (account == null || account.id != userId) throw Exception('Sign in to manage your profile.');
    if (!_isValidProfileImageUri(cover) || (avatar != null && !_isValidProfileImageUri(avatar))) {
      throw Exception('Choose a supported profile image.');
    }
    if (cover.length > 2000000 || (avatar?.length ?? 0) > 2000000) {
      throw Exception('Choose a smaller image.');
    }
    updateAppData((data) {
      final idx = data.accounts.indexWhere((a) => a.id == userId);
      data.accounts[idx] = data.accounts[idx].copyWith(cover: cover, avatar: avatar);
    });
  }

  void updateProfilePreferences(String userId, ProfilePreferences prefs) {
    final account = getCurrentAccount();
    if (account == null || account.id != userId) throw Exception('Sign in to manage your profile.');
    updateAppData((data) {
      final idx = data.accounts.indexWhere((a) => a.id == userId);
      data.accounts[idx] = data.accounts[idx].copyWith(preferences: prefs);
    });
  }

  void submitFeedback(String userId, String category, String message, int rating) {
    final account = getCurrentAccount();
    if (account == null || account.id != userId) throw Exception('Sign in to manage your profile.');
    if (category.isEmpty || message.trim().length < 10) {
      throw Exception('Add a category and at least 10 characters of feedback.');
    }
    if (rating < 1 || rating > 5) throw Exception('Choose a rating from 1 to 5.');
    final key = 'gebeta.feedback.$userId';
    final raw = AppStorage.instance.readJson(key, fallback: <dynamic>[]);
    final list = raw is List ? [...raw] : <dynamic>[];
    list.add({
      'id': AppStorage.createId('feedback'),
      'category': category,
      'message': message.trim(),
      'rating': rating,
      'createdAt': DateTime.now().toIso8601String(),
    });
    AppStorage.instance.writeJson(key, list);
  }

  void deleteAccount(String userId, String password) {
    final account = getCurrentAccount();
    if (account == null || account.id != userId) throw Exception('Sign in to manage your profile.');
    if (account.password != password) {
      throw Exception('Enter your current password to confirm deletion.');
    }
    updateAppData((data) {
      data.accounts.removeWhere((a) => a.id == userId);
      data.orders.removeWhere((o) => o.customerId == userId);
      data.shoppingByUser.remove(userId);
    });
    AppStorage.instance.remove('gebeta.feedback.$userId');
    signOut();
  }

  Map<String, dynamic> exportAccountData(String userId) {
    final account = getCurrentAccount();
    if (account == null || account.id != userId) throw Exception('Sign in to manage your profile.');
    return {
      'profile': account.toJson(includePassword: false),
      'orders': getAppData()
          .orders
          .where((o) => o.customerId == userId)
          .map((o) => o.toJson())
          .toList(),
      'feedback': AppStorage.instance.readJson('gebeta.feedback.$userId', fallback: <dynamic>[]),
    };
  }

  // --- Shopping state ---
  ShoppingState readShopping([String? userId]) {
    final data = getAppData();
    return data.shoppingByUser[userId ?? 'guest'] ?? const ShoppingState();
  }

  void writeShopping(String? userId, ShoppingState state) {
    updateAppData((data) {
      data.shoppingByUser[userId ?? 'guest'] = state;
    });
  }

  ShoppingState mergeGuestIntoAccount(String userId) {
    final data = getAppData();
    final guest = data.shoppingByUser['guest'] ?? const ShoppingState();
    final account = data.shoppingByUser[userId] ?? const ShoppingState();
    final hasGuest = guest.cart.isNotEmpty ||
        guest.favorites.isNotEmpty ||
        guest.claimedCoupons.isNotEmpty ||
        guest.followedStores.isNotEmpty;
    if (!hasGuest) return account;
    final mergedCart = guest.cart.fold<List<CartItem>>(
      [...account.cart],
      (acc, item) => addCartItem(acc, item),
    );
    final merged = ShoppingState(
      cart: mergedCart,
      favorites: {...account.favorites, ...guest.favorites}.toList(),
      claimedCoupons: {...account.claimedCoupons, ...guest.claimedCoupons}.toList(),
      followedStores: {...account.followedStores, ...guest.followedStores}.toList(),
      orderedName: account.orderedName == 'your order' ? guest.orderedName : account.orderedName,
      hasOrder: account.hasOrder || guest.hasOrder,
    );
    data.shoppingByUser[userId] = merged;
    data.shoppingByUser['guest'] = const ShoppingState();
    saveAppData(data);
    return merged;
  }

  // --- Checkout & orders ---
  String guestCustomerId() {
    final existing = AppStorage.instance.readString(AppConfig.storageGuestIdKey);
    if (existing.isNotEmpty) return existing;
    final id = AppStorage.createId('guest');
    AppStorage.instance.writeJson(AppConfig.storageGuestIdKey, id);
    return id;
  }

  String checkoutRequestId() {
    final existing = AppStorage.instance.readString(AppConfig.storageCheckoutRequestKey);
    if (existing.isNotEmpty) return existing;
    final id = AppStorage.createId('checkout');
    AppStorage.instance.writeJson(AppConfig.storageCheckoutRequestKey, id);
    return id;
  }

  void completeCheckoutAttempt() {
    AppStorage.instance.remove(AppConfig.storageCheckoutRequestKey);
  }

  CheckoutDraft getCheckoutDraft() {
    final raw = AppStorage.instance.readJson(AppConfig.storageCheckoutDraftKey);
    final receipt = AppStorage.instance.readJson(AppConfig.storageCheckoutReceiptKey, session: true);
    return CheckoutDraft.fromJson(
      raw is Map ? Map<String, dynamic>.from(raw) : null,
      receipt: receipt is String ? receipt : null,
    );
  }

  bool saveCheckoutDraft(CheckoutDraft draft) {
    if (draft.receipt != null && draft.receipt!.isNotEmpty) {
      AppStorage.instance.writeJson(AppConfig.storageCheckoutReceiptKey, draft.receipt, session: true);
    } else {
      AppStorage.instance.remove(AppConfig.storageCheckoutReceiptKey, session: true);
    }
    return AppStorage.instance.writeJson(
      AppConfig.storageCheckoutDraftKey,
      draft.toJson(includeReceipt: false),
    );
  }

  DeliveryQuote quoteCheckout(List<CartItem> cart, String zone, [String promo = '']) {
    final data = getAppData();
    final mapped = cart.map((item) {
      final localProduct = data.products.cast<Product?>().firstWhere(
            (p) => p!.id == item.product.id,
            orElse: () => null,
          );
      final product = localProduct ?? item.product;
      if (!product.available) {
        throw Exception('${product.name} is currently unavailable. Remove it from your cart.');
      }
      return item.copyWith(product: product, unitPrice: product.unitPriceFor(item.size));
    }).toList();
    return deliveryQuote(mapped, data.vendors, zone, promo);
  }

  void validateDeliveryFields(CheckoutDraft draft) {
    if (draft.name.trim().length < 2 || draft.name.trim().length > 100) {
      throw Exception('Enter your full name.');
    }
    final cleanedPhone = draft.phone.replaceAll(RegExp(r'[\s()-]'), '');
    if (!RegExp(r'^(?:\+251|0)[1-9][0-9]{8}$').hasMatch(cleanedPhone)) {
      throw Exception('Use an Ethiopian phone number, e.g. +251911234567.');
    }
    if (draft.address.trim().length < 5 || draft.address.trim().length > 300) {
      throw Exception('Add a street, building or landmark.');
    }
  }

  void validateCheckout(CheckoutDraft draft) {
    validateDeliveryFields(draft);
    if (draft.method == 'Direct Bank Transfer') {
      if (!transferProviders.any((p) => p.id == draft.provider)) {
        throw Exception('Choose a bank or wallet.');
      }
      if (draft.receipt == null ||
          !RegExp(r'^data:(image/(jpeg|png)|application/pdf);base64,').hasMatch(draft.receipt!)) {
        throw Exception('Add a JPG, PNG or PDF payment receipt.');
      }
    }
  }

  List<Order> submitCheckout(List<CartItem> cart, CheckoutDraft draft, String requestId) {
    final account = getCurrentAccount();
    final customerId = account?.id ?? guestCustomerId();
    final cleanedPhone = draft.phone.replaceAll(RegExp(r'[\s()-]'), '');
    final payload = jsonEncode({
      'customerId': customerId,
      'cart': cart.map((e) => {'id': e.product.id, 'size': e.size.code, 'quantity': e.quantity}).toList(),
      'draft': {...draft.toJson(includeReceipt: false), 'phone': cleanedPhone},
    });
    final existingData = getAppData();
    final committed = existingData.orders
        .where((o) => o.customerId == customerId && o.requestId == requestId)
        .toList();
    if (committed.isNotEmpty) {
      if (committed.any((o) => o.requestPayload != null && o.requestPayload != payload)) {
        throw Exception('Checkout details changed. Start a new checkout attempt.');
      }
      return committed;
    }
    validateCheckout(draft);
    if (cart.isEmpty) throw Exception('Your cart is empty.');
    final quote = quoteCheckout(cart, draft.zone, draft.promo);
    final createdAt = DateTime.now().toIso8601String();
    final checkoutInfo = OrderCheckoutInfo(
      name: draft.name.trim(),
      phone: cleanedPhone,
      location: draft.location,
      provider: draft.method == 'Chapa' ? null : draft.provider,
      receipt: draft.method == 'Chapa' ? null : draft.receipt,
      paymentStatus: draft.method == 'Chapa' ? 'PENDING' : 'PENDING_VERIFICATION',
    );
    final createdOrders = quote.groups
        .map((group) => Order(
              id: AppStorage.createId('order'),
              customerId: customerId,
              shopId: group.vendorId,
              items: group.items
                  .map((item) => OrderItem(
                        productId: item.product.id,
                        name: item.product.name,
                        size: item.size,
                        quantity: item.quantity,
                        unitPrice: item.unitPrice,
                      ))
                  .toList(),
              status: 'placed',
              address: draft.address.trim(),
              zone: draft.zone,
              paymentMethod: draft.method,
              subtotal: group.subtotal - group.discount,
              deliveryFee: group.fee,
              deliveryMinutes: group.minutes,
              riderId: null,
              requestId: requestId,
              requestPayload: payload,
              createdAt: createdAt,
              statusTimes: {'placed': createdAt},
              checkout: checkoutInfo,
            ))
        .toList();
    updateAppData((data) {
      data.orders.addAll(createdOrders);
      final key = data.accounts.any((a) => a.id == customerId) ? customerId : 'guest';
      final current = data.shoppingByUser[key];
      if (current != null) {
        data.shoppingByUser[key] = current.copyWith(cart: [], hasOrder: true);
      }
    });
    saveCheckoutDraft(draft.copyWith(clearReceipt: true));
    return createdOrders;
  }

  List<Order> visibleOrders() {
    final account = getCurrentAccount();
    final ids = <String>{guestCustomerId(), if (account != null) account.id};
    final real = getAppData().orders.where((o) => ids.contains(o.customerId)).toList()
      ..sort((a, b) => b.createdAt.compareTo(a.createdAt));
    return real.isNotEmpty ? real : PlaceholderData.getPlaceholderOrders();
  }

  Order? getVisibleOrder(String id) {
    final list = visibleOrders();
    final found = list.cast<Order?>().firstWhere((o) => o!.id == id, orElse: () => null);
    if (found != null) return found;
    return PlaceholderData.getPlaceholderOrders()
        .cast<Order?>()
        .firstWhere((o) => o!.id == id, orElse: () => null);
  }

  void rateOrder(String id, int rating) {
    final order = getVisibleOrder(id);
    if (order == null || order.status != 'delivered' || order.checkout == null || rating < 1 || rating > 5) {
      throw Exception('Rate a delivered order from 1 to 5.');
    }
    if (PlaceholderData.isPlaceholderOrder(id)) {
      PlaceholderData.mutatePlaceholderOrder(
        id,
        (o) => o.copyWith(checkout: o.checkout!.copyWith(rating: rating)),
      );
    } else {
      updateAppData((data) {
        final idx = data.orders.indexWhere((o) => o.id == id);
        if (idx >= 0 && data.orders[idx].checkout != null) {
          data.orders[idx] = data.orders[idx].copyWith(
            checkout: data.orders[idx].checkout!.copyWith(rating: rating),
          );
        }
      });
    }
  }

  ({
    String number,
    String status,
    String? riderId,
    String? riderName,
    String createdAt,
    Map<String, String> statusTimes,
    int deliveryMinutes,
    String storeName,
    String zone,
    int itemCount,
    String? ownOrderId,
  })? trackOrderByNumber(String code) {
    final data = getAppData();
    final all = [...data.orders, ...PlaceholderData.getPlaceholderOrders()];
    final order = all.cast<Order?>().firstWhere(
          (item) => matchesOrderCode(item!.id, code),
          orElse: () => null,
        );
    if (order == null) return null;
    final own = visibleOrders().any((o) => o.id == order.id);
    final rider = data.riders.cast<Rider?>().firstWhere(
          (r) => r!.id == order.riderId,
          orElse: () => null,
        );
    final vendor = data.vendors.cast<Vendor?>().firstWhere(
          (v) => v!.id == order.shopId,
          orElse: () => null,
        );
    return (
      number: orderNumber(order.id),
      status: order.status,
      riderId: order.riderId,
      riderName: rider?.name,
      createdAt: order.createdAt,
      statusTimes: order.statusTimes,
      deliveryMinutes: order.deliveryMinutes,
      storeName: vendor?.name ?? 'Local store',
      zone: order.zone,
      itemCount: order.items.fold<int>(0, (sum, item) => sum + item.quantity),
      ownOrderId: own ? order.id : null,
    );
  }

  // --- Demo-only order progression (expo/demo/order-progress.ts) ---
  static const Map<String, int> demoStageSeconds = {
    'accepted': 20,
    'assigned': 45,
    'picked_up': 75,
    'delivered': 150,
  };

  bool isDemoProgressOrder(Order order) {
    return order.requestId != null &&
        order.checkout != null &&
        order.status != 'delivered' &&
        order.status != 'cancelled';
  }

  String? _nextDemoStage(Order order) {
    if (order.status == 'placed') return 'accepted';
    if (order.status == 'accepted' || (order.status == 'ready' && order.riderId == null)) {
      return 'assigned';
    }
    if (order.status == 'ready') return 'picked_up';
    if (order.status == 'picked_up') return 'delivered';
    return null;
  }

  Order? _applyDemoStage(Order order, String stage, List<Rider> riders, String at) {
    if (stage == 'assigned') {
      final rider = riders.cast<Rider?>().firstWhere((r) => r!.active, orElse: () => null);
      if (rider == null) return null;
      return order.copyWith(
        status: 'ready',
        riderId: rider.id,
        statusTimes: {...order.statusTimes, 'ready': at, 'assigned': at},
      );
    }
    return order.copyWith(
      status: stage,
      statusTimes: {...order.statusTimes, stage: at},
    );
  }

  bool syncDemoOrderProgress([DateTime? now]) {
    if (!AppConfig.demoOrderProgressEnabled) return false;
    final current = now ?? DateTime.now();
    final data = getAppData();
    var changed = false;
    for (var i = 0; i < data.orders.length; i++) {
      var order = data.orders[i];
      if (!isDemoProgressOrder(order)) continue;
      final placed = DateTime.tryParse(order.createdAt);
      if (placed == null) continue;
      for (var guard = 0; guard < 4; guard++) {
        final stage = _nextDemoStage(order);
        if (stage == null) break;
        final threshold = demoStageSeconds[stage]!;
        if (current.difference(placed).inSeconds < threshold) break;
        var maxPrev = placed;
        for (final iso in order.statusTimes.values) {
          final dt = DateTime.tryParse(iso);
          if (dt != null && dt.isAfter(maxPrev)) maxPrev = dt;
        }
        final reached = placed.add(Duration(seconds: threshold));
        final at = reached.isAfter(maxPrev) ? reached : maxPrev;
        final updated = _applyDemoStage(order, stage, data.riders, at.toIso8601String());
        if (updated == null) break;
        order = updated;
        changed = true;
      }
      data.orders[i] = order;
    }
    if (changed) saveAppData(data);
    return changed;
  }

  bool skipDemoStage(String orderId, [DateTime? now]) {
    if (!AppConfig.demoOrderProgressEnabled) return false;
    final current = now ?? DateTime.now();
    final data = getAppData();
    final idx = data.orders.indexWhere((o) => o.id == orderId);
    if (idx < 0) return false;
    final order = data.orders[idx];
    if (!isDemoProgressOrder(order)) return false;
    final stage = _nextDemoStage(order);
    if (stage == null) return false;
    final updated = _applyDemoStage(order, stage, data.riders, current.toIso8601String());
    if (updated == null) return false;
    data.orders[idx] = updated;
    saveAppData(data);
    return true;
  }

  // --- Reviews ---
  static const _sampleAuthors = ['Hanna M.', 'Samuel T.', 'Mahi K.'];
  static const _sampleNotes = [
    'Fresh, generous and carefully packed. I would order it again.',
    'The flavours were balanced and it arrived in good condition.',
    'A reliable local favourite. The portion and quality were just right.',
  ];

  List<ProductReview> readProductReviews(String productId) {
    final raw = AppStorage.instance.readJson('gebeta.reviews.$productId', fallback: <dynamic>[]);
    if (raw is! List) return [];
    final list = raw
        .whereType<Map>()
        .map((e) => ProductReview.fromJson(Map<String, dynamic>.from(e)))
        .where((r) => r.productId == productId && r.rating >= 1 && r.rating <= 5)
        .toList()
      ..sort((a, b) => b.createdAt.compareTo(a.createdAt));
    return list;
  }

  List<ProductReview> listProductReviews(Product product, List<ProductReview> local) {
    final samples = List.generate(
      _sampleAuthors.length,
      (index) => ProductReview(
        id: 'sample-${product.id}-$index',
        productId: product.id,
        rating: index == 2 ? 4 : 5,
        text: _sampleNotes[index],
        author: _sampleAuthors[index],
        createdAt: '2026-12-${(12 - index).toString().padLeft(2, '0')}T10:00:00.000Z',
        sample: true,
      ),
    );
    return [...local, ...samples];
  }

  ProductReview addProductReview(String productId, int rating, String text, String author) {
    if (rating < 1 || rating > 5) throw Exception('Choose a rating from 1 to 5 stars.');
    final clean = text.trim();
    if (clean.length < 5) throw Exception('Write at least 5 characters about your experience.');
    if (clean.length > 500) throw Exception('Keep your review under 500 characters.');
    final review = ProductReview(
      id: AppStorage.createId('review'),
      productId: productId,
      rating: rating,
      text: clean,
      author: author.trim().isEmpty
          ? 'Guest food lover'
          : author.trim().substring(0, min(60, author.trim().length)),
      createdAt: DateTime.now().toIso8601String(),
    );
    final next = [review, ...readProductReviews(productId)];
    AppStorage.instance.writeJson(
      'gebeta.reviews.$productId',
      next.map((e) => e.toJson()).toList(),
    );
    return review;
  }

  ({double average, int count, List<({int stars, int count})> breakdown}) reviewSummary(
    Product product,
    List<ProductReview> local,
  ) {
    final count = product.reviews + local.length;
    final total =
        product.rating * product.reviews + local.fold<double>(0, (sum, r) => sum + r.rating);
    final average = count > 0 ? total / count : 0.0;
    final breakdown = [5, 4, 3, 2, 1].map((stars) {
      final share = stars == 5
          ? 0.68
          : stars == 4
              ? 0.23
              : stars == 3
                  ? 0.06
                  : stars == 2
                      ? 0.02
                      : 0.01;
      final localCount = local.where((r) => r.rating == stars).length;
      return (stars: stars, count: (product.reviews * share).round() + localCount);
    }).toList();
    return (average: average, count: count, breakdown: breakdown);
  }

  // --- Seller application ---
  SellerApplication submitSellerApplication({
    required String business,
    required String contact,
    required String phone,
    required String type,
    required String location,
  }) {
    final app = SellerApplication(
      id: AppStorage.createId('application'),
      business: business.trim(),
      contact: contact.trim(),
      phone: phone.trim(),
      type: type,
      location: location.trim(),
      createdAt: DateTime.now().toIso8601String(),
    );
    updateAppData((data) {
      data.sellerApplications.add(app);
    });
    return app;
  }

  // --- Reverse geocoding, search & live location detection ---
  Future<DeliveryLocation> reverseLocation(double lat, double lng) async {
    final uri = Uri.parse(
      'https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=$lat&lon=$lng&zoom=17',
    );
    final response = await http
        .get(
          uri,
          headers: const {
            'Accept': 'application/json',
            'User-Agent': 'GebetaMarketplaceFlutter/1.0',
          },
        )
        .timeout(const Duration(seconds: 6));
    if (response.statusCode != 200) {
      throw Exception(
        'Address lookup is unavailable. Coordinates can still be confirmed; enter a delivery landmark.',
      );
    }
    final data = jsonDecode(response.body);
    final addr = (data is Map && data['display_name'] is String)
        ? (data['display_name'] as String)
        : '';
    final clean = addr.isEmpty
        ? '${lat.toStringAsFixed(5)}, ${lng.toStringAsFixed(5)}'
        : (addr.length > 500 ? addr.substring(0, 500) : addr);
    return DeliveryLocation(lat: lat, lng: lng, address: clean);
  }

  Future<List<DeliveryLocation>> searchLocations(String query) async {
    final trimmed = query.trim();
    if (trimmed.length < 2) return const [];
    final uri = Uri.parse(
      'https://nominatim.openstreetmap.org/search?format=jsonv2&q=${Uri.encodeQueryComponent(trimmed)}&countrycodes=et&limit=6',
    );
    final response = await http
        .get(
          uri,
          headers: const {
            'Accept': 'application/json',
            'User-Agent': 'GebetaMarketplaceFlutter/1.0',
          },
        )
        .timeout(const Duration(seconds: 6));
    if (response.statusCode != 200) return const [];
    final decoded = jsonDecode(response.body);
    if (decoded is! List) return const [];
    final results = <DeliveryLocation>[];
    for (final item in decoded) {
      if (item is! Map) continue;
      final lat = double.tryParse('${item['lat']}');
      final lng = double.tryParse('${item['lon']}');
      final name = '${item['display_name'] ?? ''}'.trim();
      if (lat != null && lng != null && name.isNotEmpty) {
        results.add(DeliveryLocation(lat: lat, lng: lng, address: name));
      }
    }
    return results;
  }

  /// Detects approximate live coordinates across Linux, Web, and mobile,
  /// then reverse-geocodes via OpenStreetMap Nominatim.
  Future<DeliveryLocation> detectLiveLocation() async {
    final response = await http
        .get(
          Uri.parse('https://ipwho.is/'),
          headers: const {'Accept': 'application/json'},
        )
        .timeout(const Duration(seconds: 6));
    if (response.statusCode == 200) {
      final data = jsonDecode(response.body);
      if (data is Map && data['success'] != false) {
        final lat = (data['latitude'] as num?)?.toDouble();
        final lng = (data['longitude'] as num?)?.toDouble();
        if (lat != null && lng != null && lat.isFinite && lng.isFinite) {
          final city = '${data['city'] ?? ''}'.trim();
          final region = '${data['region'] ?? ''}'.trim();
          try {
            return await reverseLocation(lat, lng);
          } catch (_) {
            final label = [city, region].where((s) => s.isNotEmpty).join(', ');
            return DeliveryLocation(
              lat: lat,
              lng: lng,
              address: label.isNotEmpty
                  ? label
                  : '${lat.toStringAsFixed(5)}, ${lng.toStringAsFixed(5)}',
            );
          }
        }
      }
    }
    throw Exception('Could not detect your location automatically. Tap or drag the map to drop a pin.');
  }
}
