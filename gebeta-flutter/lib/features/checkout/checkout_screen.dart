import 'dart:convert';
import 'dart:math' as math;

import 'dart:async';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/foundation.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/data/catalog_data.dart';
import '../../core/models/models.dart';
import '../../core/services/gebeta_repository.dart';
import '../../core/state/gebeta_state.dart';
import '../../core/theme/gebeta_theme.dart';
import '../../core/theme/gebeta_tokens.dart';
import '../../core/utils/commerce.dart';
import '../../core/utils/map_tiles.dart';
import '../../core/widgets/gebeta_image.dart';
import '../../core/widgets/gebeta_widgets.dart';
import '../../core/widgets/journey_frame.dart';

class CheckoutScreen extends StatefulWidget {
  const CheckoutScreen({super.key, this.isReview = false});

  final bool isReview;

  @override
  State<CheckoutScreen> createState() => _CheckoutScreenState();
}

class _CheckoutScreenState extends State<CheckoutScreen> {
  final _scroll = ScrollController();
  late CheckoutDraft _draft;
  late TextEditingController _nameCtrl;
  late TextEditingController _phoneCtrl;
  late TextEditingController _addrCtrl;
  late String _requestId;

  bool _methodsOpen = false;
  bool _busy = false;
  bool _uploading = false;
  bool _detectingLocation = false;
  bool _copied = false;
  bool _placed = false;
  String _error = '';
  String _errorTarget = 'delivery';

  @override
  void initState() {
    super.initState();
    _draft = GebetaRepository.instance.getCheckoutDraft();
    _requestId = GebetaRepository.instance.checkoutRequestId();
    final acc = context.read<GebetaAccountState>();
    if (_draft.name.isEmpty && acc.name.isNotEmpty) {
      _draft = _draft.copyWith(name: acc.name);
    }
    if (_draft.phone.isEmpty && acc.phone.isNotEmpty) {
      _draft = _draft.copyWith(phone: acc.phone);
    }
    _nameCtrl = TextEditingController(text: _draft.name);
    _phoneCtrl = TextEditingController(text: _draft.phone);
    _addrCtrl = TextEditingController(text: _draft.address);
  }

  @override
  void dispose() {
    _scroll.dispose();
    _nameCtrl.dispose();
    _phoneCtrl.dispose();
    _addrCtrl.dispose();
    super.dispose();
  }

  void _patch(CheckoutDraft next) {
    setState(() {
      _draft = next;
      _error = '';
    });
    GebetaRepository.instance.saveCheckoutDraft(next);
  }

