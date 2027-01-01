import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:provider/provider.dart';

import '../../core/state/gebeta_state.dart';
import '../../core/theme/gebeta_theme.dart';
import '../../core/theme/gebeta_tokens.dart';
import '../../core/widgets/gebeta_logo.dart';
import '../../core/widgets/gebeta_widgets.dart';

const int kAuthCodeLength = 6;

class AuthLayout extends StatelessWidget {
  const AuthLayout({
    super.key,
    required this.title,
    required this.subtitle,
    required this.onBack,
    required this.children,
    this.backLabel = 'Back',
  });

  final String title;
  final Widget subtitle;
  final VoidCallback onBack;
  final String backLabel;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final pad = MediaQuery.paddingOf(context);
    return Scaffold(
      backgroundColor: GebetaColors.ivory,
      body: SingleChildScrollView(
        keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
        padding: EdgeInsets.fromLTRB(
          24,
          (pad.top + 6).clamp(14.0, 56.0),
          24,
          (pad.bottom + 20).clamp(28.0, 56.0),
        ),
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 460),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    GebetaBackButton(onPressed: onBack, label: backLabel),
                    Row(
                      children: [
                        const Icon(LucideIcons.shieldCheck, size: 15, color: GebetaColors.mutedInk),
                        const SizedBox(width: 6),
                        Text(
                          'Secure account access',
                          style: GebetaText.body(
                            size: 11,
                            weight: FontWeight.w700,
                            color: GebetaColors.mutedInk,
                            letterSpacing: 0.2,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                const Center(child: GebetaLogo(size: 46, tagline: true)),
                const SizedBox(height: 18),
                Text(
                  title,
                  textAlign: TextAlign.center,
                  style: GebetaText.display(
                    size: 29,
                    weight: FontWeight.w800,
                    color: GebetaColors.ink,
                    height: 1.2,
                    letterSpacing: -1,
                  ),
                ),
                const SizedBox(height: 9),
                Center(
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 355),
                    child: subtitle,
                  ),
                ),
                const SizedBox(height: 22),
                ...children,
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class AuthSubtitle extends StatelessWidget {
  const AuthSubtitle(this.text, {super.key});
  final String text;

  @override
  Widget build(BuildContext context) {
    return Text(
      text,
      textAlign: TextAlign.center,
      style: GebetaText.body(
        size: 13,
        weight: FontWeight.w500,
        color: GebetaColors.mutedInk,
        height: 1.5,
      ),
    );
  }
}

class AuthStatusMessage extends StatelessWidget {
  const AuthStatusMessage({super.key, this.text, this.isError = false});

  final String? text;
  final bool isError;

  @override
  Widget build(BuildContext context) {
    if (text == null || text!.isEmpty) return const SizedBox.shrink();
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 13, vertical: 11),
      decoration: BoxDecoration(
        color: isError ? GebetaColors.errorSoft : GebetaColors.greenSoft,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Text(
        text!,
        style: GebetaText.body(
          size: 12,
          weight: FontWeight.w600,
          color: isError ? GebetaColors.errorText : const Color(0xFF35651F),
          height: 1.4,
        ),
      ),
    );
  }
}

class AuthField extends StatefulWidget {
  const AuthField({
    super.key,
    required this.label,
    required this.icon,
    required this.controller,
    this.placeholder,
    this.error,
    this.obscureText = false,
    this.keyboardType,
    this.textInputAction,
    this.onSubmitted,
    this.onChanged,
    this.trailing,
    this.enabled = true,
    this.textCapitalization = TextCapitalization.none,
  });

  final String label;
  final IconData icon;
  final TextEditingController controller;
  final String? placeholder;
  final String? error;
  final bool obscureText;
  final TextInputType? keyboardType;
  final TextInputAction? textInputAction;
  final ValueChanged<String>? onSubmitted;
  final ValueChanged<String>? onChanged;
  final Widget? trailing;
  final bool enabled;
  final TextCapitalization textCapitalization;

  @override
  State<AuthField> createState() => _AuthFieldState();
}

class _AuthFieldState extends State<AuthField> {
  final FocusNode _focus = FocusNode();
  bool _focused = false;

  @override
  void initState() {
    super.initState();
    _focus.addListener(() => setState(() => _focused = _focus.hasFocus));
  }

  @override
  void dispose() {
    _focus.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final hasError = widget.error != null && widget.error!.isNotEmpty;
    final border = hasError
        ? GebetaColors.errorBorder
        : _focused
            ? GebetaColors.plum
            : GebetaColors.fieldBorder;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          widget.label,
          style: GebetaText.body(size: 12, weight: FontWeight.w700, color: GebetaColors.ink),
        ),
        const SizedBox(height: 7),
        Opacity(
          opacity: widget.enabled ? 1 : 0.7,
          child: Container(
            constraints: const BoxConstraints(minHeight: 52),
            padding: const EdgeInsets.symmetric(horizontal: 14),
            decoration: BoxDecoration(
              color: widget.enabled ? GebetaColors.field : const Color(0xFFF2EDF1),
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: border, width: 1.5),
            ),
            child: Row(
              children: [
                Icon(widget.icon, size: 19, color: _focused ? GebetaColors.plum : GebetaColors.placeholder),
                const SizedBox(width: 10),
                Expanded(
                  child: TextField(
                    focusNode: _focus,
                    controller: widget.controller,
                    enabled: widget.enabled,
                    obscureText: widget.obscureText,
                    keyboardType: widget.keyboardType,
                    textInputAction: widget.textInputAction,
                    textCapitalization: widget.textCapitalization,
                    onSubmitted: widget.onSubmitted,
                    onChanged: widget.onChanged,
                    style: GebetaText.body(size: 16, weight: FontWeight.w500, color: GebetaColors.ink),
                    decoration: InputDecoration(
                      isDense: true,
                      border: InputBorder.none,
                      hintText: widget.placeholder,
                      hintStyle: GebetaText.body(size: 15, color: GebetaColors.placeholder),
                    ),
                  ),
                ),
                if (widget.trailing != null) widget.trailing!,
              ],
            ),
          ),
        ),
        if (hasError) ...[
          const SizedBox(height: 5),
          Text(
            widget.error!,
            style: GebetaText.body(size: 11, weight: FontWeight.w600, color: const Color(0xFFA51F3B)),
          ),
        ],
      ],
    );
  }
}

