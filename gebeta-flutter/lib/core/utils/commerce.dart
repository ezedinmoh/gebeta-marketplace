import 'dart:convert';
import '../data/catalog_data.dart';
import '../models/models.dart';

/// Business rules ported directly from expo/lib/commerce.ts, delivery.ts, juices.ts,
/// marketplace-filters.ts, order-status.ts, profile.ts, receipt.ts, seller-application.ts.

String normalizePromo(String value) {
  return value.trim().toUpperCase().replaceAll(RegExp(r'[\s_-]'), '');
}

int changeQuantity(int quantity, int delta) {
  return (quantity + delta).clamp(1, 20);
}

List<CartItem> addCartItem(List<CartItem> cart, CartItem item) {
  final idx = cart.indexWhere((i) => i.product.id == item.product.id && i.size == item.size);
  if (idx >= 0) {
    final next = [...cart];
    final current = next[idx];
    next[idx] = current.copyWith(quantity: changeQuantity(current.quantity, item.quantity));
    return next;
  }
  return [...cart, item];
}

List<Product> recommendationsFor(List<CartItem> cart, List<Product> products, [int limit = 3]) {
  final inCart = cart.map((item) => item.product.id).toSet();
  final desired = <String>{};
  for (final item in cart) {
    final family = item.product.family;
    if (family == 'Burgers & fries' || family == 'Pizza' || family == 'Ethiopian & fasting') {
      desired.add('Juices & smoothies');
    }
    if (family == 'Juices & smoothies') desired.add('Desserts & bakery');
    if (family == 'Coffee') desired.add('Desserts & bakery');
    if (family == 'Desserts & bakery') desired.add('Coffee');
  }
  final ranked = products
      .where((product) => product.available && !inCart.contains(product.id))
      .toList()
    ..sort((a, b) => b.sold.compareTo(a.sold));
  final paired = ranked.where((product) => desired.contains(product.family)).toList();
  final rest = ranked.where((product) => !paired.contains(product)).toList();
  return [...paired, ...rest].take(limit).toList();
}

class PromoResult {
  final String code;
  final bool valid;
  final num discount;
  final String message;

  const PromoResult({
    required this.code,
    required this.valid,
    required this.discount,
    required this.message,
  });
}

PromoResult promoDetails(List<CartItem> cart, [String promo = '']) {
  final code = normalizePromo(promo);
  if (code.isEmpty) {
    return const PromoResult(code: '', valid: false, discount: 0, message: '');
  }
  final coupon = seedCoupons.cast<Coupon?>().firstWhere(
        (item) => normalizePromo(item!.id) == code,
        orElse: () => null,
      );
  if (coupon == null) {
    return PromoResult(
      code: code,
      valid: false,
      discount: 0,
      message: 'That promo code is not recognised.',
    );
  }
  final storeSubtotal = cart
      .where((item) => item.product.vendorId == coupon.vendorId)
      .fold<num>(0, (sum, item) => sum + item.unitPrice * item.quantity);
  if (storeSubtotal == 0) {
    return PromoResult(
      code: code,
      valid: false,
      discount: 0,
      message: 'This code belongs to a store that is not in your cart.',
    );
  }
  if (storeSubtotal < coupon.minimum) {
    return PromoResult(
      code: code,
      valid: false,
      discount: 0,
      message: 'Add ${coupon.minimum - storeSubtotal} ETB more from this store to use $code.',
    );
  }
  return PromoResult(
    code: code,
    valid: true,
    discount: storeSubtotal < coupon.amount ? storeSubtotal : coupon.amount,
    message: '${coupon.amount} ETB store discount applied.',
  );
}

class DeliveryGroup {
  final String vendorId;
  final String name;
  final num fee;
  final int minutes;
  final num subtotal;
  final num discount;
  final List<CartItem> items;

  const DeliveryGroup({
    required this.vendorId,
    required this.name,
    required this.fee,
    required this.minutes,
    required this.subtotal,
    required this.discount,
    required this.items,
  });
}

class DeliveryQuote {
  final List<DeliveryGroup> groups;
  final num subtotal;
  final num delivery;
  final num discount;
  final num total;
  final PromoResult promotion;

  const DeliveryQuote({
    required this.groups,
    required this.subtotal,
    required this.delivery,
    required this.discount,
    required this.total,
    required this.promotion,
  });
}

