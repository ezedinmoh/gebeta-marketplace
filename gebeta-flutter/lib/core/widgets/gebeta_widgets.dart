import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../theme/gebeta_theme.dart';
import '../theme/gebeta_tokens.dart';

/// Full-width plum primary action button matching Expo's PrimaryButton (54pt, 17pt corners).
class GebetaPrimaryButton extends StatefulWidget {
  const GebetaPrimaryButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.busy = false,
    this.arrow = true,
    this.disabled = false,
    this.icon,
    this.backgroundColor,
    this.foregroundColor,
  });

  final String label;
  final VoidCallback? onPressed;
  final bool busy;
  final bool arrow;
  final bool disabled;
  final Widget? icon;
  final Color? backgroundColor;
  final Color? foregroundColor;

  @override
  State<GebetaPrimaryButton> createState() => _GebetaPrimaryButtonState();
}

class _GebetaPrimaryButtonState extends State<GebetaPrimaryButton> {
  bool _pressed = false;

  @override
  Widget build(BuildContext context) {
    final inactive = widget.disabled || widget.busy || widget.onPressed == null;
    final bg = widget.backgroundColor ?? GebetaColors.plum;
    final fg = widget.foregroundColor ?? GebetaColors.white;

    return AnimatedScale(
      scale: _pressed ? 0.975 : 1.0,
      duration: const Duration(milliseconds: 110),
      child: Opacity(
        opacity: inactive ? 0.6 : 1.0,
        child: Container(
          width: double.infinity,
          constraints: const BoxConstraints(minHeight: 54),
          decoration: BoxDecoration(
            color: bg,
            borderRadius: BorderRadius.circular(GebetaRadius.button),
            boxShadow: [
              BoxShadow(
                color: GebetaColors.plum.withValues(alpha: 0.18),
                blurRadius: 24,
                offset: const Offset(0, 12),
              ),
            ],
          ),
          child: Material(
            color: Colors.transparent,
            borderRadius: BorderRadius.circular(GebetaRadius.button),
            child: InkWell(
              borderRadius: BorderRadius.circular(GebetaRadius.button),
              onHighlightChanged: (v) => setState(() => _pressed = v),
              onTap: inactive
                  ? null
                  : () {
                      HapticFeedback.selectionClick();
                      widget.onPressed!();
                    },
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    if (widget.busy) ...[
                      SizedBox(
                        width: 18,
                        height: 18,
                        child: CircularProgressIndicator(strokeWidth: 2.2, color: fg),
                      ),
                      const SizedBox(width: 10),
                    ] else if (widget.icon != null) ...[
                      widget.icon!,
                      const SizedBox(width: 10),
                    ],
                    Flexible(
                      child: Text(
                        widget.busy ? 'Please wait…' : widget.label,
                        textAlign: TextAlign.center,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: GebetaText.body(
                          size: 15,
                          weight: FontWeight.w700,
                          color: fg,
                        ),
                      ),
                    ),
                    if (!widget.busy && widget.arrow) ...[
                      const SizedBox(width: 10),
                      Icon(LucideIcons.arrowRight, size: 19, color: fg),
                    ],
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Outlined button matching Expo's OutlineButton.
class GebetaOutlineButton extends StatelessWidget {
  const GebetaOutlineButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.icon,
    this.disabled = false,
    this.isError = false,
    this.minHeight = 52,
  });

  final String label;
  final VoidCallback? onPressed;
  final Widget? icon;
  final bool disabled;
  final bool isError;
  final double minHeight;

  @override
  Widget build(BuildContext context) {
    final fg = isError ? GebetaColors.error : GebetaColors.plum;
    final inactive = disabled || onPressed == null;
    return Opacity(
      opacity: inactive ? 0.6 : 1,
      child: SizedBox(
        width: double.infinity,
        child: Material(
          color: GebetaColors.paper,
          borderRadius: BorderRadius.circular(GebetaRadius.button),
          child: InkWell(
            borderRadius: BorderRadius.circular(GebetaRadius.button),
            onTap: inactive ? null : onPressed,
            child: Container(
              constraints: BoxConstraints(minHeight: minHeight),
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(GebetaRadius.button),
                border: Border.all(color: fg),
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  if (icon != null) ...[icon!, const SizedBox(width: 8)],
                  Flexible(
                    child: Text(
                      label,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: GebetaText.body(size: 14, weight: FontWeight.w700, color: fg),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Round 42pt back button inside a 44pt touch target.
class GebetaBackButton extends StatelessWidget {
  const GebetaBackButton({super.key, required this.onPressed, this.label = 'Back'});

  final VoidCallback onPressed;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: label,
      child: InkWell(
        customBorder: const CircleBorder(),
        onTap: onPressed,
        child: SizedBox(
          width: 44,
          height: 44,
          child: Center(
            child: Container(
              width: 42,
              height: 42,
              decoration: BoxDecoration(
                color: GebetaColors.white,
                shape: BoxShape.circle,
                border: Border.all(color: GebetaColors.line),
              ),
              child: const Icon(LucideIcons.arrowLeft, size: 21, color: GebetaColors.plum),
            ),
          ),
        ),
      ),
    );
  }
}

class GebetaIconCircleButton extends StatelessWidget {
  const GebetaIconCircleButton({
    super.key,
    required this.icon,
    required this.onPressed,
    required this.label,
    this.loading = false,
  });

  final IconData icon;
  final VoidCallback onPressed;
  final String label;
  final bool loading;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      enabled: !loading,
      label: label,
      child: InkWell(
        customBorder: const CircleBorder(),
        onTap: loading ? null : onPressed,
        child: SizedBox(
          width: 44,
          height: 44,
          child: Center(
            child: Container(
              width: 42,
              height: 42,
              decoration: BoxDecoration(
                color: GebetaColors.white,
                shape: BoxShape.circle,
                border: Border.all(color: GebetaColors.line),
              ),
              child: loading
                  ? const Center(
                      child: SizedBox(
                        width: 18,
                        height: 18,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          color: GebetaColors.plum,
                        ),
                      ),
                    )
                  : Icon(icon, size: 20, color: GebetaColors.plum),
            ),
          ),
        ),
      ),
    );
  }
}

class GebetaDemoNotice extends StatelessWidget {
  const GebetaDemoNotice({super.key, required this.text});

  final String text;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: GebetaColors.orangeSoft,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: GebetaColors.orange),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Padding(
            padding: EdgeInsets.only(top: 1),
            child: Icon(LucideIcons.flaskConical, size: 16, color: GebetaColors.plum),
          ),
          const SizedBox(width: 9),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'DEMO',
                  style: GebetaText.body(
                    size: 9,
                    weight: FontWeight.w800,
                    color: GebetaColors.plum,
                    letterSpacing: 1.3,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  text,
                  style: GebetaText.body(
                    size: 12,
                    weight: FontWeight.w500,
                    color: GebetaColors.ink,
                    height: 1.4,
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

class GebetaEyebrow extends StatelessWidget {
  const GebetaEyebrow(this.text, {super.key, this.green = false});

  final String text;
  final bool green;

  @override
  Widget build(BuildContext context) {
    return Text(
      text,
      style: GebetaText.body(
        size: 9,
        weight: FontWeight.w800,
        color: green ? GebetaColors.greenDark : GebetaColors.plum,
        letterSpacing: 1.5,
      ),
    );
  }
}

class GebetaPageTitle extends StatelessWidget {
  const GebetaPageTitle(this.text, {super.key, this.size = 32});

  final String text;
  final double size;

  @override
  Widget build(BuildContext context) {
    return Text.rich(
      TextSpan(
        children: [
          TextSpan(
            text: text,
            style: GebetaText.body(
              size: size,
              weight: FontWeight.w500,
              color: GebetaColors.plum,
              height: 1.15,
              letterSpacing: -size * 0.045,
            ),
          ),
          TextSpan(
            text: '.',
            style: GebetaText.body(
              size: size,
              weight: FontWeight.w500,
              color: GebetaColors.orange,
            ),
          ),
        ],
      ),
    );
  }
}

class GebetaChip extends StatelessWidget {
  const GebetaChip({
    super.key,
    required this.label,
    required this.active,
    required this.onTap,
    this.icon,
  });

  final String label;
  final bool active;
  final VoidCallback onTap;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 5),
        child: Container(
          constraints: const BoxConstraints(minHeight: 34),
          padding: const EdgeInsets.symmetric(horizontal: 15, vertical: 6),
          decoration: BoxDecoration(
            color: active ? GebetaColors.plum : GebetaColors.paper,
            borderRadius: BorderRadius.circular(999),
            border: Border.all(color: active ? GebetaColors.plum : GebetaColors.line),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (icon != null) ...[
                Icon(icon, size: 14, color: active ? GebetaColors.ivory : GebetaColors.plum),
                const SizedBox(width: 6),
              ],
              Text(
                label,
                style: GebetaText.body(
                  size: 11,
                  weight: FontWeight.w700,
                  color: active ? GebetaColors.ivory : GebetaColors.ink,
                ),
              ),
              if (active && icon != null) ...[
                const SizedBox(width: 5),
                const Icon(LucideIcons.check, size: 13, color: GebetaColors.ivory),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class GebetaCheckbox extends StatelessWidget {
  const GebetaCheckbox({
    super.key,
    required this.checked,
    required this.onChanged,
    required this.child,
  });

  final bool checked;
  final ValueChanged<bool> onChanged;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      borderRadius: BorderRadius.circular(8),
      onTap: () => onChanged(!checked),
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: 44),
        child: Row(
          children: [
            Container(
              width: 18,
              height: 18,
              decoration: BoxDecoration(
                color: checked ? GebetaColors.plum : GebetaColors.white,
                borderRadius: BorderRadius.circular(4),
                border: Border.all(
                  color: checked ? GebetaColors.plum : const Color(0xFF8A7F8E),
                  width: 1.5,
                ),
              ),
              child: checked
                  ? const Icon(LucideIcons.check, size: 13, color: GebetaColors.white)
                  : null,
            ),
            const SizedBox(width: 9),
            Expanded(child: child),
          ],
        ),
      ),
    );
  }
}

class GebetaErrorNote extends StatelessWidget {
  const GebetaErrorNote(this.text, {super.key});
  final String text;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: GebetaColors.plumSoft,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Text(
        text,
        style: GebetaText.body(
          size: 12.5,
          weight: FontWeight.w500,
          color: GebetaColors.error,
          height: 1.4,
        ),
      ),
    );
  }
}

class GebetaSuccessNote extends StatelessWidget {
  const GebetaSuccessNote(this.text, {super.key});
  final String text;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: GebetaColors.greenSoft,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Text(
        text,
        style: GebetaText.body(
          size: 12.5,
          weight: FontWeight.w700,
          color: GebetaColors.greenDark,
          height: 1.4,
        ),
      ),
    );
  }
}

class GebetaJourneyCard extends StatelessWidget {
  const GebetaJourneyCard({super.key, required this.children, this.padding = 16});

  final List<Widget> children;
  final double padding;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: EdgeInsets.all(padding),
      decoration: BoxDecoration(
        color: GebetaColors.paper,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: GebetaColors.line),
        boxShadow: [
          BoxShadow(
            color: GebetaColors.plum.withValues(alpha: 0.025),
            blurRadius: 18,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: _withGap(children, 12),
      ),
    );
  }

  List<Widget> _withGap(List<Widget> items, double gap) {
    if (items.isEmpty) return items;
    final result = <Widget>[];
    for (var i = 0; i < items.length; i++) {
      result.add(items[i]);
      if (i < items.length - 1) result.add(SizedBox(height: gap));
    }
    return result;
  }
}

class GebetaCardHeading extends StatelessWidget {
  const GebetaCardHeading({
    super.key,
    required this.title,
    this.icon,
    this.action,
    this.onAction,
  });

  final String title;
  final IconData? icon;
  final String? action;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        if (icon != null) ...[
          Icon(icon, size: 19, color: GebetaColors.plum),
          const SizedBox(width: 9),
        ],
        Expanded(
          child: Text(
            title,
            style: GebetaText.body(
              size: 15.5,
              weight: FontWeight.w700,
              color: GebetaColors.plum,
              letterSpacing: -0.2,
            ),
          ),
        ),
        if (action != null && onAction != null)
          InkWell(
            onTap: onAction,
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 44, minWidth: 44),
              child: Align(
                alignment: Alignment.centerRight,
                child: Text(
                  action!,
                  style: GebetaText.body(
                    size: 12.5,
                    weight: FontWeight.w700,
                    color: GebetaColors.plum,
                  ),
                ),
              ),
            ),
          ),
      ],
    );
  }
}

