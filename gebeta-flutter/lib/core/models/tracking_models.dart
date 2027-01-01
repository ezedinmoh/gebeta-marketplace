/// Strongly typed Dart models matching `CheckoutTrackingSnapshotDTO` from
/// `gebeta-nextjs/src/server/delivery/tracking-domain.ts`.
class TrackedLatLng {
  final double lat;
  final double lng;

  const TrackedLatLng({required this.lat, required this.lng});

  static TrackedLatLng? fromJson(Object? raw) {
    if (raw is! Map) return null;
    final lat = raw['lat'];
    final lng = raw['lng'];
    if (lat is num && lng is num && lat.isFinite && lng.isFinite) {
      return TrackedLatLng(lat: lat.toDouble(), lng: lng.toDouble());
    }
    return null;
  }
}

class TrackedLocation {
  final double lat;
  final double lng;
  final double? accuracy;
  final double? heading;
  final double? speed;
  final String? recordedAt;
  final String receivedAt;
  final String freshness; // FRESH | DELAYED | STALE | UNAVAILABLE
  final bool isFresh;
  final int? ageSeconds;

  const TrackedLocation({
    required this.lat,
    required this.lng,
    this.accuracy,
    this.heading,
    this.speed,
    this.recordedAt,
    required this.receivedAt,
    required this.freshness,
    required this.isFresh,
    this.ageSeconds,
  });

  static TrackedLocation? fromJson(Object? raw) {
    if (raw is! Map) return null;
    final lat = raw['lat'];
    final lng = raw['lng'];
    if (lat is! num || lng is! num || !lat.isFinite || !lng.isFinite) return null;
    return TrackedLocation(
      lat: lat.toDouble(),
      lng: lng.toDouble(),
      accuracy: (raw['accuracy'] as num?)?.toDouble(),
      heading: (raw['heading'] as num?)?.toDouble(),
      speed: (raw['speed'] as num?)?.toDouble(),
      recordedAt: raw['recordedAt'] as String?,
      receivedAt: (raw['receivedAt'] as String?) ?? '',
      freshness: (raw['freshness'] as String?) ?? 'UNAVAILABLE',
      isFresh: raw['isFresh'] == true,
      ageSeconds: (raw['ageSeconds'] as num?)?.toInt(),
    );
  }

  String get freshnessLabel {
    if (freshness == 'UNAVAILABLE' || ageSeconds == null) {
      return 'Location unavailable';
    }
    if (freshness == 'FRESH') {
      return ageSeconds! <= 10 ? 'Live · Updated just now' : 'Live · Updated ${ageSeconds}s ago';
    }
    if (ageSeconds! < 60) {
      return 'Delayed · Updated ${ageSeconds}s ago';
    }
    final mins = ageSeconds! ~/ 60;
    if (freshness == 'DELAYED') {
      return 'Delayed · Updated $mins min ago';
    }
    return 'Stale · Last updated $mins min ago';
  }
}

class TrackedDeliveryAssignment {
  final String id;
  final String orderId;
  final String status;
  final String riderId;
  final String riderName;
  final String? riderPhone;
  final String? failureReason;
  final TrackedLocation? latestLocation;

  const TrackedDeliveryAssignment({
    required this.id,
    required this.orderId,
    required this.status,
    required this.riderId,
    required this.riderName,
    this.riderPhone,
    this.failureReason,
    this.latestLocation,
  });

  static TrackedDeliveryAssignment? fromJson(Object? raw) {
    if (raw is! Map) return null;
    final rider = raw['rider'];
    return TrackedDeliveryAssignment(
      id: (raw['id'] as String?) ?? '',
      orderId: (raw['orderId'] as String?) ?? '',
      status: (raw['status'] as String?) ?? 'assigned',
      riderId: rider is Map ? ((rider['id'] as String?) ?? '') : '',
      riderName: rider is Map ? ((rider['name'] as String?) ?? 'Delivery partner') : 'Delivery partner',
      riderPhone: rider is Map ? (rider['phone'] as String?) : null,
      failureReason: raw['failureReason'] as String?,
      latestLocation: TrackedLocation.fromJson(raw['latestLocation']),
    );
  }
}