DeliveryQuote deliveryQuote(List<CartItem> cart, List<Vendor> vendors, String zone, [String promo = '']) {
  final area = deliveryZones.cast<DeliveryZone?>().firstWhere(
        (z) => z!.name == zone,
        orElse: () => null,
      );
  if (area == null) throw Exception('Unsupported delivery zone');
  final promotion = promoDetails(cart, promo);
  final vendorIds = <String>[];
  for (final item in cart) {
    if (!vendorIds.contains(item.product.vendorId)) vendorIds.add(item.product.vendorId);
  }
  final groups = vendorIds.map((id) {
    final vendor = vendors.cast<Vendor?>().firstWhere((v) => v!.id == id, orElse: () => null);
    final items = cart.where((i) => i.product.vendorId == id).toList();
    final subtotal = items.fold<num>(0, (s, i) => s + i.unitPrice * i.quantity);
    final coupon = seedCoupons.cast<Coupon?>().firstWhere(
          (item) => normalizePromo(item!.id) == promotion.code && item.vendorId == id,
          orElse: () => null,
        );
    return DeliveryGroup(
      vendorId: id,
      name: vendor?.name ?? 'Store',
      fee: (vendor?.deliveryFee ?? 40) + area.fee,
      minutes: (vendor?.baseMinutes ?? 25) + area.minutes,
      subtotal: subtotal,
      discount: promotion.valid && coupon != null ? promotion.discount : 0,
      items: items,
    );
  }).toList();
  final subtotal = groups.fold<num>(0, (s, g) => s + g.subtotal);
  final delivery = groups.fold<num>(0, (s, g) => s + g.fee);
  final discount = groups.fold<num>(0, (s, g) => s + g.discount);
  return DeliveryQuote(
    groups: groups,
    subtotal: subtotal,
    delivery: delivery,
    discount: discount,
    total: subtotal + delivery - discount,
    promotion: promotion,
  );
}

class CatalogFilters {
  final String? q;
  final String? category;
  final String? collection;
  final String? sort;
  final num? max;
  final double? rating;
  final int? time;
  final String? free;
  final String? fasting;
  final String? store;
  final String? saved;
  final String? view;

  const CatalogFilters({
    this.q,
    this.category,
    this.collection,
    this.sort,
    this.max,
    this.rating,
    this.time,
    this.free,
    this.fasting,
    this.store,
    this.saved,
    this.view,
  });

  CatalogFilters copyWith({
    String? q,
    bool clearQ = false,
    String? category,
    bool clearCategory = false,
    String? collection,
    bool clearCollection = false,
    String? sort,
    bool clearSort = false,
    num? max,
    bool clearMax = false,
    double? rating,
    bool clearRating = false,
    int? time,
    bool clearTime = false,
    String? free,
    bool clearFree = false,
    String? fasting,
    bool clearFasting = false,
    String? store,
    bool clearStore = false,
    String? saved,
    bool clearSaved = false,
    String? view,
    bool clearView = false,
  }) {
    return CatalogFilters(
      q: clearQ ? null : (q ?? this.q),
      category: clearCategory ? null : (category ?? this.category),
      collection: clearCollection ? null : (collection ?? this.collection),
      sort: clearSort ? null : (sort ?? this.sort),
      max: clearMax ? null : (max ?? this.max),
      rating: clearRating ? null : (rating ?? this.rating),
      time: clearTime ? null : (time ?? this.time),
      free: clearFree ? null : (free ?? this.free),
      fasting: clearFasting ? null : (fasting ?? this.fasting),
      store: clearStore ? null : (store ?? this.store),
      saved: clearSaved ? null : (saved ?? this.saved),
      view: clearView ? null : (view ?? this.view),
    );
  }

  int get activeFilterCount {
    var count = 0;
    if (max != null && max! > 0) count++;
    if (rating != null && rating! > 0) count++;
    if (time != null && time! > 0) count++;
    if (free == '1') count++;
    if (fasting == '1') count++;
    if (store != null && store!.isNotEmpty) count++;
    return count;
  }
}