class GebetaSummaryLine extends StatelessWidget {
  const GebetaSummaryLine({
    super.key,
    required this.label,
    required this.value,
    this.isGreen = false,
    this.strong = false,
  });

  final String label;
  final String value;
  final bool isGreen;
  final bool strong;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Expanded(
          child: Text(
            label,
            style: GebetaText.body(
              size: strong ? 15 : 13,
              weight: strong ? FontWeight.w700 : FontWeight.w400,
              color: strong ? GebetaColors.ink : GebetaColors.mutedInk,
            ),
          ),
        ),
        const SizedBox(width: 10),
        Text(
          value,
          style: GebetaText.body(
            size: strong ? 17 : 13,
            weight: FontWeight.w700,
            color: strong
                ? GebetaColors.plum
                : isGreen
                    ? GebetaColors.greenDark
                    : GebetaColors.ink,
          ),
        ),
      ],
    );
  }
}

class GebetaEmptyCard extends StatelessWidget {
  const GebetaEmptyCard({
    super.key,
    required this.title,
    required this.body,
    this.icon,
    this.action,
  });

  final String title;
  final String body;
  final IconData? icon;
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(24),
      decoration: BoxDecoration(
        color: GebetaColors.paper,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: GebetaColors.line),
      ),
      child: Column(
        children: [
          if (icon != null) ...[
            Container(
              width: 64,
              height: 64,
              decoration: const BoxDecoration(
                color: GebetaColors.plumSoft,
                shape: BoxShape.circle,
              ),
              child: Icon(icon, size: 32, color: GebetaColors.plum),
            ),
            const SizedBox(height: 12),
          ],
          Text(
            title,
            textAlign: TextAlign.center,
            style: GebetaText.body(size: 19, weight: FontWeight.w700, color: GebetaColors.ink),
          ),
          const SizedBox(height: 8),
          Text(
            body,
            textAlign: TextAlign.center,
            style: GebetaText.body(size: 13, color: GebetaColors.mutedInk, height: 1.45),
          ),
          if (action != null) ...[
            const SizedBox(height: 14),
            action!,
          ],
        ],
      ),
    );
  }
}

