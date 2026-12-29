import 'package:flutter_test/flutter_test.dart';
import 'package:gebeta_customer/core/config/app_config.dart';
import 'package:gebeta_customer/core/data/catalog_data.dart';
import 'package:gebeta_customer/core/data/demo_seed.dart';
import 'package:gebeta_customer/core/data/placeholder_data.dart';
import 'package:gebeta_customer/core/models/models.dart';
import 'package:gebeta_customer/core/services/gebeta_repository.dart';
import 'package:gebeta_customer/core/storage/app_storage.dart';
import 'package:gebeta_customer/core/utils/commerce.dart';
import 'package:gebeta_customer/core/utils/map_tiles.dart';

CartItem _line(String id, {ProductSize size = ProductSize.m, int qty = 1, num? price}) {
  final p = seedProducts.firstWhere((item) => item.id == id);
  return CartItem(product: p, size: size, quantity: qty, unitPrice: price ?? p.unitPriceFor(size));
}

const _draft = CheckoutDraft(
  name: 'Ezedin Mohammed',
  phone: '+251911234567',
  address: 'Bole, near Friendship Building',
  zone: 'Bole',
  location: DeliveryLocation(lat: 9.01, lng: 38.78, address: 'Bole'),
  method: 'Chapa',
);

void main() {
  late GebetaRepository repo;

  setUp(() {
    AppStorage.instance.clearMemoryForTests();
    repo = GebetaRepository.instance;
    repo.getAppData();
  });

  group('pricing & cart rules (pricing.test.ts)', () {
    test('preserves showcase pricing separately from Spris detail pricing', () {
      expect(seedProducts.take(3).map((j) => j.price).toList(), [120, 110, 150]);
      expect(seedProducts[2].unitPriceFor(ProductSize.m), 180);
      expect(seedProducts[2].unitPriceFor(ProductSize.l), 210);
      expect(seedProducts[2].unitPriceFor(ProductSize.s), 160);
    });

    test('never decreases quantity below 1 or above 20', () {
      expect(changeQuantity(1, -1), 1);
      expect(changeQuantity(1, 1), 2);
      expect(changeQuantity(20, 1), 20);
    });

    test('merges matching product and size while preserving distinct sizes', () {
      final item = _line('spris', size: ProductSize.l, qty: 2, price: 180);
      final cart = addCartItem(addCartItem([], item), item);
      expect(cart.length, 1);
      expect(cart.first.quantity, 4);
      final diffSize = addCartItem(cart, item.copyWith(size: ProductSize.m));
      expect(diffSize.length, 2);
    });

    test('charges no delivery on empty cart and one fee per vendor on mixed cart', () {
      expect(deliveryQuote([], seedVendors, 'Bole').delivery, 0);
      final quote = deliveryQuote([_line('avocado'), _line('beyaynetu')], seedVendors, 'Bole');
      expect(quote.delivery, 80);
    });
  });

  group('delivery & zones (delivery.test.ts)', () {
    test('uses separate fee and time per shop', () {
      final shops = seedVendors
          .map((v) => Vendor(
                id: v.id,
                name: v.name,
                initials: v.initials,
                cover: v.cover,
                category: v.category,
                rating: v.rating,
                reviews: v.reviews,
                followers: v.followers,
                deliveryTime: v.deliveryTime,
                hours: v.hours,
                location: v.location,
                badge: v.badge,
                tone: v.tone,
                description: v.description,
                deliveryFee: v.id == 'fresh-press' ? 40 : 35,
              ))
          .toList();
      final quote = deliveryQuote([_line('avocado'), _line('classic-cheeseburger')], shops, 'Bole');
      expect(quote.groups.map((g) => g.fee).toList(), [40, 35]);
    });

    test('adds zone adjustment to each store delivery', () {
      final quote = deliveryQuote([_line('avocado')], seedVendors, 'CMC');
      expect(quote.delivery, 65);
      expect(quote.groups.first.minutes, 20);
    });

    test('rejects unsupported delivery zones', () {
      expect(() => deliveryQuote([], seedVendors, 'Unknown'), throwsException);
    });

    test('offers the three expected payment methods', () {
      expect(paymentMethods, ['Telebirr', 'CBE Birr', 'Cash on delivery']);
    });
  });

  group('commerce & recommendations (commerce-v3.test.ts)', () {
    test('keeps product families exact', () {
      for (final family in [
        'Burgers & fries',
        'Pizza',
        'Ethiopian & fasting',
        'Juices & smoothies',
        'Coffee',
        'Desserts & bakery',
      ]) {
        final first = seedProducts.firstWhere((p) => p.family == family);
        expect(
          productFamily(first, seedProducts).length,
          family == 'Juices & smoothies' ? 4 : 3,
        );
      }
    });

    test('suggests drinks with food and excludes items in cart', () {
      final recs = recommendationsFor([_line('classic-cheeseburger')], seedProducts, 3);
      expect(recs.every((p) => p.family == 'Juices & smoothies'), isTrue);
      expect(recs.any((p) => p.id == 'classic-cheeseburger'), isFalse);
    });

    test('suggests bakery with coffee and coffee with dessert', () {
      expect(recommendationsFor([_line('cappuccino')], seedProducts, 1).first.family, 'Desserts & bakery');
      expect(recommendationsFor([_line('chocolate-cake')], seedProducts, 1).first.family, 'Coffee');
    });

    test('validates, stores and summarizes product reviews per product', () {
      expect(() => repo.addProductReview('avocado', 0, 'Good review', 'Tester'), throwsException);
      expect(() => repo.addProductReview('avocado', 5, 'hi', 'Tester'), throwsException);
      final before = repo.reviewSummary(seedProducts.first, repo.readProductReviews('avocado'));
      repo.addProductReview('avocado', 5, 'Fresh and carefully packed.', 'Tester');
      final after = repo.reviewSummary(seedProducts.first, repo.readProductReviews('avocado'));
      expect(repo.readProductReviews('avocado').length, 1);
      expect(repo.readProductReviews('mango'), isEmpty);
      expect(after.count, before.count + 1);
      expect(after.average >= before.average, isTrue);
    });
  });

  group('marketplace filters & home catalog (marketplace-filters.test.ts / home-catalog.test.ts)', () {
    test('searches product, Amharic, ingredient, and store name', () {
      expect(
        filterProducts(const CatalogFilters(q: 'Habesha'), seedProducts, seedVendors)
            .every((p) => p.vendorId == 'habesha-kitchen'),
        isTrue,
      );
      expect(
        filterProducts(const CatalogFilters(q: 'በያይነቱ'), seedProducts, seedVendors)
            .map((p) => p.id)
            .toList(),
        ['beyaynetu'],
      );
    });

    test('combines fasting, max price and delivery time filters', () {
      final res = filterProducts(
        const CatalogFilters(fasting: '1', max: 200, time: 20),
        seedProducts,
        seedVendors,
      );
      expect(res, isNotEmpty);
      expect(res.every((p) => p.fasting && p.price <= 200 && p.deliveryTime <= 20), isTrue);
    });

    test('more to love caps at 8 desktop / 6 mobile and skips unavailable', () {
      expect(moreToLoveDesktop, 8);
      expect(moreToLoveMobile, 6);
      expect(moreToLovePicks(seedProducts).length, 8);
      final mixed = [
        seedProducts[0],
        Product.fromJson({...seedProducts[1].toJson(), 'available': false}),
        seedProducts[2],
      ];
      expect(moreToLovePicks(mixed).map((p) => p.id).toList(), ['avocado', 'spris']);
    });
  });

  group('customer auth validation (customer-auth.test.ts)', () {
    test('validates email, password, and phone edge cases', () {
      expect(validateEmail('ezedin@example.com'), isNull);
      expect(validateEmail('not-an-email'), isNotNull);
      expect(validateEmail(''), isNotNull);
      expect(validatePassword('goodfood24'), isNull);
      expect(validatePassword('1234567'), isNotNull);
      expect(validatePhone('+251911234567'), isNull);
      expect(validatePhone('0911 234 567'), isNull);
      expect(validatePhone('+1 (202) 555-0189'), isNull);
      expect(validatePhone('12345'), isNotNull);
      expect(validatePhone('phone-number'), isNotNull);
      expect(validatePhone('+251911234567890123'), isNotNull);
    });
  });

  group('guest shopping & persistence (guest-shopping.test.ts)', () {
    test('keeps guest favorites and claimed coupons across reads', () {
      repo.writeShopping(
        null,
        const ShoppingState(favorites: ['spris', 'doro-wat'], claimedCoupons: ['fresh-30']),
      );
      final state = repo.readShopping();
      expect(state.favorites, ['spris', 'doro-wat']);
      expect(state.claimedCoupons, ['fresh-30']);
    });

    test('falls back cleanly on malformed data', () {
      AppStorage.instance.writeJson(AppConfig.storageDataKey, 'not-an-object');
      expect(repo.readShopping().cart, isEmpty);
    });
  });

  group('checkout, receipts & idempotency (checkout-service.test.ts / stage3-rules.test.ts)', () {
    test('defaults to Chapa with no provider or receipt', () {
      final d = repo.getCheckoutDraft();
      expect(d.method, 'Chapa');
      expect(d.provider, isNull);
      expect(d.receipt, isNull);
    });

    test('validates delivery fields, provider, and receipt', () {
      expect(() => repo.validateCheckout(_draft.copyWith(name: '')), throwsException);
      expect(() => repo.validateCheckout(_draft.copyWith(phone: '123')), throwsException);
      expect(() => repo.validateCheckout(_draft.copyWith(address: '')), throwsException);
      expect(
        () => repo.validateCheckout(_draft.copyWith(method: 'Direct Bank Transfer')),
        throwsException,
      );
      expect(
        () => repo.validateCheckout(
          _draft.copyWith(method: 'Direct Bank Transfer', provider: 'cbe-birr'),
        ),
        throwsException,
      );
      expect(
        () => repo.validateCheckout(
          _draft.copyWith(
            method: 'Direct Bank Transfer',
            provider: 'cbe-birr',
            receipt: 'data:image/png;base64,dGVzdA==',
          ),
        ),
        returnsNormally,
      );
    });

    test('has distinct placeholder transfer account details', () {
      expect(transferProviders.firstWhere((p) => p.id == 'cbe-birr').number, 'CBE-0001');
      expect(transferProviders.firstWhere((p) => p.id == 'telebirr').number, 'TELE-0002');
    });

    test('validates receipt MIME magic bytes and size limit', () {
      expect(receiptTypeFromName('Receipt.JPEG'), 'image/jpeg');
      expect(receiptTypeFromName('notes.txt'), '');
      expect(() => validateReceipt('application/pdf', 10), returnsNormally);
      expect(() => validateReceipt('image/png', 5 * 1024 * 1024 + 1), throwsException);
      expect(() => validateReceipt('image/gif', 10), throwsException);
      expect(() => buildReceiptDataUri('application/pdf', 'not pdf'.codeUnits), throwsException);
      expect(() => buildReceiptDataUri('image/png', [0, 1, 2, 3]), throwsException);
    });

    test('recomputes subtotal from catalog and prevents duplicate request IDs', () {
      final tampered = [_line('classic-cheeseburger', qty: 2, price: 1)];
      expect(repo.quoteCheckout(tampered, 'Bole').subtotal, 780);
      final first = repo.submitCheckout(tampered, _draft, 'dup-req');
      final again = repo.submitCheckout(tampered, _draft, 'dup-req');
      expect(again.map((o) => o.id).toList(), first.map((o) => o.id).toList());
      expect(first.first.subtotal, 780);
    });

    test('rejects changed payload for same request ID', () {
      repo.submitCheckout([_line('classic-cheeseburger')], _draft, 'conflict');
      expect(
        () => repo.submitCheckout(
          [_line('classic-cheeseburger')],
          _draft.copyWith(address: 'CMC, Addis Ababa'),
          'conflict',
        ),
        throwsException,
      );
    });

    test('commits direct bank transfer as PENDING_VERIFICATION with receipt', () {
      final orders = repo.submitCheckout(
        [_line('classic-cheeseburger')],
        _draft.copyWith(
          method: 'Direct Bank Transfer',
          provider: 'cbe-birr',
          receipt: 'data:application/pdf;base64,JVBERi0xLjc=',
        ),
        'pdf-req',
      );
      expect(orders.first.checkout?.paymentStatus, 'PENDING_VERIFICATION');
      expect(orders.first.checkout?.receipt, startsWith('data:application/pdf;base64,'));
    });

    test('submitting clears guest cart atomically and leaves Chapa PENDING', () {
      repo.writeShopping(null, ShoppingState(cart: [_line('classic-cheeseburger')]));
      final orders = repo.submitCheckout([_line('classic-cheeseburger')], _draft, 'atomic');
      expect(repo.readShopping().cart, isEmpty);
      expect(orders.first.checkout?.paymentStatus, 'PENDING');
    });

    test('keeps request ID stable across reads until completed', () {
      final id1 = repo.checkoutRequestId();
      expect(repo.checkoutRequestId(), id1);
      repo.completeCheckoutAttempt();
      expect(repo.checkoutRequestId(), isNot(id1));
    });
  });

  group('tracking & demo progression (demo-order-progress.test.ts)', () {
    test('seeds only the customer account', () {
      final accounts = demoAccounts();
      expect(accounts.map((a) => a.email).toList(), [DemoCredentials.customerEmail]);
      expect(accounts.first.roles, ['customer']);
    });

    test('maps every status/rider pair to exact tracking stage', () {
      expect(trackingStage(status: 'placed', riderId: null), 0);
      expect(trackingStage(status: 'accepted', riderId: null), 1);
      expect(trackingStage(status: 'ready', riderId: null), 1);
      expect(trackingStage(status: 'ready', riderId: 'r1'), 2);
      expect(trackingStage(status: 'picked_up', riderId: 'r1'), 3);
      expect(trackingStage(status: 'delivered', riderId: 'r1'), 4);
      expect(trackingStage(status: 'cancelled', riderId: null), -1);
    });

    test('calculates remaining minutes from pickup and floors at 1', () {
      const picked = '2026-12-19T10:00:00.000Z';
      final dt = DateTime.parse(picked);
      expect(minutesRemaining(25, {'picked_up': picked}, dt), 25);
      expect(minutesRemaining(25, {'picked_up': picked}, dt.add(const Duration(minutes: 10))), 15);
      expect(minutesRemaining(25, {'picked_up': picked}, dt.add(const Duration(minutes: 90))), 1);
      expect(minutesRemaining(25, {}, dt.add(const Duration(minutes: 5))), 25);
    });

    test('normalizes order codes and returns progress-only lookup', () {
      expect(normalizeOrderCode(' #gbt-ab12 cd34 '), '-AB12CD34');
      expect(normalizeOrderCode('ab12cd34ef'), 'AB12CD34EF');
      final created = repo.submitCheckout([_line('classic-cheeseburger')], _draft, 'track-any').first;
      final found = repo.trackOrderByNumber(orderNumber(created.id).toLowerCase());
      expect(found, isNotNull);
      expect(found?.ownOrderId, created.id);
      expect(repo.trackOrderByNumber('#GBT0000000000'), isNull);
      expect(repo.trackOrderByNumber('GBT'), isNull);
    });

    test('catches up demo progress in order and never marks paid', () {
      final created = repo.submitCheckout([_line('classic-cheeseburger')], _draft, 'catch-up').first;
      final placed = DateTime.parse(created.createdAt);
      expect(repo.syncDemoOrderProgress(placed.add(const Duration(seconds: 5))), isFalse);
      expect(repo.syncDemoOrderProgress(placed.add(const Duration(hours: 1))), isTrue);
      final done = repo.getVisibleOrder(created.id)!;
      expect(done.status, 'delivered');
      expect(done.checkout?.paymentStatus, 'PENDING');
      expect(
        done.statusTimes.keys.toList()..sort(),
        ['accepted', 'assigned', 'delivered', 'picked_up', 'placed', 'ready'],
      );
      expect(repo.skipDemoStage(created.id), isFalse);
    });
  });

  group('profile & placeholder flows (profile-v10.test.ts / placeholder-and-checkout-fixes.test.ts)', () {
    test('provides 6 placeholder orders across all 5 stages and 1 refund', () {
      final orders = PlaceholderData.createPlaceholderOrders();
      expect(orders.length, 6);
      expect(orders.map((o) => trackingStage(status: o.status, riderId: o.riderId)).toSet(), {0, 1, 2, 3, 4});
      expect(PlaceholderData.placeholderTransactions(orders).where((t) => t.refund).length, 1);
    });

    test('derives spending only from confirmed paid non-cancelled orders', () {
      final base = demoOrders().first;
      const paid = OrderCheckoutInfo(
        name: 'Customer',
        phone: '+251911234567',
        paymentStatus: 'PAID',
        rating: 4,
      );
      final stats = profileStats([
        base.copyWith(checkout: paid),
        Order.fromJson({...base.toJson(), 'id': 'cancel', 'status': 'cancelled', 'checkout': paid.toJson()}),
        Order.fromJson({
          ...base.toJson(),
          'id': 'pending',
          'checkout': paid.copyWith(paymentStatus: 'PENDING', rating: 2).toJson(),
        }),
      ], DateTime(2026, 12, 20));
      expect(stats.spent, 430);
      expect(stats.monthSpent, 430);
      expect(stats.monthCount, 1);
      expect(stats.count, 3);
      expect(stats.methods, 1);
    });

    test('manages password, phone, cover, preferences, feedback, export, and delete', () {
      final acc = repo.login(DemoCredentials.customerEmail, DemoCredentials.seedPassword, true);
      expect(() => repo.updatePhone(acc.id, '123', '123456'), throwsException);
      expect(() => repo.updatePhone(acc.id, '+251922334455', '000000'), throwsException);
      repo.updatePhone(acc.id, '+251922334455', '123456');
      expect(repo.getCurrentAccount()?.phone, '+251922334455');

      expect(() => repo.changePassword(acc.id, 'bad', 'Changed2026!', 'Changed2026!'), throwsException);
      expect(() => repo.changePassword(acc.id, DemoCredentials.seedPassword, 'short', 'short'), throwsException);
      repo.changePassword(acc.id, DemoCredentials.seedPassword, 'Changed2026!', 'Changed2026!');
      expect(repo.getCurrentAccount()?.password, 'Changed2026!');

      repo.updateCover(acc.id, '/assets/hero-market.webp');
      repo.updateProfilePreferences(acc.id, const ProfilePreferences(offers: true, sms: true));
      expect(repo.getCurrentAccount()?.cover, '/assets/hero-market.webp');
      expect(repo.getCurrentAccount()?.preferences.offers, isTrue);

      expect(() => repo.submitFeedback(acc.id, 'Delivery', 'short', 5), throwsException);
      expect(() => repo.submitFeedback(acc.id, 'Delivery', 'Great delivery experience', 0), throwsException);
      repo.submitFeedback(acc.id, 'Delivery', 'Great delivery experience', 5);
      final exported = repo.exportAccountData(acc.id);
      expect((exported['profile'] as Map).containsKey('password'), isFalse);

      expect(() => repo.deleteAccount(acc.id, 'wrong'), throwsException);
      repo.deleteAccount(acc.id, 'Changed2026!');
      expect(repo.getCurrentAccount(), isNull);
      expect(repo.getAppData().orders.where((o) => o.customerId == acc.id), isEmpty);
    });

    test('reorders items at current prices and caps quantity at 20', () {
      final order = demoOrders().first;
      final lines = reorderItems(order, seedProducts, []);
      expect(lines.first.quantity, 1);
      expect(reorderItems(order, seedProducts, [lines.first.copyWith(quantity: 20)]).first.quantity, 20);
    });

    test('seller application does not grant seller role', () {
      final app = repo.submitSellerApplication(
        business: 'Habesha Kitchen',
        contact: 'Sara Bekele',
        phone: '+251 911 234 567',
        type: 'Restaurant or kitchen',
        location: 'Bole, Addis Ababa',
      );
      expect(repo.getAppData().sellerApplications.map((a) => a.id).toList(), [app.id]);
      expect(repo.getAppData().accounts.every((a) => a.roles.join(',') == 'customer'), isTrue);
    });
  });

  group('map tiles math (stage3-rules.test.ts)', () {
    test('round-trips coordinates and covers full viewport with tiles', () {
      final pt = worldPoint(8.9971, 38.7867, 15);
      final back = pointToCoordinate(pt.x, pt.y, 15);
      expect(back.lat, closeTo(8.9971, 0.0001));
      expect(back.lng, closeTo(38.7867, 0.0001));

      final grid = tilesFor(8.9971, 38.7867, 15, 360, 260);
      expect(grid.tiles.map((t) => t.left).reduce((a, b) => a < b ? a : b) <= 0, isTrue);
      expect(grid.tiles.map((t) => t.left + tileSize).reduce((a, b) => a > b ? a : b) >= 360, isTrue);
      expect(grid.tiles.map((t) => t.top + tileSize).reduce((a, b) => a > b ? a : b) >= 260, isTrue);
    });
  });
}
