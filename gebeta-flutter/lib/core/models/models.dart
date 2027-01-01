import 'dart:convert';

enum ProductSize { s, m, l }

extension ProductSizeX on ProductSize {
  String get code {
    switch (this) {
      case ProductSize.s:
        return 'S';
      case ProductSize.m:
        return 'M';
      case ProductSize.l:
        return 'L';
    }
  }

  int get volumeMl {
    switch (this) {
      case ProductSize.s:
        return 250;
      case ProductSize.m:
        return 350;
      case ProductSize.l:
        return 500;
    }
  }

  static ProductSize fromCode(String? code) {
    switch (code) {
      case 'S':
        return ProductSize.s;
      case 'L':
        return ProductSize.l;
      default:
        return ProductSize.m;
    }
  }
}

class Nutrition {
  final int calories;
  final int protein;
  final int carbs;
  final int fibre;

  const Nutrition({
    required this.calories,
    required this.protein,
    required this.carbs,
    required this.fibre,
  });

  Map<String, dynamic> toJson() => {
        'calories': calories,
        'protein': protein,
        'carbs': carbs,
        'fibre': fibre,
      };

  factory Nutrition.fromJson(Map<String, dynamic> json) => Nutrition(
        calories: (json['calories'] as num?)?.toInt() ?? 0,
        protein: (json['protein'] as num?)?.toInt() ?? 0,
        carbs: (json['carbs'] as num?)?.toInt() ?? 0,
        fibre: (json['fibre'] as num?)?.toInt() ?? 0,
      );
}

class SizePrices {
  final num s;
  final num m;
  final num l;

  const SizePrices({required this.s, required this.m, required this.l});

  num priceFor(ProductSize size) {
    switch (size) {
      case ProductSize.s:
        return s;
      case ProductSize.m:
        return m;
      case ProductSize.l:
        return l;
    }
  }

  Map<String, dynamic> toJson() => {'S': s, 'M': m, 'L': l};

  factory SizePrices.fromJson(Map<String, dynamic> json) => SizePrices(
        s: (json['S'] as num?) ?? 0,
        m: (json['M'] as num?) ?? 0,
        l: (json['L'] as num?) ?? 0,
      );
}

class Product {
  final String id;
  final String name;
  final String amharic;
  final String short;
  final String ingredient;
  final String description;
  final num price;
  final num? detailPrice;
  final num? originalPrice;
  final String image;
  final String vendorId;
  final String category;
  final String family;
  final double rating;
  final int reviews;
  final int sold;
  final int deliveryTime;
  final bool freeDelivery;
  final bool fasting;
  final bool isNew;
  final bool available;
  final String tone;
  final String tint;
  final String tintEnd;
  final String accent;
  final String ink;
  final Nutrition nutrition;
  final List<String> sprites;
  final bool sized;
  final SizePrices? sizePrices;

  const Product({
    required this.id,
    required this.name,
    required this.amharic,
    required this.short,
    required this.ingredient,
    required this.description,
    required this.price,
    this.detailPrice,
    this.originalPrice,
    required this.image,
    required this.vendorId,
    required this.category,
    required this.family,
    required this.rating,
    required this.reviews,
    required this.sold,
    required this.deliveryTime,
    required this.freeDelivery,
    required this.fasting,
    required this.isNew,
    this.available = true,
    required this.tone,
    required this.tint,
    required this.tintEnd,
    required this.accent,
    required this.ink,
    required this.nutrition,
    required this.sprites,
    required this.sized,
    this.sizePrices,
  });

  num get effectiveDetailPrice => detailPrice ?? price;

  int? get discountPercent {
    if (originalPrice == null || originalPrice! <= price) return null;
    return ((1 - (price / originalPrice!)) * 100).round();
  }