class TrackedItemSummary {
  final String id;
  final String name;
  final String? size;
  final int quantity;
  final int finalPrice;
  final String fulfillmentStatus;

  const TrackedItemSummary({
    required this.id,
    required this.name,
    this.size,
    required this.quantity,
    required this.finalPrice,
    required this.fulfillmentStatus,
  });

  factory TrackedItemSummary.fromJson(Map<String, dynamic> json) => TrackedItemSummary(
        id: (json['id'] as String?) ?? '',
        name: (json['name'] as String?) ?? '',
        size: json['size'] as String?,
        quantity: (json['quantity'] as num?)?.toInt() ?? 1,
        finalPrice: (json['finalPrice'] as num?)?.toInt() ?? 0,
        fulfillmentStatus: (json['fulfillmentStatus'] as String?) ?? 'pending',
      );
}

class TrackedSellerOrder {
  final String id;
  final String businessId;
  final String businessName;
  final TrackedLatLng? pickupLocation;
  final String status;
  final int total;
  final String? cancelReason;
  final List<TrackedItemSummary> items;
  final TrackedDeliveryAssignment? deliveryAssignment;

  const TrackedSellerOrder({
    required this.id,
    required this.businessId,
    required this.businessName,
    this.pickupLocation,
    required this.status,
    required this.total,
    this.cancelReason,
    required this.items,
    this.deliveryAssignment,
  });

  factory TrackedSellerOrder.fromJson(Map<String, dynamic> json) {
    final rawItems = (json['items'] as List<dynamic>?) ?? const [];
    return TrackedSellerOrder(
      id: (json['id'] as String?) ?? '',
      businessId: (json['businessId'] as String?) ?? '',
      businessName: (json['businessName'] as String?) ?? 'Store',
      pickupLocation: TrackedLatLng.fromJson(json['pickupLocation']),
      status: (json['status'] as String?) ?? 'placed',
      total: (json['total'] as num?)?.toInt() ?? 0,
      cancelReason: json['cancelReason'] as String?,
      items: rawItems
          .whereType<Map<String, dynamic>>()
          .map(TrackedItemSummary.fromJson)
          .toList(),
      deliveryAssignment: TrackedDeliveryAssignment.fromJson(json['deliveryAssignment']),
    );
  }
}

class TrackedStatusEvent {
  final String id;
  final String businessName;
  final String status;
  final String? note;
  final String createdAt;

  const TrackedStatusEvent({
    required this.id,
    required this.businessName,
    required this.status,
    this.note,
    required this.createdAt,
  });

  factory TrackedStatusEvent.fromJson(Map<String, dynamic> json) => TrackedStatusEvent(
        id: (json['id'] as String?) ?? '',
        businessName: (json['businessName'] as String?) ?? '',
        status: (json['status'] as String?) ?? '',
        note: json['note'] as String?,
        createdAt: (json['createdAt'] as String?) ?? '',
      );
}

class CheckoutTrackingSnapshot {
  final String checkoutId;
  final String parentCode;
  final String orderNumber;
  final String status;
  final String aggregateStatus;
  final String statusLabel;
  final String statusSummary;
  final bool hasIssue;
  final String paymentStatus;
  final String paymentMethod;
  final String destinationAddress;
  final String destinationZone;
  final TrackedLatLng? destinationLocation;
  final int total;
  final int estimatedDeliveryMinutes;
  final List<TrackedSellerOrder> sellerOrders;
  final List<TrackedStatusEvent> events;

  const CheckoutTrackingSnapshot({
    required this.checkoutId,
    required this.parentCode,
    required this.orderNumber,
    required this.status,
    required this.aggregateStatus,
    required this.statusLabel,
    required this.statusSummary,
    required this.hasIssue,
    required this.paymentStatus,
    required this.paymentMethod,
    required this.destinationAddress,
    required this.destinationZone,
    this.destinationLocation,
    required this.total,
    required this.estimatedDeliveryMinutes,
    required this.sellerOrders,
    required this.events,
  });