class AuthPasswordField extends StatefulWidget {
  const AuthPasswordField({
    super.key,
    required this.label,
    required this.controller,
    this.placeholder,
    this.error,
    this.textInputAction,
    this.onSubmitted,
    this.onChanged,
    this.enabled = true,
  });

  final String label;
  final TextEditingController controller;
  final String? placeholder;
  final String? error;
  final TextInputAction? textInputAction;
  final ValueChanged<String>? onSubmitted;
  final ValueChanged<String>? onChanged;
  final bool enabled;

  @override
  State<AuthPasswordField> createState() => _AuthPasswordFieldState();
}

class _AuthPasswordFieldState extends State<AuthPasswordField> {
  bool _visible = false;

  @override
  Widget build(BuildContext context) {
    return AuthField(
      label: widget.label,
      icon: LucideIcons.lockKeyhole,
      controller: widget.controller,
      placeholder: widget.placeholder,
      error: widget.error,
      obscureText: !_visible,
      enabled: widget.enabled,
      textInputAction: widget.textInputAction,
      onSubmitted: widget.onSubmitted,
      onChanged: widget.onChanged,
      trailing: IconButton(
        onPressed: () => setState(() => _visible = !_visible),
        icon: Icon(
          _visible ? LucideIcons.eyeOff : LucideIcons.eye,
          size: 19,
          color: GebetaColors.mutedInk,
        ),
      ),
    );
  }
}

