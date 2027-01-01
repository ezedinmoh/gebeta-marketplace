import 'package:material_ui/material_ui.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:provider/provider.dart';

import '../state/gebeta_state.dart';
import '../theme/gebeta_theme.dart';
import '../theme/gebeta_tokens.dart';
import '../utils/commerce.dart';
import 'gebeta_image.dart';
import 'gebeta_logo.dart';
import 'gebeta_tab_bar.dart';
import 'gebeta_widgets.dart';

/// Shared marketplace shell with sticky header, AM/EN toggle, search suggestions & floating bar.
class MarketShell extends StatefulWidget {
  const MarketShell({
    super.key,
    required this.activeTab,
    required this.builder,
  });

  final String activeTab;
  final Widget Function(BuildContext context, ScrollController controller, double bottomSpace) builder;

  @override
  State<MarketShell> createState() => _MarketShellState();
}

class _MarketShellState extends State<MarketShell> {
  final ScrollController _scroll = ScrollController();
  final TextEditingController _query = TextEditingController();
  final FocusNode _searchFocus = FocusNode();
  final ValueNotifier<double> _progress = ValueNotifier<double>(0);
  bool _searching = false;

  @override
  void initState() {
    super.initState();
    _scroll.addListener(_updateProgress);
    _searchFocus.addListener(() {
      if (_searchFocus.hasFocus) setState(() => _searching = true);
    });
  }

  void _updateProgress() {
    if (!_scroll.hasClients) return;
    final max = _scroll.position.maxScrollExtent;
    final next = max > 0 ? (_scroll.offset / max).clamp(0.0, 1.0) : 0.0;
    if ((next - _progress.value).abs() > 0.008) {
      _progress.value = next;
    }
  }

  @override
  void dispose() {
    _scroll.removeListener(_updateProgress);
    _scroll.dispose();
    _progress.dispose();
    _query.dispose();
    _searchFocus.dispose();
    super.dispose();
  }

  void _closeSearch() {
    _searchFocus.unfocus();
    setState(() => _searching = false);
  }

  void _submitSearch() {
    final q = _query.text.trim();
    _closeSearch();
    context.read<GebetaCatalogState>().patchMenuFilters(
          (f) => f.copyWith(q: q.isEmpty ? null : q, clearQ: q.isEmpty),
        );
    context.go('/menu');
  }

  @override
  Widget build(BuildContext context) {
    final bottomSpace = gebetaTabBarSpace(context);
    return Scaffold(
      backgroundColor: GebetaColors.ivory,
      body: Stack(
        children: [
          Column(
            children: [
              _MarketplaceHeader(
                controller: _query,
                focusNode: _searchFocus,
                progress: _progress,
                onChanged: (v) => setState(() => _searching = true),
                onClear: () {
                  _query.clear();
                  setState(() {});
                },
                onSubmitted: _submitSearch,
              ),
              Expanded(
                child: Stack(
                  children: [
                    NotificationListener<ScrollStartNotification>(
                      onNotification: (_) {
                        if (_searching) _closeSearch();
                        return false;
                      },
                      child: widget.builder(context, _scroll, bottomSpace),
                    ),
                    if (_searching && _query.text.trim().isNotEmpty)
                      _SearchSuggestions(
                        query: _query.text,
                        onPick: _closeSearch,
                        onSearchAll: _submitSearch,
                      ),
                  ],
                ),
              ),
            ],
          ),
          GebetaFloatingTabBar(activeTab: widget.activeTab),
        ],
      ),
    );
  }
}

class _MarketplaceHeader extends StatelessWidget {
  const _MarketplaceHeader({
    required this.controller,
    required this.focusNode,
    required this.progress,
    required this.onChanged,
    required this.onClear,
    required this.onSubmitted,
  });

  final TextEditingController controller;
  final FocusNode focusNode;
  final ValueNotifier<double> progress;
  final ValueChanged<String> onChanged;
  final VoidCallback onClear;
  final VoidCallback onSubmitted;