  num unitPriceFor(ProductSize size) {
    final base = detailPrice ?? price;
    if (sizePrices != null) return sizePrices!.priceFor(size);
    if ((category == 'Juices' || category == 'Drinks' || category == 'Coffee') &&
        size == ProductSize.s) {
      return base - 20;
    }
    if ((category == 'Juices' || category == 'Drinks' || category == 'Coffee') &&
        size == ProductSize.l) {
      return base + 30;
    }
    return base;
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'amharic': amharic,
        'short': short,
        'ingredient': ingredient,
        'description': description,
        'price': price,
        'detailPrice': effectiveDetailPrice,
        if (originalPrice != null) 'originalPrice': originalPrice,
        'image': image,
        'vendorId': vendorId,
        'category': category,
        'family': family,
        'rating': rating,
        'reviews': reviews,
        'sold': sold,
        'deliveryTime': deliveryTime,
        'freeDelivery': freeDelivery,
        'fasting': fasting,
        'isNew': isNew,
        'available': available,
        'tone': tone,
        'tint': tint,
        'tintEnd': tintEnd,
        'accent': accent,
        'ink': ink,
        'nutrition': nutrition.toJson(),
        'sprites': sprites,
        'sized': sized,
        if (sizePrices != null) 'sizePrices': sizePrices!.toJson(),
      };

  factory Product.fromJson(Map<String, dynamic> json) => Product(
        id: json['id'] as String,
        name: json['name'] as String,
        amharic: (json['amharic'] as String?) ?? '',
        short: (json['short'] as String?) ?? '',
        ingredient: (json['ingredient'] as String?) ?? '',
        description: (json['description'] as String?) ?? '',
        price: (json['price'] as num?) ?? 0,
        detailPrice: json['detailPrice'] as num?,
        originalPrice: json['originalPrice'] as num?,
        image: (json['image'] as String?) ?? '',
        vendorId: (json['vendorId'] as String?) ?? '',
        category: (json['category'] as String?) ?? '',
        family: (json['family'] as String?) ?? '',
        rating: (json['rating'] as num?)?.toDouble() ?? 4.5,
        reviews: (json['reviews'] as num?)?.toInt() ?? 0,
        sold: (json['sold'] as num?)?.toInt() ?? 0,
        deliveryTime: (json['deliveryTime'] as num?)?.toInt() ?? 20,
        freeDelivery: json['freeDelivery'] == true,
        fasting: json['fasting'] == true,
        isNew: json['isNew'] == true,
        available: json['available'] != false,
        tone: (json['tone'] as String?) ?? 'violet',
        tint: (json['tint'] as String?) ?? '#f1e5f3',
        tintEnd: (json['tintEnd'] as String?) ?? '#fff9f0',
        accent: (json['accent'] as String?) ?? '#42104f',
        ink: (json['ink'] as String?) ?? 'dark',
        nutrition: Nutrition.fromJson(
          Map<String, dynamic>.from((json['nutrition'] as Map?) ?? {}),
        ),
        sprites: ((json['sprites'] as List?) ?? []).whereType<String>().toList(),
        sized: json['sized'] == true,
        sizePrices: json['sizePrices'] is Map
            ? SizePrices.fromJson(Map<String, dynamic>.from(json['sizePrices'] as Map))
            : null,
      );
}

class Vendor {
  final String id;
  final String name;
  final String initials;
  final String? cover;
  final String category;
  final double rating;
  final int reviews;
  final String followers;
  final String deliveryTime;
  final String hours;
  final String location;
  final String badge;
  final String tone;
  final String description;
  final num deliveryFee;
  final String? ownerId;

  const Vendor({
    required this.id,
    required this.name,
    required this.initials,
    this.cover,
    required this.category,
    required this.rating,
    required this.reviews,
    required this.followers,
    required this.deliveryTime,
    required this.hours,
    required this.location,
    required this.badge,
    required this.tone,
    required this.description,
    this.deliveryFee = 40,
    this.ownerId,
  });

  int get baseMinutes {
    final match = RegExp(r'\d+').firstMatch(deliveryTime);
    return match != null ? int.tryParse(match.group(0)!) ?? 25 : 25;
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'initials': initials,
        if (cover != null) 'cover': cover,
        'category': category,
        'rating': rating,
        'reviews': reviews,
        'followers': followers,
        'deliveryTime': deliveryTime,
        'hours': hours,
        'location': location,
        'badge': badge,
        'tone': tone,
        'description': description,
        'deliveryFee': deliveryFee,
        if (ownerId != null) 'ownerId': ownerId,
      };

