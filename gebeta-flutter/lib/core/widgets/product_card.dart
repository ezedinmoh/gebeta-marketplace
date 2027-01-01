import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:provider/provider.dart';

import '../data/catalog_data.dart';
import '../models/models.dart';
import '../state/gebeta_state.dart';
import '../theme/gebeta_theme.dart';
import '../theme/gebeta_tokens.dart';
import 'gebeta_image.dart';

/// Product card supporting both `tile` (2-up grid) and `row` (Top Ranked / list view).
class ProductCard extends StatefulWidget {
  const ProductCard({
    super.key,
    required this.product,
    this.isRow = false,
    this.rank,
    this.onQuickView,
  });

  final Product product;
  final bool isRow;
  final int? rank;
  final ValueChanged<Product>? onQuickView;

  @override
  State<ProductCard> createState() => _ProductCardState();
}

class _ProductCardState extends State<ProductCard> {
  bool _added = false;
  Timer? _timer;

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  void _quickAdd() {
    context.read<GebetaShoppingState>().addToCart(widget.product);
    HapticFeedback.selectionClick();
    setState(() => _added = true);
    _timer?.cancel();
    _timer = Timer(const Duration(milliseconds: 1800), () {
      if (mounted) setState(() => _added = false);
    });
  }

  @override
  Widget build(BuildContext context) {
    final p = widget.product;
    final vendorName = context.select<GebetaCatalogState, String>(
      (c) => c.getVendor(p.vendorId)?.name ?? '',
    );
    final isAmharic = context.select<GebetaPreferencesState, bool>((p) => p.isAmharic);
    final saved = context.select<GebetaShoppingState, bool>((s) => s.favorites.contains(p.id));
    final shopping = context.read<GebetaShoppingState>();
    final useAmharic = isAmharic && p.amharic.isNotEmpty;
    final name = useAmharic ? p.amharic : p.name;
    final secondName = useAmharic ? p.name : p.amharic;
    final discount = p.discountPercent;
    final row = widget.isRow;

    final picture = Container(
      height: row ? null : 156,
      constraints: row ? const BoxConstraints(minHeight: 200) : null,
      color: GebetaColors.forProductTone(p.tone),
      child: Stack(
        alignment: Alignment.center,
        children: [
          Positioned.fill(
            child: GebetaImage(
              src: p.image,
              width: double.infinity,
              height: double.infinity,
              fit: BoxFit.cover,
              semanticLabel: p.name,
            ),
          ),
          if (widget.rank != null)
            Positioned(
              left: 10,
              top: widget.onQuickView != null ? 46 : 10,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                  color: GebetaColors.paper,
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(
                  '#${widget.rank}',
                  style: GebetaText.body(size: 10, weight: FontWeight.w800, color: GebetaColors.plum),
                ),
              ),
            )
          else if (p.isNew)
            Positioned(
              left: 10,
              top: widget.onQuickView != null ? 46 : 10,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 4),
                decoration: BoxDecoration(
                  color: GebetaColors.green,
                  borderRadius: BorderRadius.circular(7),
                ),
                child: Text(
                  'NEW',
                  style: GebetaText.body(size: 9, weight: FontWeight.w800, color: GebetaColors.white),
                ),
              ),
            ),
          if (discount != null)
            Positioned(
              left: 10,
              bottom: 10,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 4),
                decoration: BoxDecoration(
                  color: GebetaColors.orange,
                  borderRadius: BorderRadius.circular(7),
                ),
                child: Text(
                  '-$discount%',
                  style: GebetaText.body(size: 9, weight: FontWeight.w800, color: GebetaColors.plumDark),
                ),
              ),
            ),
          if (widget.onQuickView != null)
            Positioned(
              left: 2,
              top: 2,
              child: GestureDetector(
                onTap: () => widget.onQuickView!(p),
                child: SizedBox(
                  width: 44,
                  height: 44,
                  child: Center(
                    child: Container(
                      width: 32,
                      height: 32,
                      decoration: const BoxDecoration(color: GebetaColors.paper, shape: BoxShape.circle),
                      child: const Icon(LucideIcons.eye, size: 16, color: GebetaColors.plum),
                    ),
                  ),
                ),
              ),
            ),
          Positioned(
            right: 2,
            top: 2,
            child: GestureDetector(
              onTap: () {
                shopping.toggleFavorite(p.id);
                HapticFeedback.selectionClick();
              },
              child: SizedBox(
                width: 44,
                height: 44,
                child: Center(
                  child: Container(
                    width: 32,
                    height: 32,
                    decoration: const BoxDecoration(color: GebetaColors.paper, shape: BoxShape.circle),
                    child: Icon(
                      saved ? LucideIcons.heart : LucideIcons.heart,
                      size: 16,
                      color: saved ? GebetaColors.orange : GebetaColors.plum,
                    ),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );

    final copy = Padding(
      padding: EdgeInsets.all(row ? 14 : 10),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          ConstrainedBox(
            constraints: BoxConstraints(minHeight: row ? 0 : 32),
            child: Text(
              name,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: GebetaText.body(
                size: row ? 15 : 12.5,
                weight: FontWeight.w700,
                color: GebetaColors.ink,
                height: 1.28,
              ),
            ),
          ),
          const SizedBox(height: 3),
          Text(
            secondName,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: GebetaText.body(size: 9, color: GebetaColors.mutedInk),
          ),
          const SizedBox(height: 4),
          GestureDetector(
            onTap: () => context.push('/shop/${p.vendorId}'),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(LucideIcons.store, size: 12, color: GebetaColors.plum),
                const SizedBox(width: 4),
                Flexible(
                  child: Text(
                    vendorName,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: GebetaText.body(size: 10, weight: FontWeight.w700, color: GebetaColors.plum),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 4),
          Row(
            children: [
              const Icon(LucideIcons.star, size: 12, color: GebetaColors.orange),
              const SizedBox(width: 3),
              Text(
                '${p.rating}',
                style: GebetaText.body(size: 9.5, color: GebetaColors.mutedInk),
              ),
              const SizedBox(width: 8),
              const Icon(LucideIcons.clock3, size: 12, color: GebetaColors.plum),
              const SizedBox(width: 3),
              Text(
                '${p.deliveryTime} min',
                style: GebetaText.body(size: 9.5, color: GebetaColors.mutedInk),
              ),
            ],
          ),
          const SizedBox(height: 5),
          Wrap(
            crossAxisAlignment: WrapCrossAlignment.center,
            spacing: 6,
            children: [
              Text.rich(
                TextSpan(
                  children: [
                    TextSpan(
                      text: '${p.price} ',
                      style: GebetaText.body(
                        size: 18,
                        weight: FontWeight.w700,
                        color: GebetaColors.plum,
                        letterSpacing: -0.4,
                      ),
                    ),
                    TextSpan(
                      text: 'ETB',
                      style: GebetaText.body(
                        size: 10,
                        weight: FontWeight.w700,
                        color: GebetaColors.plum,
                      ),
                    ),
                  ],
                ),
              ),
              if (p.originalPrice != null)
                Text(
                  '${p.originalPrice} ETB',
                  style: GebetaText.body(
                    size: 9.5,
                    color: GebetaColors.mutedInk,
                    decoration: TextDecoration.lineThrough,
                  ),
                ),
            ],
          ),
          const SizedBox(height: 4),
          Wrap(
            spacing: 6,
            runSpacing: 3,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Text(
                '${formatSold(p.sold)} sold',
                style: GebetaText.body(size: 9, color: GebetaColors.mutedInk),
              ),
              if (p.freeDelivery)
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 2),
                  decoration: BoxDecoration(
                    color: GebetaColors.greenSoft,
                    borderRadius: BorderRadius.circular(4),
                  ),
                  child: Text(
                    'Free delivery',
                    style: GebetaText.body(size: 8.5, weight: FontWeight.w700, color: GebetaColors.greenDark),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 8),
          InkWell(
            borderRadius: BorderRadius.circular(10),
            onTap: _quickAdd,
            child: Container(
              constraints: const BoxConstraints(minHeight: 42),
              decoration: BoxDecoration(
                color: _added ? GebetaColors.greenDark : GebetaColors.plum,
                borderRadius: BorderRadius.circular(10),
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(
                    _added ? LucideIcons.check : LucideIcons.shoppingBag,
                    size: 15,
                    color: GebetaColors.ivory,
                  ),
                  const SizedBox(width: 6),
                  Text(
                    _added ? 'Added' : 'Add to bag',
                    style: GebetaText.body(size: 12, weight: FontWeight.w700, color: GebetaColors.ivory),
                  ),
                ],
              ),
            ),
          ),
          if (!row) ...[
            const SizedBox(height: 6),
            InkWell(
              borderRadius: BorderRadius.circular(10),
              onTap: () {
                _quickAdd();
                context.push('/checkout');
              },
              child: Container(
                constraints: const BoxConstraints(minHeight: 40),
                decoration: BoxDecoration(
                  color: GebetaColors.paper,
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(color: GebetaColors.line),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Text(
                      'Order now',
                      style: GebetaText.body(size: 12, weight: FontWeight.w600, color: GebetaColors.plum),
                    ),
                    const SizedBox(width: 5),
                    const Icon(LucideIcons.arrowRight, size: 15, color: GebetaColors.plum),
                  ],
                ),
              ),
            ),
          ],
        ],
      ),
    );

    return RepaintBoundary(
      child: Material(
        color: GebetaColors.paper,
        borderRadius: BorderRadius.circular(16),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: () => context.push('/product/${p.id}'),
          child: Container(
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: GebetaColors.line),
            ),
            clipBehavior: Clip.antiAlias,
            child: row
                ? IntrinsicHeight(
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        SizedBox(width: 132, child: picture),
                        Expanded(child: copy),
                      ],
                    ),
                  )
                : Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    mainAxisSize: MainAxisSize.min,
                    children: [picture, copy],
                  ),
          ),
        ),
      ),
    );
  }
}
