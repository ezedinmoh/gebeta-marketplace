import 'package:material_ui/material_ui.dart';
import 'package:go_router/go_router.dart';

import '../core/services/gebeta_repository.dart';
import '../core/state/gebeta_state.dart';
import '../core/theme/gebeta_theme.dart';
import '../core/theme/gebeta_tokens.dart';
import '../core/widgets/gebeta_widgets.dart';
import '../features/auth/auth_screens.dart';
import '../features/cart/cart_screen.dart';
import '../features/checkout/checkout_screen.dart';
import '../features/home/home_screen.dart';
import '../features/legal/legal_screen.dart';
import '../features/marketplace/menu_screen.dart';
import '../features/marketplace/product_detail_screen.dart';
import '../features/marketplace/shops_screens.dart';
import '../features/onboarding/welcome_screen.dart';
import '../features/orders/order_placed_screen.dart';
import '../features/orders/orders_screens.dart';
import '../features/profile/profile_screens.dart';
import '../features/sell/sell_screen.dart';

GoRouter buildGebetaRouter(GebetaPreferencesState prefs) {
  final isSignedIn = GebetaRepository.instance.getCurrentAccount() != null;
  return GoRouter(
    initialLocation: isSignedIn ? '/' : '/welcome',
    routes: [
      GoRoute(path: '/welcome', builder: (_, _) => const WelcomeScreen()),
      GoRoute(path: '/login', builder: (_, _) => const LoginScreen()),
      GoRoute(path: '/create-account', builder: (_, _) => const CreateAccountScreen()),
      GoRoute(
        path: '/verify-email',
        builder: (_, state) => VerifyEmailScreen(
          initialEmail: state.uri.queryParameters['email'] ?? '',
        ),
      ),
      GoRoute(path: '/account-created', builder: (_, _) => const AccountCreatedScreen()),
      GoRoute(path: '/forgot-password', builder: (_, _) => const ForgotPasswordScreen()),
      GoRoute(path: '/reset-password', builder: (_, _) => const ResetPasswordScreen()),
      GoRoute(path: '/auth/callback', builder: (_, _) => const AuthCallbackScreen()),
      GoRoute(path: '/privacy', builder: (_, _) => const LegalScreen(isPrivacy: true)),
      GoRoute(path: '/terms', builder: (_, _) => const LegalScreen(isPrivacy: false)),
      GoRoute(
        path: '/',
        pageBuilder: (_, state) => NoTransitionPage(key: state.pageKey, child: const HomeScreen()),
      ),
      GoRoute(
        path: '/menu',
        pageBuilder: (_, state) => NoTransitionPage(key: state.pageKey, child: const MenuScreen()),
      ),
      GoRoute(
        path: '/shops',
        pageBuilder: (_, state) => NoTransitionPage(key: state.pageKey, child: const ShopsScreen()),
      ),
      GoRoute(
        path: '/shop/:id',
        builder: (_, state) => ShopDetailScreen(vendorId: state.pathParameters['id'] ?? ''),
      ),
      GoRoute(
        path: '/product/:id',
        builder: (_, state) => ProductDetailScreen(productId: state.pathParameters['id'] ?? ''),
      ),
      GoRoute(
        path: '/product/:id/customize',
        redirect: (_, state) => '/product/${state.pathParameters['id']}',
      ),
      GoRoute(
        path: '/cart',
        pageBuilder: (_, state) => NoTransitionPage(key: state.pageKey, child: const CartScreen()),
      ),
      GoRoute(path: '/bag', redirect: (_, _) => '/cart'),
      GoRoute(
        path: '/checkout',
        builder: (_, state) => CheckoutScreen(
          isReview: state.uri.queryParameters['stage'] == 'review',
        ),
      ),
      GoRoute(
        path: '/order-placed/:id',
        builder: (_, state) => OrderPlacedScreen(orderId: state.pathParameters['id'] ?? ''),
      ),
      GoRoute(
        path: '/orders',
        pageBuilder: (_, state) => NoTransitionPage(key: state.pageKey, child: const OrdersScreen()),
      ),
      GoRoute(
        path: '/orders/:id',
        builder: (_, state) => OrderDetailsScreen(orderId: state.pathParameters['id'] ?? ''),
      ),
      GoRoute(
        path: '/orders/:id/live',
        builder: (_, state) => LiveTrackingScreen(orderId: state.pathParameters['id'] ?? ''),
      ),
      GoRoute(
        path: '/track',
        builder: (_, state) => TrackScreen(initialCode: state.uri.queryParameters['id'] ?? ''),
      ),
      GoRoute(path: '/account', builder: (_, _) => const AccountScreen()),
      GoRoute(
        path: '/profile',
        pageBuilder: (_, state) => NoTransitionPage(key: state.pageKey, child: const ProfileScreen()),
      ),
      GoRoute(path: '/profile/manage', builder: (_, _) => const ProfileManageScreen()),
      GoRoute(
        path: '/profile/manage/:kind',
        builder: (_, state) => ProfileSettingScreen(kind: state.pathParameters['kind'] ?? ''),
      ),
      GoRoute(path: '/profile/orders', builder: (_, _) => const ProfileOrdersScreen()),
      GoRoute(path: '/profile/transactions', builder: (_, _) => const ProfileTransactionsScreen()),
      GoRoute(path: '/profile/spending', builder: (_, _) => const ProfileSpendingScreen()),
      GoRoute(path: '/profile/support', builder: (_, _) => const ProfileSupportScreen()),
      GoRoute(path: '/profile/feedback', builder: (_, _) => const ProfileFeedbackScreen()),
      GoRoute(path: '/sell', builder: (_, _) => const SellScreen()),
    ],
    errorBuilder: (context, _) => Scaffold(
      backgroundColor: GebetaColors.ivory,
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 360),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Text('Screen not found', style: GebetaText.display(size: 24)),
                const SizedBox(height: 16),
                GebetaPrimaryButton(
                  label: 'Go to home screen',
                  onPressed: () => context.go('/'),
                ),
              ],
            ),
          ),
        ),
      ),
    ),
  );
}
