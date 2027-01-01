import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:provider/provider.dart';
import 'package:share_plus/share_plus.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/config/app_config.dart';
import '../../core/data/catalog_data.dart';
import '../../core/models/models.dart';
import '../../core/models/tracking_models.dart';
import '../../core/services/gebeta_repository.dart';
import '../../core/state/gebeta_state.dart';
import '../../core/theme/gebeta_theme.dart';
import '../../core/theme/gebeta_tokens.dart';
import '../../core/utils/commerce.dart';
import '../../core/widgets/gebeta_image.dart';
import '../../core/widgets/gebeta_tab_bar.dart';
import '../../core/widgets/gebeta_widgets.dart';
import '../../core/widgets/journey_frame.dart';
import '../../core/widgets/order_widgets.dart';
import '../../core/widgets/osm_tracking_map.dart';
import '../checkout/checkout_screen.dart';

const _filterLabels = {
  'all': 'All',
  'delivered': 'Delivered',
  'preparing': 'Preparing',
  'on-the-way': 'On the Way',
};

class OrdersScreen extends StatefulWidget {
  const OrdersScreen({super.key});

  @override
  State<OrdersScreen> createState() => _OrdersScreenState();
}

class _OrdersScreenState extends State<OrdersScreen> {
  String _filter = 'all';

