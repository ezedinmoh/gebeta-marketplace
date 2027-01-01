import 'package:material_ui/material_ui.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:provider/provider.dart';

import '../state/gebeta_state.dart';
import '../theme/gebeta_theme.dart';
import '../theme/gebeta_tokens.dart';

const double kGebetaTabBarHeight = 66;
const double kGebetaTabBarGap = 8;

double gebetaTabBarSpace(BuildContext context) {
  final bottom = MediaQuery.paddingOf(context).bottom;
  return kGebetaTabBarHeight + kGebetaTabBarGap + 18 + (bottom > kGebetaTabBarGap ? bottom : kGebetaTabBarGap);
}

class _TabDef {
  const _TabDef(this.id, this.label, this.route, this.icon);
  final String id;
  final String label;
  final String route;
  final IconData icon;
}

const _tabs = [
  _TabDef('home', 'Home', '/', LucideIcons.home),
  _TabDef('menu', 'Menu', '/menu', LucideIcons.listFilter),
  _TabDef('shops', 'Stores', '/shops', LucideIcons.store),
  _TabDef('cart', 'Cart', '/cart', LucideIcons.shoppingBag),
  _TabDef('orders', 'Orders', '/orders', LucideIcons.packageCheck),
  _TabDef('profile', 'Profile', '/profile', LucideIcons.userRound),
];

/// Floating plum bottom navigation bar matching expo/components/gebeta/TabBar.tsx.
class GebetaFloatingTabBar extends StatelessWidget {
  const GebetaFloatingTabBar({super.key, required this.activeTab});

  final String activeTab;

  @override
  Widget build(BuildContext context) {
    final keyboardOpen = MediaQuery.viewInsetsOf(context).bottom > 0;
    if (keyboardOpen) return const SizedBox.shrink();

    final bottomInset = MediaQuery.paddingOf(context).bottom;
    final cartCount = context.watch<GebetaShoppingState>().cartCount;

    return Positioned(
      left: 10,
      right: 10,
      bottom: bottomInset > kGebetaTabBarGap ? bottomInset : kGebetaTabBarGap,
      child: RepaintBoundary(
        child: Center(
          child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 560),
          child: Container(
            constraints: const BoxConstraints(minHeight: kGebetaTabBarHeight),
            padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 4),
            decoration: BoxDecoration(
              color: GebetaColors.plum,
              borderRadius: BorderRadius.circular(19),
              border: Border.all(color: GebetaColors.paper.withValues(alpha: 0.18)),
              boxShadow: [
                BoxShadow(
                  color: GebetaColors.plum.withValues(alpha: 0.25),
                  blurRadius: 28,
                  offset: const Offset(0, 8),
                ),
              ],
            ),
            child: Row(
              children: _tabs.map((tab) {
                final focused = activeTab == tab.id;
                final tint = focused ? GebetaColors.orange : GebetaColors.ivory;
                final showBadge = tab.id == 'cart' && cartCount > 0;
                return Expanded(
                  child: Semantics(
                    button: true,
                    selected: focused,
                    label: showBadge ? '${tab.label}, $cartCount items' : tab.label,
                    child: InkWell(
                      borderRadius: BorderRadius.circular(14),
                      onTap: () {
                        if (tab.id != activeTab) {
                          context.go(tab.route);
                        }
                      },
                      child: Opacity(
                        opacity: focused ? 1 : 0.82,
                        child: ConstrainedBox(
                          constraints: const BoxConstraints(minHeight: 48),
                          child: Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Stack(
                                clipBehavior: Clip.none,
                                children: [
                                  Container(
                                    width: 38,
                                    height: 28,
                                    decoration: BoxDecoration(
                                      color: focused
                                          ? GebetaColors.orange.withValues(alpha: 0.16)
                                          : Colors.transparent,
                                      borderRadius: BorderRadius.circular(12),
                                    ),
                                    child: Icon(tab.icon, size: 20, color: tint),
                                  ),
                                  if (showBadge)
                                    Positioned(
                                      right: -1,
                                      top: -5,
                                      child: Container(
                                        constraints: const BoxConstraints(minWidth: 16, minHeight: 16),
                                        padding: const EdgeInsets.symmetric(horizontal: 3),
                                        decoration: BoxDecoration(
                                          color: GebetaColors.orange,
                                          borderRadius: BorderRadius.circular(10),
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
                              const SizedBox(height: 4),
                              Text(
                                tab.label,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: GebetaText.body(size: 11, color: tint),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                );
              }).toList(),
            ),
          ),
        ),
      ),
      ),
    );
  }
}
