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
import '../../core/widgets/marketplace_header.dart';
import '../../core/widgets/product_card.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  final GlobalKey _flashKey = GlobalKey();
  final GlobalKey _bundlesKey = GlobalKey();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      unawaited(context.read<GebetaCatalogState>().syncFromApi().catchError((_) {}));
    });
  }

  void _scrollTo(GlobalKey key) {
    final ctx = key.currentContext;
    if (ctx != null) {
      Scrollable.ensureVisible(
        ctx,
        duration: const Duration(milliseconds: 450),
        curve: Curves.easeOutCubic,
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return MarketShell(
      activeTab: 'home',
      builder: (ctx, controller, bottomSpace) {
        return SingleChildScrollView(
          controller: controller,
          padding: EdgeInsets.only(top: 14, bottom: bottomSpace),
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 600),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Padding(
                    padding: EdgeInsets.symmetric(horizontal: GebetaSpace.homeMargin),
                    child: _HeroCarousel(),
                  ),
                  const SizedBox(height: 12),
                  _HeroSideCards(onFlashDeals: () => _scrollTo(_flashKey)),
                  const SizedBox(height: GebetaSpace.sectionGap),
                  _DealChannels(onBundles: () => _scrollTo(_bundlesKey)),
                  const SizedBox(height: GebetaSpace.sectionGap),
                  const _CouponsSection(),
                  const SizedBox(height: GebetaSpace.sectionGap),
                  KeyedSubtree(key: _flashKey, child: const _FlashDealsSection()),
                  const SizedBox(height: GebetaSpace.sectionGap),
                  const _CategoryGrid(),
                  const SizedBox(height: GebetaSpace.sectionGap),
                  const _TopRankedSection(),
                  const SizedBox(height: GebetaSpace.sectionGap),
                  const _FeaturedStoresSection(),
                  const SizedBox(height: GebetaSpace.sectionGap),
                  KeyedSubtree(key: _bundlesKey, child: const _BundlesSection()),
                  const SizedBox(height: GebetaSpace.sectionGap),
                  const _NewArrivalsSection(),
                  const SizedBox(height: GebetaSpace.sectionGap),
                  const _MoreToLoveSection(),
                  const SizedBox(height: GebetaSpace.sectionGap),
                  const _SellStrip(),
                  const SizedBox(height: GebetaSpace.sectionGap),
                  const TrustBar(),
                  const SizedBox(height: GebetaSpace.sectionGap),
                  const _DeliveryBanner(),
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}

class _SectionHeading extends StatelessWidget {
  const _SectionHeading({
    required this.eyebrow,
    required this.title,
    this.action,
    this.onAction,
  });

  final String eyebrow;
  final String title;
  final String? action;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(
        GebetaSpace.homeMargin,
        0,
        GebetaSpace.homeMargin,
        12,
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  eyebrow,
                  style: GebetaText.body(
                    size: 8.5,
                    weight: FontWeight.w800,
                    color: GebetaColors.plum,
                    letterSpacing: 1.4,
                  ),
                ),
                const SizedBox(height: 6),
                Text.rich(
                  TextSpan(
                    children: [
                      TextSpan(
                        text: title,
                        style: GebetaText.body(
                          size: 23,
                          weight: FontWeight.w500,
                          color: GebetaColors.ink,
                          height: 1.2,
                          letterSpacing: -0.9,
                        ),
                      ),
                      TextSpan(
                        text: '.',
                        style: GebetaText.body(
                          size: 23,
                          weight: FontWeight.w500,
                          color: GebetaColors.orange,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          if (action != null && onAction != null)
            InkWell(
              onTap: onAction,
              child: ConstrainedBox(
                constraints: const BoxConstraints(minHeight: 44),
                child: Row(
                  children: [
                    Text(
                      action!,
                      style: GebetaText.body(
                        size: 10.5,
                        weight: FontWeight.w700,
                        color: GebetaColors.plum,
                      ),
                    ),
                    const SizedBox(width: 5),
                    const Icon(LucideIcons.arrowRight, size: 15, color: GebetaColors.plum),
                  ],
                ),
              ),
            ),
        ],
      ),
    );
  }
}

const _heroSlides = [
  (
    eyebrow: 'GEBETA MARKETPLACE · MADE IN ADDIS',
    title: 'A whole city of flavour.',
    accent: 'One place to order.',
    description: 'Discover independent kitchens, cafés and fresh-press favourites. Our delivery team brings it home.',
    image: '/assets/marketplace-discovery.webp',
    bg: GebetaColors.spris,
    cta: 'Explore the marketplace',
  ),
  (
    eyebrow: 'FRESH PICKS FROM LOCAL STORES',
    title: 'More to taste.',
    accent: 'More to love.',
    description: 'Juices, lunch, coffee and something sweet — discover your next favourite from stores across Addis.',
    image: '/assets/hero-market.webp',
    bg: GebetaColors.greenSoft,
    cta: 'Find your favourite',
  ),
  (
    eyebrow: 'GEBETA DELIVERY TEAM',
    title: 'You choose it.',
    accent: 'We bring it.',
    description: 'Order from the stores you love and follow your delivery from accepted to your doorstep.',
    image: '/assets/hero-rider.webp',
    bg: GebetaColors.plumSoft,
    cta: 'Start an order',
  ),
];

class _HeroCarousel extends StatefulWidget {
  const _HeroCarousel();

  @override
  State<_HeroCarousel> createState() => _HeroCarouselState();
}

class _HeroCarouselState extends State<_HeroCarousel> {
  int _active = 0;
  bool _paused = false;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _schedule();
  }

  void _schedule() {
    _timer?.cancel();
    if (_paused) return;
    _timer = Timer.periodic(const Duration(milliseconds: 5500), (_) {
      if (mounted) {
        setState(() => _active = (_active + 1) % _heroSlides.length);
      }
    });
  }

  void _show(int next) {
    setState(() => _active = (next + _heroSlides.length) % _heroSlides.length);
    _schedule();
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final slide = _heroSlides[_active];
    return GestureDetector(
      onHorizontalDragEnd: (details) {
        final v = details.primaryVelocity ?? 0;
        if (v < -180) _show(_active + 1);
        if (v > 180) _show(_active - 1);
      },
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 500),
        height: 340,
        decoration: BoxDecoration(
          color: slide.bg,
          borderRadius: BorderRadius.circular(20),
        ),
        clipBehavior: Clip.antiAlias,
        child: LayoutBuilder(
          builder: (context, constraints) => Stack(
          children: [
            Positioned(
              left: 0,
              top: 0,
              bottom: 0,
              right: 0,
              child: Align(
                alignment: Alignment.centerRight,
                child: FractionallySizedBox(
                  widthFactor: 0.5,
                  heightFactor: 1,
                  child: Padding(
                    padding: const EdgeInsets.all(6),
                    child: AnimatedSwitcher(
                      duration: const Duration(milliseconds: 450),
                      child: GebetaImage(
                        key: ValueKey(slide.image),
                        src: slide.image,
                      ),
                    ),
                  ),
                ),
              ),
            ),
            Positioned(
              top: 20,
              left: 20,
              right: constraints.maxWidth * 0.44,
              child: AnimatedSwitcher(
                duration: const Duration(milliseconds: 300),
                child: Column(
                  key: ValueKey(_active),
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 6),
                      decoration: BoxDecoration(
                        color: GebetaColors.paper.withValues(alpha: 0.68),
                        borderRadius: BorderRadius.circular(999),
                        border: Border.all(color: GebetaColors.line),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(LucideIcons.sparkles, size: 12, color: GebetaColors.plum),
                          const SizedBox(width: 5),
                          Flexible(
                            child: Text(
                              slide.eyebrow,
                              maxLines: 2,
                              style: GebetaText.body(
                                size: 7.2,
                                weight: FontWeight.w800,
                                color: GebetaColors.plum,
                                letterSpacing: 0.6,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 10),
                    Text(
                      slide.title,
                      style: GebetaText.body(
                        size: 19,
                        weight: FontWeight.w500,
                        color: GebetaColors.ink,
                        height: 1.15,
                        letterSpacing: -0.8,
                      ),
                    ),
                    Text(
                      slide.accent,
                      style: GebetaText.display(
                        size: 19,
                        weight: FontWeight.w700,
                        color: GebetaColors.plum,
                        height: 1.15,
                        letterSpacing: -0.8,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      slide.description,
                      style: GebetaText.body(
                        size: 10,
                        color: GebetaColors.mutedInk,
                        height: 1.5,
                      ),
                    ),
                    const SizedBox(height: 12),
                    InkWell(
                      borderRadius: BorderRadius.circular(10),
                      onTap: () {
                        context.read<GebetaCatalogState>().clearMenuFilters();
                        context.go('/menu');
                      },
                      child: Container(
                        constraints: const BoxConstraints(minHeight: 36),
                        padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 7),
                        decoration: BoxDecoration(
                          color: GebetaColors.plum,
                          borderRadius: BorderRadius.circular(10),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Flexible(
                              child: Text(
                                slide.cta,
                                style: GebetaText.body(
                                  size: 10,
                                  weight: FontWeight.w700,
                                  color: GebetaColors.ivory,
                                ),
                              ),
                            ),
                            const SizedBox(width: 5),
                            const Icon(LucideIcons.arrowRight, size: 15, color: GebetaColors.ivory),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
            Positioned(
              left: 10,
              bottom: 10,
              child: Row(
                children: [
                  _RoundBtn(
                    icon: LucideIcons.chevronLeft,
                    label: 'Previous banner',
                    onTap: () => _show(_active - 1),
                  ),
                  Row(
                    children: List.generate(_heroSlides.length, (i) {
                      final selected = i == _active;
                      return AnimatedContainer(
                        duration: const Duration(milliseconds: 220),
                        width: selected ? 22 : 8,
                        height: 8,
                        margin: const EdgeInsets.symmetric(horizontal: 3),
                        decoration: BoxDecoration(
                          color: selected
                              ? GebetaColors.plum
                              : GebetaColors.plum.withValues(alpha: 0.25),
                          borderRadius: BorderRadius.circular(10),
                        ),
                      );
                    }),
                  ),
                  _RoundBtn(
                    icon: LucideIcons.chevronRight,
                    label: 'Next banner',
                    onTap: () => _show(_active + 1),
                  ),
                  _RoundBtn(
                    icon: _paused ? LucideIcons.play : LucideIcons.pause,
                    label: _paused ? 'Play banner' : 'Pause banner',
                    onTap: () {
                      setState(() => _paused = !_paused);
                      _schedule();
                    },
                  ),
                ],
              ),
            ),
          ],
        ),
        ),
      ),
    );
  }
}

class _RoundBtn extends StatelessWidget {
  const _RoundBtn({required this.icon, required this.label, required this.onTap});

  final IconData icon;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: label,
      child: InkWell(
        customBorder: const CircleBorder(),
        onTap: onTap,
        child: SizedBox(
          width: 40,
          height: 40,
          child: Center(
            child: Container(
              width: 32,
              height: 32,
              decoration: BoxDecoration(
                color: GebetaColors.paper,
                shape: BoxShape.circle,
                border: Border.all(color: GebetaColors.line),
              ),
              child: Icon(icon, size: 16, color: GebetaColors.plum),
            ),
          ),
        ),
      ),
    );
  }
}

class _HeroSideCards extends StatelessWidget {
  const _HeroSideCards({required this.onFlashDeals});

  final VoidCallback onFlashDeals;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: GebetaSpace.homeMargin),
      child: Column(
        children: [
          InkWell(
            borderRadius: BorderRadius.circular(20),
            onTap: () {
              context.read<GebetaCatalogState>().setMenuFilters(const CatalogFilters(category: 'new'));
              context.go('/menu');
            },
            child: Container(
              width: double.infinity,
              constraints: const BoxConstraints(minHeight: 190),
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: GebetaColors.plum,
                borderRadius: BorderRadius.circular(20),
              ),
              child: Stack(
                children: [
                  Positioned(
                    right: -6,
                    top: 40,
                    child: Icon(
                      LucideIcons.sparkles,
                      size: 84,
                      color: GebetaColors.plumSoft.withValues(alpha: 0.22),
                    ),
                  ),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'WELCOME TO GEBETA',
                        style: GebetaText.body(
                          size: 9,
                          weight: FontWeight.w800,
                          color: GebetaColors.ivory,
                          letterSpacing: 1.6,
                        ),
                      ),
                      const SizedBox(height: 18),
                      Text(
                        'Find something',
                        style: GebetaText.body(
                          size: 26,
                          weight: FontWeight.w500,
                          color: GebetaColors.ivory,
                          height: 1.12,
                          letterSpacing: -1,
                        ),
                      ),
                      Text(
                        'good today.',
                        style: GebetaText.display(
                          size: 26,
                          weight: FontWeight.w700,
                          color: GebetaColors.orangeSoft,
                          height: 1.12,
                          letterSpacing: -1,
                        ),
                      ),
                      const SizedBox(height: 12),
                      Text(
                        'New tastes from local stores.',
                        style: GebetaText.body(
                          size: 11,
                          color: GebetaColors.ivory.withValues(alpha: 0.85),
                        ),
                      ),
                      const SizedBox(height: 20),
                      Row(
                        children: [
                          Text(
                            'Discover new arrivals',
                            style: GebetaText.body(
                              size: 11,
                              weight: FontWeight.w700,
                              color: GebetaColors.ivory,
                            ),
                          ),
                          const SizedBox(width: 8),
                          const Icon(LucideIcons.arrowRight, size: 17, color: GebetaColors.ivory),
                        ],
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),
          InkWell(
            borderRadius: BorderRadius.circular(18),
            onTap: onFlashDeals,
            child: Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: GebetaColors.orangeSoft,
                borderRadius: BorderRadius.circular(18),
                border: Border.all(color: GebetaColors.orange),
              ),
              child: Row(
                children: [
                  const Icon(LucideIcons.ticketPercent, size: 27, color: GebetaColors.orange),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'TODAY’S LITTLE EXTRA',
                          style: GebetaText.body(
                            size: 8,
                            weight: FontWeight.w800,
                            color: GebetaColors.orangeDeep,
                            letterSpacing: 1.2,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          'Deals worth craving.',
                          style: GebetaText.body(size: 14, weight: FontWeight.w700),
                        ),
                        const SizedBox(height: 4),
                        Row(
                          children: [
                            Text(
                              'See flash deals',
                              style: GebetaText.body(
                                size: 10,
                                weight: FontWeight.w700,
                                color: GebetaColors.orangeDeep,
                              ),
                            ),
                            const SizedBox(width: 5),
                            const Icon(LucideIcons.arrowRight, size: 14, color: GebetaColors.orangeDeep),
                          ],
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _DealChannels extends StatelessWidget {
  const _DealChannels({required this.onBundles});

  final VoidCallback onBundles;

  @override
  Widget build(BuildContext context) {
    final catalog = context.read<GebetaCatalogState>();
    final channels = <(String, IconData, VoidCallback)>[
      (
        'Super Deals',
        LucideIcons.zap,
        () {
          catalog.setMenuFilters(const CatalogFilters(sort: 'popular'));
          context.go('/menu');
        }
      ),
      ('Bundle Deals', LucideIcons.packageOpen, onBundles),
      (
        'Free Delivery',
        LucideIcons.bike,
        () {
          catalog.setMenuFilters(const CatalogFilters(free: '1'));
          context.go('/menu');
        }
      ),
      ('New Stores', LucideIcons.store, () => context.go('/shops')),
      (
        'Fasting Menu',
        LucideIcons.leaf,
        () {
          catalog.setMenuFilters(const CatalogFilters(fasting: '1'));
          context.go('/menu');
        }
      ),
      (
        'Under 200 ETB',
        LucideIcons.badgePercent,
        () {
          catalog.setMenuFilters(const CatalogFilters(category: 'under-200'));
          context.go('/menu');
        }
      ),
      (
        'Top Rated',
        LucideIcons.trophy,
        () {
          catalog.setMenuFilters(const CatalogFilters(category: 'top-rated'));
          context.go('/menu');
        }
      ),
    ];

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: GebetaSpace.homeMargin),
      child: Wrap(
        runSpacing: 16,
        children: channels.map((ch) {
          return FractionallySizedBox(
            widthFactor: 0.25,
            child: InkWell(
              borderRadius: BorderRadius.circular(14),
              onTap: ch.$3,
              child: Column(
                children: [
                  Container(
                    width: 52,
                    height: 52,
                    decoration: BoxDecoration(
                      color: GebetaColors.plumSoft,
                      borderRadius: BorderRadius.circular(16),
                    ),
                    child: Icon(ch.$2, size: 24, color: GebetaColors.plum),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    ch.$1,
                    textAlign: TextAlign.center,
                    style: GebetaText.body(size: 9.5, weight: FontWeight.w700),
                  ),
                ],
              ),
            ),
          );
        }).toList(),
      ),
    );
  }
}

class _CouponsSection extends StatelessWidget {
  const _CouponsSection();

  @override
  Widget build(BuildContext context) {
    final catalog = context.watch<GebetaCatalogState>();
    final shopping = context.watch<GebetaShoppingState>();

    return Container(
      margin: const EdgeInsets.symmetric(horizontal: GebetaSpace.homeMargin),
      padding: const EdgeInsets.symmetric(vertical: 16),
      decoration: BoxDecoration(
        color: GebetaColors.paper,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: GebetaColors.line),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: Row(
              children: [
                const Icon(LucideIcons.ticketPercent, size: 23, color: GebetaColors.plum),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('A little extra good.', style: GebetaText.body(size: 15, weight: FontWeight.w700)),
                      Text(
                        'Claim a store coupon before you order.',
                        style: GebetaText.body(size: 10.5, color: GebetaColors.mutedInk),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          SizedBox(
            height: 126,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 16),
              itemCount: seedCoupons.length,
              separatorBuilder: (_, _) => const SizedBox(width: 10),
              itemBuilder: (_, index) {
                final coupon = seedCoupons[index];
                final claimed = shopping.claimedCoupons.contains(coupon.id);
                final vendor = catalog.getVendor(coupon.vendorId);
                return Container(
                  width: 268,
                  padding: const EdgeInsets.all(15),
                  decoration: BoxDecoration(
                    color: GebetaColors.plumSoft,
                    borderRadius: BorderRadius.circular(15),
                    border: Border.all(color: GebetaColors.line),
                  ),
                  child: Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 3),
                              decoration: BoxDecoration(
                                color: GebetaColors.paper,
                                borderRadius: BorderRadius.circular(7),
                              ),
                              child: Text(
                                vendor?.initials ?? '',
                                style: GebetaText.body(
                                  size: 9,
                                  weight: FontWeight.w800,
                                  color: GebetaColors.plum,
                                ),
                              ),
                            ),
                            const SizedBox(height: 6),
                            Text(
                              'ETB ${coupon.amount} off',
                              style: GebetaText.body(
                                size: 21,
                                weight: FontWeight.w700,
                                color: GebetaColors.plum,
                                letterSpacing: -0.6,
                              ),
                            ),
                            Text(
                              'orders over ETB ${coupon.minimum}',
                              style: GebetaText.body(size: 10, color: GebetaColors.mutedInk),
                            ),
                            Text(
                              vendor?.name ?? '',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: GebetaText.body(size: 10, weight: FontWeight.w700),
                            ),
                          ],
                        ),
                      ),
                      Container(
                        width: 1,
                        height: 82,
                        margin: const EdgeInsets.symmetric(horizontal: 12),
                        color: GebetaColors.plum.withValues(alpha: 0.25),
                      ),
                      InkWell(
                        borderRadius: BorderRadius.circular(9),
                        onTap: claimed
                            ? null
                            : () {
                                shopping.claimCoupon(coupon.id);
                                HapticFeedback.selectionClick();
                              },
                        child: Container(
                          constraints: const BoxConstraints(minHeight: 44, minWidth: 56),
                          padding: const EdgeInsets.symmetric(horizontal: 9),
                          decoration: BoxDecoration(
                            color: claimed ? GebetaColors.plumDark : GebetaColors.plum,
                            borderRadius: BorderRadius.circular(9),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              if (claimed) ...[
                                const Icon(LucideIcons.check, size: 13, color: GebetaColors.ivory),
                                const SizedBox(width: 4),
                              ],
                              Text(
                                claimed ? 'Claimed' : 'Claim',
                                style: GebetaText.body(
                                  size: 11,
                                  weight: FontWeight.w700,
                                  color: GebetaColors.ivory,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}

class _Countdown extends StatefulWidget {
  const _Countdown();

  @override
  State<_Countdown> createState() => _CountdownState();
}

class _CountdownState extends State<_Countdown> {
  int _seconds = 2 * 3600 + 34 * 60 + 18;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _timer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted && _seconds > 0) setState(() => _seconds--);
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final parts = [
      (_seconds ~/ 3600).toString().padLeft(2, '0'),
      ((_seconds % 3600) ~/ 60).toString().padLeft(2, '0'),
      (_seconds % 60).toString().padLeft(2, '0'),
    ];
    return Row(
      children: parts.map((part) {
        return Container(
          height: 26,
          constraints: const BoxConstraints(minWidth: 26),
          margin: const EdgeInsets.only(left: 4),
          padding: const EdgeInsets.symmetric(horizontal: 4),
          decoration: BoxDecoration(
            color: GebetaColors.plum,
            borderRadius: BorderRadius.circular(7),
          ),
          alignment: Alignment.center,
          child: Text(
            part,
            style: GebetaText.body(
              size: 10,
              weight: FontWeight.w800,
              color: GebetaColors.ivory,
              fontFeatures: const [FontFeature.tabularFigures()],
            ),
          ),
        );
      }).toList(),
    );
  }
}

class _FlashDealsSection extends StatelessWidget {
  const _FlashDealsSection();

  @override
  Widget build(BuildContext context) {
    final products = context.watch<GebetaCatalogState>().products;
    final deals = [
      if (products.length > 5) products[5],
      if (products.length > 6) products[6],
      if (products.length > 2) products[2],
      if (products.length > 3) products[3],
    ];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(GebetaSpace.homeMargin, 0, GebetaSpace.homeMargin, 12),
          child: Row(
            children: [
              const Icon(LucideIcons.flame, size: 20, color: GebetaColors.orange),
              const SizedBox(width: 8),
              Expanded(
                child: Text.rich(
                  TextSpan(
                    children: [
                      TextSpan(
                        text: 'Flash deals',
                        style: GebetaText.body(
                          size: 24,
                          weight: FontWeight.w500,
                          color: GebetaColors.ink,
                          letterSpacing: -0.9,
                        ),
                      ),
                      TextSpan(
                        text: '.',
                        style: GebetaText.body(
                          size: 24,
                          weight: FontWeight.w500,
                          color: GebetaColors.orange,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const _Countdown(),
            ],
          ),
        ),
        SizedBox(
          height: 296,
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: GebetaSpace.homeMargin),
            itemCount: deals.length,
            separatorBuilder: (_, _) => const SizedBox(width: 10),
            itemBuilder: (_, i) => _FlashCard(product: deals[i]),
          ),
        ),
      ],
    );
  }
}

class _FlashCard extends StatefulWidget {
  const _FlashCard({required this.product});
  final Product product;

  @override
  State<_FlashCard> createState() => _FlashCardState();
}

class _FlashCardState extends State<_FlashCard> {
  bool _added = false;

  @override
  Widget build(BuildContext context) {
    final p = widget.product;
    final vendor = context.watch<GebetaCatalogState>().getVendor(p.vendorId);
    final pct = (p.sold / 30).round().clamp(10, 90);

    return Material(
      color: GebetaColors.paper,
      borderRadius: BorderRadius.circular(16),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: () => context.push('/product/${p.id}'),
        child: Container(
          width: 176,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: GebetaColors.line),
          ),
          clipBehavior: Clip.antiAlias,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Container(
                height: 124,
                color: GebetaColors.forProductTone(p.tone),
                child: Stack(
                  alignment: Alignment.center,
                  children: [
                    GebetaImage(src: p.image, width: 112, height: 106),
                    if (p.discountPercent != null)
                      Positioned(
                        left: 10,
                        top: 10,
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 4),
                          decoration: BoxDecoration(
                            color: GebetaColors.orange,
                            borderRadius: BorderRadius.circular(7),
                          ),
                          child: Text(
                            '-${p.discountPercent}%',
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
              ),
              Padding(
                padding: const EdgeInsets.all(11),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    SizedBox(
                      height: 32,
                      child: Text(
                        p.name,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: GebetaText.body(size: 12.5, weight: FontWeight.w700, height: 1.25),
                      ),
                    ),
                    Text(
                      vendor?.name ?? '',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: GebetaText.body(size: 10.5, color: GebetaColors.mutedInk),
                    ),
                    const SizedBox(height: 5),
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.baseline,
                      textBaseline: TextBaseline.alphabetic,
                      children: [
                        Text(
                          '${p.price} ETB',
                          style: GebetaText.body(
                            size: 18,
                            weight: FontWeight.w500,
                            color: GebetaColors.plum,
                            letterSpacing: -0.4,
                          ),
                        ),
                        const SizedBox(width: 5),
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
                    const SizedBox(height: 6),
                    Container(
                      height: 22,
                      decoration: BoxDecoration(
                        color: GebetaColors.orangeSoft,
                        borderRadius: BorderRadius.circular(5),
                      ),
                      clipBehavior: Clip.antiAlias,
                      child: Stack(
                        children: [
                          FractionallySizedBox(
                            widthFactor: pct / 100,
                            child: Container(color: const Color(0xFFFFC78F)),
                          ),
                          Align(
                            alignment: Alignment.centerLeft,
                            child: Padding(
                              padding: const EdgeInsets.symmetric(horizontal: 6),
                              child: Text(
                                '$pct% claimed · ${formatSold(p.sold)} sold',
                                style: GebetaText.body(
                                  size: 7.5,
                                  weight: FontWeight.w700,
                                  color: GebetaColors.plumDark,
                                ),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 8),
                    InkWell(
                      borderRadius: BorderRadius.circular(10),
                      onTap: () {
                        context.read<GebetaShoppingState>().addToCart(p);
                        HapticFeedback.selectionClick();
                        setState(() => _added = true);
                        Timer(const Duration(milliseconds: 1600), () {
                          if (mounted) setState(() => _added = false);
                        });
                      },
                      child: Container(
                        constraints: const BoxConstraints(minHeight: 40),
                        decoration: BoxDecoration(
                          color: _added ? GebetaColors.greenDark : GebetaColors.plum,
                          borderRadius: BorderRadius.circular(10),
                        ),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Icon(
                              _added ? LucideIcons.check : LucideIcons.plus,
                              size: 16,
                              color: GebetaColors.ivory,
                            ),
                            const SizedBox(width: 5),
                            Text(
                              _added ? 'Added' : 'Add',
                              style: GebetaText.body(
                                size: 12,
                                weight: FontWeight.w700,
                                color: GebetaColors.ivory,
                              ),
                            ),
                          ],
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
  }
}

class _CategoryGrid extends StatelessWidget {
  const _CategoryGrid();

  static const _icons = <String, IconData>{
    'Juices': LucideIcons.cupSoda,
    'Coffee': LucideIcons.coffee,
    'Burgers': LucideIcons.sandwich,
    'Pizza': LucideIcons.pizza,
    'Ethiopian': LucideIcons.utensils,
    'Fasting': LucideIcons.wheat,
    'Bakery': LucideIcons.croissant,
    'Desserts': LucideIcons.iceCreamBowl,
    'Groceries': LucideIcons.shoppingBasket,
    'Drinks': LucideIcons.coffee,
  };

  @override
  Widget build(BuildContext context) {
    final catalog = context.read<GebetaCatalogState>();
    return Column(
      children: [
        _SectionHeading(
          eyebrow: 'FROM INJERA TO ESPRESSO',
          title: 'Shop by category',
          action: 'View everything',
          onAction: () {
            catalog.clearMenuFilters();
            context.go('/menu');
          },
        ),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: GebetaSpace.homeMargin - 3),
          child: Wrap(
            children: catalogCategories.map((cat) {
              return FractionallySizedBox(
                widthFactor: 0.2,
                child: Padding(
                  padding: const EdgeInsets.all(3),
                  child: InkWell(
                    borderRadius: BorderRadius.circular(14),
                    onTap: () {
                      catalog.setMenuFilters(CatalogFilters(category: cat));
                      context.go('/menu');
                    },
                    child: Container(
                      padding: const EdgeInsets.symmetric(vertical: 12),
                      decoration: BoxDecoration(
                        color: GebetaColors.paper,
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(color: GebetaColors.line),
                      ),
                      child: Column(
                        children: [
                          Container(
                            width: 40,
                            height: 40,
                            decoration: BoxDecoration(
                              color: GebetaColors.plumSoft,
                              borderRadius: BorderRadius.circular(13),
                            ),
                            child: Icon(
                              _icons[cat] ?? LucideIcons.utensils,
                              size: 21,
                              color: GebetaColors.plum,
                            ),
                          ),
                          const SizedBox(height: 8),
                          Text(
                            cat,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: GebetaText.body(size: 8.8, weight: FontWeight.w700),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              );
            }).toList(),
          ),
        ),
      ],
    );
  }
}

class _TopRankedSection extends StatefulWidget {
  const _TopRankedSection();

  @override
  State<_TopRankedSection> createState() => _TopRankedSectionState();
}

class _TopRankedSectionState extends State<_TopRankedSection> {
  static const _tabs = ['all', 'Ethiopian', 'Burgers', 'Juices'];
  String _selected = 'all';

  @override
  Widget build(BuildContext context) {
    final catalog = context.watch<GebetaCatalogState>();
    final ranked = catalog.products
        .where((p) => _selected == 'all' || p.category == _selected)
        .toList()
      ..sort((a, b) => b.sold.compareTo(a.sold));
    final top = ranked.take(3).toList();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _SectionHeading(
          eyebrow: 'ADDIS IS ORDERING',
          title: 'Top ranked right now',
          action: 'See top rated',
          onAction: () {
            catalog.setMenuFilters(const CatalogFilters(category: 'top-rated'));
            context.go('/menu');
          },
        ),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.symmetric(horizontal: GebetaSpace.homeMargin),
          child: Row(
            children: _tabs.map((tab) {
              final active = _selected == tab;
              return Padding(
                padding: const EdgeInsets.only(right: 8),
                child: GestureDetector(
                  onTap: () => setState(() => _selected = tab),
                  child: Container(
                    constraints: const BoxConstraints(minHeight: 36),
                    padding: const EdgeInsets.symmetric(horizontal: 15, vertical: 8),
                    decoration: BoxDecoration(
                      color: active ? GebetaColors.plum : GebetaColors.paper,
                      borderRadius: BorderRadius.circular(999),
                      border: Border.all(color: active ? GebetaColors.plum : GebetaColors.line),
                    ),
                    child: Text(
                      tab == 'all' ? 'All picks' : tab,
                      style: GebetaText.body(
                        size: 10.5,
                        weight: FontWeight.w700,
                        color: active ? GebetaColors.ivory : GebetaColors.ink,
                      ),
                    ),
                  ),
                ),
              );
            }).toList(),
          ),
        ),
        const SizedBox(height: 12),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: GebetaSpace.homeMargin),
          child: Column(
            children: [
              for (var i = 0; i < top.length; i++) ...[
                ProductCard(product: top[i], isRow: true, rank: i + 1),
                if (i < top.length - 1) const SizedBox(height: 12),
              ],
            ],
          ),
        ),
      ],
    );
  }
}

class _FeaturedStoresSection extends StatelessWidget {
  const _FeaturedStoresSection();

  @override
  Widget build(BuildContext context) {
    final catalog = context.watch<GebetaCatalogState>();
    final shopping = context.watch<GebetaShoppingState>();
    final featured = catalog.vendors.take(3).toList();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _SectionHeading(
          eyebrow: 'LOCAL KITCHENS. BIG FLAVOUR.',
          title: 'Featured stores',
          action: 'Explore all stores',
          onAction: () => context.go('/shops'),
        ),
        SizedBox(
          height: 366,
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: GebetaSpace.homeMargin),
            itemCount: featured.length,
            separatorBuilder: (_, _) => const SizedBox(width: 12),
            itemBuilder: (_, i) {
              final vendor = featured[i];
              final items = catalog.products.where((p) => p.vendorId == vendor.id).take(3).toList();
              final followed = shopping.followedStores.contains(vendor.id);
              final tone = GebetaColors.forStoreTone(vendor.tone);

              return Container(
                width: 290,
                decoration: BoxDecoration(
                  color: GebetaColors.paper,
                  borderRadius: BorderRadius.circular(18),
                  border: Border.all(color: GebetaColors.line),
                ),
                clipBehavior: Clip.antiAlias,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    SizedBox(
                      height: 120,
                      child: Stack(
                        fit: StackFit.expand,
                        children: [
                          GebetaImage(src: vendor.cover, fit: BoxFit.cover),
                          Positioned(
                            left: 12,
                            top: 10,
                            child: Container(
                              padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 4),
                              decoration: BoxDecoration(
                                color: GebetaColors.paper,
                                borderRadius: BorderRadius.circular(6),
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
                            left: 16,
                            bottom: 12,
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
                                style: GebetaText.body(
                                  size: 14,
                                  weight: FontWeight.w800,
                                  color: GebetaColors.plum,
                                ),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                    Expanded(
                      child: Padding(
                        padding: const EdgeInsets.all(14),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            InkWell(
                              onTap: () => context.push('/shop/${vendor.id}'),
                              child: Row(
                                children: [
                                  Container(
                                    width: 40,
                                    height: 40,
                                    decoration: BoxDecoration(
                                      color: tone.bg,
                                      borderRadius: BorderRadius.circular(12),
                                    ),
                                    alignment: Alignment.center,
                                    child: Text(
                                      vendor.initials,
                                      style: GebetaText.body(
                                        size: 12,
                                        weight: FontWeight.w800,
                                        color: tone.fg,
                                      ),
                                    ),
                                  ),
                                  const SizedBox(width: 12),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          vendor.name,
                                          style: GebetaText.body(size: 15, weight: FontWeight.w500),
                                        ),
                                        Text(
                                          vendor.category,
                                          style: GebetaText.body(size: 9.5, color: GebetaColors.mutedInk),
                                        ),
                                      ],
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Row(
                                  children: [
                                    const Icon(LucideIcons.star, size: 13, color: GebetaColors.orange),
                                    const SizedBox(width: 4),
                                    Text('${vendor.rating}', style: GebetaText.body(size: 10, weight: FontWeight.w700)),
                                  ],
                                ),
                                Row(
                                  children: [
                                    const Icon(LucideIcons.users, size: 13, color: GebetaColors.mutedInk),
                                    const SizedBox(width: 4),
                                    Text(vendor.followers, style: GebetaText.body(size: 10, color: GebetaColors.mutedInk)),
                                  ],
                                ),
                                Row(
                                  children: [
                                    const Icon(LucideIcons.clock3, size: 13, color: GebetaColors.mutedInk),
                                    const SizedBox(width: 4),
                                    Text(vendor.deliveryTime, style: GebetaText.body(size: 10, color: GebetaColors.mutedInk)),
                                  ],
                                ),
                              ],
                            ),
                            Wrap(
                              spacing: 6,
                              runSpacing: 6,
                              children: items.take(2).map((item) {
                                return InkWell(
                                  borderRadius: BorderRadius.circular(10),
                                  onTap: () => context.push('/product/${item.id}'),
                                  child: Container(
                                    padding: const EdgeInsets.fromLTRB(5, 4, 8, 4),
                                    decoration: BoxDecoration(
                                      color: GebetaColors.plumSoft,
                                      borderRadius: BorderRadius.circular(10),
                                    ),
                                    child: Row(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        GebetaImage(src: item.image, width: 28, height: 28),
                                        const SizedBox(width: 5),
                                        Text(
                                          item.name,
                                          style: GebetaText.body(size: 9.2),
                                        ),
                                      ],
                                    ),
                                  ),
                                );
                              }).toList(),
                            ),
                            Row(
                              children: [
                                Expanded(
                                  child: InkWell(
                                    borderRadius: BorderRadius.circular(10),
                                    onTap: () => context.push('/shop/${vendor.id}'),
                                    child: Container(
                                      height: 44,
                                      decoration: BoxDecoration(
                                        color: GebetaColors.plum,
                                        borderRadius: BorderRadius.circular(10),
                                      ),
                                      child: Row(
                                        mainAxisAlignment: MainAxisAlignment.center,
                                        children: [
                                          Text(
                                            'Visit store',
                                            style: GebetaText.body(
                                              size: 11,
                                              weight: FontWeight.w700,
                                              color: GebetaColors.ivory,
                                            ),
                                          ),
                                          const SizedBox(width: 6),
                                          const Icon(LucideIcons.arrowRight, size: 15, color: GebetaColors.ivory),
                                        ],
                                      ),
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 8),
                                InkWell(
                                  borderRadius: BorderRadius.circular(10),
                                  onTap: () {
                                    shopping.toggleFollowStore(vendor.id);
                                    HapticFeedback.selectionClick();
                                  },
                                  child: Container(
                                    height: 44,
                                    padding: const EdgeInsets.symmetric(horizontal: 12),
                                    decoration: BoxDecoration(
                                      color: followed ? GebetaColors.plumSoft : GebetaColors.paper,
                                      borderRadius: BorderRadius.circular(10),
                                      border: Border.all(
                                        color: followed ? GebetaColors.plum : GebetaColors.line,
                                      ),
                                    ),
                                    child: Row(
                                      children: [
                                        const Icon(LucideIcons.heart, size: 15, color: GebetaColors.plum),
                                        const SizedBox(width: 5),
                                        Text(
                                          followed ? 'Following' : 'Follow',
                                          style: GebetaText.body(
                                            size: 11,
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
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              );
            },
          ),
        ),
      ],
    );
  }
}

class _BundlesSection extends StatelessWidget {
  const _BundlesSection();

  @override
  Widget build(BuildContext context) {
    final products = context.watch<GebetaCatalogState>().products;
    List<Product> pick(int a, int b) =>
        [if (products.length > a) products[a], if (products.length > b) products[b]];
    final bundles = [
      (title: 'Fresh duo', items: pick(0, 1)),
      (title: 'Burger night', items: pick(3, 9)),
      (title: 'Coffee & something sweet', items: pick(10, 12)),
    ].where((b) => b.items.length == 2).toList();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _SectionHeading(
          eyebrow: 'BETTER TOGETHER',
          title: 'Bundle deals',
          action: 'Build your order',
          onAction: () {
            context.read<GebetaCatalogState>().clearMenuFilters();
            context.go('/menu');
          },
        ),
        SizedBox(
          height: 274,
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: GebetaSpace.homeMargin),
            itemCount: bundles.length,
            separatorBuilder: (_, _) => const SizedBox(width: 12),
            itemBuilder: (_, i) => _BundleCard(title: bundles[i].title, items: bundles[i].items),
          ),
        ),
      ],
    );
  }
}

class _BundleCard extends StatefulWidget {
  const _BundleCard({required this.title, required this.items});
  final String title;
  final List<Product> items;

  @override
  State<_BundleCard> createState() => _BundleCardState();
}

class _BundleCardState extends State<_BundleCard> {
  bool _added = false;

  @override
  Widget build(BuildContext context) {
    final original = widget.items.fold<num>(0, (s, p) => s + p.price);
    final price = (original * 0.85).round();
    return Container(
      width: 290,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: GebetaColors.paper,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: GebetaColors.line),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Stack(
            alignment: Alignment.center,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Container(
                      height: 112,
                      decoration: BoxDecoration(
                        color: GebetaColors.forProductTone(widget.items[0].tone),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      padding: const EdgeInsets.all(8),
                      child: GebetaImage(src: widget.items[0].image),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Container(
                      height: 112,
                      decoration: BoxDecoration(
                        color: GebetaColors.forProductTone(widget.items[1].tone),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      padding: const EdgeInsets.all(8),
                      child: GebetaImage(src: widget.items[1].image),
                    ),
                  ),
                ],
              ),
              Container(
                width: 26,
                height: 26,
                decoration: BoxDecoration(
                  color: GebetaColors.paper,
                  shape: BoxShape.circle,
                  border: Border.all(color: GebetaColors.line),
                ),
                child: const Icon(LucideIcons.plus, size: 14, color: GebetaColors.plum),
              ),
            ],
          ),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 4),
            decoration: BoxDecoration(
              color: GebetaColors.orangeSoft,
              borderRadius: BorderRadius.circular(6),
            ),
            child: Text(
              'BUY 2+ · SAVE 15%',
              style: GebetaText.body(
                size: 8,
                weight: FontWeight.w800,
                color: GebetaColors.orangeDeep,
                letterSpacing: 0.6,
              ),
            ),
          ),
          Text(
            widget.title,
            style: GebetaText.body(size: 18, weight: FontWeight.w500, letterSpacing: -0.4),
          ),
          Text(
            widget.items.map((p) => p.short).join(' + '),
            style: GebetaText.body(size: 10, color: GebetaColors.mutedInk),
          ),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    '$price ETB',
                    style: GebetaText.body(
                      size: 19,
                      weight: FontWeight.w500,
                      color: GebetaColors.plum,
                    ),
                  ),
                  Text(
                    '$original ETB',
                    style: GebetaText.body(
                      size: 9.5,
                      color: GebetaColors.mutedInk,
                      decoration: TextDecoration.lineThrough,
                    ),
                  ),
                ],
              ),
              InkWell(
                borderRadius: BorderRadius.circular(10),
                onTap: () {
                  context.read<GebetaShoppingState>().addBundle(widget.items);
                  HapticFeedback.selectionClick();
                  setState(() => _added = true);
                },
                child: Container(
                  constraints: const BoxConstraints(minHeight: 44),
                  padding: const EdgeInsets.symmetric(horizontal: 14),
                  decoration: BoxDecoration(
                    color: _added ? GebetaColors.greenDark : GebetaColors.plum,
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Row(
                    children: [
                      Icon(
                        _added ? LucideIcons.check : LucideIcons.plus,
                        size: 16,
                        color: GebetaColors.ivory,
                      ),
                      const SizedBox(width: 6),
                      Text(
                        _added ? 'Added' : 'Add bundle',
                        style: GebetaText.body(
                          size: 11,
                          weight: FontWeight.w700,
                          color: GebetaColors.ivory,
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
    );
  }
}

class _ProductTwoUpGrid extends StatelessWidget {
  const _ProductTwoUpGrid({required this.items});
  final List<Product> items;

  @override
  Widget build(BuildContext context) {
    final rows = <Widget>[];
    for (var i = 0; i < items.length; i += 2) {
      rows.add(
        Padding(
          padding: EdgeInsets.only(bottom: i + 2 < items.length ? 10 : 0),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(child: ProductCard(product: items[i])),
              const SizedBox(width: 10),
              Expanded(
                child: i + 1 < items.length
                    ? ProductCard(product: items[i + 1])
                    : const SizedBox.shrink(),
              ),
            ],
          ),
        ),
      );
    }
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: GebetaSpace.homeMargin),
      child: Column(children: rows),
    );
  }
}

class _NewArrivalsSection extends StatelessWidget {
  const _NewArrivalsSection();

  @override
  Widget build(BuildContext context) {
    final catalog = context.watch<GebetaCatalogState>();
    final items = catalog.products.where((p) => p.isNew).take(4).toList();
    return Column(
      children: [
        _SectionHeading(
          eyebrow: 'JUST LANDED ON GEBETA',
          title: 'New arrivals',
          action: 'Shop new',
          onAction: () {
            catalog.setMenuFilters(const CatalogFilters(category: 'new'));
            context.go('/menu');
          },
        ),
        _ProductTwoUpGrid(items: items),
      ],
    );
  }
}

class _MoreToLoveSection extends StatelessWidget {
  const _MoreToLoveSection();

  @override
  Widget build(BuildContext context) {
    final catalog = context.watch<GebetaCatalogState>();
    final items = moreToLovePicks(catalog.products).take(moreToLoveMobile).toList();
    return Column(
      children: [
        const _SectionHeading(eyebrow: 'PICKED FROM EVERY CORNER', title: 'More to love'),
        _ProductTwoUpGrid(items: items),
        const SizedBox(height: 18),
        InkWell(
          borderRadius: BorderRadius.circular(14),
          onTap: () {
            catalog.clearMenuFilters();
            context.go('/menu');
          },
          child: Container(
            constraints: const BoxConstraints(minHeight: 46),
            padding: const EdgeInsets.symmetric(horizontal: 22),
            decoration: BoxDecoration(
              color: GebetaColors.paper,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: GebetaColors.line),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  'See the full menu',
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
        ),
      ],
    );
  }
}

class _SellStrip extends StatelessWidget {
  const _SellStrip();

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: GebetaSpace.homeMargin),
      padding: const EdgeInsets.all(24),
      decoration: BoxDecoration(
        color: GebetaColors.plum,
        borderRadius: BorderRadius.circular(22),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'YOUR BUSINESS. MORE TABLES.',
            style: GebetaText.body(
              size: 9,
              weight: FontWeight.w800,
              color: GebetaColors.ivory,
              letterSpacing: 1.6,
            ),
          ),
          const SizedBox(height: 16),
          Text.rich(
            TextSpan(
              children: [
                TextSpan(
                  text: 'Sell on Gebeta',
                  style: GebetaText.body(
                    size: 28,
                    weight: FontWeight.w500,
                    color: GebetaColors.ivory,
                    letterSpacing: -1,
                  ),
                ),
                TextSpan(
                  text: '.',
                  style: GebetaText.body(
                    size: 28,
                    weight: FontWeight.w500,
                    color: GebetaColors.orange,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          Text(
            'Reach hungry customers across Addis. You make it, our delivery team brings it.',
            style: GebetaText.body(
              size: 11.5,
              color: GebetaColors.ivory.withValues(alpha: 0.8),
              height: 1.6,
            ),
          ),
          const SizedBox(height: 18),
          InkWell(
            borderRadius: BorderRadius.circular(12),
            onTap: () => context.push('/sell'),
            child: Container(
              constraints: const BoxConstraints(minHeight: 46),
              padding: const EdgeInsets.symmetric(horizontal: 18),
              decoration: BoxDecoration(
                color: GebetaColors.ivory,
                borderRadius: BorderRadius.circular(12),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    'Start selling',
                    style: GebetaText.body(
                      size: 12,
                      weight: FontWeight.w700,
                      color: GebetaColors.plum,
                    ),
                  ),
                  const SizedBox(width: 8),
                  const Icon(LucideIcons.arrowRight, size: 18, color: GebetaColors.plum),
                ],
              ),
            ),
          ),
          const SizedBox(height: 22),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: const [
              _SellStat('6', 'local stores'),
              _SellStat('10', 'food categories'),
              _SellStat('1', 'delivery team'),
            ],
          ),
        ],
      ),
    );
  }
}

class _SellStat extends StatelessWidget {
  const _SellStat(this.value, this.label);
  final String value;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(value, style: GebetaText.body(size: 22, weight: FontWeight.w700, color: GebetaColors.ivory)),
        Text(label, style: GebetaText.body(size: 9, color: GebetaColors.ivory.withValues(alpha: 0.75))),
      ],
    );
  }
}

class TrustBar extends StatelessWidget {
  const TrustBar({super.key});

  @override
  Widget build(BuildContext context) {
    const items = [
      (LucideIcons.bike, 'Gebeta delivery team', 'One team, from store to door'),
      (LucideIcons.shieldCheck, 'Buyer protection', 'Your order is looked after'),
      (LucideIcons.creditCard, 'Secure payment', 'Telebirr, CBE Birr or cash'),
      (LucideIcons.headphones, '24/7 support', 'Help whenever you need it'),
    ];
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: GebetaSpace.homeMargin),
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
      decoration: BoxDecoration(
        color: GebetaColors.paper,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: GebetaColors.line),
      ),
      child: Wrap(
        children: items.map((item) {
          return FractionallySizedBox(
            widthFactor: 0.5,
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 6),
              child: Row(
                children: [
                  Icon(item.$1, size: 24, color: GebetaColors.plum),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(item.$2, style: GebetaText.body(size: 10, weight: FontWeight.w700)),
                        const SizedBox(height: 2),
                        Text(item.$3, style: GebetaText.body(size: 8.2, color: GebetaColors.mutedInk)),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          );
        }).toList(),
      ),
    );
  }
}

class _DeliveryBanner extends StatelessWidget {
  const _DeliveryBanner();

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: GebetaSpace.homeMargin),
      child: InkWell(
        borderRadius: BorderRadius.circular(22),
        onTap: () => context.go('/orders'),
        child: Container(
          constraints: const BoxConstraints(minHeight: 230),
          padding: const EdgeInsets.all(22),
          decoration: BoxDecoration(
            color: GebetaColors.greenSoft,
            borderRadius: BorderRadius.circular(22),
          ),
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'FROM THE STORE TO YOUR DOOR',
                      style: GebetaText.body(
                        size: 9,
                        weight: FontWeight.w800,
                        color: GebetaColors.ink,
                        letterSpacing: 1.5,
                      ),
                    ),
                    const SizedBox(height: 14),
                    Text(
                      'Your order has a',
                      style: GebetaText.body(
                        size: 26,
                        weight: FontWeight.w500,
                        color: GebetaColors.ink,
                        height: 1.15,
                        letterSpacing: -1,
                      ),
                    ),
                    Text(
                      'way home.',
                      style: GebetaText.display(
                        size: 26,
                        weight: FontWeight.w700,
                        color: GebetaColors.greenDark,
                        height: 1.15,
                        letterSpacing: -1,
                      ),
                    ),
                    const SizedBox(height: 12),
                    Text(
                      'Follow each step with the Gebeta delivery team.',
                      style: GebetaText.body(size: 11, color: GebetaColors.mutedInk, height: 1.5),
                    ),
                    const SizedBox(height: 14),
                    Row(
                      children: [
                        Text(
                          'Track your order',
                          style: GebetaText.body(
                            size: 11,
                            weight: FontWeight.w700,
                            color: GebetaColors.greenDark,
                          ),
                        ),
                        const SizedBox(width: 8),
                        const Icon(LucideIcons.arrowRight, size: 17, color: GebetaColors.greenDark),
                      ],
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              const GebetaImage(
                src: '/assets/delivery-rider-illustration.webp',
                width: 118,
                height: 132,
                semanticLabel: 'Gebeta delivery rider on a violet scooter',
              ),
            ],
          ),
        ),
      ),
    );
  }
}
