import '../config/app_config.dart';
import '../data/catalog_data.dart';
import '../models/models.dart';
import '../storage/app_storage.dart';
import '../utils/gebeta_images.dart';

/// Placeholder owner-view profile and sample orders for signed-out visitors,
/// matching expo/lib/profile-placeholder.ts.
class PlaceholderData {
  static const String profileId = 'gebeta-team';
  static const String defaultName = 'Gebeta Team';
  static const String defaultPhone = '+251 911 000 000';
  static const String defaultEmail = 'team@gebeta.et';
  static const String defaultLocation = 'Addis Ababa, Ethiopia';

  static const supportPhone = '+251 911 000 000';
  static const supportTelegram = '@GebetaSupport';
  static const supportEmail = 'support@gebeta.et';

  static Map<String, dynamic> getProfile() {
    final stored = AppStorage.instance.readJson(
      AppConfig.storagePlaceholderProfileKey,
      fallback: <String, dynamic>{},
      session: true,
    );
    final base = <String, dynamic>{
      'id': profileId,
      'name': defaultName,
      'phone': defaultPhone,
      'email': defaultEmail,
      'verified': true,
      'avatar': GebetaImages.profileAvatar,
      'cover': GebetaImages.profileCover,
      'location': defaultLocation,
      'preferences': const ProfilePreferences().toJson(),
    };
    if (stored is Map) {
      base.addAll(Map<String, dynamic>.from(stored));
    }
    return base;
  }

  static Map<String, dynamic> saveProfile(Map<String, dynamic> patch) {
    final next = {...getProfile(), ...patch};
    AppStorage.instance.writeJson(AppConfig.storagePlaceholderProfileKey, next, session: true);
    return next;
  }

  static List<Order> createPlaceholderOrders() {
    const ids = ['20261218001', '20261217002', '20261215003', '20261214004', '20261213005', '20261212006'];
    const foodIds = ['classic-cheeseburger', 'orange', 'doro-wat', 'avocado', 'margherita', 'macchiato'];
    const stages = ['delivered', 'picked_up', 'accepted', 'delivered', 'ready', 'placed'];
    return List.generate(ids.length, (index) {
      final id = ids[index];
      final product = seedProducts.cast<Product?>().firstWhere(
            (p) => p!.id == foodIds[index],
            orElse: () => seedProducts[index],
          )!;
      final status = stages[index];
      final date = '2026-12-${id.substring(6, 8)}T09:15:00.000Z';
      final method = index.isOdd ? 'Direct Bank Transfer' : 'Chapa';
      final times = <String, String>{
        'placed': date,
        if (status == 'delivered') 'delivered': date,
        if (status == 'picked_up') 'picked_up': DateTime.now().toIso8601String(),
      };
      return Order(
        id: id,
        customerId: profileId,
        shopId: product.vendorId,
        items: [
          OrderItem(
            productId: product.id,
            name: product.name,
            size: ProductSize.m,
            quantity: 1,
            unitPrice: product.price,
          ),
        ],
        status: status,
        address: 'Bole, Addis Ababa, Ethiopia',
        zone: 'Bole',
        paymentMethod: method,
        subtotal: product.price,
        deliveryFee: 40,
        deliveryMinutes: 15,
        riderId: const ['ready', 'picked_up', 'delivered'].contains(status) ? 'rider-abel' : null,
        createdAt: date,
        statusTimes: times,
        checkout: OrderCheckoutInfo(
          name: defaultName,
          phone: defaultPhone,
          location: null,
          provider: method == 'Chapa' ? null : 'cbe-birr',
          receipt: null,
          paymentStatus: 'PAID',
          rating: status == 'delivered' ? (index == 0 ? 5 : 4) : null,
        ),
      );
    });
  }

  static List<Order> getPlaceholderOrders() {
    final saved = AppStorage.instance.readJson(AppConfig.storagePlaceholderOrdersKey);
    if (saved is List) {
      return saved
          .whereType<Map>()
          .map((e) => Order.fromJson(Map<String, dynamic>.from(e)))
          .toList();
    }
    final orders = createPlaceholderOrders();
    AppStorage.instance.writeJson(
      AppConfig.storagePlaceholderOrdersKey,
      orders.map((e) => e.toJson()).toList(),
    );
    return orders;
  }

  static bool isPlaceholderOrder(String id) {
    return getPlaceholderOrders().any((order) => order.id == id);
  }

  static void mutatePlaceholderOrder(String id, Order Function(Order) mutate) {
    final orders = getPlaceholderOrders();
    final idx = orders.indexWhere((o) => o.id == id);
    if (idx < 0) throw Exception('Order not found.');
    orders[idx] = mutate(orders[idx]);
    AppStorage.instance.writeJson(
      AppConfig.storagePlaceholderOrdersKey,
      orders.map((e) => e.toJson()).toList(),
    );
  }

  static List<({String id, String orderId, String method, num amount, bool refund, String date})>
      placeholderTransactions(List<Order> orders) {
    final payments = orders
        .map((order) => (
              id: order.id,
              orderId: order.id,
              method: order.paymentMethod,
              amount: order.total,
              refund: false,
              date: order.createdAt,
            ))
        .toList();
    final refunded = orders.cast<Order?>().firstWhere(
          (o) => o!.status == 'delivered',
          orElse: () => null,
        );
    final hasPlaceholder = orders.any((o) => isPlaceholderOrder(o.id));
    if (refunded != null && hasPlaceholder) {
      payments.add((
        id: 'refund-${refunded.id}',
        orderId: refunded.id,
        method: 'Refund',
        amount: 50,
        refund: true,
        date: refunded.createdAt,
      ));
    }
    return payments;
  }

  static void saveFeedback(String category, String message, int rating) {
    if (category.isEmpty || message.trim().length < 10) {
      throw Exception('Add a category and at least 10 characters of feedback.');
    }
    if (rating < 1 || rating > 5) {
      throw Exception('Choose a rating from 1 to 5.');
    }
    AppStorage.instance.writeJson(
      AppConfig.storagePlaceholderFeedbackKey,
      {'category': category, 'message': message.trim(), 'rating': rating},
      session: true,
    );
  }
}
