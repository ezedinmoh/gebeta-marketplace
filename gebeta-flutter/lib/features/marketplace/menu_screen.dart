import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:provider/provider.dart';

import '../../core/data/catalog_data.dart';
import '../../core/models/models.dart';
import '../../core/state/gebeta_state.dart';
import '../../core/theme/gebeta_theme.dart';
import '../../core/theme/gebeta_tokens.dart';
import '../../core/utils/commerce.dart';
import '../../core/widgets/gebeta_image.dart';
import '../../core/widgets/gebeta_skeleton.dart';
import '../../core/widgets/gebeta_widgets.dart';
import '../../core/widgets/marketplace_header.dart';
import '../../core/widgets/product_card.dart';

const _sorts = [
  (value: 'popular', label: 'Most popular'),
  (value: 'price-low', label: 'Price: low to high'),
  (value: 'price-high', label: 'Price: high to low'),
  (value: 'fastest', label: 'Fastest delivery'),
  (value: 'rating', label: 'Top rated'),
  (value: 'newest', label: 'Newest'),
];

const _collections = [
  (id: 'foods', name: 'Foods', icon: LucideIcons.utensils, text: 'Burgers, pizza & Ethiopian', bg: GebetaColors.plumSoft, fg: GebetaColors.plum),
  (id: 'drinks', name: 'Drinks', icon: LucideIcons.coffee, text: 'Juices, coffee & smoothies', bg: GebetaColors.mango, fg: GebetaColors.plum),
  (id: 'fasting', name: 'Fasting', icon: LucideIcons.leaf, text: 'Plant-based favourites', bg: GebetaColors.greenSoft, fg: GebetaColors.greenDark),
  (id: 'groceries', name: 'Groceries', icon: LucideIcons.shoppingBasket, text: 'Everyday essentials', bg: GebetaColors.plumSoft, fg: GebetaColors.plum),
];

class MenuScreen extends StatefulWidget {
  const MenuScreen({super.key});

  @override
  State<MenuScreen> createState() => _MenuScreenState();
}