List<Product> filterProducts(CatalogFilters filters, List<Product> source, List<Vendor> sourceVendors) {
  final query = (filters.q ?? '').trim().toLowerCase();
  final category = filters.category ?? 'all';
  final vendorById = <String, Vendor>{for (final item in sourceVendors) item.id: item};
  final filtered = source.where((product) {
    final vendor = vendorById[product.vendorId];
    final matchesQuery = query.isEmpty ||
        '${product.name} ${product.amharic} ${product.ingredient} ${vendor?.name ?? ''}'
            .toLowerCase()
            .contains(query);
    final matchesCategory = category == 'all' ||
        product.category.toLowerCase() == category.toLowerCase() ||
        (category == 'under-200' && product.price < 200) ||
        (category == 'top-rated' && product.rating >= 4.8) ||
        (category == 'new' && product.isNew) ||
        (category == 'free-delivery' && product.freeDelivery);
    final matchesCollection = filters.collection == null ||
        filters.collection!.isEmpty ||
        (filters.collection == 'foods' &&
            const ['Burgers', 'Pizza', 'Ethiopian', 'Bakery', 'Desserts'].contains(product.category)) ||
        (filters.collection == 'drinks' &&
            const ['Juices', 'Coffee', 'Drinks'].contains(product.category)) ||
        (filters.collection == 'fasting' && product.fasting) ||
        (filters.collection == 'groceries' && product.category == 'Groceries');
    return matchesQuery &&
        matchesCategory &&
        matchesCollection &&
        (filters.max == null || filters.max == 0 || product.price <= filters.max!) &&
        (filters.rating == null || filters.rating == 0 || product.rating >= filters.rating!) &&
        (filters.time == null || filters.time == 0 || product.deliveryTime <= filters.time!) &&
        (filters.free != '1' || product.freeDelivery) &&
        (filters.fasting != '1' || product.fasting) &&
        (filters.store == null || filters.store!.isEmpty || product.vendorId == filters.store);
  }).toList();

  filtered.sort((a, b) {
    int cmp;
    switch (filters.sort) {
      case 'price-low':
        cmp = a.price.compareTo(b.price);
      case 'price-high':
        cmp = b.price.compareTo(a.price);
      case 'fastest':
        cmp = a.deliveryTime.compareTo(b.deliveryTime);
      case 'rating':
        cmp = b.rating.compareTo(a.rating);
      case 'newest':
        cmp = (b.isNew ? 1 : 0).compareTo(a.isNew ? 1 : 0);
      default:
        cmp = b.sold.compareTo(a.sold);
    }
    if (cmp != 0) return cmp;
    final nameCmp = a.name.toLowerCase().compareTo(b.name.toLowerCase());
    if (nameCmp != 0) return nameCmp;
    return a.id.compareTo(b.id);
  });
  return filtered;
}

// --- Order status helpers ---

const List<String> trackingSteps = [
  'Order Placed',
  'Preparing Your Order',
  'Delivery Partner Assigned',
  'On the Way',
  'Delivered',
];

const List<String> historyFilters = ['all', 'delivered', 'preparing', 'on-the-way'];

String orderNumber(String id) {
  final isDigits11 = RegExp(r'^\d{11}$').hasMatch(id);
  final suffix = isDigits11 ? id : (id.length > 10 ? id.substring(id.length - 10) : id).toUpperCase();
  return '#GBT$suffix';
}

/// Authoritative unified order number matching the backend `Checkout.parentCode`,
/// notifications, `/track`, and `PAY-<parentCode>`.
String displayOrderNumber(Order order) {
  final code = order.parentCode?.trim();
  if (code != null && code.isNotEmpty) {
    final upper = code.toUpperCase();
    return upper.startsWith('#GBT') ? upper : '#GBT$upper';
  }
  return orderNumber(order.id);
}

String normalizeOrderCode(String input) {
  final code = input.toUpperCase().replaceAll(RegExp(r'[^A-Z0-9-]'), '');
  return code.startsWith('GBT') ? code.substring(3) : code;
}

bool matchesOrderCode(String id, String input) {
  final code = normalizeOrderCode(input);
  if (code.length < 6) return false;
  final expected = RegExp(r'^\d{11}$').hasMatch(id)
      ? id
      : (id.length > 10 ? id.substring(id.length - 10) : id).toUpperCase();
  return expected == code;
}

/// 0 placed · 1 preparing · 2 partner assigned · 3 on the way · 4 delivered · -1 cancelled.
int trackingStage({required String status, String? riderId}) {
  if (status == 'cancelled') return -1;
  if (status == 'delivered') return 4;
  if (status == 'picked_up') return 3;
  if (status == 'placed') return 0;
  return riderId != null && riderId.isNotEmpty ? 2 : 1;
}

({String label, String tone}) statusBadge({required String status, String? riderId}) {
  final stage = trackingStage(status: status, riderId: riderId);
  switch (stage) {
    case -1:
      return (label: 'Cancelled', tone: 'cancelled');
    case 0:
      return (label: 'Order Placed', tone: 'placed');
    case 1:
      return (
        label: status == 'ready' ? 'Ready for pickup' : 'Preparing',
        tone: 'preparing',
      );
    case 2:
      return (label: 'Partner Assigned', tone: 'assigned');
    case 3:
      return (label: 'On the Way', tone: 'onway');
    case 4:
    default:
      return (label: 'Delivered', tone: 'delivered');
  }
}