class AuthSkipForNow extends StatelessWidget {
  const AuthSkipForNow({super.key});

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(top: 20),
      padding: const EdgeInsets.only(top: 18),
      decoration: const BoxDecoration(
        border: Border(top: BorderSide(color: GebetaColors.line)),
      ),
      child: Column(
        children: [
          InkWell(
            borderRadius: BorderRadius.circular(999),
            onTap: () {
              context.read<GebetaPreferencesState>().update(onboardingComplete: true);
              context.go('/');
            },
            child: Container(
              constraints: const BoxConstraints(minHeight: 44),
              padding: const EdgeInsets.symmetric(horizontal: 22),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(999),
                border: Border.all(color: GebetaColors.authOutline),
              ),
              alignment: Alignment.center,
              width: 150,
              child: Text(
                'Skip for now',
                style: GebetaText.body(size: 13, weight: FontWeight.w700, color: GebetaColors.plum),
              ),
            ),
          ),
          const SizedBox(height: 9),
          Text(
            'Browse freely and save your favourites as you go.',
            textAlign: TextAlign.center,
            style: GebetaText.body(size: 11, color: GebetaColors.authSubtle),
          ),
        ],
      ),
    );
  }
}

class AuthPrivacyNote extends StatelessWidget {
  const AuthPrivacyNote(this.text, {super.key});
  final String text;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(top: 18),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          const Icon(LucideIcons.shieldCheck, size: 15, color: GebetaColors.mutedInk),
          const SizedBox(width: 6),
          Text(text, style: GebetaText.body(size: 11, color: const Color(0xFF8B808E))),
        ],
      ),
    );
  }
}

class AuthSwitchLine extends StatelessWidget {
  const AuthSwitchLine({
    super.key,
    required this.text,
    required this.action,
    required this.onPressed,
    this.disabled = false,
  });

