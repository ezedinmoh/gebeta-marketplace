import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:provider/provider.dart';

import '../../core/state/gebeta_state.dart';
import '../../core/theme/gebeta_theme.dart';
import '../../core/theme/gebeta_tokens.dart';
import '../../core/widgets/gebeta_widgets.dart';
import '../../core/widgets/marketplace_header.dart';
import '../../core/widgets/product_card.dart';
import '../../core/widgets/store_card.dart';

class ShopsScreen extends StatefulWidget {
  const ShopsScreen({super.key});

  @override
  State<ShopsScreen> createState() => _ShopsScreenState();
}

class _ShopsScreenState extends State<ShopsScreen> {
  final _searchCtrl = TextEditingController();
  String _category = 'all';

  static const _cats = ['all', 'Ethiopian', 'Burgers', 'Pizza', 'Coffee', 'Juices', 'Desserts'];

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final catalog = context.read<GebetaCatalogState>();
      if (catalog.vendors.isEmpty) {
        unawaited(catalog.syncFromApi());
      }
    });
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final catalog = context.watch<GebetaCatalogState>();
    final q = _searchCtrl.text.trim().toLowerCase();
    final filtered = catalog.vendors.where((v) {
      final matchesQ = q.isEmpty ||
          '${v.name} ${v.category} ${v.description}'.toLowerCase().contains(q);
      final matchesCat =
          _category == 'all' || v.category.toLowerCase().contains(_category.toLowerCase());
      return matchesQ && matchesCat;
    }).toList();

    return MarketShell(
      activeTab: 'shops',
      builder: (ctx, controller, bottomSpace) {
        return SingleChildScrollView(
          controller: controller,
          padding: EdgeInsets.fromLTRB(
            GebetaSpace.homeMargin,
            0,
            GebetaSpace.homeMargin,
            bottomSpace,
          ),
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 600),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 22),
                    child: Column(
                      children: [
                        const GebetaEyebrow('MEET THE MAKERS'),
                        const SizedBox(height: 12),
                        Text(
                          'Good food starts',
                          textAlign: TextAlign.center,
                          style: GebetaText.body(
                            size: 32,
                            weight: FontWeight.w500,
                            color: GebetaColors.plum,
                            height: 1.15,
                            letterSpacing: -1.5,
                          ),
                        ),
                        Text(
                          'with good stores.',
                          textAlign: TextAlign.center,
                          style: GebetaText.body(
                            size: 32,
                            weight: FontWeight.w700,
                            color: GebetaColors.plum,
                            height: 1.15,
                            letterSpacing: -1.5,
                          ),
                        ),
                        const SizedBox(height: 10),
                        ConstrainedBox(
                          constraints: const BoxConstraints(maxWidth: 340),
                          child: Text(
                            'Discover independent kitchens, cafés, fresh-press bars and bakeries across Addis.',
                            textAlign: TextAlign.center,
                            style: GebetaText.body(
                              size: 13,
                              color: GebetaColors.mutedInk,
                              height: 1.5,
                            ),
                          ),
                        ),
                        const SizedBox(height: 18),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            _Stat('${catalog.vendors.length}', 'local stores'),
                            const SizedBox(width: 26),
                            _Stat('${catalog.products.length}', 'marketplace picks'),
                            const SizedBox(width: 26),
                            const _Stat('1', 'delivery team'),
                          ],
                        ),
                      ],
                    ),
                  ),
                  Container(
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
                            onChanged: (_) => setState(() {}),
                            style: GebetaText.body(size: 12.5),
                            decoration: InputDecoration(
                              isDense: true,
                              border: InputBorder.none,
                              hintText: 'Search by store or what they make',
                              hintStyle: GebetaText.body(size: 12, color: GebetaColors.mutedInk),
                            ),
                          ),
                        ),
                        if (_searchCtrl.text.isNotEmpty)
                          IconButton(
                            onPressed: () => setState(() => _searchCtrl.clear()),
                            icon: const Icon(LucideIcons.x, size: 17, color: GebetaColors.mutedInk),
                          ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 14),
                  Wrap(
                    alignment: WrapAlignment.center,
                    spacing: 7,
                    children: _cats.map((item) {
                      return GebetaChip(
                        label: item == 'all' ? 'All stores' : item,
                        active: _category == item,
                        onTap: () => setState(() => _category = item),
                      );
                    }).toList(),
                  ),
                  const SizedBox(height: 22),
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Expanded(
                        child: Text(
                          '${filtered.length} stores to explore',
                          style: GebetaText.body(
                            size: 19,
                            weight: FontWeight.w500,
                            color: GebetaColors.plum,
                            letterSpacing: -0.5,
                          ),
                        ),
                      ),
                      Text(
                        'Bole & across Addis Ababa',
                        style: GebetaText.body(size: 9, color: GebetaColors.mutedInk),
                      ),
                    ],
                  ),
                  const SizedBox(height: 14),
                  if (filtered.isEmpty)
                    GebetaEmptyCard(
                      icon: LucideIcons.store,
                      title: 'No stores found.',
                      body: 'Try a different name or browse every store.',
                      action: GebetaPrimaryButton(
                        label: 'Show all stores',
                        arrow: false,
                        onPressed: () => setState(() {
                          _searchCtrl.clear();
                          _category = 'all';
                        }),
                      ),
                    )
                  else
                    for (var i = 0; i < filtered.length; i++) ...[
                      StoreCard(vendor: filtered[i]),
                      if (i < filtered.length - 1) const SizedBox(height: 18),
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

class _Stat extends StatelessWidget {
  const _Stat(this.value, this.label);
  final String value;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Text(value, style: GebetaText.body(size: 20, weight: FontWeight.w600, color: GebetaColors.plum)),
        const SizedBox(height: 4),
        Text(label, style: GebetaText.body(size: 8.5, color: GebetaColors.mutedInk)),
      ],
    );
  }
}