  factory Vendor.fromJson(Map<String, dynamic> json) => Vendor(
        id: json['id'] as String,
        name: json['name'] as String,
        initials: (json['initials'] as String?) ?? '',
        cover: json['cover'] as String?,
        category: (json['category'] as String?) ?? '',
        rating: (json['rating'] as num?)?.toDouble() ?? 4.5,
        reviews: (json['reviews'] as num?)?.toInt() ?? 0,
        followers: (json['followers'] as String?) ?? '0',
        deliveryTime: (json['deliveryTime'] as String?) ?? '20–30 min',
        hours: (json['hours'] as String?) ?? '08:00–22:00',
        location: (json['location'] as String?) ?? 'Addis Ababa',
        badge: (json['badge'] as String?) ?? 'Local store',
        tone: (json['tone'] as String?) ?? 'violet',
        description: (json['description'] as String?) ?? '',
        deliveryFee: (json['deliveryFee'] as num?) ?? 40,
        ownerId: json['ownerId'] as String?,
      );
}

class Coupon {
  final String id;
  final num amount;
  final num minimum;
  final String vendorId;

  const Coupon({
    required this.id,
    required this.amount,
    required this.minimum,
    required this.vendorId,
  });
}

class DeliveryZone {
  final String name;
  final num fee;
  final int minutes;

  const DeliveryZone({required this.name, required this.fee, required this.minutes});
}

class TransferProvider {
  final String id;
  final String name;
  final String bank;
  final String number;
  final String holder;

  const TransferProvider({
    required this.id,
    required this.name,
    required this.bank,
    required this.number,
    required this.holder,
  });
}

class CartItem {
  final Product product;
  final ProductSize size;
  final int quantity;
  final num unitPrice;

  const CartItem({
    required this.product,
    required this.size,
    required this.quantity,
    required this.unitPrice,
  });

  String get key => '${product.id}-${size.code}';

  CartItem copyWith({Product? product, ProductSize? size, int? quantity, num? unitPrice}) {
    return CartItem(
      product: product ?? this.product,
      size: size ?? this.size,
      quantity: quantity ?? this.quantity,
      unitPrice: unitPrice ?? this.unitPrice,
    );
  }

  Map<String, dynamic> toJson() => {
        'juice': product.toJson(),
        'size': size.code,
        'quantity': quantity,
        'unitPrice': unitPrice,
      };

  factory CartItem.fromJson(Map<String, dynamic> json) => CartItem(
        product: Product.fromJson(Map<String, dynamic>.from(json['juice'] as Map)),
        size: ProductSizeX.fromCode(json['size'] as String?),
        quantity: (json['quantity'] as num?)?.toInt() ?? 1,
        unitPrice: (json['unitPrice'] as num?) ?? 0,
      );
}

class ProfilePreferences {
  final bool showPhone;
  final bool orderUpdates;
  final bool offers;
  final bool newStores;
  final bool email;
  final bool sms;

  const ProfilePreferences({
    this.showPhone = true,
    this.orderUpdates = true,
    this.offers = false,
    this.newStores = false,
    this.email = true,
    this.sms = false,
  });

  ProfilePreferences copyWith({
    bool? showPhone,
    bool? orderUpdates,
    bool? offers,
    bool? newStores,
    bool? email,
    bool? sms,
  }) {
    return ProfilePreferences(
      showPhone: showPhone ?? this.showPhone,
      orderUpdates: orderUpdates ?? this.orderUpdates,
      offers: offers ?? this.offers,
      newStores: newStores ?? this.newStores,
      email: email ?? this.email,
      sms: sms ?? this.sms,
    );
  }

  Map<String, dynamic> toJson() => {
        'showPhone': showPhone,
        'orderUpdates': orderUpdates,
        'offers': offers,
        'newStores': newStores,
        'email': email,
        'sms': sms,
      };

