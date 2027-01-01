import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:provider/provider.dart';

import '../../core/data/catalog_data.dart';
import '../../core/models/models.dart';
import '../../core/services/gebeta_repository.dart';
import '../../core/state/gebeta_state.dart';
import '../../core/theme/gebeta_theme.dart';
import '../../core/theme/gebeta_tokens.dart';
import '../../core/utils/commerce.dart';
import '../../core/widgets/gebeta_image.dart';
import '../../core/widgets/gebeta_widgets.dart';
import '../../core/widgets/marketplace_header.dart';

const double _kTotalBarHeight = 72;

class CartScreen extends StatefulWidget {
  const CartScreen({super.key});

  @override
  State<CartScreen> createState() => _CartScreenState();
}

class _CartScreenState extends State<CartScreen> {
  late CheckoutDraft _draft;
  late TextEditingController _promoCtrl;
  String _promoMessage = '';
  String? _addedId;
  Timer? _addedTimer;

  @override
  void initState() {
    super.initState();
    _draft = GebetaRepository.instance.getCheckoutDraft();
    _promoCtrl = TextEditingController(text: _draft.promo);
  }

  @override
  void dispose() {
    _addedTimer?.cancel();
    _promoCtrl.dispose();
    super.dispose();
  }

  void _quickAdd(Product product) {
    HapticFeedback.selectionClick();
    context.read<GebetaShoppingState>().addToCart(product);
    setState(() => _addedId = product.id);
    _addedTimer?.cancel();
    _addedTimer = Timer(const Duration(milliseconds: 1400), () {
      if (mounted) setState(() => _addedId = null);
    });
  }