class ShopDetailScreen extends StatefulWidget {
  const ShopDetailScreen({super.key, required this.vendorId});

  final String vendorId;

  @override
  State<ShopDetailScreen> createState() => _ShopDetailScreenState();
}

class _ShopDetailScreenState extends State<ShopDetailScreen> {
  String _category = 'all';

  @override
  Widget build(BuildContext context) {
    final catalog = context.watch<GebetaCatalogState>();
    final shopping = context.watch<GebetaShoppingState>();
    final vendor = catalog.getVendor(widget.vendorId);

    if (vendor == null) {
      return MarketShell(
        activeTab: 'shops',
        builder: (_, _, _) => Center(
          child: Padding(
            padding: const EdgeInsets.all(28),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Text('Store not found', style: GebetaText.body(size: 24, weight: FontWeight.w500)),
                const SizedBox(height: 14),
                GebetaPrimaryButton(
                  label: 'Explore all stores',
                  onPressed: () => context.go('/shops'),
                ),
              ],
            ),
          ),
        ),
      );
    }

    final items = catalog.products.where((p) => p.vendorId == vendor.id).toList();
    final filtered = items.where((p) => _category == 'all' || p.category == _category).toList();
    final itemCats = items.map((p) => p.category).toSet().toList();
    final followed = shopping.followedStores.contains(vendor.id);

    return MarketShell(
      activeTab: 'shops',
      builder: (ctx, controller, bottomSpace) {
        return SingleChildScrollView(
          controller: controller,
          padding: EdgeInsets.fromLTRB(
            GebetaSpace.homeMargin,
            4,
            GebetaSpace.homeMargin,
            bottomSpace,
          ),
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 600),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Align(
                    alignment: Alignment.centerLeft,
                    child: TextButton.icon(
                      onPressed: () => context.canPop() ? context.pop() : context.go('/shops'),
                      icon: const Icon(LucideIcons.arrowLeft, size: 14, color: GebetaColors.plum),
                      label: Text(
                        'All stores',
                        style: GebetaText.body(size: 11.5, weight: FontWeight.w700, color: GebetaColors.plum),
                      ),
                    ),
                  ),
                  VendorCover(vendor: vendor, height: 170, radius: 22),
                  const SizedBox(height: 20),
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      StoreInitial(vendor: vendor, size: 54),
                      const SizedBox(width: 14),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const GebetaEyebrow('GEBETA SELLER'),
                            const SizedBox(height: 6),
                            Text(
                              vendor.name,
                              style: GebetaText.body(
                                size: 24,
                                weight: FontWeight.w500,
                                color: GebetaColors.plum,
                                letterSpacing: -0.9,
                              ),
                            ),
                            const SizedBox(height: 6),
                            Text(
                              vendor.description,
                              style: GebetaText.body(size: 11.5, color: GebetaColors.mutedInk, height: 1.55),
                            ),
                            const SizedBox(height: 10),
                            Wrap(
                              spacing: 12,
                              runSpacing: 6,
                              children: [
                                _MetaChip(LucideIcons.star, '${vendor.rating} (${vendor.reviews} reviews)', orange: true),
                                _MetaChip(LucideIcons.users, '${vendor.followers} followers'),
                                _MetaChip(LucideIcons.clock3, vendor.deliveryTime),
                                _MetaChip(LucideIcons.mapPin, vendor.location),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 16),
                  Container(
                    padding: const EdgeInsets.only(bottom: 20),
                    decoration: const BoxDecoration(
                      border: Border(bottom: BorderSide(color: GebetaColors.line)),
                    ),
                    child: Row(
                      children: [
                        Container(
                          width: 6,
                          height: 6,
                          decoration: const BoxDecoration(
                            color: GebetaColors.green,
                            shape: BoxShape.circle,
                          ),
                        ),
                        const SizedBox(width: 6),
                        Text(
                          'Open now',
                          style: GebetaText.body(size: 10.5, weight: FontWeight.w700, color: GebetaColors.green),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            vendor.hours,
                            style: GebetaText.body(size: 10, color: GebetaColors.mutedInk),
                          ),
                        ),
                        InkWell(
                          borderRadius: BorderRadius.circular(11),
                          onTap: () {
                            shopping.toggleFollowStore(vendor.id);
                            HapticFeedback.selectionClick();
                          },
                          child: Container(
                            constraints: const BoxConstraints(minHeight: 44),
                            padding: const EdgeInsets.symmetric(horizontal: 14),
                            decoration: BoxDecoration(
                              color: followed ? GebetaColors.orangeSoft : GebetaColors.paper,
                              borderRadius: BorderRadius.circular(11),
                              border: Border.all(
                                color: followed ? GebetaColors.orange : GebetaColors.line,
                              ),
                            ),
                            child: Row(
                              children: [
                                Icon(
                                  LucideIcons.heart,
                                  size: 16,
                                  color: followed ? GebetaColors.orange : GebetaColors.plum,
                                ),
                                const SizedBox(width: 7),
                                Text(
                                  followed ? 'Following' : 'Follow store',
                                  style: GebetaText.body(
                                    size: 10.5,
                                    weight: FontWeight.w700,
                                    color: GebetaColors.plum,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 24),
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            GebetaEyebrow('MADE BY ${vendor.name.toUpperCase()}'),
                            const SizedBox(height: 8),
                            const GebetaPageTitle('Shop the store', size: 27),
                          ],
                        ),
                      ),
                      Text(
                        '${filtered.length} items',
                        style: GebetaText.body(size: 10, color: GebetaColors.mutedInk),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  SingleChildScrollView(
                    scrollDirection: Axis.horizontal,
                    child: Row(
                      children: [
                        GebetaChip(
                          label: 'All',
                          active: _category == 'all',
                          onTap: () => setState(() => _category = 'all'),
                        ),
                        const SizedBox(width: 8),
                        for (final cat in itemCats) ...[
                          GebetaChip(
                            label: cat,
                            active: _category == cat,
                            onTap: () => setState(() => _category = cat),
                          ),
                          const SizedBox(width: 8),
                        ],
                      ],
                    ),
                  ),
                  const SizedBox(height: 14),
                  for (var i = 0; i < filtered.length; i += 2) ...[
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(child: ProductCard(product: filtered[i])),
                        const SizedBox(width: 10),
                        Expanded(
                          child: i + 1 < filtered.length
                              ? ProductCard(product: filtered[i + 1])
                              : const SizedBox.shrink(),
                        ),
                      ],
                    ),
                    if (i + 2 < filtered.length) const SizedBox(height: 10),
                  ],
                  const SizedBox(height: 28),
                  Container(
                    padding: const EdgeInsets.all(20),
                    decoration: BoxDecoration(
                      color: GebetaColors.greenSoft,
                      borderRadius: BorderRadius.circular(18),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Icon(LucideIcons.clock3, size: 24, color: GebetaColors.green),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    'Delivered by the Gebeta team',
                                    style: GebetaText.body(
                                      size: 13,
                                      weight: FontWeight.w700,
                                      color: GebetaColors.greenDark,
                                    ),
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    'The store prepares your order. A Gebeta rider picks it up and brings it to your destination.',
                                    style: GebetaText.body(
                                      size: 10.5,
                                      color: GebetaColors.mutedInk,
                                      height: 1.5,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 6),
                        TextButton.icon(
                          onPressed: () => context.go('/orders'),
                          icon: const Icon(LucideIcons.arrowRight, size: 16, color: GebetaColors.greenDark),
                          label: Text(
                            'How tracking works',
                            style: GebetaText.body(
                              size: 10.5,
                              weight: FontWeight.w700,
                              color: GebetaColors.greenDark,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}

class _MetaChip extends StatelessWidget {
  const _MetaChip(this.icon, this.text, {this.orange = false});
  final IconData icon;
  final String text;
  final bool orange;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 14, color: orange ? GebetaColors.orange : GebetaColors.plum),
        const SizedBox(width: 5),
        Text(text, style: GebetaText.body(size: 9.5, color: GebetaColors.ink)),
      ],
    );
  }
}
