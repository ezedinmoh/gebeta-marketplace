import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:provider/provider.dart';

import '../models/models.dart';
import '../state/gebeta_state.dart';
import '../theme/gebeta_theme.dart';
import '../theme/gebeta_tokens.dart';
import 'gebeta_image.dart';

class VendorCover extends StatelessWidget {
  const VendorCover({
    super.key,
    required this.vendor,
    required this.height,
    this.radius = 0,
  });

  final Vendor vendor;
  final double height;
  final double radius;

  @override
  Widget build(BuildContext context) {
    final tone = GebetaColors.forStoreTone(vendor.tone);
    return ClipRRect(
      borderRadius: BorderRadius.circular(radius),
      child: Container(
        height: height,
        width: double.infinity,
        color: tone.bg,
        child: Stack(
          fit: StackFit.expand,
          children: [
            if (vendor.cover != null)
              GebetaImage(
                src: vendor.cover,
                fit: BoxFit.cover,
                semanticLabel: '${vendor.name} storefront and food',
              ),
            Positioned(
              left: 13,
              top: 13,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 5),
                decoration: BoxDecoration(
                  color: GebetaColors.paper,
                  borderRadius: BorderRadius.circular(7),
                ),
                child: Text(
                  vendor.badge.toUpperCase(),
                  style: GebetaText.body(
                    size: 7.5,
                    weight: FontWeight.w800,
                    color: GebetaColors.plum,
                    letterSpacing: 0.6,
                  ),
                ),
              ),
            ),
            Positioned(
              left: 18,
              bottom: 14,
              child: Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(
                  color: GebetaColors.paper,
                  borderRadius: BorderRadius.circular(13),
                ),
                alignment: Alignment.center,
                child: Text(
                  vendor.initials,
                  style: GebetaText.body(size: 15, weight: FontWeight.w700, color: GebetaColors.plum),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class StoreInitial extends StatelessWidget {
  const StoreInitial({super.key, required this.vendor, required this.size});

  final Vendor vendor;
  final double size;

  @override
  Widget build(BuildContext context) {
    final tone = GebetaColors.forStoreTone(vendor.tone);
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: tone.bg,
        borderRadius: BorderRadius.circular(size * 0.27),
      ),
      alignment: Alignment.center,
      child: Text(
        vendor.initials,
        style: GebetaText.body(
          size: size * 0.34,
          weight: FontWeight.w700,
          color: tone.fg,
        ),
      ),
    );
  }
}

class StoreCard extends StatelessWidget {
  const StoreCard({super.key, required this.vendor});

  final Vendor vendor;

  static const _thumbTones = [
    GebetaColors.mango,
    GebetaColors.greenSoft,
    GebetaColors.spris,
  ];

  @override
  Widget build(BuildContext context) {
    final catalog = context.watch<GebetaCatalogState>();
    final shopping = context.watch<GebetaShoppingState>();
    final followed = shopping.followedStores.contains(vendor.id);
    final items = catalog.products.where((p) => p.vendorId == vendor.id).take(3).toList();

    return Container(
      decoration: BoxDecoration(
        color: GebetaColors.paper,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: GebetaColors.line),
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          VendorCover(vendor: vendor, height: 146),
          Padding(
            padding: const EdgeInsets.all(17),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    StoreInitial(vendor: vendor, size: 40),
                    const SizedBox(width: 12),
                    Expanded(
                      child: InkWell(
                        onTap: () => context.push('/shop/${vendor.id}'),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              vendor.name,
                              style: GebetaText.body(
                                size: 16,
                                weight: FontWeight.w500,
                                color: GebetaColors.ink,
                                letterSpacing: -0.2,
                              ),
                            ),
                            const SizedBox(height: 3),
                            Text(
                              vendor.category,
                              style: GebetaText.body(size: 9.5, color: GebetaColors.mutedInk),
                            ),
                          ],
                        ),
                      ),
                    ),
                    InkWell(
                      customBorder: const CircleBorder(),
                      onTap: () {
                        shopping.toggleFollowStore(vendor.id);
                        HapticFeedback.selectionClick();
                      },
                      child: SizedBox(
                        width: 44,
                        height: 44,
                        child: Center(
                          child: Container(
                            width: 36,
                            height: 36,
                            decoration: BoxDecoration(
                              color: followed ? GebetaColors.orangeSoft : GebetaColors.white,
                              shape: BoxShape.circle,
                              border: Border.all(
                                color: followed ? GebetaColors.orange : GebetaColors.line,
                              ),
                            ),
                            child: Icon(
                              LucideIcons.heart,
                              size: 18,
                              color: followed ? GebetaColors.orange : GebetaColors.plum,
                            ),
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    const Icon(LucideIcons.star, size: 14, color: GebetaColors.orange),
                    const SizedBox(width: 4),
                    Text(
                      '${vendor.rating} ',
                      style: GebetaText.body(size: 10, color: GebetaColors.ink),
                    ),
                    Text(
                      '(${vendor.reviews})',
                      style: GebetaText.body(size: 8.5, color: GebetaColors.mutedInk),
                    ),
                    const SizedBox(width: 12),
                    const Icon(LucideIcons.users, size: 14, color: GebetaColors.plum),
                    const SizedBox(width: 4),
                    Text(vendor.followers, style: GebetaText.body(size: 10, color: GebetaColors.ink)),
                    const SizedBox(width: 12),
                    const Icon(LucideIcons.clock3, size: 14, color: GebetaColors.plum),
                    const SizedBox(width: 4),
                    Text(vendor.deliveryTime, style: GebetaText.body(size: 10, color: GebetaColors.ink)),
                  ],
                ),
                const SizedBox(height: 10),
                Text(
                  vendor.description,
                  style: GebetaText.body(size: 10.5, color: GebetaColors.mutedInk, height: 1.5),
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    for (var i = 0; i < items.length; i++) ...[
                      Expanded(
                        child: GestureDetector(
                          onTap: () => context.push('/product/${items[i].id}'),
                          child: Container(
                            height: 80,
                            decoration: BoxDecoration(
                              color: _thumbTones[i % 3],
                              borderRadius: BorderRadius.circular(10),
                            ),
                            padding: const EdgeInsets.all(5),
                            child: GebetaImage(src: items[i].image, semanticLabel: items[i].name),
                          ),
                        ),
                      ),
                      if (i < items.length - 1) const SizedBox(width: 7),
                    ],
                  ],
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    const Icon(LucideIcons.mapPin, size: 14, color: GebetaColors.mutedInk),
                    const SizedBox(width: 5),
                    Expanded(
                      child: Text(
                        vendor.location,
                        style: GebetaText.body(size: 8.5, color: GebetaColors.mutedInk),
                      ),
                    ),
                    Text(
                      'Open · ${vendor.hours}',
                      style: GebetaText.body(size: 8.5, color: GebetaColors.green),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                InkWell(
                  borderRadius: BorderRadius.circular(11),
                  onTap: () => context.push('/shop/${vendor.id}'),
                  child: Container(
                    constraints: const BoxConstraints(minHeight: 44),
                    decoration: BoxDecoration(
                      color: GebetaColors.plum,
                      borderRadius: BorderRadius.circular(11),
                    ),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Text(
                          'Visit store',
                          style: GebetaText.body(size: 12, weight: FontWeight.w700, color: GebetaColors.ivory),
                        ),
                        const SizedBox(width: 8),
                        const Icon(LucideIcons.arrowRight, size: 17, color: GebetaColors.ivory),
                      ],
                    ),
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