  Future<void> _pickReceipt() async {
    setState(() {
      _uploading = true;
      _error = '';
      _errorTarget = 'payment';
    });
    try {
      final files = await FilePicker.pickFiles(
        type: FileType.custom,
        allowedExtensions: const ['jpg', 'jpeg', 'png', 'pdf'],
      );
      final file = files.isNotEmpty ? files.first : null;
      final bytes = await file?.readAsBytes();
      if (file != null && bytes != null) {
        final type = receiptTypeFromName(file.name);
        final uri = buildReceiptDataUri(type, bytes);
        _patch(_draft.copyWith(receipt: uri));
      }
    } catch (e) {
      setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _uploading = false);
    }
  }

  Future<void> _detectLiveLocation() async {
    if (_detectingLocation) return;
    setState(() {
      _detectingLocation = true;
      _error = '';
    });
    try {
      final loc = await GebetaRepository.instance.detectLiveLocation();
      if (!mounted) return;
      final addr = loc.address.length > 300 ? loc.address.substring(0, 300) : loc.address;
      _addrCtrl.text = addr;
      _patch(_draft.copyWith(location: loc, address: addr));
      _openMapPicker(initialOverride: loc);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _errorTarget = 'delivery';
        _error = e.toString().replaceFirst('Exception: ', '');
      });
      _openMapPicker();
    } finally {
      if (mounted) setState(() => _detectingLocation = false);
    }
  }

  void _openMapPicker({DeliveryLocation? initialOverride}) {
    showGebetaSheet<void>(
      context: context,
      title: 'Select Location',
      icon: LucideIcons.mapPin,
      builder: (sheetCtx) => _LocationPickerBody(
        initial: initialOverride ?? _draft.location,
        onConfirm: (loc) {
          final addr = loc.address.length > 300 ? loc.address.substring(0, 300) : loc.address;
          _addrCtrl.text = addr;
          _patch(_draft.copyWith(location: loc, address: addr));
          Navigator.of(sheetCtx).pop();
        },
      ),
    );
  }

  void _continueToReview(String pricingError) {
    try {
      GebetaRepository.instance.validateDeliveryFields(_draft);
    } catch (e) {
      setState(() {
        _errorTarget = 'delivery';
        _error = e.toString().replaceFirst('Exception: ', '');
      });
      _scroll.animateTo(0, duration: const Duration(milliseconds: 250), curve: Curves.easeOut);
      return;
    }
    try {
      GebetaRepository.instance.validateCheckout(_draft);
      if (pricingError.isNotEmpty) throw Exception(pricingError);
      context.push('/checkout?stage=review');
    } catch (e) {
      setState(() {
        _errorTarget = 'payment';
        _error = e.toString().replaceFirst('Exception: ', '');
      });
    }
  }

  Future<void> _showAuthRequiredDialog() async {
    await showDialog<void>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: const Text(
          'Sign in to order',
          style: TextStyle(fontWeight: FontWeight.w700),
        ),
        content: const Text(
          'Please log in or create an account to complete your order. You can close this dialog to keep browsing.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(),
            child: const Text('Close'),
          ),
          OutlinedButton(
            onPressed: () {
              Navigator.of(dialogContext).pop();
              context.push('/signup');
            },
            child: const Text('Sign up'),
          ),
          FilledButton(
            onPressed: () {
              Navigator.of(dialogContext).pop();
              context.push('/login');
            },
            child: const Text('Log in'),
          ),
        ],
      ),
    );
  }

  Future<bool> _placeOrder() async {
    if (_busy) return false;
    setState(() {
      _busy = true;
      _error = '';
    });
    final shopping = context.read<GebetaShoppingState>();
    final ordersState = context.read<GebetaOrdersState>();
    final account = context.read<GebetaAccountState>();
    final cartSnapshot = shopping.cart.toList();
    try {
      if (!account.isSignedIn) {
        if (mounted) {
          setState(() => _busy = false);
          await _showAuthRequiredDialog();
        }
        return false;
      }
      if (cartSnapshot.isEmpty) {
        throw Exception('Your cart is empty.');
      }
      String? targetOrderId;
      // Await authoritative backend checkout placement BEFORE navigating or clearing cart.
      final apiResult = await GebetaRepository.instance.placeOrderWithApi(
        requestId: _requestId,
        address: _draft.address,
        zone: _draft.zone,
        customerName: _draft.name,
        customerPhone: _draft.phone,
        paymentMethod: _draft.method,
        paymentProvider: _draft.provider,
        promoCode: _draft.promo.isNotEmpty ? _draft.promo : null,
        items: cartSnapshot
            .map((item) => {
                  'productId': item.product.id,
                  'quantity': item.quantity,
                })
            .toList(),
      );
      final cached = GebetaRepository.instance.cacheApiCheckout(apiResult);
      String? checkoutId;
      final checkout = apiResult['checkout'];
      if (checkout is Map<String, dynamic> && checkout['id'] is String) {
        checkoutId = checkout['id'] as String;
      }
      if (cached.isNotEmpty) {
        targetOrderId = cached.first.id;
      } else if (checkoutId != null) {
        targetOrderId = checkoutId;
      }
      if (targetOrderId == null || targetOrderId.isEmpty) {
        throw Exception('Order could not be confirmed by the server. Please try again.');
      }

      final orderedShort = shopping.cart.isNotEmpty ? shopping.cart.first.product.short : 'your order';
      _placed = true;
      shopping.clearCartAndMarkOrdered(orderedShort);
      ordersState.markCelebrate(targetOrderId);
      ordersState.refresh();
      GebetaRepository.instance.completeCheckoutAttempt();

      // For Chapa orders, initialize hosted checkout through Gebeta's shared backend and redirect.
      if (_draft.method == 'Chapa' && checkoutId != null) {
        final returnUrl = kIsWeb
            ? '${Uri.base.origin}/#/order-placed/$targetOrderId'
            : 'https://gebetamarket.vercel.app/checkout/chapa-return?checkoutId=$checkoutId&source=app';
        final chapaInit = await GebetaRepository.instance.initializeChapaWithApi(
          checkoutId: checkoutId,
          returnUrl: returnUrl,
        );
        final checkoutUrl = chapaInit['checkoutUrl']?.toString();
        if (checkoutUrl != null && checkoutUrl.isNotEmpty) {
          final uri = Uri.tryParse(checkoutUrl);
          if (uri != null) {
            await launchUrl(
              uri,
              mode: LaunchMode.platformDefault,
              webOnlyWindowName: '_self',
            );
            return true;
          }
        }
      }

      if (mounted) {
        context.go('/order-placed/$targetOrderId');
      }
      return true;
    } catch (e) {
      if (mounted) {
        setState(() {
          _busy = false;
          _error = e.toString().replaceFirst('Exception: ', '');
        });
      }
      return false;
    }
  }

  @override
  Widget build(BuildContext context) {
    final shopping = context.watch<GebetaShoppingState>();
    final cart = shopping.cart;
    final review = widget.isReview;
    final activeIdx = review ? 1 : 0;

    DeliveryQuote? totals;
    String pricingError = '';
    try {
      totals = GebetaRepository.instance.quoteCheckout(cart, _draft.zone, _draft.promo);
    } catch (e) {
      pricingError = e.toString().replaceFirst('Exception: ', '');
    }

    final provider = transferProviders.cast<TransferProvider?>().firstWhere(
          (p) => p!.id == _draft.provider,
          orElse: () => null,
        );

    final footer = (totals != null && cart.isNotEmpty)
        ? (review
            ? _SwipeToConfirmButton(
                total: totals.total,
                isTransfer: _draft.method == 'Direct Bank Transfer',
                disabled: _busy || _uploading,
                onComplete: _placeOrder,
              )
            : Row(
                children: [
                  Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Total', style: GebetaText.body(size: 11, color: GebetaColors.mutedInk)),
                      Text(
                        formatPrice(totals.total),
                        style: GebetaText.body(
                          size: 18,
                          weight: FontWeight.w700,
                          color: GebetaColors.plum,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: GebetaPrimaryButton(
                      label: 'Continue to Review',
                      disabled: _busy || _uploading,
                      onPressed: () => _continueToReview(pricingError),
                    ),
                  ),
                ],
              ))
        : null;

    return JourneyFrame(
      title: review ? 'Review your order' : 'Delivery & Payment',
      eyebrow: 'SECURE CHECKOUT',
      backLabel: review ? 'Back to delivery and payment' : 'Back to cart',
      onBack: () => context.canPop() ? context.pop() : context.go('/cart'),
      action: const Icon(LucideIcons.shieldCheck, size: 22, color: GebetaColors.greenDark),
      activeTab: 'cart',
      scrollController: _scroll,
      footer: footer,
      children: [
        // Step progress indicator
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 12),
          child: Row(
            children: [
              _StepNode(
                index: 1,
                label: 'Delivery & Payment',
                active: activeIdx == 0,
                done: activeIdx > 0,
                onTap: activeIdx > 0 ? () => context.pop() : null,
              ),
              Expanded(
                child: Container(
                  height: 2,
                  margin: const EdgeInsets.only(bottom: 18),
                  color: activeIdx >= 1 ? GebetaColors.plum : GebetaColors.line,
                ),
              ),
              _StepNode(
                index: 2,
                label: 'Review',
                active: activeIdx == 1,
                done: false,
              ),
            ],
          ),
        ),
        if (cart.isEmpty && !_placed)
          GebetaEmptyCard(
            icon: LucideIcons.shoppingBag,
            title: 'Your next favourite awaits.',
            body: 'Add something delicious to start checkout.',
            action: Column(
              children: [
                GebetaPrimaryButton(label: 'Explore the menu', onPressed: () => context.go('/menu')),
                TextButton(
                  onPressed: () => context.go('/orders'),
                  child: Text(
                    'View your orders',
                    style: GebetaText.body(size: 13, weight: FontWeight.w700, color: GebetaColors.plum),
                  ),
                ),
              ],
            ),
          )
        else if (review) ...[
          GebetaJourneyCard(
            children: [
              GebetaCardHeading(
                icon: LucideIcons.shoppingBag,
                title: 'Your order',
                action: 'Edit cart',
                onAction: () => context.go('/cart'),
              ),
              if (totals != null)
                for (final group in totals.groups) ...[
                  Text(
                    group.name,
                    style: GebetaText.body(size: 12.5, weight: FontWeight.w700, color: GebetaColors.mutedInk),
                  ),
                  for (final item in group.items)
                    Row(
                      children: [
                        Container(
                          width: 54,
                          height: 54,
                          decoration: BoxDecoration(
                            color: GebetaColors.forProductTone(item.product.tone),
                            borderRadius: BorderRadius.circular(12),
                          ),
                          padding: const EdgeInsets.all(4),
                          child: GebetaImage(src: item.product.image),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(item.product.name, style: GebetaText.body(size: 13.5, weight: FontWeight.w700)),
                              Text(
                                '${item.quantity} × ${formatPrice(item.unitPrice)}',
                                style: GebetaText.body(size: 12, color: GebetaColors.mutedInk),
                              ),
                            ],
                          ),
                        ),
                        Text(
                          formatPrice(item.quantity * item.unitPrice),
                          style: GebetaText.body(size: 13.5, weight: FontWeight.w700, color: GebetaColors.plum),
                        ),
                      ],
                    ),
                ],
            ],
          ),
          if (totals != null)
            _RoutePreviewCard(groups: totals.groups, address: _draft.address),
          GebetaJourneyCard(
            children: [
              GebetaCardHeading(
                icon: LucideIcons.mapPin,
                title: 'Delivery information',
                action: 'Edit',
                onAction: () => context.pop(),
              ),
              Text(_draft.name, style: GebetaText.body(size: 14, weight: FontWeight.w700)),
              Text(_draft.phone, style: GebetaText.body(size: 13, color: GebetaColors.mutedInk)),
              Text(_draft.address, style: GebetaText.body(size: 13, color: GebetaColors.mutedInk, height: 1.4)),
              if (_draft.location != null)
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                  decoration: BoxDecoration(
                    color: GebetaColors.greenSoft,
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(LucideIcons.mapPin, size: 14, color: GebetaColors.greenDark),
                      const SizedBox(width: 6),
                      Text(
                        '${_draft.location!.lat.toStringAsFixed(5)}, ${_draft.location!.lng.toStringAsFixed(5)}',
                        style: GebetaText.body(size: 11.5, weight: FontWeight.w700, color: GebetaColors.greenDark),
                      ),
                    ],
                  ),
                ),
              Text('${_draft.zone} delivery zone', style: GebetaText.body(size: 12, color: GebetaColors.mutedInk)),
            ],
          ),
          GebetaJourneyCard(
            children: [
              GebetaCardHeading(
                icon: LucideIcons.creditCard,
                title: 'Payment',
                action: 'Edit',
                onAction: () => context.pop(),
              ),
              Text(
                _draft.method == 'Chapa' ? 'Chapa' : (provider?.name ?? 'Bank transfer'),
                style: GebetaText.body(size: 14, weight: FontWeight.w700),
              ),
              Text(
                _draft.method == 'Chapa'
                    ? 'You will be redirected to Chapa to pay securely and verify your order.'
                    : 'Your receipt will be submitted for seller verification. Payment is not confirmed yet.',
                style: GebetaText.body(size: 13, color: GebetaColors.mutedInk, height: 1.45),
              ),
              if (_draft.method != 'Chapa' && _draft.receipt != null)
                ReceiptPreview(receipt: _draft.receipt!),
            ],
          ),
          if (totals != null)
            GebetaJourneyCard(
              children: [
                Text(
                  '${shopping.cartCount} ITEM${shopping.cartCount == 1 ? '' : 'S'} · ${totals.groups.length} STORE${totals.groups.length == 1 ? '' : 'S'}',
                  style: GebetaText.body(
                    size: 9,
                    weight: FontWeight.w800,
                    color: GebetaColors.greenDark,
                    letterSpacing: 1.4,
                  ),
                ),
                const GebetaCardHeading(title: 'Order summary'),
                GebetaSummaryLine(label: 'Subtotal', value: formatPrice(totals.subtotal)),
                GebetaSummaryLine(label: 'Delivery', value: formatPrice(totals.delivery)),
                if (totals.discount > 0)
                  GebetaSummaryLine(
                    label: 'Promo · ${totals.promotion.code}',
                    value: '−${formatPrice(totals.discount)}',
                    isGreen: true,
                  ),
                const GebetaSummaryLine(label: 'Service fee', value: 'Free', isGreen: true),
                const Divider(color: GebetaColors.line, height: 6),
                GebetaSummaryLine(label: 'Total', value: formatPrice(totals.total), strong: true),
              ],
            ),
          if (_error.isNotEmpty) GebetaErrorNote(_error),
        ] else ...[
          // Delivery info card
          GebetaJourneyCard(
            children: [
              const GebetaCardHeading(icon: LucideIcons.mapPin, title: 'Delivery information'),
              JourneyField(
                label: 'Full Name',
                icon: LucideIcons.userRound,
                controller: _nameCtrl,
                placeholder: 'Your full name',
                textCapitalization: TextCapitalization.words,
                onChanged: (v) => _patch(_draft.copyWith(name: v)),
              ),
              JourneyField(
                label: 'Phone Number',
                icon: LucideIcons.phone,
                controller: _phoneCtrl,
                placeholder: '+251 911 234 567',
                keyboardType: TextInputType.phone,
                onChanged: (v) => _patch(_draft.copyWith(phone: v)),
              ),
              JourneyField(
                label: 'Delivery Address',
                icon: LucideIcons.home,
                controller: _addrCtrl,
                placeholder: 'Street, building or nearby landmark',
                maxLines: 2,
                onChanged: (v) => _patch(_draft.copyWith(address: v)),
              ),
              Row(
                children: [
                  Expanded(
                    child: InkWell(
                      borderRadius: BorderRadius.circular(13),
                      onTap: _detectingLocation ? null : _detectLiveLocation,
                      child: Container(
                        constraints: const BoxConstraints(minHeight: 48),
                        padding: const EdgeInsets.symmetric(horizontal: 10),
                        decoration: BoxDecoration(
                          color: _detectingLocation
                              ? GebetaColors.plum.withValues(alpha: 0.72)
                              : GebetaColors.plum,
                          borderRadius: BorderRadius.circular(13),
                        ),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            if (_detectingLocation)
                              const SizedBox(
                                width: 15,
                                height: 15,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                  color: GebetaColors.white,
                                ),
                              )
                            else
                              const Icon(LucideIcons.locateFixed, size: 16, color: GebetaColors.white),
                            const SizedBox(width: 6),
                            Flexible(
                              child: Text(
                                _detectingLocation ? 'Detecting...' : 'Detect My Location',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: GebetaText.body(
                                  size: 12,
                                  weight: FontWeight.w700,
                                  color: GebetaColors.white,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: InkWell(
                      borderRadius: BorderRadius.circular(13),
                      onTap: _openMapPicker,
                      child: Container(
                        constraints: const BoxConstraints(minHeight: 48),
                        padding: const EdgeInsets.symmetric(horizontal: 10),
                        decoration: BoxDecoration(
                          color: GebetaColors.paper,
                          borderRadius: BorderRadius.circular(13),
                          border: Border.all(color: GebetaColors.plum),
                        ),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            const Icon(LucideIcons.mapPin, size: 16, color: GebetaColors.plum),
                            const SizedBox(width: 6),
                            Flexible(
                              child: Text(
                                'Select on Map',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: GebetaText.body(
                                  size: 12,
                                  weight: FontWeight.w700,
                                  color: GebetaColors.plum,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ],
              ),
              if (_draft.location != null)
                Container(
                  padding: const EdgeInsets.only(left: 12),
                  decoration: BoxDecoration(
                    color: GebetaColors.greenSoft,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Row(
                    children: [
                      const Icon(LucideIcons.mapPin, size: 16, color: GebetaColors.greenDark),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Padding(
                          padding: const EdgeInsets.symmetric(vertical: 8),
                          child: Text(
                            _draft.location!.address,
                            style: GebetaText.body(
                              size: 12,
                              weight: FontWeight.w500,
                              color: GebetaColors.greenDark,
                            ),
                          ),
                        ),
                      ),
                      IconButton(
                        onPressed: () => _patch(_draft.copyWith(clearLocation: true)),
                        icon: const Icon(LucideIcons.x, size: 15, color: GebetaColors.greenDark),
                      ),
                    ],
                  ),
                ),
              if (_error.isNotEmpty && _errorTarget == 'delivery') GebetaErrorNote(_error),
            ],
          ),
          // Payment method card
          GebetaJourneyCard(
            children: [
              const GebetaCardHeading(icon: LucideIcons.creditCard, title: 'Payment method'),
              InkWell(
                borderRadius: BorderRadius.circular(13),
                onTap: () => setState(() => _methodsOpen = !_methodsOpen),
                child: Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(13),
                    border: Border.all(color: GebetaColors.plum),
                  ),
                  child: Row(
                    children: [
                      _PaymentBadge(isChapa: _draft.method == 'Chapa'),
                      const SizedBox(width: 11),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              _draft.method,
                              style: GebetaText.body(size: 14, weight: FontWeight.w700, color: GebetaColors.plum),
                            ),
                            Text(
                              _draft.method == 'Chapa' ? 'Easy online payment' : 'Bank transfer',
                              style: GebetaText.body(size: 12, color: GebetaColors.mutedInk),
                            ),
                          ],
                        ),
                      ),
                      Icon(
                        _methodsOpen ? LucideIcons.chevronUp : LucideIcons.chevronDown,
                        size: 20,
                        color: GebetaColors.plum,
                      ),
                    ],
                  ),
                ),
              ),
              if (_methodsOpen)
                for (final method in const ['Chapa', 'Direct Bank Transfer'])
                  InkWell(
                    borderRadius: BorderRadius.circular(13),
                    onTap: () {
                      _patch(_draft.copyWith(method: method, clearProvider: true, clearReceipt: true));
                      setState(() => _methodsOpen = false);
                    },
                    child: Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(13),
                        border: Border.all(color: GebetaColors.line),
                      ),
                      child: Row(
                        children: [
                          _PaymentBadge(isChapa: method == 'Chapa', small: true),
                          const SizedBox(width: 11),
                          Expanded(
                            child: Text(method, style: GebetaText.body(size: 13.5, weight: FontWeight.w700)),
                          ),
                          Container(
                            width: 20,
                            height: 20,
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              color: _draft.method == method ? GebetaColors.plum : GebetaColors.white,
                              border: Border.all(
                                color: _draft.method == method ? GebetaColors.plum : GebetaColors.fieldBorder,
                              ),
                            ),
                            child: _draft.method == method
                                ? const Icon(LucideIcons.check, size: 12, color: GebetaColors.white)
                                : null,
                          ),
                        ],
                      ),
                    ),
                  ),
              if (_draft.method == 'Chapa')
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
                      const Icon(LucideIcons.shieldCheck, size: 17, color: GebetaColors.greenDark),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          'Pay securely with Chapa (Telebirr, CBE Birr, cards & banks). Payment is verified server-side after checkout.',
                          style: GebetaText.body(size: 12, color: GebetaColors.ink),
                        ),
                      ),
                    ],
                  ),
                )
              else ...[
                Text('Choose your transfer provider', style: GebetaText.body(size: 13, weight: FontWeight.w700)),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: transferProviders.map((item) {
                    final selected = _draft.provider == item.id;
                    return FractionallySizedBox(
                      widthFactor: 0.48,
                      child: InkWell(
                        borderRadius: BorderRadius.circular(13),
                        onTap: () {
                          _patch(_draft.copyWith(provider: item.id, clearReceipt: true));
                          setState(() => _copied = false);
                        },
                        child: Container(
                          constraints: const BoxConstraints(minHeight: 52),
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                          decoration: BoxDecoration(
                            color: selected ? GebetaColors.plumSoft : GebetaColors.paper,
                            borderRadius: BorderRadius.circular(13),
                            border: Border.all(
                              color: selected ? GebetaColors.plum : GebetaColors.line,
                            ),
                          ),
                          child: Row(
                            children: [
                              const Icon(LucideIcons.banknote, size: 18, color: GebetaColors.plum),
                              const SizedBox(width: 8),
                              Expanded(
                                child: Text(
                                  item.name,
                                  style: GebetaText.body(size: 11.5, weight: FontWeight.w700),
                                ),
                              ),
                              if (selected)
                                const Icon(LucideIcons.check, size: 15, color: GebetaColors.plum),
                            ],
                          ),
                        ),
                      ),
                    );
                  }).toList(),
                ),
              ],
            ],
          ),
          if (_draft.method == 'Direct Bank Transfer' && provider != null)
            GebetaJourneyCard(
              children: [
                Row(
                  children: [
                    const _PaymentBadge(isChapa: false),
                    const SizedBox(width: 11),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(provider.name, style: GebetaText.body(size: 14.5, weight: FontWeight.w700)),
                          Text(provider.bank, style: GebetaText.body(size: 12, color: GebetaColors.mutedInk)),
                        ],
                      ),
                    ),
                    const Icon(LucideIcons.check, size: 19, color: GebetaColors.greenDark),
                  ],
                ),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: GebetaColors.search,
                    borderRadius: BorderRadius.circular(13),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Account Number', style: GebetaText.body(size: 11.5, color: GebetaColors.mutedInk)),
                      Row(
                        children: [
                          Expanded(
                            child: SelectableText(
                              provider.number,
                              style: GebetaText.body(size: 17, weight: FontWeight.w700),
                            ),
                          ),
                          IconButton(
                            onPressed: () async {
                              await Clipboard.setData(ClipboardData(text: provider.number));
                              if (mounted) setState(() => _copied = true);
                            },
                            icon: Icon(
                              _copied ? LucideIcons.check : LucideIcons.copy,
                              size: 18,
                              color: _copied ? GebetaColors.greenDark : GebetaColors.plum,
                            ),
                          ),
                        ],
                      ),
                      Text('Account Holder', style: GebetaText.body(size: 11.5, color: GebetaColors.mutedInk)),
                      Text(provider.holder, style: GebetaText.body(size: 13.5, weight: FontWeight.w700)),
                      const SizedBox(height: 6),
                      Text('Amount to Pay', style: GebetaText.body(size: 11.5, color: GebetaColors.mutedInk)),
                      Text(
                        formatPrice(totals?.total ?? 0),
                        style: GebetaText.body(size: 17, weight: FontWeight.w700, color: GebetaColors.plum),
                      ),
                    ],
                  ),
                ),
                if (!transferDetailsConfigured)
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: GebetaColors.search,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: GebetaColors.line),
                    ),
                    child: Text(
                      'Transfer the exact order total to the selected Gebeta Marketplace account and upload your receipt. Your payment will be reviewed by our team before confirmation.',
                      style: GebetaText.body(size: 12.5, color: GebetaColors.mutedInk),
                    ),
                  ),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: GebetaColors.fieldBorder),
                  ),
                  child: Column(
                    children: [
                      if (_draft.receipt != null)
                        Stack(
                          children: [
                            ReceiptPreview(receipt: _draft.receipt!),
                            Positioned(
                              right: 0,
                              top: 0,
                              child: IconButton(
                                onPressed: () => _patch(_draft.copyWith(clearReceipt: true)),
                                icon: Container(
                                  width: 28,
                                  height: 28,
                                  decoration: const BoxDecoration(
                                    color: GebetaColors.plumDark,
                                    shape: BoxShape.circle,
                                  ),
                                  child: const Icon(LucideIcons.x, size: 15, color: GebetaColors.white),
                                ),
                              ),
                            ),
                          ],
                        )
                      else
                        const Icon(LucideIcons.cloudUpload, size: 29, color: GebetaColors.plum),
                      const SizedBox(height: 10),
                      GebetaOutlineButton(
                        label: _uploading
                            ? 'Opening receipt…'
                            : (_draft.receipt != null ? 'Replace Payment Receipt' : 'Upload Payment Receipt'),
                        disabled: _uploading,
                        onPressed: _pickReceipt,
                      ),
                      const SizedBox(height: 6),
                      Text(
                        'JPG, PNG or PDF, up to 5 MB',
                        style: GebetaText.body(size: 11.5, color: GebetaColors.mutedInk),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          if ((_error.isNotEmpty && _errorTarget == 'payment') || pricingError.isNotEmpty)
            GebetaErrorNote(_error.isNotEmpty ? _error : pricingError),
        ],
        Center(
          child: Text(
            'Prepared with care. Delivered by Gebeta.',
            style: GebetaText.body(size: 11.5, color: GebetaColors.mutedInk),
          ),
        ),
      ],
    );
  }
}

