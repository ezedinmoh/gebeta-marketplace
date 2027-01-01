import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../config/app_config.dart';
import '../data/placeholder_data.dart';
import '../models/models.dart';
import '../services/gebeta_repository.dart';
import '../utils/commerce.dart';

/// Central reactive state providers (split cleanly by domain, matching Expo's stores/).
class GebetaPreferencesState extends ChangeNotifier {
  GebetaPreferencesState(this._repo) : _preferences = _repo.getPreferences();

  final GebetaRepository _repo;
  AppPreferences _preferences;

  AppPreferences get preferences => _preferences;
  bool get isAmharic => _preferences.language == 'AM';
  bool get onboardingComplete => _preferences.onboardingComplete;

  void update({
    String? language,
    String? location,
    String? landmark,
    String? zone,
    bool? onboardingComplete,
  }) {
    _preferences = _repo.updatePreferences(
      _preferences.copyWith(
        language: language,
        location: location,
        landmark: landmark,
        zone: zone,
        onboardingComplete: onboardingComplete,
      ),
    );
    notifyListeners();
  }
}

class GebetaAccountState extends ChangeNotifier {
  GebetaAccountState(this._repo) {
    refresh();
  }

  final GebetaRepository _repo;
  Account? _account;
  bool _ready = false;

  Account? get account => _account;
  bool get isSignedIn => _account != null;
  bool get ready => _ready;
  String get name => _account?.name ?? '';
  String get phone => _account?.phone ?? '';
  String get email => _account?.email ?? '';

  void refresh() {
    _account = _repo.getCurrentAccount();
    _ready = true;
    notifyListeners();
  }

  Account login(String email, String password, bool remember) {
    final acc = _repo.login(email, password, remember);
    refresh();
    return acc;
  }

  Account register({
    required String fullName,
    required String email,
    required String phone,
    required String password,
  }) {
    return _repo.registerAccount(
      fullName: fullName,
      email: email,
      phone: phone,
      password: password,
    );
  }

  Account verifyEmail(String email, String code, {bool remember = false}) {
    final acc = _repo.verifyAccount(email, code, remember: remember);
    refresh();
    return acc;
  }

  void signOut() {
    _repo.signOut();
    refresh();
  }

  /// Authenticates against `POST /api/v1/auth/login` (`clientType: 'mobile'`).
  Future<Account> loginWithApi(String email, String password) async {
    final acc = await _repo.loginWithApi(email, password);
    _account = acc;
    _ready = true;
    notifyListeners();
    return acc;
  }

  /// Registers a customer account via `POST /api/v1/auth/register`.
  Future<Map<String, dynamic>> registerWithApi({
    required String fullName,
    required String email,
    String? phone,
    required String password,
  }) =>
      _repo.registerWithApi(
        fullName: fullName,
        email: email,
        phone: phone,
        password: password,
      );

  /// Verifies email OTP via `POST /api/v1/auth/verify-email`.
  Future<Map<String, dynamic>> verifyEmailWithApi(String email, String code) =>
      _repo.verifyEmailWithApi(email: email, code: code);

  /// Revokes mobile session via `POST /api/v1/auth/logout` and clears tokens.
  Future<void> signOutWithApi() async {
    await _repo.signOutWithApi();
    refresh();
  }
}

class GebetaCatalogState extends ChangeNotifier {
  GebetaCatalogState(this._repo);

  final GebetaRepository _repo;
  bool _syncing = false;
  bool _hasSynced = false;
  String? _syncError;

  bool get syncing => _syncing;
  bool get hasSynced => _hasSynced;
  String? get syncError => _syncError;

  /// Syncs live vendors and products from `/api/v1/vendors` and `/api/v1/products`.
  /// Always replaces local cached products with the authoritative backend catalog.
  Future<void> syncFromApi() async {
    if (_syncing) return;
    _syncing = true;
    _syncError = null;
    notifyListeners();
    try {
      await _repo.syncVendorsFromApi();
      await _repo.syncProductsFromApi();
      _hasSynced = true;
    } catch (err) {
      _syncError = err.toString();
    } finally {
      _syncing = false;
      notifyListeners();
    }
  }
  CatalogFilters _menuFilters = const CatalogFilters();