  factory ProfilePreferences.fromJson(Map<String, dynamic>? json) {
    if (json == null) return const ProfilePreferences();
    return ProfilePreferences(
      showPhone: json['showPhone'] != false,
      orderUpdates: json['orderUpdates'] != false,
      offers: json['offers'] == true,
      newStores: json['newStores'] == true,
      email: json['email'] != false,
      sms: json['sms'] == true,
    );
  }
}

class AppPreferences {
  final String language; // 'EN' or 'AM'
  final String location;
  final String landmark;
  final String zone;
  final bool onboardingComplete;

  const AppPreferences({
    this.language = 'EN',
    this.location = 'Bole, Addis Ababa',
    this.landmark = '',
    this.zone = 'Bole',
    this.onboardingComplete = false,
  });

  AppPreferences copyWith({
    String? language,
    String? location,
    String? landmark,
    String? zone,
    bool? onboardingComplete,
  }) {
    return AppPreferences(
      language: language ?? this.language,
      location: location ?? this.location,
      landmark: landmark ?? this.landmark,
      zone: zone ?? this.zone,
      onboardingComplete: onboardingComplete ?? this.onboardingComplete,
    );
  }

  Map<String, dynamic> toJson() => {
        'language': language,
        'location': location,
        'landmark': landmark,
        'zone': zone,
        'onboardingComplete': onboardingComplete,
      };

  factory AppPreferences.fromJson(Map<String, dynamic>? json) {
    if (json == null) return const AppPreferences();
    return AppPreferences(
      language: json['language'] == 'AM' ? 'AM' : 'EN',
      location: json['location'] is String ? json['location'] as String : 'Bole, Addis Ababa',
      landmark: json['landmark'] is String ? json['landmark'] as String : '',
      zone: json['zone'] is String ? json['zone'] as String : 'Bole',
      onboardingComplete: json['onboardingComplete'] == true,
    );
  }
}

class Account {
  final String id;
  final String email;
  final String password;
  final String name;
  final String phone;
  final List<String> roles;
  final bool verified;
  final String createdAt;
  final String? cover;
  final String? avatar;
  final ProfilePreferences preferences;

  const Account({
    required this.id,
    required this.email,
    required this.password,
    required this.name,
    required this.phone,
    this.roles = const ['customer'],
    required this.verified,
    required this.createdAt,
    this.cover,
    this.avatar,
    this.preferences = const ProfilePreferences(),
  });

  Account copyWith({
    String? password,
    String? name,
    String? phone,
    bool? verified,
    String? cover,
    String? avatar,
    ProfilePreferences? preferences,
  }) {
    return Account(
      id: id,
      email: email,
      password: password ?? this.password,
      name: name ?? this.name,
      phone: phone ?? this.phone,
      roles: roles,
      verified: verified ?? this.verified,
      createdAt: createdAt,
      cover: cover ?? this.cover,
      avatar: avatar ?? this.avatar,
      preferences: preferences ?? this.preferences,
    );
  }

  Map<String, dynamic> toJson({bool includePassword = true}) => {
        'id': id,
        'email': email,
        if (includePassword) 'password': password,
        'name': name,
        'phone': phone,
        'roles': roles,
        'verified': verified,
        'createdAt': createdAt,
        if (cover != null) 'cover': cover,
        if (avatar != null) 'avatar': avatar,
        'preferences': preferences.toJson(),
      };

  factory Account.fromJson(Map<String, dynamic> json) => Account(
        id: json['id'] as String,
        email: json['email'] as String,
        password: (json['password'] as String?) ?? '',
        name: (json['name'] as String?) ?? '',
        phone: (json['phone'] as String?) ?? '',
        roles: ((json['roles'] as List?) ?? ['customer']).whereType<String>().toList(),
        verified: json['verified'] == true,
        createdAt: (json['createdAt'] as String?) ?? DateTime.now().toIso8601String(),
        cover: json['cover'] as String?,
        avatar: json['avatar'] as String?,
        preferences: json['preferences'] is Map
            ? ProfilePreferences.fromJson(Map<String, dynamic>.from(json['preferences'] as Map))
            : const ProfilePreferences(),
      );
}