class _StepNode extends StatelessWidget {
  const _StepNode({
    required this.index,
    required this.label,
    required this.active,
    required this.done,
    this.onTap,
  });

  final int index;
  final String label;
  final bool active;
  final bool done;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final color = (active || done) ? GebetaColors.plum : GebetaColors.line;
    final child = Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 28,
          height: 28,
          decoration: BoxDecoration(
            color: (active || done) ? GebetaColors.plum : GebetaColors.paper,
            shape: BoxShape.circle,
            border: Border.all(color: color),
          ),
          alignment: Alignment.center,
          child: done
              ? const Icon(LucideIcons.check, size: 14, color: GebetaColors.white)
              : Text(
                  '$index',
                  style: GebetaText.body(
                    size: 12,
                    weight: FontWeight.w700,
                    color: active ? GebetaColors.white : GebetaColors.mutedInk,
                  ),
                ),
        ),
        const SizedBox(height: 5),
        Text(
          label,
          style: GebetaText.body(
            size: 11.5,
            weight: (active || done) ? FontWeight.w700 : FontWeight.w400,
            color: (active || done) ? GebetaColors.plum : GebetaColors.mutedInk,
          ),
        ),
      ],
    );
    return onTap != null ? InkWell(onTap: onTap, child: child) : child;
  }
}