bool matchesHistoryFilter(String status, String? riderId, String filter) {
  final stage = trackingStage(status: status, riderId: riderId);
  if (filter == 'delivered') return stage == 4;
  if (filter == 'on-the-way') return stage == 3;
  if (filter == 'preparing') return stage >= 0 && stage <= 2;
  return true;
}

String? stepTime(String createdAt, Map<String, String> times, int step) {
  switch (step) {
    case 0:
      return createdAt;
    case 1:
      return times['accepted'];
    case 2:
      return times['assigned'];
    case 3:
      return times['picked_up'];
    case 4:
      return times['delivered'];
    default:
      return null;
  }
}

int minutesRemaining(int deliveryMinutes, Map<String, String> statusTimes, DateTime now) {
  final started = statusTimes['picked_up'];
  if (started == null) return deliveryMinutes;
  final dt = DateTime.tryParse(started);
  if (dt == null) return deliveryMinutes;
  final elapsed = now.difference(dt).inSeconds / 60.0;
  final left = (deliveryMinutes - (elapsed > 0 ? elapsed : 0)).round();
  return left < 1 ? 1 : left;
}

double tripProgress(int deliveryMinutes, Map<String, String> statusTimes, DateTime now) {
  final started = statusTimes['picked_up'];
  if (started == null || deliveryMinutes <= 0) return 0.12;
  final dt = DateTime.tryParse(started);
  if (dt == null) return 0.12;
  final share = now.difference(dt).inSeconds / 60.0 / deliveryMinutes;
  return share.clamp(0.08, 0.92);
}

const _months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

String _formatClock(DateTime d) {
  final hour = d.hour % 12 == 0 ? 12 : d.hour % 12;
  final min = d.minute.toString().padLeft(2, '0');
  final suffix = d.hour >= 12 ? 'PM' : 'AM';
  return '$hour:$min $suffix';
}

String formatOrderDate(String iso) {
  final date = DateTime.tryParse(iso)?.toLocal();
  if (date == null) return '';
  return '${_months[date.month - 1]} ${date.day}, ${date.year} • ${_formatClock(date)}';
}

String formatStepTime(String? iso, DateTime now) {
  if (iso == null || iso.isEmpty) return '';
  final date = DateTime.tryParse(iso)?.toLocal();
  if (date == null) return '';
  final localNow = now.toLocal();
  final today = date.year == localNow.year && date.month == localNow.month && date.day == localNow.day;
  final clock = _formatClock(date);
  return today ? 'Today, $clock' : '${_months[date.month - 1]} ${date.day}, $clock';
}

// --- Profile helpers ---

class ProfileStats {
  final int count;
  final num spent;
  final num monthSpent;
  final int monthCount;
  final double rating;
  final int methods;

  const ProfileStats({
    required this.count,
    required this.spent,
    required this.monthSpent,
    required this.monthCount,
    required this.rating,
    required this.methods,
  });
}

ProfileStats profileStats(List<Order> orders, [DateTime? now]) {
  final current = now ?? DateTime.now();
  final paid = orders.where((order) =>
      order.status != 'cancelled' &&
      (order.checkout?.paymentStatus == 'PAID' ||
          (order.checkout == null && order.status == 'delivered')));
  final ratings = orders
      .where((order) => order.checkout?.rating != null)
      .map((order) => order.checkout!.rating!)
      .toList();
  final month = paid.where((order) {
    final dt = DateTime.tryParse(order.createdAt);
    return dt != null && dt.month == current.month && dt.year == current.year;
  });
  return ProfileStats(
    count: orders.length,
    spent: paid.fold<num>(0, (sum, o) => sum + o.total),
    monthSpent: month.fold<num>(0, (sum, o) => sum + o.total),
    monthCount: month.length,
    rating: ratings.isEmpty ? 0 : ratings.reduce((a, b) => a + b) / ratings.length,
    methods: paid.map((o) => o.paymentMethod).toSet().length,
  );
}

List<CartItem> reorderItems(Order order, List<Product> products, List<CartItem> cart) {
  final next = [...cart];
  for (final item in order.items) {
    final product = products.cast<Product?>().firstWhere(
          (entry) => entry!.id == item.productId && entry.available,
          orElse: () => null,
        );
    if (product == null) continue;
    final idx = next.indexWhere((line) => line.product.id == product.id && line.size == item.size);
    if (idx >= 0) {
      final qty = (next[idx].quantity + item.quantity).clamp(1, 20);
      next[idx] = next[idx].copyWith(quantity: qty);
    } else {
      next.add(CartItem(
        product: product,
        size: item.size,
        quantity: item.quantity.clamp(1, 20),
        unitPrice: product.unitPriceFor(item.size),
      ));
    }
  }
  return next;
}

