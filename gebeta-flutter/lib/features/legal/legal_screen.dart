import 'package:material_ui/material_ui.dart';
import 'package:go_router/go_router.dart';

import '../../core/theme/gebeta_theme.dart';
import '../../core/theme/gebeta_tokens.dart';
import '../../core/widgets/gebeta_logo.dart';
import '../../core/widgets/gebeta_widgets.dart';

class LegalScreen extends StatelessWidget {
  const LegalScreen({super.key, required this.isPrivacy});

  final bool isPrivacy;

  @override
  Widget build(BuildContext context) {
    final title = isPrivacy ? 'Privacy Policy' : 'Terms of Use';
    final intro = isPrivacy
        ? 'This policy explains the information Gebeta uses to provide your shopping, ordering and delivery experience.'
        : 'These terms explain how to use Gebeta, manage your account, and place marketplace orders responsibly.';
    final sections = isPrivacy
        ? const [
            (
              'Information you provide',
              'We use the name, contact details, delivery information and shopping choices you provide to manage your account, orders and preferences.'
            ),
            (
              'External services',
              'If you add a product photo by URL, that image may be requested from its host. Map selection can request map tiles and address information from the map provider.'
            ),
            (
              'Your choices',
              'You can update your profile from Account, sign out when you finish, and review your orders, favourites and preferences whenever you return.'
            ),
          ]
        : const [
            (
              'Your account',
              'Keep your sign-in details private and provide accurate account information. You are responsible for activity in your account and can update your profile or sign out at any time.'
            ),
            (
              'Marketplace orders',
              'Review products, prices, delivery details, payment choices, and order totals before confirming. Store availability, preparation times, and delivery estimates may change as your order progresses.'
            ),
            (
              'Your information',
              'Provide accurate account and delivery information, keep your sign-in details private, and review your order before confirming. You can update your profile or sign out at any time.'
            ),
          ];

    final pad = MediaQuery.paddingOf(context);
    void back() => context.canPop() ? context.pop() : context.go('/create-account');

    return Scaffold(
      backgroundColor: GebetaColors.ivory,
      body: Column(
        children: [
          Padding(
            padding: EdgeInsets.fromLTRB(24, (pad.top + 6).clamp(14.0, 56.0), 24, 4),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                GebetaBackButton(onPressed: back, label: 'Go back'),
                const GebetaLogo(size: 38),
              ],
            ),
          ),
          Expanded(
            child: SingleChildScrollView(
              padding: EdgeInsets.fromLTRB(24, 24, 24, (pad.bottom + 20).clamp(28.0, 56.0)),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 540),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'GEBETA CUSTOMER CARE',
                      style: GebetaText.body(
                        size: 10,
                        weight: FontWeight.w800,
                        color: GebetaColors.orange,
                        letterSpacing: 1.6,
                      ),
                    ),
                    const SizedBox(height: 10),
                    Text(
                      title,
                      style: GebetaText.display(
                        size: 34,
                        weight: FontWeight.w800,
                        color: GebetaColors.ink,
                        height: 1.2,
                        letterSpacing: -1.2,
                      ),
                    ),
                    const SizedBox(height: 16),
                    Text(
                      intro,
                      style: GebetaText.body(
                        size: 15,
                        color: GebetaColors.mutedInk,
                        height: 1.65,
                      ),
                    ),
                    const SizedBox(height: 28),
                    for (final s in sections) ...[
                      Text(
                        s.$1,
                        style: GebetaText.body(
                          size: 18,
                          weight: FontWeight.w800,
                          color: GebetaColors.plum,
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        s.$2,
                        style: GebetaText.body(
                          size: 14,
                          color: GebetaColors.mutedInk,
                          height: 1.7,
                        ),
                      ),
                      const SizedBox(height: 24),
                    ],
                    Text(
                      'Last updated: 19 December 2026',
                      style: GebetaText.body(size: 12, color: const Color(0xFF938895)),
                    ),
                    const SizedBox(height: 18),
                    GebetaPrimaryButton(label: 'Back', onPressed: back),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