  factory CheckoutTrackingSnapshot.fromJson(Map<String, dynamic> json) {
    final payment = (json['payment'] as Map<String, dynamic>?) ?? const {};
    final dest = (json['destination'] as Map<String, dynamic>?) ?? const {};
    final totals = (json['totals'] as Map<String, dynamic>?) ?? const {};
    final rawOrders = (json['sellerOrders'] as List<dynamic>?) ?? const [];
    final rawEvents = (json['events'] as List<dynamic>?) ?? const [];
    return CheckoutTrackingSnapshot(
      checkoutId: (json['checkoutId'] as String?) ?? '',
      parentCode: (json['parentCode'] as String?) ?? '',
      orderNumber: (json['orderNumber'] as String?) ?? '',
      status: (json['status'] as String?) ?? 'placed',
      aggregateStatus: (json['aggregateStatus'] as String?) ?? 'PLACED',
      statusLabel: (json['statusLabel'] as String?) ?? 'Order placed',
      statusSummary: (json['statusSummary'] as String?) ?? '',
      hasIssue: json['hasIssue'] == true,
      paymentStatus: (payment['status'] as String?) ?? 'PENDING',
      paymentMethod: (payment['method'] as String?) ?? '',
      destinationAddress: (dest['address'] as String?) ?? '',
      destinationZone: (dest['zone'] as String?) ?? '',
      destinationLocation: TrackedLatLng.fromJson(dest['location']),
      total: (totals['total'] as num?)?.toInt() ?? 0,
      estimatedDeliveryMinutes: (json['estimatedDeliveryMinutes'] as num?)?.toInt() ?? 0,
      sellerOrders: rawOrders
          .whereType<Map<String, dynamic>>()
          .map(TrackedSellerOrder.fromJson)
          .toList(),
      events: rawEvents
          .whereType<Map<String, dynamic>>()
          .map(TrackedStatusEvent.fromJson)
          .toList(),
    );
  }
}

class PublicTrackResult {
  final String number;
  final String status;
  final String aggregateStatus;
  final String statusLabel;
  final String statusSummary;
  final String zone;
  final int sellerCount;
  final int itemCount;
  final int deliveryMinutes;
  final String? ownCheckoutId;
  final String createdAt;
  final List<({String businessName, String status, String? deliveryStatus})> sellers;

  const PublicTrackResult({
    required this.number,
    required this.status,
    required this.aggregateStatus,
    required this.statusLabel,
    required this.statusSummary,
    required this.zone,
    required this.sellerCount,
    required this.itemCount,
    required this.deliveryMinutes,
    this.ownCheckoutId,
    required this.createdAt,
    required this.sellers,
  });

  factory PublicTrackResult.fromJson(Map<String, dynamic> json) {
    final rawSellers = (json['sellers'] as List<dynamic>?) ?? const [];
    return PublicTrackResult(
      number: (json['number'] as String?) ?? '',
      status: (json['status'] as String?) ?? 'placed',
      aggregateStatus: (json['aggregateStatus'] as String?) ?? 'PLACED',
      statusLabel: (json['statusLabel'] as String?) ?? (json['status'] as String?) ?? 'Placed',
      statusSummary: (json['statusSummary'] as String?) ?? '',
      zone: (json['zone'] as String?) ?? '',
      sellerCount: (json['sellerCount'] as num?)?.toInt() ?? 1,
      itemCount: (json['itemCount'] as num?)?.toInt() ?? 0,
      deliveryMinutes: (json['delivery_minutes'] as num?)?.toInt() ?? 25,
      ownCheckoutId: json['ownCheckoutId'] as String?,
      createdAt: (json['created_at'] as String?) ?? '',
      sellers: rawSellers.whereType<Map<String, dynamic>>().map((s) {
        return (
          businessName: (s['businessName'] as String?) ?? 'Store',
          status: (s['status'] as String?) ?? 'placed',
          deliveryStatus: s['deliveryStatus'] as String?,
        );
      }).toList(),
    );
  }
}
