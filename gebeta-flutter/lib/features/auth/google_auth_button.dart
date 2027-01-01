import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:google_sign_in/google_sign_in.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/config/app_config.dart';
import '../../core/models/models.dart';
import '../../core/services/gebeta_repository.dart';
import '../../core/theme/gebeta_theme.dart';
import '../../core/theme/gebeta_tokens.dart';

/// Native Google Sign-In button that exchanges a Google ID token with the
/// shared Gebeta backend (`POST /api/v1/auth/google`).
class GoogleAuthButton extends StatefulWidget {
  const GoogleAuthButton({
    super.key,
    required this.onSuccess,
    required this.onError,
    this.label = 'Continue with Google',
    this.disabled = false,
  });

  final ValueChanged<Account> onSuccess;
  final ValueChanged<String> onError;
  final String label;
  final bool disabled;

  @override
  State<GoogleAuthButton> createState() => _GoogleAuthButtonState();
}

class _GoogleAuthButtonState extends State<GoogleAuthButton> {
  bool _busy = false;

  Future<void> _handleSignIn() async {
    if (_busy || widget.disabled) return;
    setState(() => _busy = true);
    try {
      final signIn = GoogleSignIn(
        scopes: const ['email', 'profile'],
        clientId: kIsWeb ? AppConfig.googleServerClientId : null,
        serverClientId: kIsWeb ? null : AppConfig.googleServerClientId,
      );
      final googleUser = await signIn.signIn();
      if (googleUser == null) {
        // User cancelled the sign-in dialog.
        return;
      }
      final auth = await googleUser.authentication;
      final idToken = auth.idToken;
      if (idToken == null || idToken.isEmpty) {
        widget.onError('Google did not return an ID token. Check OAuth configuration.');
        return;
      }
      final account = await GebetaRepository.instance.loginWithGoogleIdToken(idToken);
      if (mounted) {
        widget.onSuccess(account);
      }
    } catch (e) {
      if (mounted) {
        widget.onError(
          e.toString().replaceFirst('Exception: ', ''),
        );
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final inactive = _busy || widget.disabled;
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        const SizedBox(height: 10),
        Row(
          children: [
            const Expanded(child: Divider(color: GebetaColors.line)),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 10),
              child: Text(
                'or',
                style: GebetaText.body(size: 12, color: GebetaColors.mutedInk),
              ),
            ),
            const Expanded(child: Divider(color: GebetaColors.line)),
          ],
        ),
        const SizedBox(height: 10),
        SizedBox(
          width: double.infinity,
          height: 50,
          child: OutlinedButton.icon(
            onPressed: inactive ? null : _handleSignIn,
            style: OutlinedButton.styleFrom(
              backgroundColor: GebetaColors.paper,
              side: const BorderSide(color: GebetaColors.line),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(999),
              ),
            ),
            icon: _busy
                ? const SizedBox(
                    width: 18,
                    height: 18,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : const Icon(LucideIcons.globe, size: 18, color: GebetaColors.plum),
            label: Text(
              widget.label,
              style: GebetaText.body(
                size: 14,
                weight: FontWeight.w700,
                color: GebetaColors.ink,
              ),
            ),
          ),
        ),
      ],
    );
  }
}