class _PaymentBadge extends StatelessWidget {
  const _PaymentBadge({required this.isChapa, this.small = false});
  final bool isChapa;
  final bool small;

  @override
  Widget build(BuildContext context) {
    final s = small ? 34.0 : 40.0;
    return Container(
      width: s,
      height: s,
      decoration: BoxDecoration(
        color: isChapa ? GebetaColors.greenSoft : GebetaColors.plumSoft,
        borderRadius: BorderRadius.circular(11),
      ),
      alignment: Alignment.center,
      child: isChapa
          ? Text('C', style: GebetaText.display(size: 17, color: GebetaColors.greenDark))
          : Icon(LucideIcons.banknote, size: small ? 18 : 22, color: GebetaColors.plum),
    );
  }
}

class ReceiptPreview extends StatelessWidget {
  const ReceiptPreview({super.key, required this.receipt});
  final String receipt;

  @override
  Widget build(BuildContext context) {
    if (receipt.startsWith('data:application/pdf;base64,')) {
      return Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: GebetaColors.white,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: GebetaColors.line),
        ),
        child: Row(
          children: [
            const Icon(LucideIcons.fileText, size: 22, color: GebetaColors.plum),
            const SizedBox(width: 10),
            Text('PDF payment receipt attached', style: GebetaText.body(size: 12.5, weight: FontWeight.w700)),
          ],
        ),
      );
    }
    try {
      final bytes = base64Decode(receipt.substring(receipt.indexOf(',') + 1));
      return ClipRRect(
        borderRadius: BorderRadius.circular(12),
        child: Image.memory(bytes, height: 150, width: double.infinity, fit: BoxFit.contain),
      );
    } catch (_) {
      return const SizedBox.shrink();
    }
  }
}