  @override
  Widget build(BuildContext context) {
    final top = MediaQuery.paddingOf(context).top;
    final prefs = context.watch<GebetaPreferencesState>();
    final cartCount = context.watch<GebetaShoppingState>().cartCount;
    final amharic = prefs.isAmharic;

    return Container(
      color: GebetaColors.ivory,
      padding: EdgeInsets.only(top: top),
      child: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(14, 10, 14, 0),
            child: Row(
              children: [
                GestureDetector(
                  onTap: () => context.go('/'),
                  child: const GebetaLogo(size: 38),
                ),
                const Spacer(),
                Semantics(
                  button: true,
                  label: 'Show Amharic product names',
                  child: InkWell(
                    borderRadius: BorderRadius.circular(12),
                    onTap: () => prefs.update(language: amharic ? 'EN' : 'AM'),
                    child: Container(
                      height: 39,
                      padding: const EdgeInsets.symmetric(horizontal: 9),
                      decoration: BoxDecoration(
                        color: GebetaColors.paper,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: GebetaColors.line),
                      ),
                      child: Row(
                        children: [
                          Text(
                            'AM',
                            style: GebetaText.body(
                              size: 10,
                              weight: FontWeight.w800,
                              color: amharic ? GebetaColors.plum : GebetaColors.mutedInk,
                            ),
                          ),
                          Container(
                            width: 1,
                            height: 12,
                            margin: const EdgeInsets.symmetric(horizontal: 5),
                            color: GebetaColors.line,
                          ),
                          Text(
                            'EN',
                            style: GebetaText.body(
                              size: 10,
                              weight: FontWeight.w800,
                              color: amharic ? GebetaColors.mutedInk : GebetaColors.plum,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                InkWell(
                  borderRadius: BorderRadius.circular(13),
                  onTap: () => context.go('/cart'),
                  child: SizedBox(
                    width: 44,
                    height: 44,
                    child: Center(
                      child: Stack(
                        clipBehavior: Clip.none,
                        children: [
                          Container(
                            width: 39,
                            height: 39,
                            decoration: BoxDecoration(
                              color: GebetaColors.paper,
                              borderRadius: BorderRadius.circular(13),
                              border: Border.all(color: GebetaColors.line),
                            ),
                            child: const Icon(LucideIcons.shoppingBag, size: 21, color: GebetaColors.plum),
                          ),
                          if (cartCount > 0)
                            Positioned(
                              right: -5,
                              top: -5,
                              child: Container(
                                constraints: const BoxConstraints(minWidth: 17, minHeight: 17),
                                padding: const EdgeInsets.symmetric(horizontal: 3),
                                decoration: const BoxDecoration(
                                  color: GebetaColors.orange,
                                  shape: BoxShape.circle,
                                ),
                                alignment: Alignment.center,
                                child: Text(
                                  '$cartCount',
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
                  ),
                ),
                const SizedBox(width: 4),
                InkWell(
                  borderRadius: BorderRadius.circular(13),
                  onTap: () => _showAccountMenu(context),
                  child: SizedBox(
                    width: 44,
                    height: 44,
                    child: Center(
                      child: Container(
                        width: 39,
                        height: 39,
                        decoration: BoxDecoration(
                          color: GebetaColors.paper,
                          borderRadius: BorderRadius.circular(13),
                          border: Border.all(color: GebetaColors.line),
                        ),
                        child: const Center(child: _TrayMenuIcon()),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(14, 6, 14, 10),
            child: Container(
              constraints: const BoxConstraints(minHeight: 44),
              padding: const EdgeInsets.only(left: 14, right: 4),
              decoration: BoxDecoration(
                color: GebetaColors.paper,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: GebetaColors.line),
              ),
              child: Row(
                children: [
                  const Icon(LucideIcons.search, size: 19, color: GebetaColors.plum),
                  const SizedBox(width: 10),
                  Expanded(
                    child: TextField(
                      controller: controller,
                      focusNode: focusNode,
                      onChanged: onChanged,
                      onSubmitted: (_) => onSubmitted(),
                      textInputAction: TextInputAction.search,
                      style: GebetaText.body(size: 14, color: GebetaColors.ink),
                      decoration: InputDecoration(
                        isDense: true,
                        border: InputBorder.none,
                        hintText: 'Search food, drinks and stores',
                        hintStyle: GebetaText.body(size: 14, color: GebetaColors.mutedInk),
                      ),
                    ),
                  ),
                  if (controller.text.isNotEmpty)
                    IconButton(
                      onPressed: onClear,
                      icon: const Icon(LucideIcons.x, size: 17, color: GebetaColors.mutedInk),
                    ),
                ],
              ),
            ),
          ),
          Container(
            height: 2,
            width: double.infinity,
            color: GebetaColors.line,
            alignment: Alignment.centerLeft,
            child: ValueListenableBuilder<double>(
              valueListenable: progress,
              builder: (_, value, _) => FractionallySizedBox(
                widthFactor: value,
                child: Container(height: 2, color: GebetaColors.orange),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _TrayMenuIcon extends StatelessWidget {
  const _TrayMenuIcon();

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: 20,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            height: 2,
            decoration: BoxDecoration(
              color: GebetaColors.plum,
              borderRadius: BorderRadius.circular(2),
            ),
          ),
          const SizedBox(height: 4),
          Row(
            children: [
              Expanded(
                child: Container(
                  height: 2,
                  decoration: BoxDecoration(
                    color: GebetaColors.plum,
                    borderRadius: BorderRadius.circular(2),
                  ),
                ),
              ),
              const SizedBox(width: 2),
              Container(
                width: 5,
                height: 5,
                decoration: const BoxDecoration(
                  color: GebetaColors.orange,
                  shape: BoxShape.circle,
                ),
              ),
            ],
          ),
          const SizedBox(height: 4),
          Container(
            width: 12,
            height: 2,
            decoration: BoxDecoration(
              color: GebetaColors.plum,
              borderRadius: BorderRadius.circular(2),
            ),
          ),
        ],
      ),
    );
  }
}

class _SearchSuggestions extends StatelessWidget {
  const _SearchSuggestions({
    required this.query,
    required this.onPick,
    required this.onSearchAll,
  });

  final String query;
  final VoidCallback onPick;
  final VoidCallback onSearchAll;

  @override
  Widget build(BuildContext context) {
    final catalog = context.watch<GebetaCatalogState>();
    final q = query.trim().toLowerCase();
    final productHits = catalog.products
        .where((p) => '${p.name} ${p.amharic} ${p.ingredient}'.toLowerCase().contains(q))
        .take(4)
        .toList();
    final storeHits = catalog.vendors
        .where((v) => v.name.toLowerCase().contains(q))
        .take(2)
        .toList();

    return Positioned(
      left: 14,
      right: 14,
      top: 6,
      child: Material(
        color: GebetaColors.paper,
        borderRadius: BorderRadius.circular(16),
        elevation: 8,
        shadowColor: GebetaColors.ink.withValues(alpha: 0.14),
        child: Container(
          padding: const EdgeInsets.all(8),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: GebetaColors.line),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
                child: Text(
                  'PRODUCTS & STORES',
                  style: GebetaText.body(
                    size: 9,
                    weight: FontWeight.w800,
                    color: GebetaColors.mutedInk,
                    letterSpacing: 1.2,
                  ),
                ),
              ),
              for (final p in productHits)
                InkWell(
                  borderRadius: BorderRadius.circular(10),
                  onTap: () {
                    onPick();
                    context.push('/product/${p.id}');
                  },
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
                    child: Row(
                      children: [
                        GebetaImage(src: p.image, width: 44, height: 44),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(p.name, style: GebetaText.body(size: 13, weight: FontWeight.w700)),
                              Text(
                                catalog.getVendor(p.vendorId)?.name ?? '',
                                style: GebetaText.body(size: 11, color: GebetaColors.mutedInk),
                              ),
                            ],
                          ),
                        ),
                        Text(
                          '${p.price} ETB',
                          style: GebetaText.body(
                            size: 12,
                            weight: FontWeight.w700,
                            color: GebetaColors.plum,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              for (final v in storeHits)
                InkWell(
                  borderRadius: BorderRadius.circular(10),
                  onTap: () {
                    onPick();
                    context.push('/shop/${v.id}');
                  },
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
                    child: Row(
                      children: [
                        Container(
                          width: 44,
                          height: 44,
                          decoration: BoxDecoration(
                            color: GebetaColors.forStoreTone(v.tone).bg,
                            borderRadius: BorderRadius.circular(12),
                          ),
                          alignment: Alignment.center,
                          child: Text(
                            v.initials,
                            style: GebetaText.body(
                              size: 13,
                              weight: FontWeight.w800,
                              color: GebetaColors.forStoreTone(v.tone).fg,
                            ),
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(v.name, style: GebetaText.body(size: 13, weight: FontWeight.w700)),
                              Text(v.category, style: GebetaText.body(size: 11, color: GebetaColors.mutedInk)),
                            ],
                          ),
                        ),
                        const Icon(LucideIcons.store, size: 17, color: GebetaColors.plum),
                      ],
                    ),
                  ),
                ),
              if (productHits.isEmpty && storeHits.isEmpty)
                InkWell(
                  borderRadius: BorderRadius.circular(10),
                  onTap: onSearchAll,
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 12),
                    child: Row(
                      children: [
                        Expanded(
                          child: Text(
                            'Search all of Gebeta for “${query.trim()}”',
                            style: GebetaText.body(
                              size: 13,
                              weight: FontWeight.w600,
                              color: GebetaColors.plum,
                            ),
                          ),
                        ),
                        const Icon(LucideIcons.arrowRight, size: 16, color: GebetaColors.plum),
                      ],
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

void _showAccountMenu(BuildContext context) {
  showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.transparent,
    barrierColor: const Color(0x732B0A34),
    builder: (sheetCtx) => const _AccountMenuSheet(),
  );
}

class _AccountMenuSheet extends StatefulWidget {
  const _AccountMenuSheet();

  @override
  State<_AccountMenuSheet> createState() => _AccountMenuSheetState();
}

class _AccountMenuSheetState extends State<_AccountMenuSheet> {
  bool _support = false;

  void _leave(VoidCallback action) {
    Navigator.of(context).pop();
    action();
  }

  @override
  Widget build(BuildContext context) {
    final account = context.watch<GebetaAccountState>();
    final prefs = context.read<GebetaPreferencesState>();
    final bottom = MediaQuery.paddingOf(context).bottom;

    return Container(
      constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(context).height * 0.88),
      decoration: const BoxDecoration(
        color: GebetaColors.ivory,
        borderRadius: BorderRadius.vertical(top: Radius.circular(26)),
      ),
      padding: EdgeInsets.fromLTRB(22, 10, 22, (bottom + 12).clamp(18.0, 48.0)),
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Center(
              child: Container(
                width: 36,
                height: 4,
                decoration: BoxDecoration(
                  color: GebetaColors.line,
                  borderRadius: BorderRadius.circular(4),
                ),
              ),
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  child: Text(
                    _support ? 'Help & support' : 'Your Gebeta',
                    style: GebetaText.body(
                      size: 24,
                      weight: FontWeight.w500,
                      color: GebetaColors.ink,
                      letterSpacing: -0.8,
                    ),
                  ),
                ),
                GebetaIconCircleButton(
                  icon: LucideIcons.x,
                  label: 'Close',
                  onPressed: () => Navigator.of(context).pop(),
                ),
              ],
            ),
            const SizedBox(height: 10),
            if (_support) ...[
              Container(
                width: 52,
                height: 52,
                decoration: BoxDecoration(
                  color: GebetaColors.plumSoft,
                  borderRadius: BorderRadius.circular(16),
                ),
                child: const Icon(LucideIcons.headphones, size: 26, color: GebetaColors.plum),
              ),
              const SizedBox(height: 14),
              Text(
                'For delivery updates, open your orders. You can review your account details and payment choices before placing an order.',
                style: GebetaText.body(size: 14, color: GebetaColors.mutedInk, height: 1.55),
              ),
              const SizedBox(height: 16),
              GebetaPrimaryButton(
                label: 'Track an order',
                arrow: false,
                onPressed: () => _leave(() => context.push('/track')),
              ),
              const SizedBox(height: 8),
              TextButton(
                onPressed: () => _leave(() => context.push('/terms')),
                child: Text(
                  'Read customer terms',
                  style: GebetaText.body(size: 13, weight: FontWeight.w600, color: GebetaColors.plum),
                ),
              ),
            ] else ...[
              Row(
                children: [
                  Container(
                    width: 50,
                    height: 50,
                    decoration: BoxDecoration(
                      color: GebetaColors.plumSoft,
                      borderRadius: BorderRadius.circular(16),
                    ),
                    child: const Icon(LucideIcons.userRound, size: 26, color: GebetaColors.plum),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          account.isSignedIn
                              ? (account.name.isNotEmpty ? account.name : 'Food lover')
                              : 'Welcome to Gebeta',
                          style: GebetaText.body(size: 16, weight: FontWeight.w700),
                        ),
                        Text(
                          account.isSignedIn
                              ? (account.phone.isNotEmpty ? account.phone : account.email)
                              : 'Good food is closer than ever.',
                          style: GebetaText.body(size: 12, color: GebetaColors.mutedInk),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              if (!account.isSignedIn) ...[
                GebetaPrimaryButton(
                  label: 'Log in / Create account',
                  onPressed: () => _leave(() => context.push('/login')),
                ),
                const SizedBox(height: 10),
              ],
              _MenuRow(LucideIcons.packageCheck, 'My orders', () => _leave(() => context.go('/orders'))),
              _MenuRow(LucideIcons.truck, 'Track order', () => _leave(() => context.push('/track'))),
              _MenuRow(
                LucideIcons.heart,
                'Favourites',
                () => _leave(() {
                  context.read<GebetaCatalogState>().setMenuFilters(const CatalogFilters(saved: '1'));
                  context.go('/menu');
                }),
              ),
              _MenuRow(LucideIcons.userRound, 'Profile Management', () => _leave(() => context.push('/profile/manage'))),
              _MenuRow(LucideIcons.store, 'Sell on Gebeta', () => _leave(() => context.push('/sell'))),
              _MenuRow(LucideIcons.bike, 'Become a delivery partner', () => _leave(() => context.push('/sell'))),
              _MenuRow(
                LucideIcons.sparkles,
                'Replay Intro & Tour',
                () => _leave(() {
                  prefs.update(onboardingComplete: false);
                  context.go('/welcome');
                }),
              ),
              _MenuRow(LucideIcons.headphones, 'Help & support', () => setState(() => _support = true)),
              if (account.isSignedIn)
                _MenuRow(LucideIcons.arrowRight, 'Log out', () => _leave(() => account.signOut())),
              const Divider(color: GebetaColors.line, height: 18),
              Row(
                children: [
                  TextButton(
                    onPressed: () => _leave(() => context.push('/terms')),
                    child: Text('Terms', style: GebetaText.body(size: 12, color: GebetaColors.mutedInk)),
                  ),
                  TextButton(
                    onPressed: () => _leave(() => context.push('/privacy')),
                    child: Text('Privacy', style: GebetaText.body(size: 12, color: GebetaColors.mutedInk)),
                  ),
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _MenuRow extends StatelessWidget {
  const _MenuRow(this.icon, this.label, this.onTap);

  final IconData icon;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      borderRadius: BorderRadius.circular(10),
      onTap: onTap,
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: 46),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 10),
          child: Row(
            children: [
              Icon(icon, size: 19, color: GebetaColors.plum),
              const SizedBox(width: 14),
              Expanded(
                child: Text(label, style: GebetaText.body(size: 14, color: GebetaColors.ink)),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