  @override
  Widget build(BuildContext context) {
    final ordersState = context.watch<GebetaOrdersState>();
    final catalog = context.watch<GebetaCatalogState>();
    final all = ordersState.orders;
    final filtered = all
        .where((o) => matchesHistoryFilter(o.status, o.riderId, _filter))
        .toList();
    final tabSpace = gebetaTabBarSpace(context);

    return Scaffold(
      backgroundColor: GebetaColors.ivory,
      body: Stack(
        children: [
          Column(
            children: [
              JourneyHeader(
                title: 'Order History',
                backLabel: 'Back to marketplace',
                onBack: () => context.go('/'),
                action: GebetaIconCircleButton(
                  icon: LucideIcons.packageSearch,
                  label: 'Track any order',
                  onPressed: () => context.push('/track'),
                ),
              ),
              Expanded(
                child: SingleChildScrollView(
                  padding: EdgeInsets.fromLTRB(
                    GebetaSpace.journeyMargin,
                    6,
                    GebetaSpace.journeyMargin,
                    tabSpace,
                  ),
                  child: Center(
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 520),
                      child: Column(
                        children: [
                          Container(
                            padding: const EdgeInsets.all(4),
                            decoration: BoxDecoration(
                              color: GebetaColors.paper,
                              borderRadius: BorderRadius.circular(999),
                              border: Border.all(color: GebetaColors.line),
                            ),
                            child: Row(
                              children: historyFilters.map((item) {
                                final active = item == _filter;
                                return Expanded(
                                  child: InkWell(
                                    borderRadius: BorderRadius.circular(999),
                                    onTap: () => setState(() => _filter = item),
                                    child: Container(
                                      constraints: const BoxConstraints(minHeight: 42),
                                      decoration: BoxDecoration(
                                        color: active ? GebetaColors.plum : Colors.transparent,
                                        borderRadius: BorderRadius.circular(999),
                                      ),
                                      alignment: Alignment.center,
                                      child: Text(
                                        _filterLabels[item] ?? item,
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                        style: GebetaText.body(
                                          size: 10.8,
                                          weight: FontWeight.w700,
                                          color: active ? GebetaColors.ivory : GebetaColors.mutedInk,
                                        ),
                                      ),
                                    ),
                                  ),
                                );
                              }).toList(),
                            ),
                          ),
                          const SizedBox(height: 12),
                          if (all.isEmpty)
                            GebetaEmptyCard(
                              title: 'Your next favourite awaits.',
                              body: 'No orders yet. Explore something delicious.',
                              action: GebetaPrimaryButton(
                                label: 'Explore the menu',
                                onPressed: () => context.go('/menu'),
                              ),
                            )
                          else if (filtered.isEmpty)
                            GebetaEmptyCard(
                              title: 'No ${(_filterLabels[_filter] ?? _filter).toLowerCase()} orders',
                              body: 'Orders in this state will show up here.',
                              action: GebetaOutlineButton(
                                label: 'Show all orders',
                                onPressed: () => setState(() => _filter = 'all'),
                              ),
                            )
                          else
                            for (final order in filtered) ...[
                              ProfileOrderCard(
                                order: order,
                                image: order.items.isNotEmpty
                                    ? catalog.getProduct(order.items.first.productId)?.image
                                    : null,
                                onTap: () => context.push('/orders/${order.id}'),
                              ),
                              const SizedBox(height: 12),
                            ],
                        ],
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ),
          const GebetaFloatingTabBar(activeTab: 'orders'),
        ],
      ),
    );
  }
}

class OrderDetailsScreen extends StatefulWidget {
  const OrderDetailsScreen({super.key, required this.orderId});
  final String orderId;

  @override
  State<OrderDetailsScreen> createState() => _OrderDetailsScreenState();
}

class _OrderDetailsScreenState extends State<OrderDetailsScreen> {
  bool _showRating = false;
  bool _receiptOpen = false;
  bool _loadingRemote = false;
  String _error = '';

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _ensureLoaded());
  }

  Future<void> _ensureLoaded() async {
    if (!mounted) return;
    setState(() => _loadingRemote = true);
    try {
      final res = await GebetaRepository.instance.api.getOrder(widget.orderId);
      GebetaRepository.instance.cacheApiCheckout(res);
      if (mounted) context.read<GebetaOrdersState>().refresh();
    } catch (_) {
      // Fall back to cached order if offline.
    } finally {
      if (mounted) setState(() => _loadingRemote = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final ordersState = context.watch<GebetaOrdersState>();
    final catalog = context.watch<GebetaCatalogState>();
    final shopping = context.read<GebetaShoppingState>();
    final order = ordersState.getOrder(widget.orderId);

    if (order == null && _loadingRemote) {
      return JourneyFrame(
        title: 'Order Details',
        backLabel: 'Back to order history',
        onBack: () => context.canPop() ? context.pop() : context.go('/orders'),
        activeTab: 'orders',
        children: const [
          Padding(
            padding: EdgeInsets.symmetric(vertical: 64),
            child: Center(child: CircularProgressIndicator()),
          ),
        ],
      );
    }

    if (order == null) {
      return JourneyFrame(
        title: 'Order Details',
        backLabel: 'Back to order history',
        onBack: () => context.canPop() ? context.pop() : context.go('/orders'),
        activeTab: 'orders',
        children: [
          GebetaEmptyCard(
            title: 'Order not available',
            body: 'We couldn’t find this order in your order history.',
            action: GebetaPrimaryButton(
              label: 'View your orders',
              onPressed: () => context.go('/orders'),
            ),
          ),
        ],
      );
    }

    final stage = trackingStage(status: order.status, riderId: order.riderId);
    final badge = statusBadge(status: order.status, riderId: order.riderId);
    final tone = orderToneStyle(badge.tone);
    final storeName = catalog.getVendor(order.shopId)?.name ?? 'Local store';
    final provider = transferProviders.cast<TransferProvider?>().firstWhere(
          (p) => p!.id == order.checkout?.provider,
          orElse: () => null,
        );
    final savedRating = order.checkout?.rating ?? 0;

    final headline = stage == 4
        ? ('Order Delivered!', 'Thanks for choosing Gebeta')
        : stage == -1
            ? ('Order Cancelled', 'This order was cancelled by the store.')
            : stage == 3
                ? ('On the Way', 'Your delivery partner is heading to you.')
                : stage == 2
                    ? ('Partner Assigned', 'A delivery partner will collect your order.')
                    : stage == 1
                        ? ('Preparing Your Order', '$storeName is getting it ready.')
                        : ('Order Placed', 'Waiting for $storeName to confirm.');

    return JourneyFrame(
      title: 'Order Details',
      backLabel: 'Back to order history',
      onBack: () => context.canPop() ? context.pop() : context.go('/orders'),
      activeTab: 'orders',
      action: GebetaIconCircleButton(
        icon: LucideIcons.share2,
        label: 'Share order',
        onPressed: () {
          final numStr = displayOrderNumber(order);
          SharePlus.instance.share(
            ShareParams(
              text: 'Gebeta order $numStr. Track it in the Gebeta app under “Track order” with ID $numStr.',
            ),
          );
        },
      ),
      children: [
        Column(
          children: [
            Container(
              width: 76,
              height: 76,
              decoration: BoxDecoration(color: tone.bg, shape: BoxShape.circle),
              child: Icon(tone.icon, size: 36, color: tone.fg),
            ),
            const SizedBox(height: 10),
            Text(
              headline.$1,
              textAlign: TextAlign.center,
              style: GebetaText.display(size: 24, letterSpacing: -0.8),
            ),
            const SizedBox(height: 4),
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Flexible(
                  child: Text(
                    headline.$2,
                    textAlign: TextAlign.center,
                    style: GebetaText.body(size: 13.5, color: GebetaColors.mutedInk),
                  ),
                ),
                if (stage == 4) ...[
                  const SizedBox(width: 6),
                  const Icon(LucideIcons.heart, size: 15, color: GebetaColors.orange),
                ],
              ],
            ),
          ],
        ),
        GebetaJourneyCard(
          children: [
            SelectableText(
              'Order ${displayOrderNumber(order)}',
              style: GebetaText.body(size: 16, weight: FontWeight.w700),
            ),
            Text(
              formatOrderDate(order.createdAt),
              style: GebetaText.body(size: 12.5, color: GebetaColors.mutedInk),
            ),
          ],
        ),
        GebetaJourneyCard(
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Icon(LucideIcons.mapPin, size: 22, color: GebetaColors.plum),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        stage == 4 ? 'Delivered to' : 'Delivering to',
                        style: GebetaText.body(size: 14, weight: FontWeight.w700),
                      ),
                      const SizedBox(height: 2),
                      Text(order.address, style: GebetaText.body(size: 13)),
                      if (order.checkout != null) ...[
                        const SizedBox(height: 2),
                        Text(
                          '${order.checkout!.name} · ${order.checkout!.phone}',
                          style: GebetaText.body(size: 12, color: GebetaColors.mutedInk),
                        ),
                      ],
                    ],
                  ),
                ),
                TextButton(
                  onPressed: () => context.push('/orders/${order.id}/live'),
                  child: Text(
                    stage >= 0 && stage < 4 ? 'Track Live' : 'View Tracking',
                    style: GebetaText.body(size: 12.5, weight: FontWeight.w700, color: GebetaColors.plum),
                  ),
                ),
              ],
            ),
          ],
        ),
        Text('Your Order', style: GebetaText.body(size: 16, weight: FontWeight.w700)),
        GebetaJourneyCard(
          children: [
            Row(
              children: [
                const Icon(LucideIcons.store, size: 14, color: GebetaColors.mutedInk),
                const SizedBox(width: 6),
                Text(storeName, style: GebetaText.body(size: 12, weight: FontWeight.w700, color: GebetaColors.mutedInk)),
              ],
            ),
            for (final item in order.items)
              Row(
                children: [
                  Container(
                    width: 52,
                    height: 52,
                    decoration: BoxDecoration(
                      color: GebetaColors.search,
                      borderRadius: BorderRadius.circular(12),
                    ),
                    padding: const EdgeInsets.all(4),
                    child: GebetaImage(src: catalog.getProduct(item.productId)?.image),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(item.name, style: GebetaText.body(size: 13.5, weight: FontWeight.w600)),
                  ),
                  Text('x${item.quantity}', style: GebetaText.body(size: 12.5, color: GebetaColors.mutedInk)),
                  const SizedBox(width: 10),
                  Text(formatPrice(item.quantity * item.unitPrice), style: GebetaText.body(size: 13.5, weight: FontWeight.w700)),
                ],
              ),
            const Divider(color: GebetaColors.line, height: 6),
            GebetaSummaryLine(label: 'Subtotal', value: formatPrice(order.subtotal)),
            GebetaSummaryLine(label: 'Delivery Fee', value: formatPrice(order.deliveryFee)),
            GebetaSummaryLine(label: 'Total', value: formatPrice(order.total), strong: true),
          ],
        ),
        GebetaJourneyCard(
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Icon(LucideIcons.shieldCheck, size: 18, color: GebetaColors.greenDark),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        '${order.paymentMethod}${provider != null ? ' · ${provider.name}' : ''}',
                        style: GebetaText.body(size: 13.5, weight: FontWeight.w700),
                      ),
                      Text(
                        order.checkout != null
                            ? (paymentStatusLabels[order.checkout!.paymentStatus] ?? order.checkout!.paymentStatus)
                            : 'Payment status unavailable',
                        style: GebetaText.body(size: 12.5, color: GebetaColors.mutedInk),
                      ),
                    ],
                  ),
                ),
              ],
            ),
            if (order.checkout?.receipt != null) ...[
              TextButton.icon(
                onPressed: () => setState(() => _receiptOpen = !_receiptOpen),
                icon: Icon(
                  _receiptOpen ? LucideIcons.chevronUp : LucideIcons.chevronDown,
                  size: 16,
                  color: GebetaColors.plum,
                ),
                label: Text(_receiptOpen ? 'Hide receipt' : 'View receipt'),
              ),
              if (_receiptOpen) ReceiptPreview(receipt: order.checkout!.receipt!),
            ],
          ],
        ),
        if (_error.isNotEmpty) GebetaErrorNote(_error),
        if (stage >= 0 && stage < 4)
          GebetaPrimaryButton(
            label: 'Track Live Order',
            arrow: false,
            icon: const Icon(LucideIcons.bike, size: 19, color: GebetaColors.white),
            onPressed: () => context.push('/orders/${order.id}/live'),
          ),
        if (stage == 4 && order.checkout != null) ...[
          GebetaOutlineButton(
            label: 'Rate Your Order',
            icon: const Icon(LucideIcons.star, size: 19, color: GebetaColors.plum),
            onPressed: () => setState(() => _showRating = true),
          ),
          if (_showRating || savedRating > 0)
            GebetaJourneyCard(
              children: [
                Center(
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: List.generate(5, (i) {
                      final star = i + 1;
                      return IconButton(
                        onPressed: () {
                          try {
                            ordersState.rateOrder(order.id, star);
                            HapticFeedback.mediumImpact();
                            setState(() => _error = '');
                          } catch (e) {
                            setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
                          }
                        },
                        icon: Icon(
                          LucideIcons.star,
                          size: 29,
                          color: savedRating >= star ? GebetaColors.orange : GebetaColors.placeholder,
                        ),
                      );
                    }),
                  ),
                ),
                Center(
                  child: Text(
                    savedRating > 0
                        ? 'Your $savedRating-star rating is saved.'
                        : 'Tap a star to rate this order.',
                    style: GebetaText.body(
                      size: 12.5,
                      weight: savedRating > 0 ? FontWeight.w700 : FontWeight.w400,
                      color: savedRating > 0 ? GebetaColors.greenDark : GebetaColors.mutedInk,
                    ),
                  ),
                ),
              ],
            ),
        ],
        if (stage == 4 || stage == -1)
          GebetaPrimaryButton(
            label: 'Order Again',
            arrow: false,
            icon: const Icon(LucideIcons.rotateCw, size: 18, color: GebetaColors.white),
            onPressed: () {
              final nextCart = reorderItems(order, catalog.products, shopping.cart);
              shopping.replaceCart(nextCart);
              HapticFeedback.selectionClick();
              context.go('/cart');
            },
          ),
      ],
    );
  }
}