  final String text;
  final String action;
  final VoidCallback onPressed;
  final bool disabled;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(top: 14),
      child: Wrap(
        alignment: WrapAlignment.center,
        crossAxisAlignment: WrapCrossAlignment.center,
        children: [
          Text('$text ', style: GebetaText.body(size: 13, color: GebetaColors.mutedInk)),
          InkWell(
            onTap: disabled ? null : onPressed,
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 2),
              child: Text(
                action,
                style: GebetaText.body(
                  size: 13,
                  weight: FontWeight.w700,
                  color: disabled ? const Color(0xFF9B919E) : GebetaColors.plum,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class AuthCodeEntry extends StatelessWidget {
  const AuthCodeEntry({
    super.key,
    required this.label,
    required this.code,
    required this.onChanged,
    this.disabled = false,
  });

  final String label;
  final String code;
  final ValueChanged<String> onChanged;
  final bool disabled;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Text(
          label,
          textAlign: TextAlign.center,
          style: GebetaText.body(size: 12, weight: FontWeight.w700, color: GebetaColors.ink),
        ),
        const SizedBox(height: 12),
        ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 342),
          child: Row(
            children: List.generate(kAuthCodeLength, (i) {
              final active = i == code.length;
              return Expanded(
                child: Container(
                  height: 52,
                  margin: EdgeInsets.only(right: i == kAuthCodeLength - 1 ? 0 : 7),
                  decoration: BoxDecoration(
                    color: GebetaColors.white,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(
                      color: active ? GebetaColors.plum : const Color(0xFFDDD3E0),
                      width: 1.5,
                    ),
                  ),
                  alignment: Alignment.center,
                  child: Text(
                    i < code.length ? code[i] : '',
                    style: GebetaText.body(
                      size: 22,
                      weight: FontWeight.w800,
                      color: GebetaColors.plum,
                    ),
                  ),
                ),
              );
            }),
          ),
        ),
        const SizedBox(height: 14),
        ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 300),
          child: Column(
            children: [
              for (final row in const [
                ['1', '2', '3'],
                ['4', '5', '6'],
                ['7', '8', '9'],
              ]) ...[
                Row(
                  children: [
                    for (var i = 0; i < row.length; i++) ...[
                      Expanded(
                        child: _PadKey(
                          disabled: disabled,
                          onTap: () {
                            if (code.length < kAuthCodeLength) onChanged('$code${row[i]}');
                          },
                          child: Text(
                            row[i],
                            style: GebetaText.display(
                              size: 18,
                              weight: FontWeight.w700,
                              color: const Color(0xFF342739),
                            ),
                          ),
                        ),
                      ),
                      if (i < row.length - 1) const SizedBox(width: 8),
                    ],
                  ],
                ),
                const SizedBox(height: 8),
              ],
              Row(
                children: [
                  const Expanded(child: SizedBox()),
                  const SizedBox(width: 8),
                  Expanded(
                    child: _PadKey(
                      disabled: disabled,
                      onTap: () {
                        if (code.length < kAuthCodeLength) onChanged('${code}0');
                      },
                      child: Text(
                        '0',
                        style: GebetaText.display(
                          size: 18,
                          weight: FontWeight.w700,
                          color: const Color(0xFF342739),
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: _PadKey(
                      disabled: disabled,
                      quiet: true,
                      onTap: () {
                        if (code.isNotEmpty) onChanged(code.substring(0, code.length - 1));
                      },
                      child: const Icon(LucideIcons.delete, size: 22, color: GebetaColors.mutedInk),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _PadKey extends StatelessWidget {
  const _PadKey({
    required this.child,
    required this.onTap,
    this.disabled = false,
    this.quiet = false,
  });

  final Widget child;
  final VoidCallback onTap;
  final bool disabled;
  final bool quiet;

  @override
  Widget build(BuildContext context) {
    return Opacity(
      opacity: disabled ? 0.45 : 1,
      child: Material(
        color: quiet ? Colors.transparent : GebetaColors.keyBg,
        borderRadius: BorderRadius.circular(13),
        child: InkWell(
          borderRadius: BorderRadius.circular(13),
          onTap: disabled ? null : onTap,
          child: Container(
            height: 46,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(13),
              border: Border.all(color: GebetaColors.keyBorder),
            ),
            alignment: Alignment.center,
            child: child,
          ),
        ),
      ),
    );
  }
}

mixin ResendCountdownMixin<T extends StatefulWidget> on State<T> {
  int resendSeconds = 30;
  Timer? _resendTimer;

  void startResendCountdown() {
    _resendTimer?.cancel();
    setState(() => resendSeconds = 30);
    _resendTimer = Timer.periodic(const Duration(seconds: 1), (t) {
      if (!mounted) {
        t.cancel();
        return;
      }
      if (resendSeconds <= 1) {
        t.cancel();
        setState(() => resendSeconds = 0);
      } else {
        setState(() => resendSeconds--);
      }
    });
  }

  @override
  void dispose() {
    _resendTimer?.cancel();
    super.dispose();
  }
}

mixin OtpExpiryCountdownMixin<T extends StatefulWidget> on State<T> {
  static const int otpExpiryDurationSeconds = 15 * 60;
  int otpExpirySeconds = otpExpiryDurationSeconds;
  Timer? _otpExpiryTimer;

  bool get otpExpired => otpExpirySeconds <= 0;

  String get otpExpiryFormatted {
    final safe = otpExpirySeconds < 0 ? 0 : otpExpirySeconds;
    final mins = (safe ~/ 60).toString().padLeft(2, '0');
    final secs = (safe % 60).toString().padLeft(2, '0');
    return '$mins:$secs';
  }

  void startOtpExpiryCountdown([int initialSeconds = otpExpiryDurationSeconds]) {
    _otpExpiryTimer?.cancel();
    setState(() => otpExpirySeconds = initialSeconds);
    _otpExpiryTimer = Timer.periodic(const Duration(seconds: 1), (t) {
      if (!mounted) {
        t.cancel();
        return;
      }
      if (otpExpirySeconds <= 1) {
        t.cancel();
        setState(() => otpExpirySeconds = 0);
      } else {
        setState(() => otpExpirySeconds--);
      }
    });
  }

  @override
  void dispose() {
    _otpExpiryTimer?.cancel();
    super.dispose();
  }
}
