import 'dart:async';
import 'dart:math' as math;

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
import '../../core/widgets/gebeta_logo.dart';
import '../../core/widgets/gebeta_tab_bar.dart';
import '../../core/widgets/gebeta_widgets.dart';

const double _kActionsHeight = 72;

class ProductDetailScreen extends StatefulWidget {
  const ProductDetailScreen({super.key, required this.productId});

  final String productId;

  @override
  State<ProductDetailScreen> createState() => _ProductDetailScreenState();
}

/// Derives a harmonious pastel background + rich accent color from a product name
/// so every item in the carousel smoothly transitions to a color matching the food/drink.
({Color bg, Color accent}) _productPaletteForName(String name) {
  final n = name.toLowerCase();
  if (n.contains('avocado') || n.contains('mint') || n.contains('mojito') || n.contains('lime') || n.contains('matcha') || n.contains('salad') || n.contains('veggie') || n.contains('vegetable') || n.contains('spinach') || n.contains('green')) {
    return (bg: const Color(0xFFE6F4E7), accent: const Color(0xFF2E6F3E));
  }
  if (n.contains('strawberry') || n.contains('watermelon') || n.contains('berry') || n.contains('hibiscus') || n.contains('rose') || n.contains('cherry') || n.contains('pink')) {
    return (bg: const Color(0xFFFCE8EE), accent: const Color(0xFFB4325B));
  }
  if (n.contains('mango') || n.contains('orange') || n.contains('pineapple') || n.contains('passion') || n.contains('papaya') || n.contains('peach') || n.contains('carrot') || n.contains('tamarind')) {
    return (bg: const Color(0xFFFFEFE0), accent: const Color(0xFFC45B17));
  }
  if (n.contains('banana') || n.contains('lemon') || n.contains('ginger') || n.contains('honey') || n.contains('vanilla') || n.contains('white cake') || n.contains('butter')) {
    return (bg: const Color(0xFFFFF8DC), accent: const Color(0xFF9C7212));
  }
  if (n.contains('coffee') || n.contains('espresso') || n.contains('latte') || n.contains('mocha') || n.contains('cappuccino') || n.contains('macchiato') || n.contains('americano') || n.contains('chocolate') || n.contains('cocoa') || n.contains('brownie') || n.contains('tiramisu')) {
    return (bg: const Color(0xFFF3EAE3), accent: const Color(0xFF6B4226));
  }
  if (n.contains('water') || n.contains('sparkling') || n.contains('ice') || n.contains('mint tea') || n.contains('blue')) {
    return (bg: const Color(0xFFE6F2FA), accent: const Color(0xFF1E5F8A));
  }
  if (n.contains('tea') || n.contains('chai') || n.contains('caramel') || n.contains('cinnamon') || n.contains('baklava') || n.contains('croissant') || n.contains('muffin') || n.contains('cookie') || n.contains('cake') || n.contains('pastry')) {
    return (bg: const Color(0xFFF7EBE4), accent: const Color(0xFF8C4A2F));
  }
  if (n.contains('pizza') || n.contains('burger') || n.contains('sandwich') || n.contains('wrap') || n.contains('shawarma') || n.contains('pasta') || n.contains('tibs') || n.contains('chicken') || n.contains('beef') || n.contains('egg') || n.contains('foul') || n.contains('firfir')) {
    return (bg: const Color(0xFFFBECE4), accent: const Color(0xFFA64123));
  }
  if (n.contains('date') || n.contains('plum') || n.contains('grape') || n.contains('spris') || n.contains('milk') || n.contains('smoothie') || n.contains('yogurt')) {
    return (bg: const Color(0xFFF3EBF8), accent: const Color(0xFF5E2B7A));
  }
  const fallbacks = <({Color bg, Color accent})>[
    (bg: Color(0xFFF3EBF8), accent: Color(0xFF5E2B7A)),
    (bg: Color(0xFFE6F4E7), accent: Color(0xFF2E6F3E)),
    (bg: Color(0xFFFFEFE0), accent: Color(0xFFC45B17)),
    (bg: Color(0xFFE6F2FA), accent: Color(0xFF1E5F8A)),
    (bg: Color(0xFFFCE8EE), accent: Color(0xFFB4325B)),
  ];
  final hash = name.codeUnits.fold<int>(0, (acc, c) => acc + c);
  return fallbacks[hash % fallbacks.length];
}

class _ProductDetailScreenState extends State<ProductDetailScreen> {
  final ScrollController _scroll = ScrollController();
  late String _activeId;
  int _quantity = 1;
  bool _added = false;
  Timer? _addedTimer;
  List<ProductReview> _localReviews = [];