  void _remove(CartItem item) {
    final shopping = context.read<GebetaShoppingState>();
    final idx = shopping.cart.indexWhere((e) => e.key == item.key);
    shopping.removeFromCart(item);
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          content: Text('${item.product.name} removed'),
          duration: const Duration(seconds: 5),
          backgroundColor: GebetaColors.plumDark,
          action: SnackBarAction(
            label: 'Undo',
            textColor: GebetaColors.orange,
            onPressed: () => shopping.restoreCartItem(item, idx < 0 ? 0 : idx),
          ),
        ),
      );
  }

  void _removeAll() {
    final shopping = context.read<GebetaShoppingState>();
    if (shopping.cart.isEmpty) return;
    final previous = shopping.cart.toList();
    final totalCount = shopping.cartCount;
    HapticFeedback.selectionClick();
    shopping.clearCart();
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          content: Text('Removed $totalCount item${totalCount == 1 ? '' : 's'} from cart'),
          duration: const Duration(seconds: 5),
          backgroundColor: GebetaColors.plumDark,
          action: SnackBarAction(
            label: 'Undo',
            textColor: GebetaColors.orange,
            onPressed: () => shopping.replaceCart(previous),
          ),
        ),
      );
  }

  void _applyPromo(List<CartItem> effectiveCart) {
    final result = promoDetails(effectiveCart, _promoCtrl.text);
    setState(() => _promoMessage = result.message);
    if (result.valid) {
      final next = _draft.copyWith(promo: result.code);
      GebetaRepository.instance.saveCheckoutDraft(next);
      setState(() => _draft = next);
    }
  }

  @override
  Widget build(BuildContext context) {
    final catalog = context.watch<GebetaCatalogState>();
    final shopping = context.watch<GebetaShoppingState>();
    final cart = shopping.cart;
    final count = shopping.cartCount;
    final keyboardOpen = MediaQuery.viewInsetsOf(context).bottom > 0;

    DeliveryQuote? totals;
    String pricingError = '';
    try {
      totals = GebetaRepository.instance.quoteCheckout(cart, _draft.zone, _draft.promo);
    } catch (e) {
      pricingError = e.toString().replaceFirst('Exception: ', '');
    }
    final effectiveCart = totals?.groups.expand((g) => g.items).toList() ?? cart;
    final recs = recommendationsFor(effectiveCart, catalog.products, 3);
    final storeCount = totals?.groups.length ?? 0;

    return MarketShell(
      activeTab: 'cart',
      builder: (ctx, controller, bottomSpace) {
        final showBar = cart.isNotEmpty && totals != null && !keyboardOpen;
        return Stack(
          children: [
            SingleChildScrollView(
              controller: controller,
              padding: EdgeInsets.fromLTRB(
                GebetaSpace.homeMargin,
                22,
                GebetaSpace.homeMargin,
                bottomSpace + (showBar ? _kTotalBarHeight : 0),
              ),
              child: Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 560),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      const GebetaEyebrow('GOOD CHOICES, ALL TOGETHER', green: true),
                      const SizedBox(height: 6),
                      const GebetaPageTitle('Your cart'),
                      const SizedBox(height: 6),
                      Text(
                        count > 0
                            ? '$count item${count == 1 ? '' : 's'} from $storeCount local store${storeCount == 1 ? '' : 's'}.'
                            : 'Your next favourite is waiting.',
                        style: GebetaText.body(size: 13, color: GebetaColors.mutedInk),
                      ),
                      const SizedBox(height: 6),
                      Row(
                        children: [
                          TextButton.icon(
                            onPressed: () {
                              catalog.clearMenuFilters();
                              context.go('/menu');
                            },
                            icon: const Icon(LucideIcons.arrowRight, size: 16, color: GebetaColors.plum),
                            label: Text(
                              'Keep exploring',
                              style: GebetaText.body(
                                size: 12,
                                weight: FontWeight.w700,
                                color: GebetaColors.plum,
                              ),
                            ),
                          ),
                          const Spacer(),
                          if (cart.isNotEmpty)
                            TextButton.icon(
                              onPressed: _removeAll,
                              icon: const Icon(LucideIcons.trash2, size: 15, color: Color(0xFFB42318)),
                              label: Text(
                                'Remove all',
                                style: GebetaText.body(
                                  size: 12,
                                  weight: FontWeight.w700,
                                  color: const Color(0xFFB42318),
                                ),
                              ),
                            ),
                        ],
                      ),
                      if (pricingError.isNotEmpty) ...[
                        GebetaErrorNote(pricingError),
                        const SizedBox(height: 12),
                      ],
                      if (cart.isEmpty) ...[
                        const SizedBox(height: 8),
                        GebetaEmptyCard(
                          icon: LucideIcons.shoppingBag,
                          title: 'A little room for something delicious.',
                          body: 'Explore independent Addis stores and add your favourites. We’ll group everything by store here.',
                          action: GebetaPrimaryButton(
                            label: 'Explore the menu',
                            onPressed: () => context.go('/menu'),
                          ),
                        ),
                        const SizedBox(height: 26),
                        const GebetaEyebrow('POPULAR RIGHT NOW', green: true),
                        const SizedBox(height: 6),
                        Text(
                          'A good place to start',
                          style: GebetaText.body(
                            size: 20,
                            weight: FontWeight.w500,
                            color: GebetaColors.plum,
                            letterSpacing: -0.5,
                          ),
                        ),
                        const SizedBox(height: 10),
                        _RecRow(recs: recs, addedId: _addedId, onQuickAdd: _quickAdd),
                      ] else ...[
                        const SizedBox(height: 8),
                        if (totals != null)
                          for (final group in totals.groups) ...[
                            _StoreGroupCard(
                              group: group,
                              onUpdate: (item, delta) {
                                HapticFeedback.selectionClick();
                                shopping.updateCartQuantity(item, delta);
                              },
                              onRemove: _remove,
                            ),
                            const SizedBox(height: 14),
                          ],
                        const SizedBox(height: 8),
                        const GebetaEyebrow('A LITTLE EXTRA GOOD', green: true),
                        const SizedBox(height: 4),
                        Text(
                          'Goes well with your order',
                          style: GebetaText.body(
                            size: 20,
                            weight: FontWeight.w500,
                            color: GebetaColors.plum,
                            letterSpacing: -0.5,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          'Suggestions refresh with your cart and never repeat what’s already in it.',
                          style: GebetaText.body(size: 12, color: GebetaColors.mutedInk),
                        ),
                        const SizedBox(height: 10),
                        _RecRow(recs: recs, addedId: _addedId, onQuickAdd: _quickAdd),
                        if (totals != null) ...[
                          const SizedBox(height: 22),
                          GebetaJourneyCard(
                            children: [
                              const GebetaEyebrow('YOUR ORDER', green: true),
                              Text(
                                'Cart summary',
                                style: GebetaText.body(
                                  size: 20,
                                  weight: FontWeight.w500,
                                  color: GebetaColors.plum,
                                  letterSpacing: -0.5,
                                ),
                              ),
                              Text(
                                'Promo code',
                                style: GebetaText.body(size: 12, weight: FontWeight.w700),
                              ),
                              Container(
                                constraints: const BoxConstraints(minHeight: 48),
                                decoration: BoxDecoration(
                                  color: GebetaColors.field,
                                  borderRadius: BorderRadius.circular(14),
                                  border: Border.all(color: GebetaColors.fieldBorder),
                                ),
                                child: Row(
                                  children: [
                                    const SizedBox(width: 12),
                                    const Icon(LucideIcons.ticketPercent, size: 17, color: GebetaColors.plum),
                                    const SizedBox(width: 8),
                                    Expanded(
                                      child: TextField(
                                        controller: _promoCtrl,
                                        textCapitalization: TextCapitalization.characters,
                                        onSubmitted: (_) => _applyPromo(effectiveCart),
                                        style: GebetaText.body(size: 13, weight: FontWeight.w500),
                                        decoration: InputDecoration(
                                          isDense: true,
                                          border: InputBorder.none,
                                          hintText: 'e.g. FRESH30',
                                          hintStyle: GebetaText.body(size: 13, color: GebetaColors.placeholder),
                                        ),
                                      ),
                                    ),
                                    InkWell(
                                      borderRadius: const BorderRadius.horizontal(right: Radius.circular(13)),
                                      onTap: () => _applyPromo(effectiveCart),
                                      child: Container(
                                        constraints: const BoxConstraints(minHeight: 48, minWidth: 68),
                                        padding: const EdgeInsets.symmetric(horizontal: 14),
                                        decoration: const BoxDecoration(
                                          color: GebetaColors.plum,
                                          borderRadius: BorderRadius.horizontal(right: Radius.circular(13)),
                                        ),
                                        alignment: Alignment.center,
                                        child: Text(
                                          'Apply',
                                          style: GebetaText.body(
                                            size: 12,
                                            weight: FontWeight.w700,
                                            color: GebetaColors.white,
                                          ),
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              if (_promoMessage.isNotEmpty)
                                Text(
                                  _promoMessage,
                                  style: GebetaText.body(
                                    size: 11.5,
                                    weight: FontWeight.w500,
                                    color: totals.promotion.valid
                                        ? GebetaColors.greenDark
                                        : GebetaColors.error,
                                  ),
                                ),
                              if (totals.promotion.valid)
                                Text(
                                  '${totals.promotion.code} is active',
                                  style: GebetaText.body(size: 11, color: GebetaColors.mutedInk),
                                ),
                              GebetaSummaryLine(label: 'Subtotal', value: formatPrice(totals.subtotal)),
                              GebetaSummaryLine(
                                label: 'Delivery · $storeCount store${storeCount == 1 ? '' : 's'}',
                                value: formatPrice(totals.delivery),
                              ),
                              if (totals.discount > 0)
                                GebetaSummaryLine(
                                  label: 'Promo discount',
                                  value: '−${formatPrice(totals.discount)}',
                                  isGreen: true,
                                ),
                              const GebetaSummaryLine(label: 'Service fee', value: 'Free', isGreen: true),
                              const Divider(color: GebetaColors.line, height: 6),
                              GebetaSummaryLine(
                                label: 'Total',
                                value: formatPrice(totals.total),
                                strong: true,
                              ),
                              GebetaPrimaryButton(
                                label: 'Proceed to checkout',
                                onPressed: () => context.push('/checkout'),
                              ),
                              Row(
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: [
                                  const Icon(LucideIcons.shieldCheck, size: 13, color: GebetaColors.mutedInk),
                                  const SizedBox(width: 6),
                                  Text(
                                    'Guest checkout · no account needed',
                                    style: GebetaText.body(size: 11, color: GebetaColors.mutedInk),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ],
                      ],
                    ],
                  ),
                ),
              ),
            ),
            if (showBar) ...[
              Positioned(
                left: 0,
                right: 0,
                bottom: 0,
                height: bottomSpace - 18,
                child: const IgnorePointer(child: ColoredBox(color: GebetaColors.ivory)),
              ),
              Positioned(
                left: 0,
                right: 0,
                bottom: bottomSpace - 18,
                child: Container(
                  height: _kTotalBarHeight,
                  padding: const EdgeInsets.symmetric(horizontal: 14),
                  decoration: BoxDecoration(
                    color: GebetaColors.ivory,
                    borderRadius: const BorderRadius.vertical(top: Radius.circular(20)),
                    boxShadow: [
                      BoxShadow(
                        color: GebetaColors.ink.withValues(alpha: 0.06),
                        blurRadius: 18,
                        offset: const Offset(0, -6),
                      ),
                    ],
                  ),
                  child: Center(
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 560),
                      child: Row(
                        children: [
                          Expanded(
                            child: Column(
                              mainAxisAlignment: MainAxisAlignment.center,
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  'Total · $count item${count == 1 ? '' : 's'}',
                                  style: GebetaText.body(size: 11, color: GebetaColors.mutedInk),
                                ),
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
                          ),
                          InkWell(
                            borderRadius: BorderRadius.circular(14),
                            onTap: () => context.push('/checkout'),
                            child: Container(
                              constraints: const BoxConstraints(minHeight: 48),
                              padding: const EdgeInsets.symmetric(horizontal: 22),
                              decoration: BoxDecoration(
                                color: GebetaColors.plum,
                                borderRadius: BorderRadius.circular(14),
                              ),
                              child: Row(
                                children: [
                                  Text(
                                    'Checkout',
                                    style: GebetaText.body(
                                      size: 14,
                                      weight: FontWeight.w700,
                                      color: GebetaColors.white,
                                    ),
                                  ),
                                  const SizedBox(width: 8),
                                  const Icon(LucideIcons.arrowRight, size: 17, color: GebetaColors.white),
                                ],
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ],
        );
      },
    );
  }
}

class _RecRow extends StatelessWidget {
  const _RecRow({
    required this.recs,
    required this.addedId,
    required this.onQuickAdd,
  });

  final List<Product> recs;
  final String? addedId;
  final ValueChanged<Product> onQuickAdd;

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (var i = 0; i < recs.length; i++) ...[
          Expanded(
            child: Container(
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(
                color: GebetaColors.paper,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: GebetaColors.line),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  InkWell(
                    onTap: () => context.push('/product/${recs[i].id}'),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Container(
                          height: 82,
                          width: double.infinity,
                          decoration: BoxDecoration(
                            color: GebetaColors.forProductTone(recs[i].tone),
                            borderRadius: BorderRadius.circular(12),
                          ),
                          padding: const EdgeInsets.all(6),
                          child: GebetaImage(src: recs[i].image),
                        ),
                        const SizedBox(height: 6),
                        SizedBox(
                          height: 32,
                          child: Text(
                            recs[i].name,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: GebetaText.body(size: 11.2, weight: FontWeight.w700, height: 1.3),
                          ),
                        ),
                        Text(
                          formatPrice(recs[i].unitPriceFor(ProductSize.m)),
                          style: GebetaText.body(size: 11, color: GebetaColors.mutedInk),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 6),
                  InkWell(
                    borderRadius: BorderRadius.circular(12),
                    onTap: () => onQuickAdd(recs[i]),
                    child: Container(
                      constraints: const BoxConstraints(minHeight: 40),
                      decoration: BoxDecoration(
                        color: addedId == recs[i].id ? GebetaColors.greenSoft : GebetaColors.paper,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(
                          color: addedId == recs[i].id ? GebetaColors.green : GebetaColors.plum,
                        ),
                      ),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Icon(
                            addedId == recs[i].id ? LucideIcons.check : LucideIcons.plus,
                            size: 14,
                            color: addedId == recs[i].id ? GebetaColors.greenDark : GebetaColors.plum,
                          ),
                          const SizedBox(width: 4),
                          Flexible(
                            child: Text(
                              addedId == recs[i].id ? 'Added' : 'Quick add',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: GebetaText.body(
                                size: 10.5,
                                weight: FontWeight.w700,
                                color: addedId == recs[i].id ? GebetaColors.greenDark : GebetaColors.plum,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
          if (i < recs.length - 1) const SizedBox(width: 8),
        ],
      ],
    );
  }
}

class _StoreGroupCard extends StatelessWidget {
  const _StoreGroupCard({
    required this.group,
    required this.onUpdate,
    required this.onRemove,
  });

  final DeliveryGroup group;
  final void Function(CartItem item, int delta) onUpdate;
  final ValueChanged<CartItem> onRemove;

  @override
  Widget build(BuildContext context) {
    return GebetaJourneyCard(
      padding: 14,
      children: [
        Row(
          children: [
            Container(
              width: 38,
              height: 38,
              decoration: BoxDecoration(
                color: GebetaColors.plumSoft,
                borderRadius: BorderRadius.circular(12),
              ),
              child: const Icon(LucideIcons.store, size: 18, color: GebetaColors.plum),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(group.name, style: GebetaText.body(size: 15, weight: FontWeight.w700)),
                  Text(
                    'Delivery ${formatPrice(group.fee)} · about ${group.minutes}–${group.minutes + 10} min',
                    style: GebetaText.body(size: 11.5, color: GebetaColors.mutedInk),
                  ),
                ],
              ),
            ),
          ],
        ),
        for (final item in group.items)
          Container(
            padding: const EdgeInsets.only(top: 12),
            decoration: const BoxDecoration(
              border: Border(top: BorderSide(color: GebetaColors.line)),
            ),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                InkWell(
                  borderRadius: BorderRadius.circular(14),
                  onTap: () => context.push('/product/${item.product.id}'),
                  child: Container(
                    width: 72,
                    height: 72,
                    decoration: BoxDecoration(
                      color: GebetaColors.forProductTone(item.product.tone),
                      borderRadius: BorderRadius.circular(14),
                    ),
                    padding: const EdgeInsets.all(5),
                    child: GebetaImage(src: item.product.image),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        item.product.name,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: GebetaText.body(size: 13.5, weight: FontWeight.w700),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        item.product.sized
                            ? '${item.size.code} · ${item.product.family == 'Pizza' ? 'selected size' : '${item.size.volumeMl} ml'}'
                            : item.product.family,
                        style: GebetaText.body(size: 11, color: GebetaColors.mutedInk),
                      ),
                      Text(
                        '${formatPrice(item.unitPrice)} each',
                        style: GebetaText.body(size: 11, color: GebetaColors.mutedInk),
                      ),
                      const SizedBox(height: 6),
                      Row(
                        children: [
                          _QtyCircle(
                            icon: LucideIcons.minus,
                            disabled: item.quantity <= 1,
                            onTap: () => onUpdate(item, -1),
                          ),
                          SizedBox(
                            width: 28,
                            child: Text(
                              '${item.quantity}',
                              textAlign: TextAlign.center,
                              style: GebetaText.body(size: 14, weight: FontWeight.w700),
                            ),
                          ),
                          _QtyCircle(
                            icon: LucideIcons.plus,
                            disabled: item.quantity >= 20,
                            onTap: () => onUpdate(item, 1),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Text(
                      formatPrice(item.unitPrice * item.quantity),
                      style: GebetaText.body(
                        size: 14,
                        weight: FontWeight.w700,
                        color: GebetaColors.plum,
                      ),
                    ),
                    const SizedBox(height: 16),
                    InkWell(
                      onTap: () => onRemove(item),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(vertical: 6),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(LucideIcons.trash2, size: 15, color: GebetaColors.error),
                            const SizedBox(width: 4),
                            Text(
                              'Remove',
                              style: GebetaText.body(
                                size: 11,
                                weight: FontWeight.w700,
                                color: GebetaColors.error,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
      ],
    );
  }
}

class _QtyCircle extends StatelessWidget {
  const _QtyCircle({
    required this.icon,
    required this.disabled,
    required this.onTap,
  });

  final IconData icon;
  final bool disabled;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      customBorder: const CircleBorder(),
      onTap: disabled ? null : onTap,
      child: Opacity(
        opacity: disabled ? 0.4 : 1,
        child: Container(
          width: 32,
          height: 32,
          decoration: BoxDecoration(
            color: GebetaColors.white,
            shape: BoxShape.circle,
            border: Border.all(color: GebetaColors.line),
          ),
          child: Icon(icon, size: 14, color: GebetaColors.plum),
        ),
      ),
    );
  }
}