class LiveTrackingScreen extends StatefulWidget {
  const LiveTrackingScreen({super.key, required this.orderId});
  final String orderId;

  @override
  State<LiveTrackingScreen> createState() => _LiveTrackingScreenState();
}

class _LiveTrackingScreenState extends State<LiveTrackingScreen> with WidgetsBindingObserver {
  bool _support = false;
  DateTime _now = DateTime.now();
  Timer? _clock;
  Timer? _pollTimer;
  CheckoutTrackingSnapshot? _snapshot;
  bool _loadingSnapshot = false;
  String? _snapshotError;
  bool _appResumed = true;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _clock = Timer.periodic(const Duration(seconds: 5), (_) {
      if (mounted && _appResumed) setState(() => _now = DateTime.now());
    });
    unawaited(_fetchSnapshot());
    _pollTimer = Timer.periodic(const Duration(seconds: 15), (_) {
      if (!mounted || !_appResumed) return;
      final status = _snapshot?.status;
      if (status == 'delivered' || status == 'cancelled') return;
      unawaited(_fetchSnapshot());
    });
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    _appResumed = state == AppLifecycleState.resumed;
    if (_appResumed && mounted) {
      unawaited(_fetchSnapshot());
    }
  }

  Future<void> _fetchSnapshot({bool manual = false}) async {
    if (_loadingSnapshot) return;
    setState(() {
      _loadingSnapshot = true;
      _snapshotError = null;
    });
    try {
      final res = await GebetaRepository.instance.getOrderTrackingFromApi(widget.orderId);
      final raw = res['tracking'];
      if (mounted && raw is Map<String, dynamic>) {
        setState(() {
          _snapshot = CheckoutTrackingSnapshot.fromJson(raw);
        });
        if (manual) {
          ScaffoldMessenger.of(context)
            ..hideCurrentSnackBar()
            ..showSnackBar(
              const SnackBar(
                content: Text('Tracking updated'),
                duration: Duration(seconds: 2),
              ),
            );
        }
      }
    } catch (e) {
      final message = e.toString().replaceFirst('Exception: ', '');
      if (mounted && _snapshot == null) {
        setState(() => _snapshotError = message);
      } else if (mounted && manual) {
        ScaffoldMessenger.of(context)
          ..hideCurrentSnackBar()
          ..showSnackBar(
            SnackBar(
              content: Text('Could not refresh tracking: $message'),
              duration: const Duration(seconds: 3),
            ),
          );
      }
    } finally {
      if (mounted) setState(() => _loadingSnapshot = false);
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _clock?.cancel();
    _pollTimer?.cancel();
    super.dispose();
  }

  void _openLiveMapModal(
    BuildContext context, {
    required CheckoutTrackingSnapshot snapshot,
    required List<({String label, TrackedLatLng location})> pickups,
    required TrackedLocation? riderLocation,
    required String? riderName,
    required String? riderPhone,
  }) {
    final mapDest = snapshot.destinationLocation ?? const TrackedLatLng(lat: 9.0108, lng: 38.78);
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: GebetaColors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (sheetCtx) {
        final height = MediaQuery.of(sheetCtx).size.height * 0.85;
        return SizedBox(
          height: height,
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 14, 10, 10),
                child: Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Live delivery map',
                            style: GebetaText.body(size: 17, weight: FontWeight.w800, color: GebetaColors.plum),
                          ),
                          Text(
                            '${riderName ?? 'Delivery partner'} · ${snapshot.orderNumber}',
                            style: GebetaText.body(size: 12, color: GebetaColors.mutedInk),
                          ),
                        ],
                      ),
                    ),
                    IconButton(
                      onPressed: () => Navigator.of(sheetCtx).pop(),
                      icon: const Icon(LucideIcons.x, color: GebetaColors.plum),
                      tooltip: 'Close live map',
                    ),
                  ],
                ),
              ),
              if (riderLocation == null)
                Container(
                  width: double.infinity,
                  margin: const EdgeInsets.fromLTRB(16, 0, 16, 10),
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                  decoration: BoxDecoration(
                    color: const Color(0xFFFFFBEB),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: const Color(0xFFFCD34D)),
                  ),
                  child: Text(
                    'Waiting for live GPS signal from ${riderName ?? 'your rider'}. Map updates automatically when shared.',
                    style: GebetaText.body(size: 11.5, color: const Color(0xFF92400E)),
                  ),
                ),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 12),
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(18),
                    child: OsmTrackingMap(
                      destination: mapDest,
                      pickups: pickups,
                      riderLocation: riderLocation,
                      riderName: riderName,
                      height: height * 0.6,
                    ),
                  ),
                ),
              ),
              Container(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 18),
                decoration: const BoxDecoration(
                  border: Border(top: BorderSide(color: GebetaColors.line)),
                ),
                child: Row(
                  children: [
                    Container(
                      width: 42,
                      height: 42,
                      decoration: const BoxDecoration(
                        color: GebetaColors.plumSoft,
                        shape: BoxShape.circle,
                      ),
                      child: const Icon(LucideIcons.bike, size: 20, color: GebetaColors.plum),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            riderName ?? 'Delivery partner',
                            style: GebetaText.body(size: 14, weight: FontWeight.w700),
                          ),
                          Text(
                            riderLocation?.freshnessLabel ??
                                (riderPhone?.isNotEmpty == true ? riderPhone! : 'Your delivery partner'),
                            style: GebetaText.body(size: 11.5, color: GebetaColors.mutedInk),
                          ),
                        ],
                      ),
                    ),
                    if (riderPhone != null && riderPhone.isNotEmpty) ...[
                      GebetaIconCircleButton(
                        icon: LucideIcons.phone,
                        label: 'Call delivery partner',
                        onPressed: () => unawaited(launchUrl(Uri(scheme: 'tel', path: riderPhone))),
                      ),
                      const SizedBox(width: 6),
                      GebetaIconCircleButton(
                        icon: LucideIcons.messageSquare,
                        label: 'Message delivery partner',
                        onPressed: () => unawaited(launchUrl(Uri(scheme: 'sms', path: riderPhone))),
                      ),
                    ],
                  ],
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  Widget _buildServerSnapshotView(BuildContext context, CheckoutTrackingSnapshot snapshot) {
    TrackedLocation? primaryRiderLoc;
    String? primaryRiderName;
    String? primaryRiderPhone;
    TrackedDeliveryAssignment? primaryAssignment;
    final pickups = <({String label, TrackedLatLng location})>[];
    for (final so in snapshot.sellerOrders) {
      if (so.pickupLocation != null) {
        pickups.add((label: so.businessName, location: so.pickupLocation!));
      }
      if (primaryAssignment == null && so.deliveryAssignment != null) {
        primaryAssignment = so.deliveryAssignment;
        primaryRiderName = so.deliveryAssignment!.riderName;
        primaryRiderPhone = so.deliveryAssignment!.riderPhone;
      }
      if (primaryRiderLoc == null && so.deliveryAssignment?.latestLocation != null) {
        primaryRiderLoc = so.deliveryAssignment!.latestLocation;
        primaryRiderName = so.deliveryAssignment!.riderName;
        primaryRiderPhone = so.deliveryAssignment!.riderPhone;
      }
    }
    final hasMapData =
        snapshot.destinationLocation != null || pickups.isNotEmpty || primaryRiderLoc != null;
    final isTerminal = snapshot.status == 'delivered' || snapshot.status == 'cancelled';
    final hasAnyPreparingSeller = snapshot.sellerOrders.any(
      (so) => so.status == 'accepted' || so.status == 'ready',
    );
    final timelineStatus = (snapshot.status == 'placed' && hasAnyPreparingSeller)
        ? 'accepted'
        : snapshot.status;
    final badge = statusBadge(status: timelineStatus, riderId: primaryRiderName);
    final tone = orderToneStyle(badge.tone);
    final stage = trackingStage(status: timelineStatus, riderId: primaryRiderName);
    String sellerStatusLabel(String raw) {
      switch (raw) {
        case 'placed':
          return 'Awaiting confirmation';
        case 'accepted':
          return 'Preparing';
        case 'ready':
          return 'Ready for pickup';
        case 'picked_up':
          return 'On the way';
        case 'delivered':
          return 'Delivered';
        case 'cancelled':
          return 'Cancelled';
        default:
          return raw.replaceAll('_', ' ');
      }
    }
    final heroIcon = stage == -1
        ? LucideIcons.xCircle
        : stage == 4
            ? LucideIcons.check
            : stage == 3
                ? LucideIcons.bike
                : stage == 2
                    ? LucideIcons.userCheck
                    : stage == 1
                        ? LucideIcons.chefHat
                        : LucideIcons.receiptText;

    return JourneyFrame(
      title: 'Live Tracking',
      backLabel: 'Back to order history',
      onBack: () => context.canPop() ? context.pop() : context.go('/orders'),
      activeTab: 'orders',
      action: GebetaIconCircleButton(
        icon: LucideIcons.refreshCw,
        label: 'Refresh tracking',
        loading: _loadingSnapshot,
        onPressed: () => _fetchSnapshot(manual: true),
      ),
      children: [
        // Live status hero banner
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: tone.bg,
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: GebetaColors.line),
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 46,
                height: 46,
                decoration: const BoxDecoration(color: GebetaColors.paper, shape: BoxShape.circle),
                child: Icon(heroIcon, size: 22, color: tone.fg),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            snapshot.statusLabel,
                            style: GebetaText.body(size: 15.5, weight: FontWeight.w700, color: tone.fg),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 2),
                    Text(
                      snapshot.statusSummary.isNotEmpty
                          ? snapshot.statusSummary
                          : snapshot.orderNumber,
                      style: GebetaText.body(size: 12.5, color: GebetaColors.ink),
                    ),
                    const SizedBox(height: 8),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                      decoration: BoxDecoration(
                        color: GebetaColors.paper,
                        borderRadius: BorderRadius.circular(999),
                        border: Border.all(color: GebetaColors.line),
                      ),
                      child: Text(
                        snapshot.orderNumber,
                        style: GebetaText.body(size: 11, weight: FontWeight.w800, color: GebetaColors.plum),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        if (primaryAssignment != null)
          GebetaJourneyCard(
            children: [
              Row(
                children: [
                  Container(
                    width: 44,
                    height: 44,
                    decoration: const BoxDecoration(
                      color: GebetaColors.plumSoft,
                      shape: BoxShape.circle,
                    ),
                    child: const Icon(LucideIcons.bike, size: 20, color: GebetaColors.plum),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          primaryRiderName ?? 'Delivery partner',
                          style: GebetaText.body(size: 14.5, weight: FontWeight.w700),
                        ),
                        if (primaryRiderPhone != null && primaryRiderPhone.isNotEmpty)
                          Text(
                            primaryRiderPhone,
                            style: GebetaText.body(size: 12.5, color: GebetaColors.ink),
                          ),
                        Text(
                          primaryRiderLoc?.freshnessLabel ?? 'Assigned · waiting for live GPS',
                          style: GebetaText.body(size: 11.5, color: GebetaColors.mutedInk),
                        ),
                      ],
                    ),
                  ),
                  if (primaryRiderPhone != null && primaryRiderPhone.isNotEmpty) ...[
                    GebetaIconCircleButton(
                      icon: LucideIcons.phone,
                      label: 'Call delivery partner',
                      onPressed: () => unawaited(
                        launchUrl(Uri(scheme: 'tel', path: primaryRiderPhone!)),
                      ),
                    ),
                    const SizedBox(width: 4),
                    GebetaIconCircleButton(
                      icon: LucideIcons.messageSquare,
                      label: 'Message delivery partner',
                      onPressed: () => unawaited(
                        launchUrl(Uri(scheme: 'sms', path: primaryRiderPhone!)),
                      ),
                    ),
                  ],
                ],
              ),
              if (!isTerminal) ...[
                const SizedBox(height: 10),
                SizedBox(
                  width: double.infinity,
                  child: OutlinedButton.icon(
                    onPressed: () => _openLiveMapModal(
                      context,
                      snapshot: snapshot,
                      pickups: pickups,
                      riderLocation: primaryRiderLoc,
                      riderName: primaryRiderName,
                      riderPhone: primaryRiderPhone,
                    ),
                    icon: const Icon(LucideIcons.mapPin, size: 16, color: GebetaColors.plum),
                    label: Text(
                      primaryRiderLoc != null ? 'View Live Map' : 'View Live Map (awaiting GPS)',
                      style: GebetaText.body(size: 13, weight: FontWeight.w700, color: GebetaColors.plum),
                    ),
                    style: OutlinedButton.styleFrom(
                      side: const BorderSide(color: GebetaColors.line),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                      padding: const EdgeInsets.symmetric(vertical: 10),
                    ),
                  ),
                ),
              ],
            ],
          ),
        if (hasMapData && !isTerminal)
          OsmTrackingMap(
            destination: snapshot.destinationLocation,
            pickups: pickups,
            riderLocation: primaryRiderLoc,
            riderName: primaryRiderName,
            height: 260,
          ),
        // Unified progress timeline backed directly by Neon statusEvents & tracking API
        if (stage != -1)
          Builder(
            builder: (_) {
              final statusTimes = <String, String>{};
              for (final ev in snapshot.events) {
                statusTimes.putIfAbsent(ev.status, () => ev.createdAt);
              }
              final placedAt = statusTimes['placed'] ??
                  (snapshot.events.isNotEmpty ? snapshot.events.first.createdAt : '');
              return GebetaJourneyCard(
                children: [
                  OrderStatusBadge(status: timelineStatus, riderId: primaryRiderName),
                  OrderTimeline(
                    status: timelineStatus,
                    riderId: primaryRiderName,
                    createdAt: placedAt,
                    statusTimes: statusTimes,
                    deliveryMinutes: snapshot.estimatedDeliveryMinutes,
                    now: _now,
                  ),
                ],
              );
            },
          ),
        Text(
          snapshot.sellerOrders.length == 1 ? 'Seller Order Progress' : 'Seller Orders Progress (${snapshot.sellerOrders.length})',
          style: GebetaText.body(size: 15, weight: FontWeight.w700),
        ),
        for (final so in snapshot.sellerOrders)
          GebetaJourneyCard(
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Text(so.businessName, style: GebetaText.body(size: 14.5, weight: FontWeight.w700)),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                    decoration: BoxDecoration(
                      color: GebetaColors.search,
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Text(
                      sellerStatusLabel(so.status),
                      style: GebetaText.body(size: 10, weight: FontWeight.w700, color: GebetaColors.plum),
                    ),
                  ),
                ],
              ),
              for (final item in so.items)
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Expanded(
                      child: Text(
                        '${item.quantity} × ${item.name}${item.size != null ? ' (${item.size})' : ''}',
                        style: GebetaText.body(size: 12.5),
                      ),
                    ),
                    if (item.fulfillmentStatus.isNotEmpty &&
                        item.fulfillmentStatus.toLowerCase() != 'pending')
                      Text(
                        item.fulfillmentStatus.replaceAll('_', ' '),
                        style: GebetaText.body(size: 11.5, color: GebetaColors.mutedInk),
                      ),
                  ],
                ),
              const Divider(color: GebetaColors.line, height: 6),
              if (so.deliveryAssignment != null)
                Row(
                  children: [
                    const Icon(LucideIcons.bike, size: 16, color: GebetaColors.plum),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            '${so.deliveryAssignment!.riderName} · ${so.deliveryAssignment!.status.replaceAll('_', ' ')}',
                            style: GebetaText.body(size: 12.5, weight: FontWeight.w600),
                          ),
                          Text(
                            so.deliveryAssignment!.latestLocation?.freshnessLabel ?? 'Waiting for rider GPS signal',
                            style: GebetaText.body(size: 11, color: GebetaColors.mutedInk),
                          ),
                        ],
                      ),
                    ),
                  ],
                )
              else
                Text(
                  so.status == 'cancelled'
                      ? (so.cancelReason ?? 'Order cancelled.')
                      : 'Delivery partner not assigned yet.',
                  style: GebetaText.body(size: 12, color: GebetaColors.mutedInk),
                ),
            ],
          ),
        GebetaJourneyCard(
          children: [
            Row(
              children: [
                const Icon(LucideIcons.shieldCheck, size: 18, color: GebetaColors.greenDark),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    'Payment: ${paymentStatusLabels[snapshot.paymentStatus] ?? snapshot.paymentStatus} (${snapshot.paymentMethod})',
                    style: GebetaText.body(size: 12.5, weight: FontWeight.w600),
                  ),
                ),
              ],
            ),
          ],
        ),
        GebetaPrimaryButton(
          label: 'View Order Details',
          onPressed: () => context.push('/orders/${snapshot.checkoutId}'),
        ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_snapshot != null) {
      return _buildServerSnapshotView(context, _snapshot!);
    }
    if (_loadingSnapshot) {
      return JourneyFrame(
        title: 'Live Tracking',
        backLabel: 'Back to order history',
        onBack: () => context.canPop() ? context.pop() : context.go('/orders'),
        activeTab: 'orders',
        children: const [
          Padding(
            padding: EdgeInsets.symmetric(vertical: 72),
            child: Center(child: CircularProgressIndicator()),
          ),
        ],
      );
    }
    if (_snapshotError != null) {
      return JourneyFrame(
        title: 'Live Tracking',
        backLabel: 'Back to order history',
        onBack: () => context.canPop() ? context.pop() : context.go('/orders'),
        activeTab: 'orders',
        action: GebetaIconCircleButton(
          icon: LucideIcons.refreshCw,
          label: 'Retry tracking',
          onPressed: _fetchSnapshot,
        ),
        children: [
          GebetaEmptyCard(
            title: 'Could not load live tracking',
            body: _snapshotError!,
            action: GebetaPrimaryButton(
              label: 'Retry',
              onPressed: _fetchSnapshot,
            ),
          ),
        ],
      );
    }
    final ordersState = context.watch<GebetaOrdersState>();
    final catalog = context.watch<GebetaCatalogState>();
    final order = ordersState.getOrder(widget.orderId);

    if (order == null) {
      return JourneyFrame(
        title: 'Live Tracking',
        backLabel: 'Back to order history',
        onBack: () => context.canPop() ? context.pop() : context.go('/orders'),
        activeTab: 'orders',
        children: [
          GebetaEmptyCard(
            title: 'Order not available',
            body: 'We couldn’t find this order in your order history.',
            action: GebetaPrimaryButton(
              label: 'View your orders',
              onPressed: () => context.go('/orders'),
            ),
          ),
        ],
      );
    }

    final rider = catalog.getRider(order.riderId);
    final storeName = catalog.getVendor(order.shopId)?.name ?? 'Local store';
    final liveStatus = _snapshot?.status ?? order.status;
    final stage = trackingStage(status: liveStatus, riderId: order.riderId);
    final badge = statusBadge(status: liveStatus, riderId: order.riderId);
    final tone = orderToneStyle(badge.tone);
    final unpaid = order.checkout != null && order.checkout!.paymentStatus != 'PAID';
    final windowText = '${order.deliveryMinutes}–${order.deliveryMinutes + 10} min';
    final isDemoProgress =
        AppConfig.demoOrderProgressEnabled && GebetaRepository.instance.isDemoProgressOrder(order);

    final banner = stage == -1
        ? (LucideIcons.xCircle, 'This order was cancelled', 'Nothing is on its way for this order.')
        : stage == 4
            ? (
                LucideIcons.check,
                'Your order has been delivered!',
                formatStepTime(stepTime(order.createdAt, order.statusTimes, 4), _now).isNotEmpty
                    ? formatStepTime(stepTime(order.createdAt, order.statusTimes, 4), _now)
                    : 'Enjoy your meal',
              )
            : stage == 3
                ? (
                    LucideIcons.clock,
                    'Your order is on the way!',
                    'Arriving in about ${minutesRemaining(order.deliveryMinutes, order.statusTimes, _now)} min',
                  )
                : stage == 2
                    ? (
                        LucideIcons.userCheck,
                        'A delivery partner is assigned',
                        '${rider?.name ?? 'Your partner'} is collecting your order',
                      )
                    : stage == 1
                        ? (LucideIcons.chefHat, 'Your order is being prepared', 'Estimated delivery $windowText')
                        : (LucideIcons.receiptText, 'We’ve received your order', 'Waiting for $storeName to confirm');

    return JourneyFrame(
      title: 'Live Tracking',
      backLabel: 'Back to order history',
      onBack: () => context.canPop() ? context.pop() : context.go('/orders'),
      activeTab: 'orders',
      action: GebetaIconCircleButton(
        icon: LucideIcons.headphones,
        label: 'Order support',
        onPressed: () => setState(() => _support = !_support),
      ),
      children: [
        if (_support)
          GebetaJourneyCard(
            children: [
              Text('Need help with this order?', style: GebetaText.body(size: 14.5, weight: FontWeight.w700)),
              Text(
                'Quote order ${displayOrderNumber(order)} when you contact $storeName or Gebeta support.',
                style: GebetaText.body(size: 13, color: GebetaColors.mutedInk),
              ),
              if (order.checkout != null)
                Text(
                  'We’ll reach you on ${order.checkout!.phone} if your partner needs directions.',
                  style: GebetaText.body(size: 13, color: GebetaColors.mutedInk),
                ),
            ],
          ),
        Container(
          height: 168,
          decoration: BoxDecoration(
            color: tone.bg,
            borderRadius: BorderRadius.circular(20),
          ),
          clipBehavior: Clip.antiAlias,
          child: Stack(
            alignment: Alignment.bottomCenter,
            children: [
              Positioned(
                left: 0,
                right: 0,
                bottom: 0,
                height: 30,
                child: ColoredBox(color: GebetaColors.paper.withValues(alpha: 0.7)),
              ),
              GebetaImage(
                src: stage >= 2 ? '/assets/delivery-rider-illustration.webp' : '/assets/track-parcel.webp',
                width: 190,
                height: 156,
              ),
            ],
          ),
        ),
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: tone.bg,
            borderRadius: BorderRadius.circular(18),
          ),
          child: Row(
            children: [
              Container(
                width: 44,
                height: 44,
                decoration: const BoxDecoration(color: GebetaColors.paper, shape: BoxShape.circle),
                child: Icon(banner.$1, size: 22, color: tone.fg),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(banner.$2, style: GebetaText.body(size: 15, weight: FontWeight.w700, color: tone.fg)),
                    Text(banner.$3, style: GebetaText.body(size: 12.5)),
                  ],
                ),
              ),
            ],
          ),
        ),
        // Route drawing is shown ONLY while on the way (stage === 3), matching Expo roadmap.
        if (stage == 3) _LiveTrackingMap(order: order, now: _now),
        GebetaJourneyCard(
          children: [
            if (stage >= 2 && rider != null)
              Row(
                children: [
                  Container(
                    width: 46,
                    height: 46,
                    decoration: const BoxDecoration(color: GebetaColors.plum, shape: BoxShape.circle),
                    alignment: Alignment.center,
                    child: Text(
                      rider.name.split(' ').map((p) => p[0]).take(2).join(),
                      style: GebetaText.body(size: 15, weight: FontWeight.w700, color: GebetaColors.ivory),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(rider.name, style: GebetaText.body(size: 14.5, weight: FontWeight.w700)),
                        Text('Gebeta delivery partner', style: GebetaText.body(size: 12, color: GebetaColors.mutedInk)),
                      ],
                    ),
                  ),
                  if (stage < 4) ...[
                    GebetaIconCircleButton(
                      icon: LucideIcons.phone,
                      label: 'Call',
                      onPressed: () => setState(() => _support = true),
                    ),
                    const SizedBox(width: 6),
                    GebetaIconCircleButton(
                      icon: LucideIcons.messageSquareText,
                      label: 'Message',
                      onPressed: () => setState(() => _support = true),
                    ),
                  ],
                ],
              )
            else if (stage >= 0 && stage < 4)
              Row(
                children: [
                  Container(
                    width: 46,
                    height: 46,
                    decoration: const BoxDecoration(color: GebetaColors.search, shape: BoxShape.circle),
                    child: const Icon(LucideIcons.bike, size: 22, color: GebetaColors.mutedInk),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('Delivery partner', style: GebetaText.body(size: 14.5, weight: FontWeight.w700)),
                        Text(
                          'Appears here as soon as one is assigned.',
                          style: GebetaText.body(size: 12, color: GebetaColors.mutedInk),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            OrderStatusBadge(status: liveStatus, riderId: order.riderId),
            if (stage == -1)
              Text(
                'Placed ${formatOrderDate(order.createdAt)}. Check your payment details with the store.',
                style: GebetaText.body(size: 13, color: GebetaColors.mutedInk),
              )
            else
              OrderTimeline(
                status: liveStatus,
                riderId: order.riderId,
                createdAt: order.createdAt,
                statusTimes: order.statusTimes,
                deliveryMinutes: order.deliveryMinutes,
                now: _now,
              ),
          ],
        ),
        if (unpaid && stage >= 0 && stage < 4)
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: GebetaColors.ivory,
              borderRadius: BorderRadius.circular(13),
              border: Border.all(color: GebetaColors.line),
            ),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Icon(LucideIcons.clock, size: 16, color: GebetaColors.orange),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    '${paymentStatusLabels[order.checkout!.paymentStatus] ?? order.checkout!.paymentStatus}. The store starts once payment is confirmed.',
                    style: GebetaText.body(size: 12, color: GebetaColors.ink),
                  ),
                ),
              ],
            ),
          ),
        if (isDemoProgress) ...[
          const GebetaDemoNotice(
            text: 'This order moves through its stages on its own, about every half minute, so you can see tracking. No store or delivery partner is involved and no payment was taken.',
          ),
          Align(
            alignment: Alignment.centerLeft,
            child: InkWell(
              borderRadius: BorderRadius.circular(999),
              onTap: () => ordersState.skipDemoStage(order.id),
              child: Container(
                constraints: const BoxConstraints(minHeight: 44),
                padding: const EdgeInsets.symmetric(horizontal: 16),
                decoration: BoxDecoration(
                  color: GebetaColors.orangeSoft,
                  borderRadius: BorderRadius.circular(999),
                  border: Border.all(color: GebetaColors.orange),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(LucideIcons.fastForward, size: 15, color: GebetaColors.plum),
                    const SizedBox(width: 8),
                    Text(
                      'Demo: skip to next stage',
                      style: GebetaText.body(size: 12, weight: FontWeight.w700, color: GebetaColors.plum),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
        if (stage == 4)
          Center(
            child: Text('Order Delivered!', style: GebetaText.display(size: 20)),
          ),
        GebetaPrimaryButton(
          label: stage == 4 ? 'Rate Your Order · Order Again' : 'View Order Details',
          onPressed: () => context.push('/orders/${order.id}'),
        ),
      ],
    );
  }
}

class _LiveTrackingMap extends StatelessWidget {
  const _LiveTrackingMap({required this.order, required this.now});
  final Order order;
  final DateTime now;

  @override
  Widget build(BuildContext context) {
    final progress = tripProgress(order.deliveryMinutes, order.statusTimes, now);
    final mins = minutesRemaining(order.deliveryMinutes, order.statusTimes, now);
    final kmLeft = (3 * (1 - progress)).toStringAsFixed(1);
    return Container(
      decoration: BoxDecoration(
        color: GebetaColors.paper,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: GebetaColors.line),
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          AspectRatio(
            aspectRatio: 360 / 220,
            child: CustomPaint(
              painter: _TrackingMapPainter(progress: progress),
            ),
          ),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
            child: Text(
              'About $mins min · $kmLeft km left',
              style: GebetaText.body(size: 12.5, weight: FontWeight.w700),
            ),
          ),
        ],
      ),
    );
  }
}