class ShoppingState {
  final List<CartItem> cart;
  final List<String> favorites;
  final List<String> claimedCoupons;
  final List<String> followedStores;
  final String orderedName;
  final bool hasOrder;

  const ShoppingState({
    this.cart = const [],
    this.favorites = const [],
    this.claimedCoupons = const [],
    this.followedStores = const [],
    this.orderedName = 'your order',
    this.hasOrder = false,
  });

  ShoppingState copyWith({
    List<CartItem>? cart,
    List<String>? favorites,
    List<String>? claimedCoupons,
    List<String>? followedStores,
    String? orderedName,
    bool? hasOrder,
  }) {
    return ShoppingState(
      cart: cart ?? this.cart,
      favorites: favorites ?? this.favorites,
      claimedCoupons: claimedCoupons ?? this.claimedCoupons,
      followedStores: followedStores ?? this.followedStores,
      orderedName: orderedName ?? this.orderedName,
      hasOrder: hasOrder ?? this.hasOrder,
    );
  }

  Map<String, dynamic> toJson() => {
        'cart': cart.map((e) => e.toJson()).toList(),
        'favorites': favorites,
        'claimedCoupons': claimedCoupons,
        'followedStores': followedStores,
        'orderedName': orderedName,
        'hasOrder': hasOrder,
      };

  factory ShoppingState.fromJson(Map<String, dynamic>? json) {
    if (json == null) return const ShoppingState();
    return ShoppingState(
      cart: ((json['cart'] as List?) ?? [])
          .whereType<Map>()
          .map((e) => CartItem.fromJson(Map<String, dynamic>.from(e)))
          .toList(),
      favorites: ((json['favorites'] as List?) ?? []).whereType<String>().toList(),
      claimedCoupons: ((json['claimedCoupons'] as List?) ?? []).whereType<String>().toList(),
      followedStores: ((json['followedStores'] as List?) ?? []).whereType<String>().toList(),
      orderedName: json['orderedName'] is String ? json['orderedName'] as String : 'your order',
      hasOrder: json['hasOrder'] == true,
    );
  }
}

class DeliveryLocation {
  final double lat;
  final double lng;
  final String address;

  const DeliveryLocation({required this.lat, required this.lng, required this.address});

  Map<String, dynamic> toJson() => {'lat': lat, 'lng': lng, 'address': address};

  factory DeliveryLocation.fromJson(Map<String, dynamic> json) => DeliveryLocation(
        lat: (json['lat'] as num).toDouble(),
        lng: (json['lng'] as num).toDouble(),
        address: (json['address'] as String?) ?? '',
      );
}

class OrderCheckoutInfo {
  final String name;
  final String phone;
  final DeliveryLocation? location;
  final String? provider;
  final String? receipt;
  final String paymentStatus; // PENDING | PENDING_VERIFICATION | PAID | FAILED | CANCELLED | REJECTED
  final int? rating;

  const OrderCheckoutInfo({
    required this.name,
    required this.phone,
    this.location,
    this.provider,
    this.receipt,
    required this.paymentStatus,
    this.rating,
  });

  OrderCheckoutInfo copyWith({String? paymentStatus, int? rating}) {
    return OrderCheckoutInfo(
      name: name,
      phone: phone,
      location: location,
      provider: provider,
      receipt: receipt,
      paymentStatus: paymentStatus ?? this.paymentStatus,
      rating: rating ?? this.rating,
    );
  }

  Map<String, dynamic> toJson() => {
        'name': name,
        'phone': phone,
        'location': location?.toJson(),
        'provider': provider,
        'receipt': receipt,
        'paymentStatus': paymentStatus,
        if (rating != null) 'rating': rating,
      };

  factory OrderCheckoutInfo.fromJson(Map<String, dynamic> json) => OrderCheckoutInfo(
        name: (json['name'] as String?) ?? '',
        phone: (json['phone'] as String?) ?? '',
        location: json['location'] is Map
            ? DeliveryLocation.fromJson(Map<String, dynamic>.from(json['location'] as Map))
            : null,
        provider: json['provider'] as String?,
        receipt: json['receipt'] as String?,
        paymentStatus: (json['paymentStatus'] as String?) ?? 'PENDING',
        rating: (json['rating'] as num?)?.toInt(),
      );
}