  List<Product> get products =>
      _repo.getAppData().products.where((p) => p.available).toList();
  List<Vendor> get vendors => _repo.getAppData().vendors;
  List<Rider> get riders => _repo.getAppData().riders;

  CatalogFilters get menuFilters => _menuFilters;

  Product? getProduct(String id) {
    return products.cast<Product?>().firstWhere((p) => p!.id == id, orElse: () => null);
  }

  Vendor? getVendor(String id) {
    return vendors.cast<Vendor?>().firstWhere((v) => v!.id == id, orElse: () => null);
  }

  Rider? getRider(String? id) {
    if (id == null) return null;
    return riders.cast<Rider?>().firstWhere((r) => r!.id == id, orElse: () => null);
  }

  void setMenuFilters(CatalogFilters next) {
    _menuFilters = next;
    notifyListeners();
  }

  void patchMenuFilters(CatalogFilters Function(CatalogFilters current) updater) {
    _menuFilters = updater(_menuFilters);
    notifyListeners();
  }

  void clearMenuFilters() {
    _menuFilters = const CatalogFilters();
    notifyListeners();
  }
}

class GebetaShoppingState extends ChangeNotifier {
  GebetaShoppingState(this._repo, this._account) {
    _loadForCurrentAccount();
    _account.addListener(_handleAccountChange);
  }

  final GebetaRepository _repo;
  final GebetaAccountState _account;
  String? _loadedUserId;
  ShoppingState _state = const ShoppingState();

  List<CartItem> get cart => _state.cart;
  List<String> get favorites => _state.favorites;
  List<String> get claimedCoupons => _state.claimedCoupons;
  List<String> get followedStores => _state.followedStores;
  String get orderedName => _state.orderedName;
  bool get hasOrder => _state.hasOrder;
  int get cartCount => _state.cart.fold<int>(0, (sum, item) => sum + item.quantity);

  void _handleAccountChange() {
    final nextUserId = _account.account?.id;
    if (nextUserId != _loadedUserId) {
      _loadForCurrentAccount();
      notifyListeners();
    }
  }

  void _loadForCurrentAccount() {
    _loadedUserId = _account.account?.id;
    final loaded = _loadedUserId != null
        ? _repo.mergeGuestIntoAccount(_loadedUserId!)
        : _repo.readShopping();
    final cleanedCart = loaded.cart
        .where((item) => !_repo.isLegacySeedProductId(item.product.id))
        .toList();
    if (cleanedCart.length != loaded.cart.length) {
      _state = loaded.copyWith(cart: cleanedCart);
      _repo.writeShopping(_loadedUserId, _state);
    } else {
      _state = loaded;
    }
  }

  void _save(ShoppingState next) {
    _state = next;
    _repo.writeShopping(_account.account?.id, next);
    notifyListeners();
  }

  void addToCart(Product product, {ProductSize size = ProductSize.m, int quantity = 1, num? priceOverride}) {
    final price = priceOverride ?? product.unitPriceFor(size);
    final nextCart = addCartItem(
      _state.cart,
      CartItem(product: product, size: size, quantity: quantity, unitPrice: price),
    );
    _save(_state.copyWith(cart: nextCart));
  }

  void addBundle(List<Product> items) {
    var nextCart = [..._state.cart];
    for (final product in items) {
      final discounted = (product.unitPriceFor(ProductSize.m) * 0.85).round();
      nextCart = addCartItem(
        nextCart,
        CartItem(product: product, size: ProductSize.m, quantity: 1, unitPrice: discounted),
      );
    }
    _save(_state.copyWith(cart: nextCart));
  }

  void updateCartQuantity(CartItem target, int delta) {
    final nextCart = _state.cart
        .map((item) => item.key == target.key
            ? item.copyWith(quantity: changeQuantity(item.quantity, delta))
            : item)
        .toList();
    _save(_state.copyWith(cart: nextCart));
  }

  void removeFromCart(CartItem target) {
    final nextCart = _state.cart.where((item) => item.key != target.key).toList();
    _save(_state.copyWith(cart: nextCart));
  }