class _TrackingMapPainter extends CustomPainter {
  const _TrackingMapPainter({required this.progress});
  final double progress;

  @override
  void paint(Canvas canvas, Size size) {
    final sx = size.width / 360;
    final sy = size.height / 220;
    canvas.drawRect(Offset.zero & size, Paint()..color = GebetaColors.mapGround);
    for (var i = 0; i < 6; i++) {
      final rect = RRect.fromRectAndRadius(
        Rect.fromLTWH((12 + (i % 3) * 118) * sx, (12 + (i ~/ 3) * 110) * sy, 80 * sx, 66 * sy),
        const Radius.circular(9),
      );
      canvas.drawRRect(
        rect,
        Paint()..color = i == 3 ? GebetaColors.mapPark : GebetaColors.mapBlock,
      );
    }
    final route = Path()
      ..moveTo(48 * sx, 174 * sy)
      ..cubicTo(90 * sx, 174 * sy, 85 * sx, 80 * sy, 150 * sx, 90 * sy)
      ..cubicTo(215 * sx, 100 * sy, 224 * sx, 175 * sy, 260 * sx, 115 * sy)
      ..cubicTo(296 * sx, 55 * sy, 305 * sx, 54 * sy, 328 * sx, 54 * sy);

    canvas.drawPath(
      route,
      Paint()
        ..color = GebetaColors.mapRoute
        ..style = PaintingStyle.stroke
        ..strokeWidth = 5
        ..strokeCap = StrokeCap.round,
    );

    final metrics = route.computeMetrics().toList();
    if (metrics.isNotEmpty) {
      final metric = metrics.first;
      final activeLen = metric.length * progress.clamp(0.05, 1.0);
      final donePath = metric.extractPath(0, activeLen);
      canvas.drawPath(
        donePath,
        Paint()
          ..color = GebetaColors.mapStore
          ..style = PaintingStyle.stroke
          ..strokeWidth = 5
          ..strokeCap = StrokeCap.round,
      );
      canvas.drawCircle(Offset(48 * sx, 174 * sy), 18 * sx, Paint()..color = GebetaColors.mapStore);
      canvas.drawCircle(Offset(328 * sx, 54 * sy), 18 * sx, Paint()..color = GebetaColors.orange);

      final tangent = metric.getTangentForOffset(activeLen);
      if (tangent != null) {
        final pos = tangent.position;
        canvas.drawCircle(pos, 16 * sx, Paint()..color = GebetaColors.white);
        canvas.drawCircle(
          pos,
          16 * sx,
          Paint()
            ..color = GebetaColors.mapStore
            ..style = PaintingStyle.stroke
            ..strokeWidth = 2.5,
        );
        canvas.drawCircle(pos, 5 * sx, Paint()..color = GebetaColors.mapStore);
      }
    }
  }