class _SwipeToConfirmButton extends StatefulWidget {
  const _SwipeToConfirmButton({
    required this.total,
    required this.isTransfer,
    required this.disabled,
    required this.onComplete,
  });

  final num total;
  final bool isTransfer;
  final bool disabled;
  final Future<bool> Function() onComplete;

  @override
  State<_SwipeToConfirmButton> createState() => _SwipeToConfirmButtonState();
}

class _SwipeToConfirmButtonState extends State<_SwipeToConfirmButton> {
  double _offset = 0;
  bool _saving = false;
  bool _error = false;

  Future<void> _complete(double maxOffset) async {
    if (_saving || widget.disabled) return;
    setState(() {
      _saving = true;
      _error = false;
      _offset = maxOffset;
    });
    HapticFeedback.mediumImpact();
    final ok = await widget.onComplete();
    if (!ok && mounted) {
      setState(() {
        _saving = false;
        _error = true;
        _offset = 0;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final label = '${widget.isTransfer ? 'Swipe or tap to place order' : 'Swipe or tap to save order'} ${formatPrice(widget.total)}';
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        LayoutBuilder(builder: (_, constraints) {
          const track = 64.0;
          const thumb = 56.0;
          final maxOffset = math.max(0.0, constraints.maxWidth - track);
          return GestureDetector(
            onTap: () => _complete(maxOffset),
            onHorizontalDragUpdate: (details) {
              if (_saving || widget.disabled) return;
              setState(() {
                _offset = (_offset + details.delta.dx).clamp(0.0, maxOffset);
              });
            },
            onHorizontalDragEnd: (_) {
              if (_offset >= maxOffset * 0.8) {
                _complete(maxOffset);
              } else {
                setState(() => _offset = 0);
              }
            },
            child: Opacity(
              opacity: widget.disabled ? 0.6 : 1,
              child: Container(
                height: track,
                decoration: BoxDecoration(
                  color: GebetaColors.plumDark,
                  borderRadius: BorderRadius.circular(track / 2),
                  border: _error ? Border.all(color: GebetaColors.error, width: 2) : null,
                ),
                clipBehavior: Clip.antiAlias,
                child: Stack(
                  children: [
                    Container(
                      width: _offset + track,
                      height: track,
                      decoration: BoxDecoration(
                        color: GebetaColors.plum,
                        borderRadius: BorderRadius.circular(track / 2),
                      ),
                    ),
                    Center(
                      child: Padding(
                        padding: const EdgeInsets.only(left: track, right: 16),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Flexible(
                              child: Text(
                                label,
                                maxLines: 2,
                                textAlign: TextAlign.center,
                                style: GebetaText.body(
                                  size: 12.5,
                                  weight: FontWeight.w700,
                                  color: GebetaColors.white,
                                ),
                              ),
                            ),
                            const SizedBox(width: 6),
                            const Icon(LucideIcons.arrowRight, size: 16, color: GebetaColors.white),
                          ],
                        ),
                      ),
                    ),
                    Positioned(
                      left: 4 + _offset,
                      top: 4,
                      child: Container(
                        width: thumb,
                        height: thumb,
                        decoration: const BoxDecoration(
                          color: GebetaColors.orange,
                          shape: BoxShape.circle,
                        ),
                        child: _saving
                            ? const Center(
                                child: SizedBox(
                                  width: 22,
                                  height: 22,
                                  child: CircularProgressIndicator(
                                    strokeWidth: 2.4,
                                    color: GebetaColors.plumDark,
                                  ),
                                ),
                              )
                            : const Icon(LucideIcons.arrowRight, size: 23, color: GebetaColors.plumDark),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          );
        }),
        const SizedBox(height: 6),
        Text(
          _error
              ? 'We couldn’t place the order. Please try again.'
              : 'Review your total and delivery details before confirming.',
          textAlign: TextAlign.center,
          style: GebetaText.body(
            size: 11.5,
            weight: _error ? FontWeight.w700 : FontWeight.w400,
            color: _error ? GebetaColors.error : GebetaColors.mutedInk,
          ),
        ),
      ],
    );
  }
}

class _RoutePreviewCard extends StatelessWidget {
  const _RoutePreviewCard({required this.groups, required this.address});

  final List<DeliveryGroup> groups;
  final String address;

  @override
  Widget build(BuildContext context) {
    final min = groups.isEmpty ? 25 : groups.map((g) => g.minutes).reduce(math.min);
    final max = (groups.isEmpty ? 25 : groups.map((g) => g.minutes).reduce(math.max)) + 10;
    return Container(
      decoration: BoxDecoration(
        color: GebetaColors.paper,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: GebetaColors.line),
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          AspectRatio(
            aspectRatio: 360 / 150,
            child: CustomPaint(
              painter: _CheckoutRoutePainter(storeCount: groups.length),
            ),
          ),
          Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Estimated delivery $min–$max min',
                  style: GebetaText.body(size: 14, weight: FontWeight.w700),
                ),
                const SizedBox(height: 5),
                Row(
                  children: [
                    const Icon(LucideIcons.mapPin, size: 13, color: GebetaColors.mutedInk),
                    const SizedBox(width: 5),
                    Expanded(
                      child: Text(
                        address,
                        style: GebetaText.body(size: 12, color: GebetaColors.mutedInk),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                  decoration: BoxDecoration(
                    color: GebetaColors.plumSoft,
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(LucideIcons.bike, size: 14, color: GebetaColors.plum),
                      const SizedBox(width: 6),
                      Text(
                        'Delivered by Gebeta',
                        style: GebetaText.body(
                          size: 11,
                          weight: FontWeight.w700,
                          color: GebetaColors.plum,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _CheckoutRoutePainter extends CustomPainter {
  const _CheckoutRoutePainter({required this.storeCount});
  final int storeCount;

  @override
  void paint(Canvas canvas, Size size) {
    final sx = size.width / 360;
    final sy = size.height / 160;
    canvas.drawRect(Offset.zero & size, Paint()..color = GebetaColors.search);
    final blockPaint = Paint()..color = GebetaColors.paper;
    const blocks = [
      [8, 8, 74, 34],
      [101, 7, 93, 31],
      [214, 8, 56, 29],
      [288, 7, 62, 28],
      [9, 60, 67, 35],
      [102, 53, 82, 37],
      [221, 57, 116, 30],
      [10, 116, 92, 34],
      [126, 113, 77, 37],
      [239, 111, 101, 39],
    ];
    for (final b in blocks) {
      canvas.drawRRect(
        RRect.fromRectAndRadius(
          Rect.fromLTWH(b[0] * sx, b[1] * sy, b[2] * sx, b[3] * sy),
          const Radius.circular(9),
        ),
        blockPaint,
      );
    }
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromLTWH(117 * sx, 113 * sy, 86 * sx, 37 * sy),
        const Radius.circular(10),
      ),
      Paint()..color = GebetaColors.greenSoft,
    );
    final path = Path()
      ..moveTo(42 * sx, 121 * sy)
      ..cubicTo(80 * sx, 100 * sy, 130 * sx, 65 * sy, 238 * sx, 82 * sy)
      ..cubicTo(280 * sx, 90 * sy, 285 * sx, 42 * sy, 314 * sx, 42 * sy);
    canvas.drawPath(
      path,
      Paint()
        ..color = GebetaColors.plum
        ..style = PaintingStyle.stroke
        ..strokeWidth = 3
        ..strokeCap = StrokeCap.round,
    );
    canvas.drawCircle(Offset(42 * sx, 121 * sy), 12 * sx, Paint()..color = GebetaColors.plum);
    canvas.drawCircle(
      Offset(314 * sx, 42 * sy),
      14 * sx,
      Paint()..color = GebetaColors.orange.withValues(alpha: 0.3),
    );
    canvas.drawCircle(Offset(314 * sx, 42 * sy), 8 * sx, Paint()..color = GebetaColors.orange);
    canvas.drawCircle(Offset(314 * sx, 42 * sy), 3 * sx, Paint()..color = GebetaColors.white);
  }

  @override
  bool shouldRepaint(covariant _CheckoutRoutePainter old) => old.storeCount != storeCount;
}

class _LocationPickerBody extends StatefulWidget {
  const _LocationPickerBody({this.initial, required this.onConfirm});
  final DeliveryLocation? initial;
  final ValueChanged<DeliveryLocation> onConfirm;

  @override
  State<_LocationPickerBody> createState() => _LocationPickerBodyState();
}

class _LocationPickerBodyState extends State<_LocationPickerBody> {
  static const double _mapHeight = 280;
  late DeliveryLocation _selected;
  bool _busy = false;
  bool _locating = false;
  bool _searching = false;
  String _layer = 'street';
  String _error = '';
  bool _coordsOpen = false;
  int _zoom = 16;
  int _reverseSeq = 0;
  List<DeliveryLocation> _searchResults = const [];
  final TextEditingController _searchCtrl = TextEditingController();
  late TextEditingController _latCtrl;
  late TextEditingController _lngCtrl;

  @override
  void initState() {
    super.initState();
    _selected = widget.initial ??
        const DeliveryLocation(
          lat: 8.9971,
          lng: 38.7867,
          address: 'Bole, Addis Ababa',
        );
    _latCtrl = TextEditingController(text: _selected.lat.toStringAsFixed(5));
    _lngCtrl = TextEditingController(text: _selected.lng.toStringAsFixed(5));
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    _latCtrl.dispose();
    _lngCtrl.dispose();
    super.dispose();
  }

  Future<void> _select(double lat, double lng, {String? presetAddress}) async {
    final seq = ++_reverseSeq;
    setState(() {
      _busy = presetAddress == null;
      _error = '';
      _searchResults = const [];
      _selected = DeliveryLocation(
        lat: lat,
        lng: lng,
        address: presetAddress ?? '${lat.toStringAsFixed(5)}, ${lng.toStringAsFixed(5)}',
      );
      _latCtrl.text = lat.toStringAsFixed(5);
      _lngCtrl.text = lng.toStringAsFixed(5);
    });
    if (presetAddress != null) return;
    try {
      final resolved = await GebetaRepository.instance.reverseLocation(lat, lng);
      if (mounted && seq == _reverseSeq) {
        setState(() => _selected = resolved);
      }
    } catch (_) {
      if (mounted && seq == _reverseSeq) {
        setState(() => _error = 'Address lookup unavailable. You can still confirm this pin.');
      }
    } finally {
      if (mounted && seq == _reverseSeq) {
        setState(() => _busy = false);
      }
    }
  }

  Future<void> _detectHere() async {
    if (_locating) return;
    setState(() {
      _locating = true;
      _error = '';
    });
    try {
      final detected = await GebetaRepository.instance.detectLiveLocation();
      if (!mounted) return;
      await _select(detected.lat, detected.lng, presetAddress: detected.address);
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _locating = false);
    }
  }

  Future<void> _runSearch(String q) async {
    final trimmed = q.trim();
    if (trimmed.length < 2) {
      setState(() => _searchResults = const []);
      return;
    }
    setState(() {
      _searching = true;
      _error = '';
    });
    try {
      final items = await GebetaRepository.instance.searchLocations(trimmed);
      if (!mounted) return;
      setState(() => _searchResults = items);
    } catch (_) {
      if (!mounted) return;
      setState(() => _error = 'Search unavailable. Drag or tap the map instead.');
    } finally {
      if (mounted) setState(() => _searching = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Expanded(
              child: TextField(
                controller: _searchCtrl,
                textInputAction: TextInputAction.search,
                onSubmitted: _runSearch,
                decoration: InputDecoration(
                  hintText: 'Search landmark, street or area…',
                  isDense: true,
                  prefixIcon: const Icon(LucideIcons.search, size: 16),
                  suffixIcon: _searching
                      ? const Padding(
                          padding: EdgeInsets.all(10),
                          child: SizedBox(
                            width: 14,
                            height: 14,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          ),
                        )
                      : IconButton(
                          icon: const Icon(LucideIcons.arrowRight, size: 16),
                          onPressed: () => _runSearch(_searchCtrl.text),
                        ),
                  border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                ),
              ),
            ),
          ],
        ),
        if (_searchResults.isNotEmpty) ...[
          const SizedBox(height: 6),
          Container(
            constraints: const BoxConstraints(maxHeight: 150),
            decoration: BoxDecoration(
              color: GebetaColors.paper,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: GebetaColors.line),
            ),
            child: ListView.separated(
              shrinkWrap: true,
              itemCount: _searchResults.length,
              separatorBuilder: (_, _) => const Divider(height: 1),
              itemBuilder: (_, idx) {
                final item = _searchResults[idx];
                return ListTile(
                  dense: true,
                  leading: const Icon(LucideIcons.mapPin, size: 16, color: GebetaColors.plum),
                  title: Text(
                    item.address,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: GebetaText.body(size: 12),
                  ),
                  onTap: () => _select(item.lat, item.lng, presetAddress: item.address),
                );
              },
            ),
          ),
        ],
        const SizedBox(height: 8),
        Text(
          'Drag or tap the map to pin your exact doorstep.',
          style: GebetaText.body(size: 12.5, color: GebetaColors.mutedInk),
        ),
        const SizedBox(height: 8),
        LayoutBuilder(
          builder: (_, constraints) {
            final width = constraints.maxWidth > 0 ? constraints.maxWidth : 320.0;
            final view = tilesFor(
              _selected.lat,
              _selected.lng,
              _zoom,
              width,
              _mapHeight,
              layer: _layer,
            );
            return GestureDetector(
              onTapUp: (details) {
                final point = pointToCoordinate(
                  view.left + details.localPosition.dx,
                  view.top + details.localPosition.dy,
                  _zoom,
                );
                _select(point.lat, point.lng);
              },
              onPanUpdate: (details) {
                final center = worldPoint(_selected.lat, _selected.lng, _zoom);
                final next = pointToCoordinate(
                  center.x - details.delta.dx,
                  center.y - details.delta.dy,
                  _zoom,
                );
                setState(() {
                  _selected = DeliveryLocation(
                    lat: next.lat,
                    lng: next.lng,
                    address: _selected.address,
                  );
                  _latCtrl.text = next.lat.toStringAsFixed(5);
                  _lngCtrl.text = next.lng.toStringAsFixed(5);
                });
              },
              onPanEnd: (_) => _select(_selected.lat, _selected.lng),
              child: Container(
                height: _mapHeight,
                decoration: BoxDecoration(
                  color: GebetaColors.mapGround,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: GebetaColors.line),
                ),
                clipBehavior: Clip.antiAlias,
                child: Stack(
                  children: [
                    Positioned.fill(
                      child: CustomPaint(painter: const _CheckoutRoutePainter(storeCount: 1)),
                    ),
                    for (final tile in view.tiles)
                      Positioned(
                        left: tile.left,
                        top: tile.top,
                        width: tileSize,
                        height: tileSize,
                        child: Image.network(
                          tile.url,
                          fit: BoxFit.fill,
                          headers: const {'User-Agent': 'GebetaMarketplaceFlutter/1.0'},
                          errorBuilder: (_, _, _) => const SizedBox.shrink(),
                        ),
                      ),
                    Positioned(
                      left: width / 2 - 17,
                      top: _mapHeight / 2 - 34,
                      child: const IgnorePointer(
                        child: Icon(LucideIcons.mapPin, size: 34, color: GebetaColors.plum),
                      ),
                    ),
                    Positioned(
                      left: 8,
                      top: 8,
                      child: InkWell(
                        onTap: () => setState(
                          () => _layer = _layer == 'street' ? 'satellite' : 'street',
                        ),
                        borderRadius: BorderRadius.circular(999),
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                          decoration: BoxDecoration(
                            color: Colors.white.withValues(alpha: 0.94),
                            borderRadius: BorderRadius.circular(999),
                            border: Border.all(color: GebetaColors.line),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              const Icon(LucideIcons.layers, size: 13, color: GebetaColors.ink),
                              const SizedBox(width: 4),
                              Text(
                                _layer == 'street' ? 'Satellite' : 'Map',
                                style: GebetaText.body(size: 11, weight: FontWeight.w700),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                    Positioned(
                      right: 8,
                      top: 8,
                      child: Column(
                        children: [
                          _MapZoomBtn(
                            icon: _locating ? LucideIcons.loader : LucideIcons.locateFixed,
                            disabled: _locating,
                            onTap: _detectHere,
                          ),
                          const SizedBox(height: 6),
                          _MapZoomBtn(
                            icon: LucideIcons.plus,
                            disabled: _zoom >= 19,
                            onTap: () => setState(() => _zoom = (_zoom + 1).clamp(11, 19)),
                          ),
                          const SizedBox(height: 6),
                          _MapZoomBtn(
                            icon: LucideIcons.minus,
                            disabled: _zoom <= 11,
                            onTap: () => setState(() => _zoom = (_zoom - 1).clamp(11, 19)),
                          ),
                        ],
                      ),
                    ),
                    Positioned(
                      left: 0,
                      bottom: 0,
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
                        decoration: BoxDecoration(
                          color: Colors.white.withValues(alpha: 0.85),
                          borderRadius: const BorderRadius.only(topRight: Radius.circular(8)),
                        ),
                        child: Text(
                          '© Google Maps',
                          style: GebetaText.body(size: 9, color: GebetaColors.ink),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            );
          },
        ),
        const SizedBox(height: 10),
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Icon(LucideIcons.mapPin, size: 20, color: GebetaColors.plum),
            const SizedBox(width: 8),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    _busy ? 'Finding your address…' : _selected.address,
                    style: GebetaText.body(size: 13, weight: FontWeight.w700),
                  ),
                  Text(
                    '${_selected.lat.toStringAsFixed(5)}, ${_selected.lng.toStringAsFixed(5)} · ${_layer == 'street' ? 'Google Maps' : 'Satellite Hybrid'}',
                    style: GebetaText.body(size: 11, color: GebetaColors.mutedInk),
                  ),
                ],
              ),
            ),
          ],
        ),
        TextButton(
          onPressed: () => setState(() => _coordsOpen = !_coordsOpen),
          child: Text(
            'Enter coordinates instead',
            style: GebetaText.body(size: 12, weight: FontWeight.w700, color: GebetaColors.plum),
          ),
        ),
        if (_coordsOpen) ...[
          Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _latCtrl,
                  decoration: const InputDecoration(labelText: 'Latitude', isDense: true),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: TextField(
                  controller: _lngCtrl,
                  decoration: const InputDecoration(labelText: 'Longitude', isDense: true),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          GebetaOutlineButton(
            label: 'Move pin',
            onPressed: () {
              final lat = double.tryParse(_latCtrl.text.trim());
              final lng = double.tryParse(_lngCtrl.text.trim());
              if (lat == null || lng == null || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
                setState(() => _error = 'Enter valid geographic coordinates.');
                return;
              }
              _select(lat, lng);
            },
          ),
        ],
        if (_error.isNotEmpty) ...[
          const SizedBox(height: 6),
          GebetaErrorNote(_error),
        ],
        const SizedBox(height: 12),
        Row(
          children: [
            Expanded(
              child: GebetaOutlineButton(
                label: 'Cancel',
                onPressed: () => Navigator.of(context).pop(),
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: GebetaPrimaryButton(
                label: 'Confirm Location',
                arrow: false,
                onPressed: () {
                  final safeAddr = _selected.address.trim().isEmpty
                      ? '${_selected.lat.toStringAsFixed(5)}, ${_selected.lng.toStringAsFixed(5)}'
                      : _selected.address.trim();
                  widget.onConfirm(
                    DeliveryLocation(
                      lat: _selected.lat,
                      lng: _selected.lng,
                      address: safeAddr,
                    ),
                  );
                },
              ),
            ),
          ],
        ),
      ],
    );
  }
}

class _MapZoomBtn extends StatelessWidget {
  const _MapZoomBtn({required this.icon, required this.disabled, required this.onTap});
  final IconData icon;
  final bool disabled;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Opacity(
      opacity: disabled ? 0.5 : 1,
      child: Material(
        color: GebetaColors.white,
        borderRadius: BorderRadius.circular(12),
        child: InkWell(
          borderRadius: BorderRadius.circular(12),
          onTap: disabled ? null : onTap,
          child: Container(
            width: 40,
            height: 40,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: GebetaColors.line),
            ),
            child: Icon(icon, size: 18, color: GebetaColors.plum),
          ),
        ),
      ),
    );
  }
}
