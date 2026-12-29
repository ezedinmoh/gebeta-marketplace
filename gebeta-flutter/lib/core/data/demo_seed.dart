import '../config/app_config.dart';
import '../data/catalog_data.dart';
import '../models/models.dart';

/// DEMO ONLY: First-launch sample data matching expo/demo/seed.ts.
List<Account> demoAccounts() {
  return const [
    Account(
      id: AppConfig.seedCustomerId,
      email: DemoCredentials.customerEmail,
      password: DemoCredentials.seedPassword,
      name: 'Ezedin Mohammed',
      phone: '+251 911 234 567',
      roles: ['customer'],
      verified: true,
      createdAt: '2026-12-01T09:00:00.000Z',
    ),
  ];
}

List<Rider> demoRiders() {
  return const [
    Rider(id: 'rider-abel', name: 'Abel Bekele', email: 'abel.rider@gebeta.et', active: true),
    Rider(id: 'rider-mimi', name: 'Mimi Alemu', email: 'mimi.rider@gebeta.et', active: true),
  ];
}

List<Order> demoOrders() {
  final cheeseburger = seedProducts.firstWhere((p) => p.id == 'classic-cheeseburger');
  final avocado = seedProducts.firstWhere((p) => p.id == 'avocado');
  final doro = seedProducts.firstWhere((p) => p.id == 'doro-wat');
  const address = 'Friendship Building, near Bole Medhanialem';
  return [
    Order(
      id: 'order-cheeseburger',
      customerId: AppConfig.seedCustomerId,
      shopId: 'burger-house',
      items: [
        OrderItem(
          productId: cheeseburger.id,
          name: cheeseburger.name,
          size: ProductSize.m,
          quantity: 1,
          unitPrice: 390,
        ),
      ],
      status: 'placed',
      address: address,
      zone: 'Bole',
      paymentMethod: 'Telebirr',
      subtotal: 390,
      deliveryFee: 40,
      deliveryMinutes: 20,
      riderId: null,
      createdAt: '2026-12-19T08:30:00.000Z',
    ),
    Order(
      id: 'order-avocado',
      customerId: AppConfig.seedCustomerId,
      shopId: 'fresh-press',
      items: [
        OrderItem(
          productId: avocado.id,
          name: avocado.name,
          size: ProductSize.m,
          quantity: 2,
          unitPrice: 150,
        ),
      ],
      status: 'accepted',
      address: address,
      zone: 'Bole',
      paymentMethod: 'Cash on delivery',
      subtotal: 300,
      deliveryFee: 40,
      deliveryMinutes: 15,
      riderId: null,
      createdAt: '2026-12-18T15:20:00.000Z',
    ),
    Order(
      id: 'order-doro',
      customerId: AppConfig.seedCustomerId,
      shopId: 'habesha-kitchen',
      items: [
        OrderItem(
          productId: doro.id,
          name: doro.name,
          size: ProductSize.m,
          quantity: 1,
          unitPrice: 420,
        ),
      ],
      status: 'picked_up',
      address: address,
      zone: 'Bole',
      paymentMethod: 'CBE Birr',
      subtotal: 420,
      deliveryFee: 40,
      deliveryMinutes: 25,
      riderId: 'rider-abel',
      createdAt: '2026-12-18T12:10:00.000Z',
    ),
  ];
}