  @override
  bool shouldRepaint(covariant _TrackingMapPainter old) => old.progress != progress;
}

class TrackScreen extends StatefulWidget {
  const TrackScreen({super.key, this.initialCode = ''});
  final String initialCode;

  @override
  State<TrackScreen> createState() => _TrackScreenState();
}

class _TrackScreenState extends State<TrackScreen> {
  late TextEditingController _ctrl;
  String _code = '';
  String _hint = '';
  PublicTrackResult? _apiTracked;
  bool _loading = false;

  @override
  void initState() {
    super.initState();
    _code = widget.initialCode;
    _ctrl = TextEditingController(text: widget.initialCode);
    if (_code.isNotEmpty) {
      unawaited(_submit());
    }
  }

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final next = _ctrl.text.trim();
    if (next.replaceAll(RegExp(r'[^a-z0-9]', caseSensitive: false), '').length < 6) {
      setState(() => _hint = 'Enter the full order ID, for example #GBT20261218001.');
      return;
    }
    setState(() {
      _hint = '';
      _code = next;
      _loading = true;
      _apiTracked = null;
    });
    try {
      final result = await GebetaRepository.instance.trackOrderFromApi(next);
      final tracked = result['tracked'];
      if (!mounted) return;
      if (tracked is Map<String, dynamic>) {
        setState(() {
          _apiTracked = PublicTrackResult.fromJson(tracked);
        });
      }
    } catch (_) {
      // Keep local tracking lookup fallback when offline or unreached.
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    // Subscribe so live demo progress updates the lookup view.
    context.watch<GebetaOrdersState>();
    final apiFound = _apiTracked;
    final found = _code.isNotEmpty && apiFound == null
        ? GebetaRepository.instance.trackOrderByNumber(_code)
        : null;
    final now = DateTime.now();

    return JourneyFrame(
      title: 'Track Any Order',
      backLabel: 'Back',
      onBack: () => context.canPop() ? context.pop() : context.go('/orders'),
      activeTab: 'orders',
      children: [
        Column(
          children: [
            const GebetaImage(src: '/assets/track-parcel.webp', width: 200, height: 139),
            const SizedBox(height: 6),
            Text('Find Your Order', style: GebetaText.display(size: 24, letterSpacing: -0.8)),
            const SizedBox(height: 4),
            Text(
              'Enter your order ID to track any order.',
              style: GebetaText.body(size: 13.5, color: GebetaColors.mutedInk),
            ),
          ],
        ),
        JourneyField(
          label: 'Order ID',
          icon: LucideIcons.hash,
          controller: _ctrl,
          placeholder: 'e.g. #GBT20261218001',
          textCapitalization: TextCapitalization.characters,
          error: _hint.isNotEmpty ? _hint : null,
          onSubmitted: (_) => _submit(),
        ),
        GebetaPrimaryButton(label: _loading ? 'Looking up…' : 'Track Order', onPressed: _submit),
        if (_code.isNotEmpty && apiFound != null)
          GebetaJourneyCard(
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('Order ${apiFound.number}', style: GebetaText.body(size: 16, weight: FontWeight.w700)),
                        if (apiFound.createdAt.isNotEmpty)
                          Text(formatOrderDate(apiFound.createdAt), style: GebetaText.body(size: 12.5, color: GebetaColors.mutedInk)),
                      ],
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                    decoration: BoxDecoration(
                      color: GebetaColors.search,
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Text(
                      apiFound.statusLabel,
                      style: GebetaText.body(size: 11.5, weight: FontWeight.w700, color: GebetaColors.plum),
                    ),
                  ),
                ],
              ),
              if (apiFound.statusSummary.isNotEmpty)
                Text(apiFound.statusSummary, style: GebetaText.body(size: 12.5, color: GebetaColors.mutedInk)),
              const Divider(color: GebetaColors.line, height: 6),
              _Fact('Sellers', '${apiFound.sellerCount}'),
              _Fact('Delivery area', apiFound.zone),
              _Fact('Items', '${apiFound.itemCount}'),
              _Fact('Estimated delivery', '${apiFound.deliveryMinutes}–${apiFound.deliveryMinutes + 10} min'),
              for (final seller in apiFound.sellers)
                _Fact(
                  seller.businessName,
                  seller.status.replaceAll('_', ' ').toUpperCase(),
                ),
              if (apiFound.ownCheckoutId != null) ...[
                if (apiFound.status != 'delivered' && apiFound.status != 'cancelled')
                  GebetaPrimaryButton(
                    label: 'Track Live Order',
                    onPressed: () => context.push('/orders/${apiFound.ownCheckoutId}/live'),
                  ),
                GebetaOutlineButton(
                  label: 'View Order Details',
                  onPressed: () => context.push('/orders/${apiFound.ownCheckoutId}'),
                ),
              ],
            ],
          )
        else if (_code.isNotEmpty && !_loading)
          if (found == null)
            GebetaJourneyCard(
              children: [
                const Center(child: Icon(LucideIcons.packageSearch, size: 28, color: GebetaColors.plum)),
                Center(
                  child: Text(
                    'No order matches “$_code”',
                    style: GebetaText.body(size: 14.5, weight: FontWeight.w700),
                  ),
                ),
                Center(
                  child: Text(
                    'Check the ID on your order confirmation and try again.',
                    textAlign: TextAlign.center,
                    style: GebetaText.body(size: 13, color: GebetaColors.mutedInk),
                  ),
                ),
              ],
            )
          else
            GebetaJourneyCard(
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('Order ${found.number}', style: GebetaText.body(size: 16, weight: FontWeight.w700)),
                          Text(formatOrderDate(found.createdAt), style: GebetaText.body(size: 12.5, color: GebetaColors.mutedInk)),
                        ],
                      ),
                    ),
                    OrderStatusBadge(status: found.status, riderId: found.riderId),
                  ],
                ),
                const Divider(color: GebetaColors.line, height: 6),
                _Fact('Store', found.storeName),
                _Fact('Delivery area', found.zone),
                _Fact('Items', '${found.itemCount}'),
                _Fact(
                  found.status == 'delivered' ? 'Delivered' : 'Estimated delivery',
                  found.status == 'delivered'
                      ? (formatStepTime(found.statusTimes['delivered'], now).isNotEmpty
                          ? formatStepTime(found.statusTimes['delivered'], now)
                          : 'Yes')
                      : found.status == 'cancelled'
                          ? '—'
                          : found.status == 'picked_up'
                              ? '~ ${minutesRemaining(found.deliveryMinutes, found.statusTimes, now)} min'
                              : '${found.deliveryMinutes}–${found.deliveryMinutes + 10} min',
                ),
                if (found.riderName != null) _Fact('Delivery partner', found.riderName!),
                if (found.status == 'cancelled')
                  Text('This order was cancelled.', style: GebetaText.body(size: 13, color: GebetaColors.mutedInk))
                else
                  OrderTimeline(
                    status: found.status,
                    riderId: found.riderId,
                    createdAt: found.createdAt,
                    statusTimes: found.statusTimes,
                    deliveryMinutes: found.deliveryMinutes,
                    now: now,
                  ),
                if (found.ownOrderId != null) ...[
                  if (found.status != 'delivered' && found.status != 'cancelled')
                    GebetaPrimaryButton(
                      label: 'Track Live Order',
                      onPressed: () => context.push('/orders/${found.ownOrderId}/live'),
                    ),
                  GebetaOutlineButton(
                    label: 'View Order Details',
                    onPressed: () => context.push('/orders/${found.ownOrderId}'),
                  ),
                ],
              ],
            ),
        GebetaJourneyCard(
          children: [
            Text('Need Help?', style: GebetaText.body(size: 14.5, weight: FontWeight.w700)),
            InkWell(
              onTap: () => context.go('/orders'),
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 8),
                child: Row(
                  children: [
                    const Icon(LucideIcons.headphones, size: 22, color: GebetaColors.plum),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Text(
                        'Find the ID in your order history',
                        style: GebetaText.body(size: 13.5, weight: FontWeight.w600),
                      ),
                    ),
                    const Icon(LucideIcons.chevronRight, size: 20, color: GebetaColors.mutedInk),
                  ],
                ),
              ),
            ),
          ],
        ),
      ],
    );
  }
}

class _Fact extends StatelessWidget {
  const _Fact(this.label, this.value);
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(label, style: GebetaText.body(size: 12.5, color: GebetaColors.mutedInk)),
        const SizedBox(width: 12),
        Flexible(
          child: Text(
            value,
            textAlign: TextAlign.right,
            style: GebetaText.body(size: 13, weight: FontWeight.w700),
          ),
        ),
      ],
    );
  }
}