/// Shows a rounded modal sheet matching Expo's MarketSheet.
Future<T?> showGebetaSheet<T>({
  required BuildContext context,
  required String title,
  IconData? icon,
  required Widget Function(BuildContext sheetContext) builder,
}) {
  return showDialog<T>(
    context: context,
    barrierColor: const Color(0x7A2B0A34),
    builder: (dialogCtx) {
      final bottomInset = MediaQuery.viewInsetsOf(dialogCtx).bottom;
      return AnimatedPadding(
        duration: const Duration(milliseconds: 150),
        padding: EdgeInsets.fromLTRB(14, 24, 14, 14 + bottomInset),
        child: Center(
          child: ConstrainedBox(
            constraints: BoxConstraints(
              maxWidth: 500,
              maxHeight: MediaQuery.sizeOf(dialogCtx).height * 0.88,
            ),
            child: Material(
              color: GebetaColors.paper,
              borderRadius: BorderRadius.circular(24),
              clipBehavior: Clip.antiAlias,
              child: SingleChildScrollView(
                padding: const EdgeInsets.all(22),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              if (icon != null) ...[
                                Container(
                                  width: 52,
                                  height: 52,
                                  decoration: BoxDecoration(
                                    color: GebetaColors.plumSoft,
                                    borderRadius: BorderRadius.circular(16),
                                  ),
                                  child: Icon(icon, size: 26, color: GebetaColors.plum),
                                ),
                                const SizedBox(height: 12),
                              ],
                              Text(
                                title,
                                style: GebetaText.body(
                                  size: 23,
                                  weight: FontWeight.w500,
                                  color: GebetaColors.plum,
                                  height: 1.2,
                                  letterSpacing: -0.9,
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 12),
                        GebetaIconCircleButton(
                          icon: LucideIcons.x,
                          label: 'Close $title',
                          onPressed: () => Navigator.of(dialogCtx).pop(),
                        ),
                      ],
                    ),
                    const SizedBox(height: 14),
                    builder(dialogCtx),
                  ],
                ),
              ),
            ),
          ),
        ),
      );
    },
  );
}
