import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/data/catalog_data.dart';
import '../../core/models/models.dart';
import '../../core/models/tracking_models.dart';
import '../../core/services/gebeta_repository.dart';
import '../../core/state/gebeta_state.dart';
import '../../core/theme/gebeta_theme.dart';
import '../../core/theme/gebeta_tokens.dart';
import '../../core/utils/commerce.dart';
import '../../core/widgets/gebeta_image.dart';
import '../../core/widgets/gebeta_logo.dart';
import '../../core/widgets/order_widgets.dart';

const _nextSteps = ['Order Placed', 'Preparing', 'Partner Assigned', 'On the Way', 'Delivered'];

class OrderPlacedScreen extends StatefulWidget {
  const OrderPlacedScreen({super.key, required this.orderId});

  final String orderId;

  @override
  State<OrderPlacedScreen> createState() => _OrderPlacedScreenState();
}

class _OrderPlacedScreenState extends State<OrderPlacedScreen> {
  bool _copied = false;
  bool _loadingRemote = false;
  bool _verifyingChapa = false;
  bool _openingChapa = false;
  String _chapaMessage = '';
  CheckoutTrackingSnapshot? _liveSnapshot;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (context.read<GebetaOrdersState>().consumeCelebrate(widget.orderId)) {
        HapticFeedback.heavyImpact();
      }
      _ensureOrderLoaded();
    });
  }

  Future<void> _ensureOrderLoaded() async {
    final exists = context.read<GebetaOrdersState>().orders.any(
          (o) => o.id == widget.orderId || o.requestId == widget.orderId,
        );
    if (!exists) {
      setState(() => _loadingRemote = true);
      try {
        final result = await GebetaRepository.instance.api.getOrder(widget.orderId);
        GebetaRepository.instance.cacheApiCheckout(result);
        if (mounted) context.read<GebetaOrdersState>().refresh();
      } catch (_) {
        // Leave null so the fallback UI renders cleanly.
      } finally {
        if (mounted) setState(() => _loadingRemote = false);
      }
    }
    try {
      final res = await GebetaRepository.instance.getOrderTrackingFromApi(widget.orderId);
      final raw = res['tracking'];
      if (mounted && raw is Map<String, dynamic>) {
        setState(() => _liveSnapshot = CheckoutTrackingSnapshot.fromJson(raw));
      }
    } catch (_) {
      // Keep cached order status as fallback when offline.
    }
    if (!mounted) return;
    final matched = context.read<GebetaOrdersState>().orders.cast<Order?>().firstWhere(
          (o) => o!.id == widget.orderId || o.requestId == widget.orderId,
          orElse: () => null,
        );
    if (matched != null &&
        matched.paymentMethod == 'Chapa' &&
        (matched.checkout?.paymentStatus ?? 'PENDING') != 'PAID') {
      unawaited(_verifyChapa(matched));
    }
  }

  Future<void> _verifyChapa(Order order) async {
    if (_verifyingChapa) return;
    final checkoutId = order.requestId ?? order.id;
    setState(() {
      _verifyingChapa = true;
      _chapaMessage = '';
    });
    try {
      final res = await GebetaRepository.instance.verifyChapaWithApi(
        checkoutId: checkoutId,
      );
      final refreshed = await GebetaRepository.instance.api.getOrder(checkoutId);
      GebetaRepository.instance.cacheApiCheckout(refreshed);
      if (!mounted) return;
      context.read<GebetaOrdersState>().refresh();
      final verified = res['success'] == true || res['status'] == 'PAID';
      setState(() {
        _chapaMessage = verified
            ? 'Payment verified with Chapa.'
            : (res['message']?.toString() ?? 'Payment is still pending verification.');
      });
    } catch (e) {
      if (mounted) {
        setState(() {
          _chapaMessage = e.toString().replaceFirst('Exception: ', '');
        });
      }
    } finally {
      if (mounted) setState(() => _verifyingChapa = false);
    }
  }

  Future<void> _payWithChapa(Order order) async {
    if (_openingChapa) return;
    final checkoutId = order.requestId ?? order.id;
    setState(() {
      _openingChapa = true;
      _chapaMessage = '';
    });
    try {
      final returnUrl = kIsWeb
          ? '${Uri.base.origin}/#/order-placed/${order.id}'
          : 'https://gebetamarket.vercel.app/checkout/chapa-return?checkoutId=$checkoutId&source=app';
      final init = await GebetaRepository.instance.initializeChapaWithApi(
        checkoutId: checkoutId,
        returnUrl: returnUrl,
      );
      final url = init['checkoutUrl']?.toString();
      if (url == null || url.isEmpty) {
        setState(() => _chapaMessage = 'Payment is already verified or unavailable.');
        return;
      }
      final uri = Uri.tryParse(url);
      if (uri != null) {
        await launchUrl(
          uri,
          mode: LaunchMode.platformDefault,
          webOnlyWindowName: '_self',
        );
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _chapaMessage = e.toString().replaceFirst('Exception: ', '');
        });
      }
    } finally {
      if (mounted) setState(() => _openingChapa = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final ordersState = context.watch<GebetaOrdersState>();
    final catalog = context.watch<GebetaCatalogState>();
    final account = context.watch<GebetaAccountState>();
    final order = ordersState.orders.cast<Order?>().firstWhere(
          (o) => o!.id == widget.orderId || o.requestId == widget.orderId,
          orElse: () => null,
        );
    if (order == null && _loadingRemote) {
      return const Scaffold(
        backgroundColor: GebetaColors.plum,
        body: Center(
          child: CircularProgressIndicator(color: GebetaColors.white),
        ),
      );
    }
    final List<Order> related = order != null && order.requestId != null
        ? ordersState.orders.where((o) => o.requestId == order.requestId).toList()
        : (order != null ? [order] : <Order>[]);
    final firstItem = order?.items.isNotEmpty == true ? order!.items.first : null;
    final firstProduct = firstItem != null ? catalog.getProduct(firstItem.productId) : null;
    final itemCount = related.fold<int>(
      0,
      (s, o) => s + o.items.fold<int>(0, (i, l) => i + l.quantity),
    );
    final lineCount = related.fold<int>(0, (s, o) => s + o.items.length);
    final total = related.fold<num>(0, (s, o) => s + o.total);
    final storeNames = related
        .map((o) => catalog.getVendor(o.shopId)?.name ?? 'Local store')
        .toList();
    final firstName = (order?.checkout?.name.trim().split(' ').first ?? '').isNotEmpty
        ? order!.checkout!.name.trim().split(' ').first
        : (account.name.trim().split(' ').first.isNotEmpty
            ? account.name.trim().split(' ').first
            : 'there');
    final provider = transferProviders.cast<TransferProvider?>().firstWhere(
          (p) => p!.id == order?.checkout?.provider,
          orElse: () => null,
        );
    final rawPaymentStatus = order?.checkout?.paymentStatus ?? 'PENDING';
    final isPaid = rawPaymentStatus == 'PAID';
    final isRejected = rawPaymentStatus == 'REJECTED';
    final paymentStatus = isPaid
        ? 'Payment verified'
        : isRejected
            ? 'Payment rejected · please contact support'
            : rawPaymentStatus == 'PENDING_VERIFICATION'
                ? 'Receipt received · awaiting admin verification'
                : 'Payment pending verification';
    final pad = MediaQuery.paddingOf(context);

    return Scaffold(
      backgroundColor: GebetaColors.plum,
      body: Stack(
        children: [
          Positioned(
            top: -120,
            left: 0,
            right: 0,
            child: Center(
              child: Container(
                width: 420,
                height: 420,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: GebetaColors.plumGlow.withValues(alpha: 0.55),
                ),
              ),
            ),
          ),
          SingleChildScrollView(
            padding: EdgeInsets.fromLTRB(
              18,
              pad.top + 14,
              18,
              (pad.bottom + 28).clamp(32.0, 56.0),
            ),
            child: Center(
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 560),
                child: Column(
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Expanded(
                          child: order != null
                              ? OrderStatusBadge(status: order.status, riderId: order.riderId)
                              : const SizedBox.shrink(),
                        ),
                        GestureDetector(
                          onTap: () => context.go('/'),
                          child: const GebetaLogo(size: 30, onDark: true),
                        ),
                        Expanded(
                          child: Text(
                            isPaid
                                ? 'ORDER CONFIRMED'
                                : isRejected
                                    ? 'PAYMENT REJECTED'
                                    : 'AWAITING VERIFICATION',
                            textAlign: TextAlign.right,
                            style: GebetaText.body(
                              size: 9,
                              weight: FontWeight.w800,
                              color: GebetaColors.orange,
                              letterSpacing: 1.4,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 22),
                    if (order == null) ...[
                      const Icon(LucideIcons.shoppingBag, size: 36, color: GebetaColors.ivory),
                      const SizedBox(height: 12),
                      Text('Order not available', style: GebetaText.display(size: 24, color: GebetaColors.ivory)),
                      const SizedBox(height: 14),
                      ElevatedButton(
                        onPressed: () => context.go('/orders'),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: GebetaColors.ivory,
                          foregroundColor: GebetaColors.plum,
                        ),
                        child: const Text('Your saved orders'),
                      ),
                    ] else ...[
                      Container(
                        width: 92,
                        height: 92,
                        decoration: BoxDecoration(
                          color: isPaid
                              ? GebetaColors.green
                              : isRejected
                                  ? const Color(0xFFDC2626)
                                  : GebetaColors.orange,
                          shape: BoxShape.circle,
                          border: Border.all(
                            color: isPaid
                                ? GebetaColors.greenDark
                                : isRejected
                                    ? const Color(0xFF991B1B)
                                    : const Color(0xFFB45309),
                            width: 8,
                          ),
                        ),
                        child: Icon(
                          isPaid
                              ? LucideIcons.check
                              : isRejected
                                  ? LucideIcons.xCircle
                                  : LucideIcons.clock,
                          size: 42,
                          color: isPaid ? GebetaColors.plumDark : Colors.white,
                        ),
                      ),
                      const SizedBox(height: 16),
                      Text(
                        isPaid
                            ? 'PAYMENT VERIFIED'
                            : isRejected
                                ? 'VERIFICATION FAILED'
                                : order.paymentMethod == 'Chapa'
                                    ? 'AWAITING CHAPA PAYMENT'
                                    : 'PAYMENT RECEIPT RECEIVED',
                        style: GebetaText.body(
                          size: 9,
                          weight: FontWeight.w800,
                          color: isPaid
                              ? GebetaColors.green
                              : isRejected
                                  ? const Color(0xFFFCA5A5)
                                  : GebetaColors.orange,
                          letterSpacing: 1.6,
                        ),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        isPaid
                            ? 'Order confirmed!'
                            : isRejected
                                ? 'Payment rejected'
                                : order.paymentMethod == 'Chapa'
                                    ? 'Complete payment'
                                    : 'Receipt received!',
                        textAlign: TextAlign.center,
                        style: GebetaText.display(
                          size: 34,
                          color: GebetaColors.ivory,
                          letterSpacing: -1.2,
                        ),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        isPaid
                            ? 'Thanks, $firstName. ${related.length > 1 ? 'Your order from ${related.length} stores is confirmed.' : '${storeNames.first} has your confirmed order.'}'
                            : isRejected
                                ? 'Your payment could not be verified. Please contact Gebeta support for assistance.'
                                : order.paymentMethod == 'Chapa'
                                    ? 'Thanks, $firstName. Finish your payment with Chapa below, then tap Verify Payment to confirm your order.'
                                    : 'Thanks, $firstName. We received your payment receipt. Our admin team will verify your transfer and notify you as soon as possible.',
                        textAlign: TextAlign.center,
                        style: GebetaText.body(size: 14, color: GebetaColors.plumSoft),
                      ),
                      const SizedBox(height: 18),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                        decoration: BoxDecoration(
                          color: GebetaColors.ivory,
                          borderRadius: BorderRadius.circular(20),
                        ),
                        child: Column(
                          children: [
                            Row(
                              children: [
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        related.length > 1
                                            ? 'UNIFIED ORDER · ${related.length} STORES'
                                            : 'YOUR ORDER NUMBER',
                                        style: GebetaText.body(
                                          size: 9,
                                          weight: FontWeight.w800,
                                          color: GebetaColors.greenDark,
                                          letterSpacing: 1.2,
                                        ),
                                      ),
                                      SelectableText(
                                        'Order ${displayOrderNumber(order)}',
                                        style: GebetaText.body(
                                          size: 17,
                                          weight: FontWeight.w700,
                                          color: GebetaColors.plum,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                OutlinedButton.icon(
                                  onPressed: () async {
                                    await Clipboard.setData(
                                      ClipboardData(text: displayOrderNumber(order)),
                                    );
                                    if (mounted) {
                                      setState(() => _copied = true);
                                      Timer(const Duration(seconds: 2), () {
                                        if (mounted) setState(() => _copied = false);
                                      });
                                    }
                                  },
                                  icon: const Icon(LucideIcons.copy, size: 15, color: GebetaColors.plum),
                                  label: const Text('Copy'),
                                  style: OutlinedButton.styleFrom(
                                    foregroundColor: GebetaColors.plum,
                                    side: const BorderSide(color: GebetaColors.line),
                                    backgroundColor: GebetaColors.white,
                                  ),
                                ),
                              ],
                            ),
                            if (_copied)
                              Align(
                                alignment: Alignment.centerLeft,
                                child: Container(
                                  margin: const EdgeInsets.only(top: 6),
                                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                                  decoration: BoxDecoration(
                                    color: GebetaColors.greenSoft,
                                    borderRadius: BorderRadius.circular(999),
                                  ),
                                  child: Text(
                                    'Copied',
                                    style: GebetaText.body(
                                      size: 11.5,
                                      weight: FontWeight.w700,
                                      color: GebetaColors.greenDark,
                                    ),
                                  ),
                                ),
                              ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 16),
                      Container(
                        padding: const EdgeInsets.all(16),
                        decoration: BoxDecoration(
                          color: GebetaColors.ivory,
                          borderRadius: BorderRadius.circular(20),
                        ),
                        child: Column(
                          children: [
                            Row(
                              children: [
                                if (firstProduct != null)
                                  Container(
                                    width: 68,
                                    height: 68,
                                    decoration: BoxDecoration(
                                      color: GebetaColors.plumSoft,
                                      borderRadius: BorderRadius.circular(16),
                                    ),
                                    padding: const EdgeInsets.all(5),
                                    child: GebetaImage(src: firstProduct.image),
                                  ),
                                const SizedBox(width: 12),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        '$itemCount ITEM${itemCount == 1 ? '' : 'S'}',
                                        style: GebetaText.body(
                                          size: 9,
                                          weight: FontWeight.w800,
                                          color: GebetaColors.greenDark,
                                          letterSpacing: 1.2,
                                        ),
                                      ),
                                      Text(
                                        '${firstItem?.name ?? ''}${lineCount > 1 ? ' +${lineCount - 1} more' : ''}',
                                        style: GebetaText.body(size: 14.5, weight: FontWeight.w700),
                                      ),
                                      Text(
                                        storeNames.join(' · '),
                                        style: GebetaText.body(size: 12, color: GebetaColors.mutedInk),
                                      ),
                                    ],
                                  ),
                                ),
                                Text(
                                  formatPrice(total),
                                  style: GebetaText.body(
                                    size: 15,
                                    weight: FontWeight.w700,
                                    color: GebetaColors.plum,
                                  ),
                                ),
                              ],
                            ),
                            const Divider(color: GebetaColors.line, height: 22),
                            _DetailRow(
                              label: 'Payment',
                              value: '${order.paymentMethod}${provider != null ? ' · ${provider.name}' : ''}',
                              note: paymentStatus,
                            ),
                            const Divider(color: GebetaColors.line, height: 18),
                            _DetailRow(label: 'Delivery address', value: order.address),
                            const Divider(color: GebetaColors.line, height: 18),
                            _DetailRow(
                              label: 'Estimated delivery',
                              value: '${order.deliveryMinutes}–${order.deliveryMinutes + 10} min',
                              note: 'Estimated arrival window',
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 16),
                      Container(
                        padding: const EdgeInsets.all(16),
                        decoration: BoxDecoration(
                          color: GebetaColors.plumDark,
                          borderRadius: BorderRadius.circular(20),
                          border: Border.all(color: GebetaColors.plumGlow),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'WHAT HAPPENS NEXT',
                              style: GebetaText.body(
                                size: 9,
                                weight: FontWeight.w800,
                                color: GebetaColors.green,
                                letterSpacing: 1.4,
                              ),
                            ),
                            const SizedBox(height: 12),
                            Builder(
                              builder: (_) {
                                final liveStatus = _liveSnapshot?.status ?? order.status;
                                final liveRider = _liveSnapshot?.sellerOrders
                                        .map((so) => so.deliveryAssignment?.riderName)
                                        .firstWhere((n) => n != null && n.isNotEmpty, orElse: () => null) ??
                                    order.riderId;
                                final liveStage = trackingStage(status: liveStatus, riderId: liveRider);
                                final effectiveStage = liveStage < 0 ? 0 : liveStage;
                                final progress = ((effectiveStage + 1) / _nextSteps.length).clamp(0.2, 1.0);
                                final summaryText = _liveSnapshot?.statusSummary.isNotEmpty == true
                                    ? _liveSnapshot!.statusSummary
                                    : liveStatus == 'ready' && (liveRider == null || liveRider.isEmpty)
                                        ? 'Your order is prepared and ready for pickup. Waiting for a delivery partner.'
                                        : liveStage == 2
                                            ? 'A delivery partner has been assigned to collect your order.'
                                            : liveStage == 3
                                                ? 'Your order is on the way to your doorstep.'
                                                : liveStage == 4
                                                    ? 'Your order has been delivered.'
                                                    : liveStage == 1
                                                        ? 'Your store is preparing the order.'
                                                        : 'Your store will prepare the order. A delivery partner appears only after assignment.';
                                return Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Row(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: List.generate(_nextSteps.length, (i) {
                                        final reached = liveStage >= 0 && i <= liveStage;
                                        final stepLabel = i == 1 && (liveStatus == 'ready' || liveStage >= 2)
                                            ? (liveStage == 1 ? 'Ready for pickup' : 'Prepared')
                                            : _nextSteps[i];
                                        return Expanded(
                                          child: Column(
                                            children: [
                                              Container(
                                                width: 20,
                                                height: 20,
                                                decoration: BoxDecoration(
                                                  color: reached ? GebetaColors.green : Colors.transparent,
                                                  shape: BoxShape.circle,
                                                  border: Border.all(
                                                    color: reached ? GebetaColors.green : GebetaColors.plumGlow,
                                                  ),
                                                ),
                                                child: reached
                                                    ? const Icon(LucideIcons.check, size: 11, color: GebetaColors.plumDark)
                                                    : null,
                                              ),
                                              const SizedBox(height: 6),
                                              Text(
                                                stepLabel,
                                                textAlign: TextAlign.center,
                                                style: GebetaText.body(
                                                  size: 9.5,
                                                  weight: reached ? FontWeight.w700 : FontWeight.w400,
                                                  color: reached ? GebetaColors.ivory : GebetaColors.plumSoft,
                                                ),
                                              ),
                                            ],
                                          ),
                                        );
                                      }),
                                    ),
                                    const SizedBox(height: 12),
                                    ClipRRect(
                                      borderRadius: BorderRadius.circular(99),
                                      child: LinearProgressIndicator(
                                        value: progress,
                                        minHeight: 5,
                                        backgroundColor: GebetaColors.plumGlow,
                                        color: GebetaColors.green,
                                      ),
                                    ),
                                    const SizedBox(height: 10),
                                    Text(
                                      summaryText,
                                      style: GebetaText.body(size: 12, color: GebetaColors.plumSoft),
                                    ),
                                  ],
                                );
                              },
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 18),
                      if (order.paymentMethod == 'Chapa' && !isPaid) ...[
                        Container(
                          width: double.infinity,
                          padding: const EdgeInsets.all(14),
                          decoration: BoxDecoration(
                            color: GebetaColors.plumGlow.withValues(alpha: 0.45),
                            borderRadius: BorderRadius.circular(16),
                            border: Border.all(color: GebetaColors.white.withValues(alpha: 0.16)),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              Text(
                                'Complete or verify your Chapa payment',
                                style: GebetaText.body(
                                  size: 13.5,
                                  weight: FontWeight.w700,
                                  color: GebetaColors.white,
                                ),
                              ),
                              const SizedBox(height: 6),
                              Text(
                                'If you finished paying in the browser, tap Verify to confirm with Chapa.',
                                style: GebetaText.body(
                                  size: 12,
                                  color: GebetaColors.plumSoft,
                                ),
                              ),
                              if (_chapaMessage.isNotEmpty) ...[
                                const SizedBox(height: 8),
                                Text(
                                  _chapaMessage,
                                  style: GebetaText.body(
                                    size: 12,
                                    weight: FontWeight.w600,
                                    color: GebetaColors.green,
                                  ),
                                ),
                              ],
                              const SizedBox(height: 10),
                              Row(
                                children: [
                                  Expanded(
                                    child: OutlinedButton(
                                      onPressed: _openingChapa ? null : () => _payWithChapa(order),
                                      style: OutlinedButton.styleFrom(
                                        foregroundColor: GebetaColors.white,
                                        side: BorderSide(
                                          color: GebetaColors.white.withValues(alpha: 0.45),
                                        ),
                                      ),
                                      child: Text(_openingChapa ? 'Opening…' : 'Pay with Chapa'),
                                    ),
                                  ),
                                  const SizedBox(width: 8),
                                  Expanded(
                                    child: ElevatedButton(
                                      onPressed: _verifyingChapa ? null : () => _verifyChapa(order),
                                      style: ElevatedButton.styleFrom(
                                        backgroundColor: GebetaColors.white,
                                        foregroundColor: GebetaColors.plumDark,
                                      ),
                                      child: Text(_verifyingChapa ? 'Verifying…' : 'Verify Payment'),
                                    ),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 12),
                      ],
                      InkWell(
                        borderRadius: BorderRadius.circular(18),
                        onTap: () => context.push('/orders/${order.id}/live'),
                        child: Container(
                          constraints: const BoxConstraints(minHeight: 56),
                          decoration: BoxDecoration(
                            color: GebetaColors.green,
                            borderRadius: BorderRadius.circular(18),
                          ),
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Text(
                                'Track Live Order',
                                style: GebetaText.body(
                                  size: 16,
                                  weight: FontWeight.w700,
                                  color: GebetaColors.plumDark,
                                ),
                              ),
                              const SizedBox(width: 9),
                              const Icon(LucideIcons.arrowRight, size: 18, color: GebetaColors.plumDark),
                            ],
                          ),
                        ),
                      ),
                      const SizedBox(height: 10),
                      Wrap(
                        alignment: WrapAlignment.center,
                        spacing: 14,
                        children: [
                          _QuietLink('Back to Home', () => context.go('/')),
                          _QuietLink('View Order Details', () => context.push('/orders/${order.id}')),
                          _QuietLink('Order history', () => context.go('/orders')),
                        ],
                      ),
                    ],
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _DetailRow extends StatelessWidget {
  const _DetailRow({required this.label, required this.value, this.note});
  final String label;
  final String value;
  final String? note;

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(
          width: 112,
          child: Text(label, style: GebetaText.body(size: 12.5, color: GebetaColors.mutedInk)),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(value, style: GebetaText.body(size: 13, weight: FontWeight.w700)),
              if (note != null) ...[
                const SizedBox(height: 2),
                Text(note!, style: GebetaText.body(size: 11.5, color: GebetaColors.mutedInk)),
              ],
            ],
          ),
        ),
      ],
    );
  }
}

class _QuietLink extends StatelessWidget {
  const _QuietLink(this.label, this.onTap);
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return TextButton(
      onPressed: onTap,
      child: Text(
        label,
        style: GebetaText.body(
          size: 13,
          weight: FontWeight.w700,
          color: GebetaColors.ivory,
          decoration: TextDecoration.underline,
        ),
      ),
    );
  }
}