class _MenuScreenState extends State<MenuScreen> {
  final TextEditingController _searchCtrl = TextEditingController();
  int _visible = 8;
  bool _loading = false;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final catalog = context.read<GebetaCatalogState>();
      if (catalog.products.isEmpty) {
        unawaited(catalog.syncFromApi());
      }
    });
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    _timer?.cancel();
    super.dispose();
  }

  void _loadMore(int total) {
    if (_loading || _visible >= total) return;
    setState(() => _loading = true);
    _timer?.cancel();
    _timer = Timer(const Duration(milliseconds: 350), () {
      if (mounted) {
        setState(() {
          _visible = (_visible + 6).clamp(0, total);
          _loading = false;
        });
      }
    });
  }

  void _openQuickView(Product product) {
    var added = false;
    showGebetaSheet<void>(
      context: context,
      title: product.name,
      builder: (sheetCtx) {
        final vendor = context.read<GebetaCatalogState>().getVendor(product.vendorId);
        return StatefulBuilder(
          builder: (_, setModalState) => Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Container(
                height: 200,
                decoration: BoxDecoration(
                  color: GebetaColors.forProductTone(product.tone),
                  borderRadius: BorderRadius.circular(18),
                ),
                alignment: Alignment.center,
                child: GebetaImage(src: product.image, width: 180, height: 180),
              ),
              const SizedBox(height: 12),
              Text(product.amharic, style: GebetaText.body(size: 12, color: GebetaColors.mutedInk)),
              const SizedBox(height: 6),
              Text(product.description, style: GebetaText.body(size: 13, height: 1.5)),
              const SizedBox(height: 10),
              InkWell(
                onTap: () {
                  Navigator.of(sheetCtx).pop();
                  context.push('/shop/${product.vendorId}');
                },
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(LucideIcons.store, size: 16, color: GebetaColors.plum),
                    const SizedBox(width: 6),
                    Text(
                      vendor?.name ?? '',
                      style: GebetaText.body(size: 13, weight: FontWeight.w700, color: GebetaColors.plum),
                    ),
                    const Icon(LucideIcons.chevronRight, size: 15, color: GebetaColors.plum),
                  ],
                ),
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  const Icon(LucideIcons.star, size: 15, color: GebetaColors.orange),
                  const SizedBox(width: 5),
                  Text('${product.rating} (${product.reviews})', style: GebetaText.body(size: 12)),
                  const SizedBox(width: 14),
                  const Icon(LucideIcons.clock3, size: 15, color: GebetaColors.plum),
                  const SizedBox(width: 5),
                  Text('${product.deliveryTime} min', style: GebetaText.body(size: 12)),
                ],
              ),
              const SizedBox(height: 10),
              Text(
                formatPrice(product.price),
                style: GebetaText.body(size: 22, weight: FontWeight.w700, color: GebetaColors.plum),
              ),
              const SizedBox(height: 12),
              GebetaPrimaryButton(
                label: added ? 'Added to cart' : 'Quick add · ${formatPrice(product.price)}',
                arrow: false,
                backgroundColor: added ? GebetaColors.greenDark : GebetaColors.plum,
                icon: Icon(
                  added ? LucideIcons.check : LucideIcons.packageOpen,
                  size: 18,
                  color: GebetaColors.white,
                ),
                onPressed: () {
                  context.read<GebetaShoppingState>().addToCart(product);
                  HapticFeedback.selectionClick();
                  setModalState(() => added = true);
                },
              ),
              const SizedBox(height: 6),
              TextButton.icon(
                onPressed: () {
                  Navigator.of(sheetCtx).pop();
                  context.push('/product/${product.id}');
                },
                icon: const Icon(LucideIcons.arrowRight, size: 16, color: GebetaColors.plum),
                label: Text(
                  'View & customize',
                  style: GebetaText.body(size: 13, weight: FontWeight.w700, color: GebetaColors.plum),
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  void _openSortSheet(CatalogFilters f) {
    final catalog = context.read<GebetaCatalogState>();
    showGebetaSheet<void>(
      context: context,
      title: 'Sort products',
      builder: (sheetCtx) => Column(
        children: _sorts.map((s) {
          final active = (f.sort ?? 'popular') == s.value;
          return InkWell(
            borderRadius: BorderRadius.circular(12),
            onTap: () {
              catalog.patchMenuFilters((cur) => cur.copyWith(sort: s.value));
              Navigator.of(sheetCtx).pop();
            },
            child: Container(
              constraints: const BoxConstraints(minHeight: 48),
              padding: const EdgeInsets.symmetric(horizontal: 14),
              decoration: BoxDecoration(
                color: active ? GebetaColors.plumSoft : Colors.transparent,
                borderRadius: BorderRadius.circular(12),
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(s.label, style: GebetaText.body(size: 13, weight: FontWeight.w700)),
                  if (active) const Icon(LucideIcons.check, size: 17, color: GebetaColors.plum),
                ],
              ),
            ),
          );
        }).toList(),
      ),
    );
  }

  void _openFiltersSheet() {
    showGebetaSheet<void>(
      context: context,
      title: 'Filter the menu',
      icon: LucideIcons.slidersHorizontal,
      builder: (sheetCtx) => Consumer<GebetaCatalogState>(
        builder: (_, catalog, _) {
          final f = catalog.menuFilters;
          final shopping = context.watch<GebetaShoppingState>();
          final base = f.saved == '1'
              ? catalog.products.where((p) => shopping.favorites.contains(p.id)).toList()
              : catalog.products;
          final count = filterProducts(f, base, catalog.vendors).length;
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              _SheetLabel('Price'),
              Wrap(
                spacing: 8,
                children: [
                  for (final opt in const [
                    ('Any price', 0),
                    ('Under 200 ETB', 200),
                    ('Under 400 ETB', 400),
                    ('Under 600 ETB', 600),
                  ])
                    GebetaChip(
                      label: opt.$1,
                      active: (f.max ?? 0) == opt.$2,
                      onTap: () => catalog.patchMenuFilters(
                        (cur) => cur.copyWith(max: opt.$2 == 0 ? null : opt.$2, clearMax: opt.$2 == 0),
                      ),
                    ),
                ],
              ),
              const SizedBox(height: 12),
              _SheetLabel('Rating'),
              Wrap(
                spacing: 8,
                children: [
                  for (final r in const [0.0, 4.5, 4.8])
                    GebetaChip(
                      label: r == 0 ? 'Any rating' : '$r & up',
                      icon: r > 0 ? LucideIcons.star : null,
                      active: (f.rating ?? 0) == r,
                      onTap: () => catalog.patchMenuFilters(
                        (cur) => cur.copyWith(rating: r == 0 ? null : r, clearRating: r == 0),
                      ),
                    ),
                ],
              ),
              const SizedBox(height: 12),
              _SheetLabel('Delivery time'),
              Wrap(
                spacing: 8,
                children: [
                  for (final t in const [0, 20, 30, 40])
                    GebetaChip(
                      label: t == 0 ? 'Any time' : 'Within $t min',
                      icon: t > 0 ? LucideIcons.clock3 : null,
                      active: (f.time ?? 0) == t,
                      onTap: () => catalog.patchMenuFilters(
                        (cur) => cur.copyWith(time: t == 0 ? null : t, clearTime: t == 0),
                      ),
                    ),
                ],
              ),
              const SizedBox(height: 12),
              _SheetLabel('Good to know'),
              GebetaCheckbox(
                checked: f.free == '1',
                onChanged: (v) => catalog.patchMenuFilters(
                  (cur) => cur.copyWith(free: v ? '1' : null, clearFree: !v),
                ),
                child: Text('Free delivery', style: GebetaText.body(size: 13)),
              ),
              GebetaCheckbox(
                checked: f.fasting == '1',
                onChanged: (v) => catalog.patchMenuFilters(
                  (cur) => cur.copyWith(fasting: v ? '1' : null, clearFasting: !v),
                ),
                child: Text('Fasting friendly', style: GebetaText.body(size: 13)),
              ),
              const SizedBox(height: 12),
              _SheetLabel('Store'),
              Wrap(
                spacing: 8,
                children: [
                  GebetaChip(
                    label: 'All stores',
                    active: f.store == null || f.store!.isEmpty,
                    onTap: () => catalog.patchMenuFilters((cur) => cur.copyWith(clearStore: true)),
                  ),
                  for (final v in catalog.vendors)
                    GebetaChip(
                      label: v.name,
                      active: f.store == v.id,
                      onTap: () => catalog.patchMenuFilters((cur) => cur.copyWith(store: v.id)),
                    ),
                ],
              ),
              const SizedBox(height: 16),
              GebetaPrimaryButton(
                label: 'Show $count results',
                onPressed: () => Navigator.of(sheetCtx).pop(),
              ),
            ],
          );
        },
      ),
    );
  }

  void _openGuideSheet() {
    var cat = 'all';
    var budget = 500;
    var time = 45;
    var fasting = false;

    showGebetaSheet<void>(
      context: context,
      title: 'Let’s find your flavour.',
      icon: LucideIcons.sparkles,
      builder: (sheetCtx) => StatefulBuilder(
        builder: (_, setModalState) => Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              'Tell us what sounds good. We’ll set up the menu for you.',
              style: GebetaText.body(size: 13, color: GebetaColors.mutedInk, height: 1.45),
            ),
            const SizedBox(height: 14),
            _SheetLabel('01 · What are you craving?'),
            Wrap(
              spacing: 8,
              children: ['all', 'Ethiopian', 'Burgers', 'Pizza', 'Juices', 'Coffee']
                  .map((c) => GebetaChip(
                        label: c == 'all' ? 'Surprise me' : c,
                        active: cat == c,
                        onTap: () => setModalState(() => cat = c),
                      ))
                  .toList(),
            ),
            const SizedBox(height: 12),
            _SheetLabel('02 · What’s your budget?'),
            Wrap(
              spacing: 8,
              children: [200, 400, 600]
                  .map((b) => GebetaChip(
                        label: 'Under $b ETB',
                        active: budget == b,
                        onTap: () => setModalState(() => budget = b),
                      ))
                  .toList(),
            ),
            const SizedBox(height: 12),
            _SheetLabel('03 · How soon?'),
            Wrap(
              spacing: 8,
              children: [20, 30, 45]
                  .map((t) => GebetaChip(
                        label: t == 45 ? 'No rush' : '$t min',
                        active: time == t,
                        onTap: () => setModalState(() => time = t),
                      ))
                  .toList(),
            ),
            const SizedBox(height: 8),
            GebetaCheckbox(
              checked: fasting,
              onChanged: (v) => setModalState(() => fasting = v),
              child: Text('Fasting options only', style: GebetaText.body(size: 13)),
            ),
            const SizedBox(height: 12),
            GebetaPrimaryButton(
              label: 'Show my matches',
              arrow: false,
              icon: const Icon(LucideIcons.sparkles, size: 17, color: GebetaColors.white),
              onPressed: () {
                context.read<GebetaCatalogState>().setMenuFilters(
                      CatalogFilters(
                        category: cat == 'all' ? null : cat,
                        max: budget,
                        time: time,
                        fasting: fasting ? '1' : null,
                      ),
                    );
                Navigator.of(sheetCtx).pop();
              },
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final catalog = context.watch<GebetaCatalogState>();
    final shopping = context.watch<GebetaShoppingState>();
    final f = catalog.menuFilters;

    if (_searchCtrl.text != (f.q ?? '')) {
      _searchCtrl.text = f.q ?? '';
      _searchCtrl.selection = TextSelection.collapsed(offset: _searchCtrl.text.length);
    }

    final base = f.saved == '1'
        ? catalog.products.where((p) => shopping.favorites.contains(p.id)).toList()
        : catalog.products;
    final filtered = filterProducts(f, base, catalog.vendors);
    final shown = filtered.take(_visible).toList();
    final isList = f.view == 'list';
    final sortLabel = _sorts.firstWhere(
      (s) => s.value == (f.sort ?? 'popular'),
      orElse: () => _sorts[0],
    ).label;
    final currentCat = f.category ?? 'all';
    final activeCount = f.activeFilterCount;

    final pills = <(String, VoidCallback)>[
      if (f.saved == '1') ('Favourites', () => catalog.patchMenuFilters((c) => c.copyWith(clearSaved: true))),
      if (f.q != null && f.q!.isNotEmpty) ('“${f.q}”', () => catalog.patchMenuFilters((c) => c.copyWith(clearQ: true))),
      if (f.collection != null) (f.collection!, () => catalog.patchMenuFilters((c) => c.copyWith(clearCollection: true))),
      if (f.max != null && f.max! > 0) ('Under ${f.max} ETB', () => catalog.patchMenuFilters((c) => c.copyWith(clearMax: true))),
      if (f.rating != null && f.rating! > 0) ('${f.rating}+ stars', () => catalog.patchMenuFilters((c) => c.copyWith(clearRating: true))),
      if (f.time != null && f.time! > 0) ('Within ${f.time} min', () => catalog.patchMenuFilters((c) => c.copyWith(clearTime: true))),
      if (f.free == '1') ('Free delivery', () => catalog.patchMenuFilters((c) => c.copyWith(clearFree: true))),
      if (f.fasting == '1') ('Fasting', () => catalog.patchMenuFilters((c) => c.copyWith(clearFasting: true))),
      if (f.store != null) (catalog.getVendor(f.store!)?.name ?? 'Store', () => catalog.patchMenuFilters((c) => c.copyWith(clearStore: true))),
    ];

    return MarketShell(
      activeTab: 'menu',
      builder: (ctx, controller, bottomSpace) {
        return SingleChildScrollView(
          controller: controller,
          padding: EdgeInsets.only(top: 22, bottom: bottomSpace),
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 600),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: GebetaSpace.homeMargin),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const GebetaEyebrow('THE WHOLE MARKETPLACE'),
                              const SizedBox(height: 8),
                              const GebetaPageTitle('Shop the menu'),
                              const SizedBox(height: 6),
                              Text.rich(
                                TextSpan(
                                  children: [
                                    TextSpan(
                                      text: '${filtered.length} results',
                                      style: GebetaText.body(size: 10.5, weight: FontWeight.w700),
                                    ),
                                    TextSpan(
                                      text: ' · prices in Birr · from independent Addis stores',
                                      style: GebetaText.body(size: 10.5, color: GebetaColors.mutedInk),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        ),
                        InkWell(
                          borderRadius: BorderRadius.circular(13),
                          onTap: _openGuideSheet,
                          child: Container(
                            width: 44,
                            height: 44,
                            decoration: BoxDecoration(
                              color: GebetaColors.plumSoft,
                              borderRadius: BorderRadius.circular(13),
                              border: Border.all(color: GebetaColors.line),
                            ),
                            child: const Icon(LucideIcons.sparkles, size: 20, color: GebetaColors.plum),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 16),
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: GebetaSpace.homeMargin),
                    child: Container(
                      constraints: const BoxConstraints(minHeight: 48),
                      padding: const EdgeInsets.only(left: 14, right: 4),
                      decoration: BoxDecoration(
                        color: GebetaColors.paper,
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(color: GebetaColors.line),
                      ),
                      child: Row(
                        children: [
                          const Icon(LucideIcons.search, size: 20, color: GebetaColors.plum),
                          const SizedBox(width: 10),
                          Expanded(
                            child: TextField(
                              controller: _searchCtrl,
                              onChanged: (v) => catalog.patchMenuFilters(
                                (cur) => cur.copyWith(q: v.isEmpty ? null : v, clearQ: v.isEmpty),
                              ),
                              style: GebetaText.body(size: 12.5),
                              decoration: InputDecoration(
                                isDense: true,
                                border: InputBorder.none,
                                hintText: 'Try ‘fasting’, ‘burger’, ‘macchiato’ or a store name',
                                hintStyle: GebetaText.body(size: 12, color: GebetaColors.mutedInk),
                              ),
                            ),
                          ),
                          if ((f.q ?? '').isNotEmpty)
                            IconButton(
                              onPressed: () => catalog.patchMenuFilters((cur) => cur.copyWith(clearQ: true)),
                              icon: const Icon(LucideIcons.x, size: 18, color: GebetaColors.mutedInk),
                            ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 12),
                  SingleChildScrollView(
                    scrollDirection: Axis.horizontal,
                    padding: const EdgeInsets.symmetric(horizontal: GebetaSpace.homeMargin),
                    child: Row(
                      children: [
                        GebetaChip(
                          label: 'All',
                          active: currentCat == 'all',
                          onTap: () => catalog.patchMenuFilters((cur) => cur.copyWith(clearCategory: true)),
                        ),
                        const SizedBox(width: 8),
                        for (final cat in catalogCategories) ...[
                          GebetaChip(
                            label: cat,
                            active: currentCat.toLowerCase() == cat.toLowerCase(),
                            onTap: () => catalog.patchMenuFilters((cur) => cur.copyWith(category: cat)),
                          ),
                          const SizedBox(width: 8),
                        ],
                      ],
                    ),
                  ),
                  const SizedBox(height: 12),
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: GebetaSpace.homeMargin),
                    child: Column(
                      children: [
                        for (var r = 0; r < 2; r++) ...[
                          Row(
                            children: [
                              for (var cIdx = 0; cIdx < 2; cIdx++) ...[
                                Expanded(
                                  child: Builder(builder: (_) {
                                    final col = _collections[r * 2 + cIdx];
                                    final active = f.collection == col.id;
                                    final count = filterProducts(
                                      CatalogFilters(collection: col.id),
                                      catalog.products,
                                      catalog.vendors,
                                    ).length;
                                    return InkWell(
                                      borderRadius: BorderRadius.circular(16),
                                      onTap: () => catalog.patchMenuFilters(
                                        (cur) => cur.copyWith(
                                          collection: active ? null : col.id,
                                          clearCollection: active,
                                        ),
                                      ),
                                      child: Container(
                                        constraints: const BoxConstraints(minHeight: 68),
                                        padding: const EdgeInsets.all(10),
                                        decoration: BoxDecoration(
                                          color: GebetaColors.paper,
                                          borderRadius: BorderRadius.circular(16),
                                          border: Border.all(
                                            color: active ? GebetaColors.plum : GebetaColors.line,
                                          ),
                                        ),
                                        child: Row(
                                          children: [
                                            Container(
                                              width: 40,
                                              height: 40,
                                              decoration: BoxDecoration(
                                                color: col.bg,
                                                borderRadius: BorderRadius.circular(12),
                                              ),
                                              child: Icon(col.icon, size: 22, color: col.fg),
                                            ),
                                            const SizedBox(width: 9),
                                            Expanded(
                                              child: Column(
                                                crossAxisAlignment: CrossAxisAlignment.start,
                                                children: [
                                                  Text(col.name, style: GebetaText.body(size: 12, weight: FontWeight.w700)),
                                                  Text(
                                                    col.text,
                                                    maxLines: 1,
                                                    overflow: TextOverflow.ellipsis,
                                                    style: GebetaText.body(size: 8.2, color: GebetaColors.mutedInk),
                                                  ),
                                                  Text(
                                                    '$count picks',
                                                    style: GebetaText.body(size: 8.5, weight: FontWeight.w700, color: GebetaColors.plum),
                                                  ),
                                                ],
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                    );
                                  }),
                                ),
                                if (cIdx == 0) const SizedBox(width: 8),
                              ],
                            ],
                          ),
                          if (r == 0) const SizedBox(height: 8),
                        ],
                      ],
                    ),
                  ),
                  const SizedBox(height: 14),
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: GebetaSpace.homeMargin),
                    child: Row(
                      children: [
                        InkWell(
                          borderRadius: BorderRadius.circular(12),
                          onTap: _openFiltersSheet,
                          child: Container(
                            constraints: const BoxConstraints(minHeight: 46),
                            padding: const EdgeInsets.symmetric(horizontal: 13),
                            decoration: BoxDecoration(
                              color: GebetaColors.paper,
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(color: GebetaColors.line),
                            ),
                            child: Row(
                              children: [
                                const Icon(LucideIcons.slidersHorizontal, size: 17, color: GebetaColors.plum),
                                const SizedBox(width: 7),
                                Text('Filters', style: GebetaText.body(size: 13, weight: FontWeight.w500, color: GebetaColors.plum)),
                                if (activeCount > 0) ...[
                                  const SizedBox(width: 6),
                                  Container(
                                    constraints: const BoxConstraints(minWidth: 19, minHeight: 19),
                                    padding: const EdgeInsets.symmetric(horizontal: 4),
                                    decoration: const BoxDecoration(color: GebetaColors.orange, shape: BoxShape.circle),
                                    alignment: Alignment.center,
                                    child: Text(
                                      '$activeCount',
                                      style: GebetaText.body(size: 10, weight: FontWeight.w800, color: GebetaColors.plumDark),
                                    ),
                                  ),
                                ],
                              ],
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: InkWell(
                            borderRadius: BorderRadius.circular(12),
                            onTap: () => _openSortSheet(f),
                            child: Container(
                              constraints: const BoxConstraints(minHeight: 46),
                              padding: const EdgeInsets.symmetric(horizontal: 12),
                              decoration: BoxDecoration(
                                color: GebetaColors.paper,
                                borderRadius: BorderRadius.circular(12),
                                border: Border.all(color: GebetaColors.line),
                              ),
                              child: Row(
                                children: [
                                  Expanded(
                                    child: Text(
                                      sortLabel,
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: GebetaText.body(size: 11, weight: FontWeight.w700),
                                    ),
                                  ),
                                  const Icon(LucideIcons.chevronDown, size: 16, color: GebetaColors.ink),
                                ],
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Container(
                          padding: const EdgeInsets.all(3),
                          decoration: BoxDecoration(
                            color: GebetaColors.paper,
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(color: GebetaColors.line),
                          ),
                          child: Row(
                            children: [
                              _ViewBtn(
                                icon: LucideIcons.layoutGrid,
                                active: !isList,
                                onTap: () => catalog.patchMenuFilters((cur) => cur.copyWith(clearView: true)),
                              ),
                              _ViewBtn(
                                icon: LucideIcons.list,
                                active: isList,
                                onTap: () => catalog.patchMenuFilters((cur) => cur.copyWith(view: 'list')),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                  if (pills.isNotEmpty) ...[
                    const SizedBox(height: 10),
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: GebetaSpace.homeMargin),
                      child: Wrap(
                        spacing: 6,
                        runSpacing: 6,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        children: [
                          for (final pill in pills)
                            InkWell(
                              borderRadius: BorderRadius.circular(999),
                              onTap: pill.$2,
                              child: Container(
                                padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 7),
                                decoration: BoxDecoration(
                                  color: GebetaColors.plumSoft,
                                  borderRadius: BorderRadius.circular(999),
                                ),
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Text(
                                      pill.$1,
                                      style: GebetaText.body(size: 10.5, weight: FontWeight.w700, color: GebetaColors.plum),
                                    ),
                                    const SizedBox(width: 4),
                                    const Icon(LucideIcons.x, size: 13, color: GebetaColors.plum),
                                  ],
                                ),
                              ),
                            ),
                          TextButton(
                            onPressed: catalog.clearMenuFilters,
                            child: Text(
                              'Clear all',
                              style: GebetaText.body(
                                size: 10.5,
                                weight: FontWeight.w700,
                                color: GebetaColors.plum,
                                decoration: TextDecoration.underline,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                  const SizedBox(height: 16),
                  if (catalog.products.isEmpty && catalog.syncing)
                    const Padding(
                      padding: EdgeInsets.symmetric(horizontal: GebetaSpace.homeMargin),
                      child: GebetaProductGridSkeleton(itemCount: 4),
                    )
                  else if (filtered.isEmpty)
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: GebetaSpace.homeMargin),
                      child: GebetaEmptyCard(
                        icon: LucideIcons.search,
                        title: 'No good matches yet.',
                        body: 'Try another craving or clear your filters to see the whole marketplace.',
                        action: GebetaPrimaryButton(
                          label: 'Show all products',
                          onPressed: catalog.clearMenuFilters,
                        ),
                      ),
                    )
                  else if (isList)
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: GebetaSpace.homeMargin),
                      child: Column(
                        children: [
                          for (var i = 0; i < shown.length; i++) ...[
                            ProductCard(
                              product: shown[i],
                              isRow: true,
                              onQuickView: _openQuickView,
                            ),
                            if (i < shown.length - 1) const SizedBox(height: 10),
                          ],
                        ],
                      ),
                    )
                  else
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: GebetaSpace.homeMargin),
                      child: Column(
                        children: [
                          for (var i = 0; i < shown.length; i += 2) ...[
                            Row(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Expanded(
                                  child: ProductCard(
                                    product: shown[i],
                                    onQuickView: _openQuickView,
                                  ),
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: i + 1 < shown.length
                                      ? ProductCard(
                                          product: shown[i + 1],
                                          onQuickView: _openQuickView,
                                        )
                                      : const SizedBox.shrink(),
                                ),
                              ],
                            ),
                            if (i + 2 < shown.length) const SizedBox(height: 10),
                          ],
                        ],
                      ),
                    ),
                  if (filtered.isNotEmpty) ...[
                    const SizedBox(height: 18),
                    Center(
                      child: _visible < filtered.length
                          ? InkWell(
                              borderRadius: BorderRadius.circular(999),
                              onTap: () => _loadMore(filtered.length),
                              child: Container(
                                constraints: const BoxConstraints(minHeight: 48),
                                padding: const EdgeInsets.symmetric(horizontal: 22),
                                decoration: BoxDecoration(
                                  color: GebetaColors.paper,
                                  borderRadius: BorderRadius.circular(999),
                                  border: Border.all(color: GebetaColors.line),
                                ),
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Text(
                                      _loading ? 'Finding more good things…' : 'Load more products',
                                      style: GebetaText.body(
                                        size: 12,
                                        weight: FontWeight.w700,
                                        color: GebetaColors.plum,
                                      ),
                                    ),
                                    const SizedBox(width: 8),
                                    const Icon(LucideIcons.arrowRight, size: 17, color: GebetaColors.plum),
                                  ],
                                ),
                              ),
                            )
                          : Text(
                              '${filtered.length} picks, all in one place.',
                              style: GebetaText.body(size: 11, color: GebetaColors.mutedInk),
                            ),
                    ),
                  ],
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}

class _ViewBtn extends StatelessWidget {
  const _ViewBtn({required this.icon, required this.active, required this.onTap});
  final IconData icon;
  final bool active;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      borderRadius: BorderRadius.circular(9),
      onTap: onTap,
      child: Container(
        width: 40,
        height: 40,
        decoration: BoxDecoration(
          color: active ? GebetaColors.plumSoft : Colors.transparent,
          borderRadius: BorderRadius.circular(9),
        ),
        child: Icon(
          icon,
          size: 18,
          color: active ? GebetaColors.plum : GebetaColors.mutedInk,
        ),
      ),
    );
  }
}

class _SheetLabel extends StatelessWidget {
  const _SheetLabel(this.text);
  final String text;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 6),
      child: Text(
        text,
        style: GebetaText.body(size: 13, weight: FontWeight.w700, color: GebetaColors.ink),
      ),
    );
  }
}