  void restoreCartItem(CartItem item, int index) {
    if (_state.cart.any((e) => e.key == item.key)) return;
    final next = [..._state.cart];
    final safeIdx = index.clamp(0, next.length);
    next.insert(safeIdx, item);
    _save(_state.copyWith(cart: next));
  }

  void replaceCart(List<CartItem> nextCart) {
    _save(_state.copyWith(cart: nextCart));
  }

  void clearCart() {
    _save(_state.copyWith(cart: []));
  }

  void clearCartAndMarkOrdered(String name) {
    _save(_state.copyWith(cart: [], hasOrder: true, orderedName: name));
  }

  void toggleFavorite(String productId) {
    final list = [..._state.favorites];
    if (list.contains(productId)) {
      list.remove(productId);
    } else {
      list.add(productId);
    }
    _save(_state.copyWith(favorites: list));
  }

  void claimCoupon(String couponId) {
    if (_state.claimedCoupons.contains(couponId)) return;
    _save(_state.copyWith(claimedCoupons: [..._state.claimedCoupons, couponId]));
  }

  void toggleFollowStore(String vendorId) {
    final list = [..._state.followedStores];
    if (list.contains(vendorId)) {
      list.remove(vendorId);
    } else {
      list.add(vendorId);
    }
    _save(_state.copyWith(followedStores: list));
  }

  @override
  void dispose() {
    _account.removeListener(_handleAccountChange);
    super.dispose();
  }
}

class GebetaOrdersState extends ChangeNotifier {
  GebetaOrdersState(this._repo, this._account) {
    _account.addListener(_onAccountChange);
    if (AppConfig.demoOrderProgressEnabled) {
      _repo.syncDemoOrderProgress();
      _timer = Timer.periodic(const Duration(seconds: 4), (_) {
        if (_repo.syncDemoOrderProgress()) {
          notifyListeners();
        }
      });
    }
  }

  final GebetaRepository _repo;
  final GebetaAccountState _account;
  Timer? _timer;
  final Set<String> _celebratedOrderIds = {};

  bool _syncing = false;
  bool get syncing => _syncing;

  void _onAccountChange() {
    if (_account.isSignedIn) {
      unawaited(syncFromApi());
    }
    notifyListeners();
  }

  /// Syncs authoritative customer orders from Neon (`GET /api/v1/orders`).
  Future<void> syncFromApi() async {
    if (!_account.isSignedIn || _syncing) return;
    _syncing = true;
    try {
      await _repo.syncOrdersFromApi();
    } catch (_) {
      // Keep last cached orders if temporarily offline.
    } finally {
      _syncing = false;
      notifyListeners();
    }
  }

  List<Order> get orders => _repo.visibleOrders();

  Order? getOrder(String id) {
    final direct = _repo.getVisibleOrder(id);
    if (direct != null) return direct;
    return orders.cast<Order?>().firstWhere(
          (o) => o!.requestId == id,
          orElse: () => null,
        );
  }

  void refresh() => notifyListeners();

  void markCelebrate(String orderId) => _celebratedOrderIds.add(orderId);

  bool consumeCelebrate(String orderId) => _celebratedOrderIds.remove(orderId);

  void rateOrder(String orderId, int rating) {
    _repo.rateOrder(orderId, rating);
    notifyListeners();
  }

  bool skipDemoStage(String orderId) {
    final changed = _repo.skipDemoStage(orderId);
    if (changed) notifyListeners();
    return changed;
  }

  void notifyProfileChanged() => notifyListeners();

  Map<String, dynamic> get currentProfileView {
    final acc = _account.account;
    if (acc != null) {
      return {
        'id': acc.id,
        'name': acc.name,
        'phone': acc.phone,
        'email': acc.email,
        'verified': acc.verified,
        'avatar': acc.avatar,
        'cover': acc.cover,
        'preferences': acc.preferences.toJson(),
      };
    }
    return PlaceholderData.getProfile();
  }

  @override
  void dispose() {
    _timer?.cancel();
    _account.removeListener(_onAccountChange);
    super.dispose();
  }
}