  // Review form state
  bool _reviewFormOpen = false;
  bool _showAllReviews = false;
  int _reviewRating = 0;
  final _reviewText = TextEditingController();
  String? _reviewError;
  bool _reviewSaved = false;

  @override
  void initState() {
    super.initState();
    _activeId = widget.productId;
    _localReviews = GebetaRepository.instance.readProductReviews(_activeId);
  }

  @override
  void didUpdateWidget(covariant ProductDetailScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.productId != widget.productId) {
      _selectProduct(widget.productId);
    }
  }

  @override
  void dispose() {
    _addedTimer?.cancel();
    _scroll.dispose();
    _reviewText.dispose();
    super.dispose();
  }

  void _selectProduct(String nextId) {
    if (nextId == _activeId) return;
    setState(() {
      _activeId = nextId;
      _quantity = 1;
      _added = false;
      _reviewFormOpen = false;
      _showAllReviews = false;
      _reviewRating = 0;
      _reviewText.clear();
      _reviewError = null;
      _reviewSaved = false;
      _localReviews = GebetaRepository.instance.readProductReviews(nextId);
    });
    HapticFeedback.selectionClick();
  }

  @override
  Widget build(BuildContext context) {
    final catalog = context.watch<GebetaCatalogState>();
    final shopping = context.watch<GebetaShoppingState>();
    final account = context.watch<GebetaAccountState>();
    final product = catalog.getProduct(_activeId);

    if (product == null) {
      return Scaffold(
        backgroundColor: GebetaColors.ivory,
        body: Stack(
          children: [
            Center(
              child: Padding(
                padding: const EdgeInsets.all(28),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Text('Product not found', style: GebetaText.body(size: 24, weight: FontWeight.w500)),
                    const SizedBox(height: 14),
                    GebetaPrimaryButton(
                      label: 'Back to the menu',
                      onPressed: () => context.go('/menu'),
                    ),
                  ],
                ),
              ),
            ),
            const GebetaFloatingTabBar(activeTab: 'menu'),
          ],
        ),
      );
    }

    final vendor = catalog.getVendor(product.vendorId);
    final fullFamily = productFamily(product, catalog.products);
    final family = fullFamily.length <= 6
        ? fullFamily
        : [
            product,
            ...fullFamily.where((p) => p.id != product.id).take(5),
          ];
    final familyIdx = family.indexWhere((p) => p.id == product.id).clamp(0, family.length - 1);
    final summary = GebetaRepository.instance.reviewSummary(product, _localReviews);
    final reviews = GebetaRepository.instance.listProductReviews(product, _localReviews);
    final visibleReviews = _showAllReviews ? reviews : reviews.take(3).toList();
    final standardPrice = product.unitPriceFor(ProductSize.m);
    final total = standardPrice * _quantity;
    final pairings = recommendationsFor(
      [CartItem(product: product, size: ProductSize.m, quantity: 1, unitPrice: standardPrice)],
      catalog.products,
      3,
    );

    final palette = _productPaletteForName(product.name);
    final bgColor = palette.bg;
    final inkColor = GebetaColors.ink;
    final accentColor = palette.accent;
    final topPad = MediaQuery.paddingOf(context).top;
    final tabSpace = gebetaTabBarSpace(context);
    final keyboardOpen = MediaQuery.viewInsetsOf(context).bottom > 0;

    void addCurrent() {
      shopping.addToCart(product, size: ProductSize.m, quantity: _quantity, priceOverride: standardPrice);
    }

    void stepFamily(int delta) {
      if (family.length <= 1) return;
      final next = family[(familyIdx + delta + family.length) % family.length];
      _selectProduct(next.id);
    }

    return Scaffold(
      backgroundColor: GebetaColors.ivory,
      body: Stack(
        children: [
          SingleChildScrollView(
            controller: _scroll,
            keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
            padding: EdgeInsets.only(bottom: tabSpace + _kActionsHeight),
            child: Center(
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 560),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    // Hero tinted stage matching Expo's ProductScreen
                    AnimatedContainer(
                      duration: const Duration(milliseconds: 280),
                      padding: EdgeInsets.fromLTRB(10, topPad + 6, 10, 12),
                      decoration: BoxDecoration(
                        color: bgColor,
                        borderRadius: const BorderRadius.vertical(bottom: Radius.circular(34)),
                      ),
                      child: Column(
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              _GlassCircleBtn(
                                icon: LucideIcons.arrowLeft,
                                onTap: () => context.canPop() ? context.pop() : context.go('/menu'),
                              ),
                              GestureDetector(
                                onTap: () => context.go('/'),
                                child: const GebetaSymbol(size: 34),
                              ),
                              Stack(
                                clipBehavior: Clip.none,
                                children: [
                                  _GlassCircleBtn(
                                    icon: LucideIcons.shoppingBag,
                                    onTap: () => context.go('/cart'),
                                  ),
                                  if (shopping.cartCount > 0)
                                    Positioned(
                                      right: 0,
                                      top: 0,
                                      child: Container(
                                        constraints: const BoxConstraints(minWidth: 17, minHeight: 17),
                                        padding: const EdgeInsets.symmetric(horizontal: 3),
                                        decoration: const BoxDecoration(
                                          color: GebetaColors.orange,
                                          shape: BoxShape.circle,
                                        ),
                                        alignment: Alignment.center,
                                        child: Text(
                                          '${shopping.cartCount}',
                                          style: GebetaText.body(
                                            size: 9,
                                            weight: FontWeight.w800,
                                            color: GebetaColors.plumDark,
                                          ),
                                        ),
                                      ),
                                    ),
                                ],
                              ),
                            ],
                          ),
                          GestureDetector(
                            onHorizontalDragEnd: (details) {
                              final v = details.primaryVelocity ?? 0;
                              if (v < -180) stepFamily(1);
                              if (v > 180) stepFamily(-1);
                            },
                            child: SizedBox(
                              height: 310,
                              child: Stack(
                                alignment: Alignment.center,
                                children: [
                                  Positioned(
                                    top: 18,
                                    left: 16,
                                    right: 16,
                                    child: Text(
                                      product.short,
                                      textAlign: TextAlign.center,
                                      maxLines: 1,
                                      overflow: TextOverflow.clip,
                                      style: GebetaText.body(
                                        size: 46,
                                        weight: FontWeight.w800,
                                        color: inkColor.withValues(alpha: 0.16),
                                        letterSpacing: -2,
                                      ),
                                    ),
                                  ),
                                  AnimatedSwitcher(
                                    duration: const Duration(milliseconds: 260),
                                    child: GebetaImage(
                                      key: ValueKey(product.id),
                                      src: product.image,
                                      width: 255,
                                      height: 255,
                                      semanticLabel: product.name,
                                    ),
                                  ),
                                  for (var i = 0; i < math.min(4, product.sprites.length); i++)
                                    Positioned(
                                      left: i.isEven ? (i == 0 ? 12 : 24) : null,
                                      right: i.isOdd ? (i == 1 ? 16 : 30) : null,
                                      top: i < 2 ? (i == 0 ? 26 : 46) : null,
                                      bottom: i >= 2 ? (i == 2 ? 32 : 20) : null,
                                      child: IgnorePointer(
                                        child: GebetaImage(
                                          src: product.sprites[i],
                                          width: 58,
                                          height: 58,
                                        ),
                                      ),
                                    ),
                                  if (family.length > 1) ...[
                                    Positioned(
                                      left: 2,
                                      child: _GlassCircleBtn(
                                        icon: LucideIcons.arrowLeft,
                                        onTap: () => stepFamily(-1),
                                      ),
                                    ),
                                    Positioned(
                                      right: 2,
                                      child: _GlassCircleBtn(
                                        icon: LucideIcons.arrowRight,
                                        onTap: () => stepFamily(1),
                                      ),
                                    ),
                                  ],
                                ],
                              ),
                            ),
                          ),
                          // Family dots
                          Row(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: List.generate(family.length, (i) {
                              final active = family[i].id == product.id;
                              return InkWell(
                                onTap: () => _selectProduct(family[i].id),
                                child: Padding(
                                  padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 14),
                                  child: AnimatedContainer(
                                    duration: const Duration(milliseconds: 220),
                                    width: active ? 26 : 8,
                                    height: 8,
                                    decoration: BoxDecoration(
                                      color: active ? GebetaColors.plum : accentColor,
                                      borderRadius: BorderRadius.circular(8),
                                    ),
                                  ),
                                ),
                              );
                            }),
                          ),
                          // Glass product card inside tinted hero
                          Container(
                            padding: const EdgeInsets.all(16),
                            decoration: BoxDecoration(
                              color: Colors.white.withValues(alpha: 0.16),
                              borderRadius: BorderRadius.circular(24),
                              border: Border.all(color: Colors.white.withValues(alpha: 0.25)),
                            ),
                            child: Column(
                              children: [
                                Row(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          Text(
                                            product.name,
                                            style: GebetaText.body(
                                              size: 22,
                                              weight: FontWeight.w500,
                                              color: inkColor,
                                              letterSpacing: -0.8,
                                            ),
                                          ),
                                          const SizedBox(height: 6),
                                          Row(
                                            children: [
                                              Icon(Icons.star_rounded, size: 15, color: inkColor),
                                              const SizedBox(width: 5),
                                              Text(
                                                '${summary.average.toStringAsFixed(1)} ',
                                                style: GebetaText.body(
                                                  size: 11.5,
                                                  weight: FontWeight.w700,
                                                  color: inkColor,
                                                ),
                                              ),
                                              Text(
                                                '(${formatNumberWithCommas(summary.count)})',
                                                style: GebetaText.body(
                                                  size: 11.5,
                                                  color: inkColor.withValues(alpha: 0.75),
                                                ),
                                              ),
                                            ],
                                          ),
                                        ],
                                      ),
                                    ),
                                    Text(
                                      formatPrice(standardPrice),
                                      style: GebetaText.body(
                                        size: 17,
                                        weight: FontWeight.w700,
                                        color: inkColor,
                                        letterSpacing: -0.4,
                                      ),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 16),
                                Row(
                                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                  children: [
                                    Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          'Quantity',
                                          style: GebetaText.body(
                                            size: 12,
                                            weight: FontWeight.w700,
                                            color: inkColor,
                                          ),
                                        ),
                                        Text(
                                          'Up to 20 per item',
                                          style: GebetaText.body(
                                            size: 9.5,
                                            color: inkColor.withValues(alpha: 0.75),
                                          ),
                                        ),
                                      ],
                                    ),
                                    Container(
                                      decoration: BoxDecoration(
                                        borderRadius: BorderRadius.circular(999),
                                        border: Border.all(color: Colors.white.withValues(alpha: 0.4)),
                                      ),
                                      child: Row(
                                        children: [
                                          IconButton(
                                            onPressed: _quantity <= 1
                                                ? null
                                                : () {
                                                    HapticFeedback.selectionClick();
                                                    setState(() {
                                                      _quantity = changeQuantity(_quantity, -1);
                                                      _added = false;
                                                    });
                                                  },
                                            icon: Icon(LucideIcons.minus, size: 16, color: inkColor),
                                          ),
                                          SizedBox(
                                            width: 24,
                                            child: Text(
                                              '$_quantity',
                                              textAlign: TextAlign.center,
                                              style: GebetaText.body(
                                                size: 13.5,
                                                weight: FontWeight.w700,
                                                color: inkColor,
                                              ),
                                            ),
                                          ),
                                          IconButton(
                                            onPressed: _quantity >= 20
                                                ? null
                                                : () {
                                                    HapticFeedback.selectionClick();
                                                    setState(() {
                                                      _quantity = changeQuantity(_quantity, 1);
                                                      _added = false;
                                                    });
                                                  },
                                            icon: Icon(LucideIcons.plus, size: 16, color: inkColor),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ],
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                    // Family thumbnails
                    if (family.length > 1) ...[
                      const SizedBox(height: 18),
                      Text.rich(
                        TextSpan(
                          children: [
                            TextSpan(
                              text: '${(familyIdx + 1).toString().padLeft(2, '0')} / ${family.length.toString().padLeft(2, '0')}',
                              style: GebetaText.body(
                                size: 10,
                                weight: FontWeight.w700,
                                letterSpacing: 1,
                              ),
                            ),
                            TextSpan(
                              text: ' · ${product.family}',
                              style: GebetaText.body(
                                size: 10,
                                color: GebetaColors.mutedInk,
                                letterSpacing: 1,
                              ),
                            ),
                          ],
                        ),
                        textAlign: TextAlign.center,
                      ),
                      const SizedBox(height: 10),
                      SingleChildScrollView(
                        scrollDirection: Axis.horizontal,
                        padding: const EdgeInsets.symmetric(horizontal: 14),
                        child: Row(
                          children: family.map((item) {
                            final active = item.id == product.id;
                            return Padding(
                              padding: const EdgeInsets.only(right: 8),
                              child: InkWell(
                                borderRadius: BorderRadius.circular(14),
                                onTap: () => _selectProduct(item.id),
                                child: Container(
                                  width: 74,
                                  padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 4),
                                  decoration: BoxDecoration(
                                    color: GebetaColors.paper,
                                    borderRadius: BorderRadius.circular(14),
                                    border: Border.all(
                                      color: active ? GebetaColors.plum : GebetaColors.line,
                                    ),
                                  ),
                                  child: Column(
                                    children: [
                                      GebetaImage(src: item.image, width: 44, height: 44),
                                      const SizedBox(height: 4),
                                      Text(
                                        item.short,
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                        style: GebetaText.body(
                                          size: 7.5,
                                          weight: active ? FontWeight.w800 : FontWeight.w700,
                                          color: active ? GebetaColors.plum : GebetaColors.mutedInk,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            );
                          }).toList(),
                        ),
                      ),
                    ],
                    Padding(
                      padding: const EdgeInsets.fromLTRB(16, 26, 16, 0),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          const GebetaEyebrow('WHY YOU’LL LOVE IT', green: true),
                          const SizedBox(height: 8),
                          Text(
                            'Made fresh. Full of character.',
                            style: GebetaText.body(size: 19, weight: FontWeight.w500, letterSpacing: -0.6),
                          ),
                          const SizedBox(height: 8),
                          Text(
                            product.description,
                            style: GebetaText.body(size: 13.5, color: GebetaColors.mutedInk, height: 1.6),
                          ),
                          const SizedBox(height: 6),
                          Text(
                            product.ingredient,
                            style: GebetaText.body(size: 11, color: GebetaColors.mutedInk),
                          ),
                          const SizedBox(height: 18),
                          // Nutrition rings
                          _NutritionPanel(product: product, accentColor: accentColor),
                          const SizedBox(height: 16),
                          // Store card
                          if (vendor != null)
                            InkWell(
                              borderRadius: BorderRadius.circular(22),
                              onTap: () => context.push('/shop/${vendor.id}'),
                              child: Container(
                                padding: const EdgeInsets.all(12),
                                decoration: BoxDecoration(
                                  color: GebetaColors.paper,
                                  borderRadius: BorderRadius.circular(22),
                                  border: Border.all(color: GebetaColors.line),
                                ),
                                child: Row(
                                  children: [
                                    GebetaImage(
                                      src: vendor.cover,
                                      width: 84,
                                      height: 84,
                                      fit: BoxFit.cover,
                                      borderRadius: BorderRadius.circular(14),
                                    ),
                                    const SizedBox(width: 14),
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          Text(
                                            'AVAILABLE AT',
                                            style: GebetaText.body(
                                              size: 7.5,
                                              weight: FontWeight.w700,
                                              color: GebetaColors.mutedInk,
                                              letterSpacing: 1.2,
                                            ),
                                          ),
                                          const SizedBox(height: 5),
                                          Row(
                                            children: [
                                              Flexible(
                                                child: Text(
                                                  vendor.name,
                                                  style: GebetaText.body(
                                                    size: 15,
                                                    weight: FontWeight.w700,
                                                    color: GebetaColors.plum,
                                                  ),
                                                ),
                                              ),
                                              const SizedBox(width: 6),
                                              const Icon(LucideIcons.arrowRight, size: 15, color: GebetaColors.plum),
                                            ],
                                          ),
                                          const SizedBox(height: 5),
                                          Row(
                                            children: [
                                              const Icon(LucideIcons.star, size: 12, color: GebetaColors.orange),
                                              const SizedBox(width: 4),
                                              Text('${vendor.rating}', style: GebetaText.body(size: 10.5)),
                                              const SizedBox(width: 10),
                                              const Icon(LucideIcons.clock3, size: 12, color: GebetaColors.ink),
                                              const SizedBox(width: 4),
                                              Text('${product.deliveryTime} min', style: GebetaText.body(size: 10.5)),
                                            ],
                                          ),
                                          const SizedBox(height: 4),
                                          Text(
                                            '${vendor.location} · ${formatPrice(vendor.deliveryFee)} delivery',
                                            style: GebetaText.body(size: 9, color: GebetaColors.mutedInk),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          const SizedBox(height: 16),
                          // Reviews panel
                          GebetaJourneyCard(
                            padding: 20,
                            children: [
                              Row(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        const GebetaEyebrow('FROM THE NEIGHBOURHOOD', green: true),
                                        const SizedBox(height: 6),
                                        Text(
                                          'Reviews',
                                          style: GebetaText.body(size: 19, weight: FontWeight.w500),
                                        ),
                                      ],
                                    ),
                                  ),
                                  Row(
                                    children: [
                                      Text(
                                        summary.average.toStringAsFixed(1),
                                        style: GebetaText.body(size: 24, weight: FontWeight.w600),
                                      ),
                                      const SizedBox(width: 4),
                                      const Icon(LucideIcons.star, size: 13, color: GebetaColors.orange),
                                      const SizedBox(width: 4),
                                      Text(
                                        formatNumberWithCommas(summary.count),
                                        style: GebetaText.body(size: 9.5, color: GebetaColors.mutedInk),
                                      ),
                                    ],
                                  ),
                                ],
                              ),
                              Row(
                                children: summary.breakdown.map((b) {
                                  final pct = summary.count > 0 ? b.count / summary.count : 0.0;
                                  return Expanded(
                                    child: Padding(
                                      padding: const EdgeInsets.symmetric(horizontal: 3),
                                      child: Column(
                                        children: [
                                          Row(
                                            mainAxisAlignment: MainAxisAlignment.center,
                                            children: [
                                              Text('${b.stars}', style: GebetaText.body(size: 8.5, color: GebetaColors.mutedInk)),
                                              const Icon(LucideIcons.star, size: 10, color: GebetaColors.mutedInk),
                                            ],
                                          ),
                                          const SizedBox(height: 3),
                                          ClipRRect(
                                            borderRadius: BorderRadius.circular(99),
                                            child: Container(
                                              height: 3,
                                              color: GebetaColors.plumSoft,
                                              alignment: Alignment.centerLeft,
                                              child: FractionallySizedBox(
                                                widthFactor: pct.clamp(0.0, 1.0),
                                                child: Container(color: GebetaColors.orange),
                                              ),
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                  );
                                }).toList(),
                              ),
                              for (final r in visibleReviews)
                                Container(
                                  width: double.infinity,
                                  padding: const EdgeInsets.all(13),
                                  decoration: BoxDecoration(
                                    color: GebetaColors.ivory,
                                    borderRadius: BorderRadius.circular(14),
                                  ),
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Row(
                                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                        children: [
                                          Text(r.author, style: GebetaText.body(size: 11.5, weight: FontWeight.w700)),
                                          Row(
                                            children: List.generate(
                                              5,
                                              (idx) => Icon(
                                                LucideIcons.star,
                                                size: 11,
                                                color: idx < r.rating ? GebetaColors.orange : GebetaColors.line,
                                              ),
                                            ),
                                          ),
                                        ],
                                      ),
                                      const SizedBox(height: 6),
                                      Text(r.text, style: GebetaText.body(size: 11, color: GebetaColors.mutedInk, height: 1.5)),
                                      const SizedBox(height: 6),
                                      Text(
                                        r.sample ? 'CUSTOMER REVIEW' : 'YOUR REVIEW',
                                        style: GebetaText.body(
                                          size: 7.2,
                                          weight: FontWeight.w700,
                                          color: GebetaColors.greenDark,
                                          letterSpacing: 0.8,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              if (reviews.length > 3)
                                Center(
                                  child: TextButton(
                                    onPressed: () => setState(() => _showAllReviews = !_showAllReviews),
                                    child: Text(
                                      _showAllReviews ? 'Show less' : 'See all ${reviews.length} written reviews',
                                      style: GebetaText.body(size: 11, weight: FontWeight.w700, color: GebetaColors.plum),
                                    ),
                                  ),
                                ),
                              InkWell(
                                borderRadius: BorderRadius.circular(12),
                                onTap: () => setState(() {
                                  _reviewFormOpen = !_reviewFormOpen;
                                  _reviewSaved = false;
                                }),
                                child: Container(
                                  constraints: const BoxConstraints(minHeight: 44),
                                  padding: const EdgeInsets.symmetric(horizontal: 14),
                                  decoration: BoxDecoration(
                                    color: GebetaColors.plum,
                                    borderRadius: BorderRadius.circular(12),
                                  ),
                                  child: Row(
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      Text(
                                        _reviewFormOpen ? 'Close review form' : 'Write a review',
                                        style: GebetaText.body(size: 11, weight: FontWeight.w700, color: GebetaColors.ivory),
                                      ),
                                      const Icon(LucideIcons.arrowRight, size: 15, color: GebetaColors.ivory),
                                    ],
                                  ),
                                ),
                              ),
                              if (_reviewSaved)
                                const GebetaSuccessNote('Your review is saved and included in the rating.'),
                              if (_reviewFormOpen) ...[
                                Text('Your rating', style: GebetaText.body(size: 12, weight: FontWeight.w700)),
                                Row(
                                  children: List.generate(5, (i) {
                                    final star = i + 1;
                                    return IconButton(
                                      onPressed: () => setState(() => _reviewRating = star),
                                      icon: Icon(
                                        LucideIcons.star,
                                        size: 24,
                                        color: star <= _reviewRating ? GebetaColors.orange : GebetaColors.placeholder,
                                      ),
                                    );
                                  }),
                                ),
                                TextField(
                                  controller: _reviewText,
                                  maxLines: 3,
                                  maxLength: 500,
                                  decoration: InputDecoration(
                                    hintText: 'What did you enjoy?',
                                    filled: true,
                                    fillColor: GebetaColors.white,
                                    border: OutlineInputBorder(
                                      borderRadius: BorderRadius.circular(12),
                                      borderSide: const BorderSide(color: GebetaColors.fieldBorder),
                                    ),
                                  ),
                                ),
                                if (_reviewError != null) GebetaErrorNote(_reviewError!),
                                GebetaPrimaryButton(
                                  label: 'Publish review',
                                  backgroundColor: GebetaColors.orange,
                                  foregroundColor: GebetaColors.plumDark,
                                  onPressed: () {
                                    try {
                                      final review = GebetaRepository.instance.addProductReview(
                                        product.id,
                                        _reviewRating,
                                        _reviewText.text,
                                        account.name.isNotEmpty ? account.name : 'Guest food lover',
                                      );
                                      if (account.isSignedIn) {
                                        unawaited(
                                          GebetaRepository.instance
                                              .submitReviewWithApi(
                                                targetType: 'product',
                                                targetId: product.id,
                                                rating: review.rating,
                                                text: review.text,
                                              )
                                              .catchError((_) => <String, dynamic>{}),
                                        );
                                      }
                                      setState(() {
                                        _localReviews = [review, ..._localReviews];
                                        _reviewText.clear();
                                        _reviewRating = 0;
                                        _reviewError = null;
                                        _reviewSaved = true;
                                        _reviewFormOpen = false;
                                      });
                                    } catch (e) {
                                      setState(() => _reviewError = e.toString().replaceFirst('Exception: ', ''));
                                    }
                                  },
                                ),
                              ],
                            ],
                          ),
                          const SizedBox(height: 16),
                          // Pairings panel
                          if (pairings.isNotEmpty)
                            GebetaJourneyCard(
                              padding: 20,
                              children: [
                                const GebetaEyebrow('MAKE IT A MEAL', green: true),
                                Text('Goes well with', style: GebetaText.body(size: 19, weight: FontWeight.w500)),
                                for (final p in pairings)
                                  Row(
                                    children: [
                                      Expanded(
                                        child: InkWell(
                                          onTap: () {
                                            _selectProduct(p.id);
                                            _scroll.animateTo(0, duration: const Duration(milliseconds: 300), curve: Curves.easeOut);
                                          },
                                          child: Row(
                                            children: [
                                              Container(
                                                width: 58,
                                                height: 58,
                                                decoration: BoxDecoration(
                                                  color: GebetaColors.forProductTone(p.tone),
                                                  borderRadius: BorderRadius.circular(12),
                                                ),
                                                padding: const EdgeInsets.all(4),
                                                child: GebetaImage(src: p.image),
                                              ),
                                              const SizedBox(width: 10),
                                              Expanded(
                                                child: Column(
                                                  crossAxisAlignment: CrossAxisAlignment.start,
                                                  children: [
                                                    Text(p.name, style: GebetaText.body(size: 11.5, weight: FontWeight.w700)),
                                                    Text(formatPrice(p.unitPriceFor(ProductSize.m)), style: GebetaText.body(size: 9.5, color: GebetaColors.mutedInk)),
                                                  ],
                                                ),
                                              ),
                                            ],
                                          ),
                                        ),
                                      ),
                                      IconButton(
                                        onPressed: () {
                                          shopping.addToCart(p);
                                          HapticFeedback.selectionClick();
                                        },
                                        icon: Container(
                                          width: 32,
                                          height: 32,
                                          decoration: const BoxDecoration(color: GebetaColors.plum, shape: BoxShape.circle),
                                          child: const Icon(LucideIcons.plus, size: 16, color: GebetaColors.ivory),
                                        ),
                                      ),
                                    ],
                                  ),
                              ],
                            ),
                          const SizedBox(height: 16),
                          Row(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              const Icon(LucideIcons.shieldCheck, size: 14, color: GebetaColors.greenDark),
                              const SizedBox(width: 6),
                              Text(
                                'Prepared when you order. Delivered by Gebeta.',
                                style: GebetaText.body(size: 9.5, color: GebetaColors.greenDark),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
          if (!keyboardOpen) ...[
            Positioned(
              left: 0,
              right: 0,
              bottom: 0,
              height: tabSpace - 18,
              child: const IgnorePointer(child: ColoredBox(color: GebetaColors.ivory)),
            ),
            Positioned(
              left: 0,
              right: 0,
              bottom: tabSpace - 18,
              child: Container(
                height: _kActionsHeight,
                padding: const EdgeInsets.fromLTRB(12, 10, 12, 12),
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
                          flex: 125,
                          child: InkWell(
                            borderRadius: BorderRadius.circular(13),
                            onTap: () {
                              if (_added) return;
                              addCurrent();
                              HapticFeedback.mediumImpact();
                              setState(() => _added = true);
                              _addedTimer?.cancel();
                              _addedTimer = Timer(const Duration(milliseconds: 1500), () {
                                if (mounted) setState(() => _added = false);
                              });
                            },
                            child: Container(
                              height: 48,
                              decoration: BoxDecoration(
                                color: _added ? GebetaColors.greenDark : GebetaColors.plum,
                                borderRadius: BorderRadius.circular(13),
                              ),
                              child: Row(
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: [
                                  Icon(
                                    _added ? LucideIcons.check : LucideIcons.shoppingBag,
                                    size: 16,
                                    color: GebetaColors.ivory,
                                  ),
                                  const SizedBox(width: 6),
                                  Flexible(
                                    child: Text(
                                      _added ? 'Added to cart' : 'Add to cart · ${formatPrice(total)}',
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: GebetaText.body(
                                        size: 11,
                                        weight: FontWeight.w700,
                                        color: GebetaColors.ivory,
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
                          flex: 100,
                          child: InkWell(
                            borderRadius: BorderRadius.circular(13),
                            onTap: () {
                              addCurrent();
                              context.push('/checkout');
                            },
                            child: Container(
                              height: 48,
                              decoration: BoxDecoration(
                                color: GebetaColors.paper,
                                borderRadius: BorderRadius.circular(13),
                                border: Border.all(color: GebetaColors.plum),
                              ),
                              child: Row(
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: [
                                  Text(
                                    'Order Now',
                                    style: GebetaText.body(
                                      size: 11.5,
                                      weight: FontWeight.w700,
                                      color: GebetaColors.plum,
                                    ),
                                  ),
                                  const SizedBox(width: 6),
                                  const Icon(LucideIcons.arrowRight, size: 16, color: GebetaColors.plum),
                                ],
                              ),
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
          const GebetaFloatingTabBar(activeTab: 'menu'),
        ],
      ),
    );
  }
}

class _GlassCircleBtn extends StatelessWidget {
  const _GlassCircleBtn({required this.icon, required this.onTap});
  final IconData icon;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      customBorder: const CircleBorder(),
      onTap: onTap,
      child: SizedBox(
        width: 46,
        height: 46,
        child: Center(
          child: Container(
            width: 42,
            height: 42,
            decoration: BoxDecoration(
              color: Colors.white.withValues(alpha: 0.74),
              shape: BoxShape.circle,
            ),
            child: Icon(icon, size: 20, color: GebetaColors.plum),
          ),
        ),
      ),
    );
  }
}

class _NutritionPanel extends StatelessWidget {
  const _NutritionPanel({required this.product, required this.accentColor});
  final Product product;
  final Color accentColor;

  @override
  Widget build(BuildContext context) {
    final values = [
      ('Calories', 'kcal', product.nutrition.calories, 1000),
      ('Protein', 'g', product.nutrition.protein, 60),
      ('Carbs', 'g', product.nutrition.carbs, 120),
      ('Fibre', 'g', product.nutrition.fibre, 30),
    ];
    return GebetaJourneyCard(
      padding: 20,
      children: [
        const GebetaEyebrow('GOOD TO KNOW', green: true),
        Text('Nutrition at a glance', style: GebetaText.body(size: 19, weight: FontWeight.w500)),
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: values.map((v) {
            final pct = (v.$3 / v.$4).clamp(0.08, 0.94);
            return Column(
              children: [
                SizedBox(
                  width: 68,
                  height: 68,
                  child: CustomPaint(
                    painter: _RingPainter(progress: pct, color: accentColor),
                    child: Center(
                      child: Text.rich(
                        TextSpan(
                          children: [
                            TextSpan(text: '${v.$3}', style: GebetaText.body(size: 14, weight: FontWeight.w700)),
                            TextSpan(text: ' ${v.$2}', style: GebetaText.body(size: 7.5, color: GebetaColors.mutedInk)),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 8),
                Text(v.$1, style: GebetaText.body(size: 9.5, color: GebetaColors.mutedInk)),
              ],
            );
          }).toList(),
        ),
        Text(
          'Estimated values for a standard serving. Recipes may vary slightly.',
          style: GebetaText.body(size: 9, color: GebetaColors.mutedInk),
        ),
      ],
    );
  }
}

class _RingPainter extends CustomPainter {
  const _RingPainter({required this.progress, required this.color});
  final double progress;
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final radius = (size.width - 8) / 2;
    final bg = Paint()
      ..color = GebetaColors.plumSoft
      ..style = PaintingStyle.stroke
      ..strokeWidth = 5;
    final fg = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 5
      ..strokeCap = StrokeCap.round;
    canvas.drawCircle(center, radius, bg);
    canvas.drawArc(
      Rect.fromCircle(center: center, radius: radius),
      -math.pi / 2,
      2 * math.pi * progress,
      false,
      fg,
    );
  }

  @override
  bool shouldRepaint(covariant _RingPainter oldDelegate) =>
      oldDelegate.progress != progress || oldDelegate.color != color;
}