class OrderItem {
  final String productId;
  final String name;
  final ProductSize size;
  final int quantity;
  final num unitPrice;

  const OrderItem({
    required this.productId,
    required this.name,
    required this.size,
    required this.quantity,
    required this.unitPrice,
  });

  Map<String, dynamic> toJson() => {
        'productId': productId,
        'name': name,
        'size': size.code,
        'quantity': quantity,
        'unitPrice': unitPrice,
      };

  factory OrderItem.fromJson(Map<String, dynamic> json) => OrderItem(
        productId: json['productId'] as String,
        name: (json['name'] as String?) ?? '',
        size: ProductSizeX.fromCode(json['size'] as String?),
        quantity: (json['quantity'] as num?)?.toInt() ?? 1,
        unitPrice: (json['unitPrice'] as num?) ?? 0,
      );
}

class Order {
  final String id;
  final String customerId;
  final String shopId;
  final List<OrderItem> items;
  final String status; // placed | accepted | ready | picked_up | delivered | cancelled
  final String address;
  final String zone;
  final String paymentMethod;
  final num subtotal;
  final num deliveryFee;
  final int deliveryMinutes;
  final String? riderId;
  final String? requestId;
  final String? parentCode;
  final String? requestPayload;
  final String createdAt;
  final Map<String, String> statusTimes;
  final OrderCheckoutInfo? checkout;

  const Order({
    required this.id,
    required this.customerId,
    required this.shopId,
    required this.items,
    required this.status,
    required this.address,
    required this.zone,
    required this.paymentMethod,
    required this.subtotal,
    required this.deliveryFee,
    required this.deliveryMinutes,
    this.riderId,
    this.requestId,
    this.parentCode,
    this.requestPayload,
    required this.createdAt,
    this.statusTimes = const {},
    this.checkout,
  });

  num get total => subtotal + deliveryFee;

  Order copyWith({
    String? status,
    String? riderId,
    bool clearRider = false,
    Map<String, String>? statusTimes,
    OrderCheckoutInfo? checkout,
  }) {
    return Order(
      id: id,
      customerId: customerId,
      shopId: shopId,
      items: items,
      status: status ?? this.status,
      address: address,
      zone: zone,
      paymentMethod: paymentMethod,
      subtotal: subtotal,
      deliveryFee: deliveryFee,
      deliveryMinutes: deliveryMinutes,
      riderId: clearRider ? null : (riderId ?? this.riderId),
      requestId: requestId,
      parentCode: parentCode,
      requestPayload: requestPayload,
      createdAt: createdAt,
      statusTimes: statusTimes ?? this.statusTimes,
      checkout: checkout ?? this.checkout,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'customer_id': customerId,
        'shop_id': shopId,
        'items': items.map((e) => e.toJson()).toList(),
        'status': status,
        'address': address,
        'zone': zone,
        'payment_method': paymentMethod,
        'subtotal': subtotal,
        'delivery_fee': deliveryFee,
        'delivery_minutes': deliveryMinutes,
        'rider_id': riderId,
        if (requestId != null) 'request_id': requestId,
        if (parentCode != null) 'parent_code': parentCode,
        if (requestPayload != null) 'request_payload': requestPayload,
        'created_at': createdAt,
        'status_times': statusTimes,
        if (checkout != null) 'checkout': checkout!.toJson(),
      };

  factory Order.fromJson(Map<String, dynamic> json) => Order(
        id: json['id'] as String,
        customerId: json['customer_id'] as String,
        shopId: json['shop_id'] as String,
        items: ((json['items'] as List?) ?? [])
            .whereType<Map>()
            .map((e) => OrderItem.fromJson(Map<String, dynamic>.from(e)))
            .toList(),
        status: (json['status'] as String?) ?? 'placed',
        address: (json['address'] as String?) ?? '',
        zone: (json['zone'] as String?) ?? 'Bole',
        paymentMethod: (json['payment_method'] as String?) ?? 'Chapa',
        subtotal: (json['subtotal'] as num?) ?? 0,
        deliveryFee: (json['delivery_fee'] as num?) ?? 0,
        deliveryMinutes: (json['delivery_minutes'] as num?)?.toInt() ?? 20,
        riderId: json['rider_id'] as String?,
        requestId: json['request_id'] as String?,
        parentCode: json['parent_code'] as String?,
        requestPayload: json['request_payload'] as String?,
        createdAt: (json['created_at'] as String?) ?? DateTime.now().toIso8601String(),
        statusTimes: json['status_times'] is Map
            ? Map<String, String>.from(
                (json['status_times'] as Map).map((k, v) => MapEntry(k.toString(), v.toString())),
              )
            : {},
        checkout: json['checkout'] is Map
            ? OrderCheckoutInfo.fromJson(Map<String, dynamic>.from(json['checkout'] as Map))
            : null,
      );
}

class Rider {
  final String id;
  final String name;
  final String email;
  final bool active;

