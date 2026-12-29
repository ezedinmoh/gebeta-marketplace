import 'package:flutter_test/flutter_test.dart';
import 'package:gebeta_customer/core/config/app_config.dart';
import 'package:gebeta_customer/core/data/catalog_data.dart';
import 'package:gebeta_customer/core/models/models.dart';
import 'package:gebeta_customer/core/services/gebeta_repository.dart';
import 'package:gebeta_customer/core/storage/app_storage.dart';
import 'package:gebeta_customer/core/utils/commerce.dart';

void main() {
  setUp(() {
    AppStorage.instance.clearMemoryForTests();
  });

  group('Catalog & Pricing', () {
    test('has 19 products and 6 vendors matching Expo source', () {
      expect(seedProducts.length, 19);
      expect(seedVendors.length, 6);
    });

    test('computes delivery quote and valid coupon burger-40 correctly', () {
      final burger = seedProducts.firstWhere((p) => p.id == 'classic-cheeseburger');
      final cart = [
        CartItem(product: burger, size: ProductSize.m, quantity: 1, unitPrice: burger.price),
      ];
      final quote = deliveryQuote(cart, seedVendors, 'Bole', 'burger-40');
      expect(quote.promotion.valid, isTrue);
      expect(quote.discount, 40);
      expect(quote.subtotal, 390);
      expect(quote.delivery, 40);
      expect(quote.total, 390);
    });

    test('rejects unknown coupon and minimum not met', () {
      final fries = seedProducts.firstWhere((p) => p.id == 'loaded-fries');
      final cart = [
        CartItem(product: fries, size: ProductSize.m, quantity: 1, unitPrice: fries.price),
      ];
      expect(promoDetails(cart, 'NOPE').valid, isFalse);
      expect(promoDetails(cart, 'burger-40').valid, isFalse);
      expect(promoDetails(cart, 'burger-40').message, contains('Add 160 ETB'));
    });

    test('adds zone fees per store on multi-store carts', () {
      final burger = seedProducts.firstWhere((p) => p.id == 'classic-cheeseburger');
      final juice = seedProducts.firstWhere((p) => p.id == 'avocado');
      final cart = [
        CartItem(product: burger, size: ProductSize.m, quantity: 1, unitPrice: 390),
        CartItem(product: juice, size: ProductSize.m, quantity: 1, unitPrice: 150),
      ];
      final quote = deliveryQuote(cart, seedVendors, 'CMC');
      expect(quote.groups.length, 2);
      // 40 + 25 = 65 per store => 130
      expect(quote.delivery, 130);
      expect(quote.total, 540 + 130);
    });
  });

  group('Marketplace Filters', () {
    test('filters fasting items and sorts by price ascending', () {
      final results = filterProducts(
        const CatalogFilters(fasting: '1', sort: 'price-low'),
        seedProducts,
        seedVendors,
      );
      expect(results, isNotEmpty);
      expect(results.every((p) => p.fasting), isTrue);
      for (var i = 1; i < results.length; i++) {
        expect(results[i].price >= results[i - 1].price, isTrue);
      }
    });

    test('filters under 200 ETB category', () {
      final results = filterProducts(
        const CatalogFilters(category: 'under-200'),
        seedProducts,
        seedVendors,
      );
      expect(results.every((p) => p.price < 200), isTrue);
    });
  });

  group('Auth & Validation', () {
    test('normalizes Ethiopian phone numbers', () {
      expect(normalizedEthiopianPhone('0911 234 567'), '+251911234567');
      expect(normalizedEthiopianPhone('+251911234567'), '+251911234567');
      expect(() => normalizedEthiopianPhone('12345'), throwsException);
    });

    test('logs in seeded customer account and rejects wrong password', () {
      final repo = GebetaRepository.instance;
      repo.getAppData();
      expect(() => repo.login(DemoCredentials.customerEmail, 'wrong', false), throwsException);
      final acc = repo.login(DemoCredentials.customerEmail, DemoCredentials.seedPassword, true);
      expect(acc.email, DemoCredentials.customerEmail);
      expect(repo.getCurrentAccount()?.id, acc.id);
    });

    test('registers, verifies with 123456, and merges guest cart', () {
      final repo = GebetaRepository.instance;
      final burger = seedProducts.firstWhere((p) => p.id == 'classic-cheeseburger');
      repo.writeShopping(
        null,
        ShoppingState(
          cart: [CartItem(product: burger, size: ProductSize.m, quantity: 2, unitPrice: 390)],
          favorites: const ['avocado'],
        ),
      );
      repo.registerAccount(
        fullName: 'Sara T.',
        email: 'sara@example.com',
        phone: '+251911223344',
        password: 'Password123!',
      );
      expect(() => repo.verifyAccount('sara@example.com', '000000'), throwsException);
      final verified = repo.verifyAccount('sara@example.com', DemoCredentials.verificationCode);
      final merged = repo.mergeGuestIntoAccount(verified.id);
      expect(merged.cart.length, 1);
      expect(merged.cart.first.quantity, 2);
      expect(merged.favorites, contains('avocado'));
    });

    test('validates seller application rules', () {
      final errs = validateSellerApplication(
        business: 'A',
        contact: '',
        phone: '',
        type: 'Invalid',
        location: '',
      );
      expect(errs.length, 5);
      final ok = validateSellerApplication(
        business: 'Bole Café',
        contact: 'Abel Bekele',
        phone: '+251911223344',
        type: 'Café or juice bar',
        location: 'Bole, Addis Ababa',
      );
      expect(ok, isEmpty);
    });
  });

  group('Order Tracking & Demo Progression', () {
    test('order number matching and history filters', () {
      expect(orderNumber('20261218001'), '#GBT20261218001');
      expect(matchesOrderCode('20261218001', '#GBT20261218001'), isTrue);
      expect(matchesOrderCode('20261218001', '20261218001'), isTrue);
      expect(matchesHistoryFilter('placed', null, 'preparing'), isTrue);
      expect(matchesHistoryFilter('picked_up', 'rider-abel', 'on-the-way'), isTrue);
      expect(matchesHistoryFilter('delivered', 'rider-abel', 'delivered'), isTrue);
    });

    test('demo progress moves newly placed order forward without changing payment status', () {
      final repo = GebetaRepository.instance;
      final burger = seedProducts.firstWhere((p) => p.id == 'classic-cheeseburger');
      final cart = [CartItem(product: burger, size: ProductSize.m, quantity: 1, unitPrice: 390)];
      const draft = CheckoutDraft(
        name: 'Test Customer',
        phone: '+251911234567',
        address: 'Bole Medhanialem, Addis Ababa',
        zone: 'Bole',
        method: 'Chapa',
      );
      final created = repo.submitCheckout(cart, draft, 'req-1');
      expect(created.length, 1);
      final order = created.first;
      expect(order.status, 'placed');
      expect(order.checkout?.paymentStatus, 'PENDING');

      expect(repo.skipDemoStage(order.id), isTrue);
      expect(repo.getVisibleOrder(order.id)?.status, 'accepted');
      expect(repo.getVisibleOrder(order.id)?.checkout?.paymentStatus, 'PENDING');

      expect(repo.skipDemoStage(order.id), isTrue);
      expect(repo.getVisibleOrder(order.id)?.status, 'ready');
      expect(repo.getVisibleOrder(order.id)?.riderId, isNotNull);

      expect(repo.skipDemoStage(order.id), isTrue);
      expect(repo.getVisibleOrder(order.id)?.status, 'picked_up');

      expect(repo.skipDemoStage(order.id), isTrue);
      expect(repo.getVisibleOrder(order.id)?.status, 'delivered');
      expect(repo.getVisibleOrder(order.id)?.checkout?.paymentStatus, 'PENDING');
    });
  });
}