int passwordStrength(String value) {
  var score = 0;
  if (value.length >= 8) score++;
  if (RegExp(r'[a-z]').hasMatch(value) && RegExp(r'[A-Z]').hasMatch(value)) score++;
  if (RegExp(r'\d').hasMatch(value)) score++;
  if (RegExp(r'[^a-zA-Z0-9]').hasMatch(value)) score++;
  return score;
}

String normalizedEthiopianPhone(String value) {
  final cleaned = value.replaceAll(RegExp(r'[\s()-]'), '');
  if (!RegExp(r'^(?:\+251|0)[1-9]\d{8}$').hasMatch(cleaned)) {
    throw Exception('Use an Ethiopian phone number, e.g. +251911234567.');
  }
  return cleaned.startsWith('0') ? '+251${cleaned.substring(1)}' : cleaned;
}

// --- Auth & seller validation ---

String? validateEmail(String value) {
  final trimmed = value.trim();
  if (trimmed.isEmpty) return 'Email address is required.';
  if (!RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$').hasMatch(trimmed)) {
    return 'Enter a valid email address.';
  }
  return null;
}

String? validatePassword(String value) {
  if (value.length < 8) return 'Use at least 8 characters for your password.';
  if (value.length > 72) return 'Use no more than 72 characters for your password.';
  return null;
}

String? validatePhone(String value) {
  final trimmed = value.trim();
  if (trimmed.isEmpty) return 'Phone number is required.';
  if (!RegExp(r'^\+?[0-9\s()-]+$').hasMatch(trimmed)) {
    return 'Enter a valid phone number with 9 to 15 digits.';
  }
  final digits = trimmed.replaceAll(RegExp(r'\D'), '');
  if (digits.length < 9 || digits.length > 15) {
    return 'Enter a valid phone number with 9 to 15 digits.';
  }
  return null;
}

Map<String, String> validateSellerApplication({
  required String business,
  required String contact,
  required String phone,
  required String type,
  required String location,
}) {
  final errors = <String, String>{};
  final b = business.trim();
  final c = contact.trim();
  final l = location.trim();
  if (b.length < 2 || b.length > 120) {
    errors['business'] = 'Enter your business name (2 to 120 characters).';
  }
  if (c.length < 2 || c.length > 100) {
    errors['contact'] = 'Enter your full name (2 to 100 characters).';
  }
  if (phone.trim().isEmpty) errors['phone'] = 'Enter a phone number.';
  if (!businessTypes.contains(type)) errors['type'] = 'Choose a business type.';
  if (l.length < 2 || l.length > 180) {
    errors['location'] = 'Enter your location (2 to 180 characters).';
  }
  return errors;
}

// --- Receipt validation ---

const List<String> receiptTypes = ['image/jpeg', 'image/png', 'application/pdf'];
const int receiptMaxBytes = 5 * 1024 * 1024;

void validateReceipt(String type, int size) {
  if (!receiptTypes.contains(type)) throw Exception('Choose a JPG, PNG or PDF receipt.');
  if (size > receiptMaxBytes) throw Exception('Receipt must be 5 MB or smaller.');
  if (size <= 0) throw Exception('The receipt is empty.');
}

String receiptTypeFromName(String name) {
  final lower = name.toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  return '';
}

String buildReceiptDataUri(String type, List<int> bytes) {
  validateReceipt(type, bytes.length);
  final b64 = base64Encode(bytes);
  if (type == 'application/pdf') {
    if (!b64.startsWith('JVBERi0')) throw Exception('This file is not a valid PDF receipt.');
  } else if (type == 'image/png') {
    if (!b64.startsWith('iVBORw0KGgo')) throw Exception('This file is not a valid JPG or PNG image.');
  } else {
    if (!b64.startsWith('/9j/')) throw Exception('This file is not a valid JPG or PNG image.');
  }
  return 'data:$type;base64,$b64';
}

const int profileImageMaxBytes = 1400000;

void validateProfileImage(String type, int size) {
  if (!const ['image/jpeg', 'image/png', 'image/webp'].contains(type)) {
    throw Exception('Choose a JPG, PNG or WebP image.');
  }
  if (size > profileImageMaxBytes) {
    throw Exception('Choose an image under 1.4 MB.');
  }
}

const Map<String, String> paymentStatusLabels = {
  'PENDING': 'Payment pending',
  'PENDING_VERIFICATION': 'Receipt submitted · waiting for store verification',
  'PAID': 'Payment verified',
  'FAILED': 'Payment unsuccessful',
  'CANCELLED': 'Payment cancelled',
  'REJECTED': 'Receipt rejected by the store',
};