  const Rider({required this.id, required this.name, required this.email, required this.active});

  Map<String, dynamic> toJson() => {'id': id, 'name': name, 'email': email, 'active': active};

  factory Rider.fromJson(Map<String, dynamic> json) => Rider(
        id: json['id'] as String,
        name: json['name'] as String,
        email: (json['email'] as String?) ?? '',
        active: json['active'] == true,
      );
}

class SellerApplication {
  final String id;
  final String business;
  final String contact;
  final String phone;
  final String type;
  final String location;
  final String createdAt;

  const SellerApplication({
    required this.id,
    required this.business,
    required this.contact,
    required this.phone,
    required this.type,
    required this.location,
    required this.createdAt,
  });

  Map<String, dynamic> toJson() => {
        'id': id,
        'business': business,
        'contact': contact,
        'phone': phone,
        'type': type,
        'location': location,
        'createdAt': createdAt,
      };

  factory SellerApplication.fromJson(Map<String, dynamic> json) => SellerApplication(
        id: json['id'] as String,
        business: (json['business'] as String?) ?? '',
        contact: (json['contact'] as String?) ?? '',
        phone: (json['phone'] as String?) ?? '',
        type: (json['type'] as String?) ?? '',
        location: (json['location'] as String?) ?? '',
        createdAt: (json['createdAt'] as String?) ?? '',
      );
}

class CheckoutDraft {
  final String name;
  final String phone;
  final String address;
  final String zone;
  final DeliveryLocation? location;
  final String method; // 'Chapa' | 'Direct Bank Transfer'
  final String? provider;
  final String? receipt; // data URI
  final String promo;

  const CheckoutDraft({
    this.name = '',
    this.phone = '',
    this.address = '',
    this.zone = 'Bole',
    this.location,
    this.method = 'Chapa',
    this.provider,
    this.receipt,
    this.promo = '',
  });

  CheckoutDraft copyWith({
    String? name,
    String? phone,
    String? address,
    String? zone,
    DeliveryLocation? location,
    bool clearLocation = false,
    String? method,
    String? provider,
    bool clearProvider = false,
    String? receipt,
    bool clearReceipt = false,
    String? promo,
  }) {
    return CheckoutDraft(
      name: name ?? this.name,
      phone: phone ?? this.phone,
      address: address ?? this.address,
      zone: zone ?? this.zone,
      location: clearLocation ? null : (location ?? this.location),
      method: method ?? this.method,
      provider: clearProvider ? null : (provider ?? this.provider),
      receipt: clearReceipt ? null : (receipt ?? this.receipt),
      promo: promo ?? this.promo,
    );
  }

  Map<String, dynamic> toJson({bool includeReceipt = false}) => {
        'name': name,
        'phone': phone,
        'address': address,
        'zone': zone,
        'location': location?.toJson(),
        'method': method,
        'provider': provider,
        'receipt': includeReceipt ? receipt : null,
        'promo': promo,
      };

  factory CheckoutDraft.fromJson(Map<String, dynamic>? json, {String? receipt}) {
    if (json == null) return CheckoutDraft(receipt: receipt);
    return CheckoutDraft(
      name: (json['name'] as String?) ?? '',
      phone: (json['phone'] as String?) ?? '',
      address: (json['address'] as String?) ?? '',
      zone: (json['zone'] as String?) ?? 'Bole',
      location: json['location'] is Map
          ? DeliveryLocation.fromJson(Map<String, dynamic>.from(json['location'] as Map))
          : null,
      method: json['method'] == 'Direct Bank Transfer' ? 'Direct Bank Transfer' : 'Chapa',
      provider: json['provider'] as String?,
      receipt: receipt,
      promo: (json['promo'] as String?) ?? '',
    );
  }
}

class ProductReview {
  final String id;
  final String productId;
  final int rating;
  final String text;
  final String author;
  final String createdAt;
  final bool sample;

  const ProductReview({
    required this.id,
    required this.productId,
    required this.rating,
    required this.text,
    required this.author,
    required this.createdAt,
    this.sample = false,
  });

  Map<String, dynamic> toJson() => {
        'id': id,
        'productId': productId,
        'rating': rating,
        'text': text,
        'author': author,
        'createdAt': createdAt,
      };

  factory ProductReview.fromJson(Map<String, dynamic> json) => ProductReview(
        id: json['id'] as String,
        productId: json['productId'] as String,
        rating: (json['rating'] as num).toInt(),
        text: json['text'] as String,
        author: json['author'] as String,
        createdAt: json['createdAt'] as String,
      );
}

class AppData {
  final int version;
  List<Account> accounts;
  List<Vendor> vendors;
  List<Product> products;
  List<Order> orders;
  List<Rider> riders;
  Map<String, ShoppingState> shoppingByUser;
  List<SellerApplication> sellerApplications;

  AppData({
    this.version = 2,
    required this.accounts,
    required this.vendors,
    required this.products,
    required this.orders,
    required this.riders,
    required this.shoppingByUser,
    required this.sellerApplications,
  });

  Map<String, dynamic> toJson() => {
        'version': version,
        'accounts': accounts.map((e) => e.toJson()).toList(),
        'vendors': vendors.map((e) => e.toJson()).toList(),
        'products': products.map((e) => e.toJson()).toList(),
        'orders': orders.map((e) => e.toJson()).toList(),
        'riders': riders.map((e) => e.toJson()).toList(),
        'shoppingByUser': shoppingByUser.map((k, v) => MapEntry(k, v.toJson())),
        'sellerApplications': sellerApplications.map((e) => e.toJson()).toList(),
      };

  factory AppData.fromJson(Map<String, dynamic> json) => AppData(
        version: (json['version'] as num?)?.toInt() ?? 2,
        accounts: ((json['accounts'] as List?) ?? [])
            .whereType<Map>()
            .map((e) => Account.fromJson(Map<String, dynamic>.from(e)))
            .toList(),
        vendors: ((json['vendors'] as List?) ?? [])
            .whereType<Map>()
            .map((e) => Vendor.fromJson(Map<String, dynamic>.from(e)))
            .toList(),
        products: ((json['products'] as List?) ?? [])
            .whereType<Map>()
            .map((e) => Product.fromJson(Map<String, dynamic>.from(e)))
            .toList(),
        orders: ((json['orders'] as List?) ?? [])
            .whereType<Map>()
            .map((e) => Order.fromJson(Map<String, dynamic>.from(e)))
            .toList(),
        riders: ((json['riders'] as List?) ?? [])
            .whereType<Map>()
            .map((e) => Rider.fromJson(Map<String, dynamic>.from(e)))
            .toList(),
        shoppingByUser: json['shoppingByUser'] is Map
            ? (json['shoppingByUser'] as Map).map(
                (k, v) => MapEntry(
                  k.toString(),
                  ShoppingState.fromJson(v is Map ? Map<String, dynamic>.from(v) : null),
                ),
              )
            : {},
        sellerApplications: ((json['sellerApplications'] as List?) ?? [])
            .whereType<Map>()
            .map((e) => SellerApplication.fromJson(Map<String, dynamic>.from(e)))
            .toList(),
      );
}

String encodeBase64(List<int> bytes) => base64Encode(bytes);
