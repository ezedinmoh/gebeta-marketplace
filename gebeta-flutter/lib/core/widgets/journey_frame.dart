import 'package:material_ui/material_ui.dart';

import '../theme/gebeta_theme.dart';
import '../theme/gebeta_tokens.dart';
import 'gebeta_tab_bar.dart';
import 'gebeta_widgets.dart';

const double kJourneyMaxWidth = 520;

/// Header used on Checkout, Orders, Live Tracking, Track, Profile & sub-pages.
class JourneyHeader extends StatelessWidget {
  const JourneyHeader({
    super.key,
    required this.title,
    this.eyebrow,
    required this.onBack,
    this.backLabel = 'Back',
    this.action,
  });

  final String title;
  final String? eyebrow;
  final VoidCallback onBack;
  final String backLabel;
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    final top = MediaQuery.paddingOf(context).top;
    return Container(
      color: GebetaColors.ivory,
      padding: EdgeInsets.fromLTRB(
        GebetaSpace.journeyMargin - 2,
        (top + 6).clamp(14.0, 60.0),
        GebetaSpace.journeyMargin - 2,
        8,
      ),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: kJourneyMaxWidth),
          child: Row(
            children: [
              GebetaBackButton(onPressed: onBack, label: backLabel),
              const SizedBox(width: 8),
              Expanded(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    if (eyebrow != null) ...[
                      Text(
                        eyebrow!,
                        style: GebetaText.body(
                          size: 9,
                          weight: FontWeight.w800,
                          color: GebetaColors.greenDark,
                          letterSpacing: 1.4,
                        ),
                      ),
                      const SizedBox(height: 2),
                    ],
                    Text(
                      title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      textAlign: TextAlign.center,
                      style: GebetaText.display(
                        size: 18,
                        weight: FontWeight.w800,
                        color: GebetaColors.plum,
                        letterSpacing: -0.6,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              SizedBox(
                width: 44,
                height: 44,
                child: Center(child: action ?? const SizedBox.shrink()),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Scrolling journey frame with sticky header, optional sticky footer, and floating tab bar.
class JourneyFrame extends StatelessWidget {
  const JourneyFrame({
    super.key,
    required this.title,
    this.eyebrow,
    required this.onBack,
    this.backLabel = 'Back',
    this.action,
    required this.children,
    this.footer,
    this.activeTab,
    this.scrollController,
  });

  final String title;
  final String? eyebrow;
  final VoidCallback onBack;
  final String backLabel;
  final Widget? action;
  final List<Widget> children;
  final Widget? footer;
  final String? activeTab;
  final ScrollController? scrollController;

  @override
  Widget build(BuildContext context) {
    final keyboardOpen = MediaQuery.viewInsetsOf(context).bottom > 0;
    final bottomSpace = gebetaTabBarSpace(context);
    final footerBottom = bottomSpace - 18;
    final showFooter = footer != null && !keyboardOpen;

    return Scaffold(
      backgroundColor: GebetaColors.ivory,
      body: Stack(
        children: [
          Column(
            children: [
              JourneyHeader(
                title: title,
                eyebrow: eyebrow,
                onBack: onBack,
                backLabel: backLabel,
                action: action,
              ),
              Expanded(
                child: SingleChildScrollView(
                  controller: scrollController,
                  keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
                  padding: EdgeInsets.fromLTRB(
                    GebetaSpace.journeyMargin,
                    8,
                    GebetaSpace.journeyMargin,
                    (keyboardOpen ? 24 : bottomSpace) + (showFooter ? 96 : 0),
                  ),
                  child: Center(
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: kJourneyMaxWidth),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          for (var i = 0; i < children.length; i++) ...[
                            children[i],
                            if (i < children.length - 1) const SizedBox(height: 14),
                          ],
                        ],
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ),
          if (showFooter) ...[
            Positioned(
              left: 0,
              right: 0,
              bottom: 0,
              height: footerBottom,
              child: const IgnorePointer(child: ColoredBox(color: GebetaColors.ivory)),
            ),
            Positioned(
              left: 0,
              right: 0,
              bottom: footerBottom,
              child: Container(
                padding: const EdgeInsets.fromLTRB(
                  GebetaSpace.journeyMargin,
                  12,
                  GebetaSpace.journeyMargin,
                  10,
                ),
                decoration: BoxDecoration(
                  color: GebetaColors.ivory,
                  borderRadius: const BorderRadius.vertical(top: Radius.circular(20)),
                  boxShadow: [
                    BoxShadow(
                      color: GebetaColors.ink.withValues(alpha: 0.06),
                      blurRadius: 18,
                      offset: const Offset(0, -6),
                    ),
                  ],
                ),
                child: Center(
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: kJourneyMaxWidth),
                    child: footer!,
                  ),
                ),
              ),
            ),
          ],
          if (activeTab != null) GebetaFloatingTabBar(activeTab: activeTab!),
        ],
      ),
    );
  }
}

/// 58pt journey text field matching expo/components/journey/Frame.tsx.
class JourneyField extends StatefulWidget {
  const JourneyField({
    super.key,
    required this.label,
    required this.controller,
    this.icon,
    this.placeholder,
    this.error,
    this.obscureText = false,
    this.keyboardType,
    this.textInputAction,
    this.onSubmitted,
    this.onChanged,
    this.maxLines = 1,
    this.maxLength,
    this.trailing,
    this.enabled = true,
    this.textCapitalization = TextCapitalization.none,
  });

  final String label;
  final TextEditingController controller;
  final IconData? icon;
  final String? placeholder;
  final String? error;
  final bool obscureText;
  final TextInputType? keyboardType;
  final TextInputAction? textInputAction;
  final ValueChanged<String>? onSubmitted;
  final ValueChanged<String>? onChanged;
  final int maxLines;
  final int? maxLength;
  final Widget? trailing;
  final bool enabled;
  final TextCapitalization textCapitalization;

  @override
  State<JourneyField> createState() => _JourneyFieldState();
}

class _JourneyFieldState extends State<JourneyField> {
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
    final borderColor = widget.error != null && widget.error!.isNotEmpty
        ? GebetaColors.error
        : _focused
            ? GebetaColors.plum
            : GebetaColors.fieldBorder;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Opacity(
          opacity: widget.enabled ? 1 : 0.65,
          child: Container(
            constraints: const BoxConstraints(minHeight: 58),
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
            decoration: BoxDecoration(
              color: GebetaColors.field,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: borderColor),
            ),
            child: Row(
              crossAxisAlignment: widget.maxLines > 1
                  ? CrossAxisAlignment.start
                  : CrossAxisAlignment.center,
              children: [
                if (widget.icon != null) ...[
                  Padding(
                    padding: EdgeInsets.only(top: widget.maxLines > 1 ? 6 : 0),
                    child: Icon(widget.icon, size: 19, color: GebetaColors.plum),
                  ),
                  const SizedBox(width: 12),
                ],
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        widget.label,
                        style: GebetaText.body(
                          size: 11,
                          weight: FontWeight.w700,
                          color: GebetaColors.mutedInk,
                        ),
                      ),
                      TextField(
                        focusNode: _focus,
                        controller: widget.controller,
                        enabled: widget.enabled,
                        obscureText: widget.obscureText,
                        keyboardType: widget.keyboardType,
                        textInputAction: widget.textInputAction,
                        textCapitalization: widget.textCapitalization,
                        maxLines: widget.maxLines,
                        maxLength: widget.maxLength,
                        onSubmitted: widget.onSubmitted,
                        onChanged: widget.onChanged,
                        style: GebetaText.body(
                          size: 14,
                          weight: FontWeight.w500,
                          color: GebetaColors.ink,
                        ),
                        decoration: InputDecoration(
                          isDense: true,
                          counterText: '',
                          hintText: widget.placeholder,
                          hintStyle: GebetaText.body(size: 14, color: GebetaColors.placeholder),
                          border: InputBorder.none,
                          contentPadding: const EdgeInsets.symmetric(vertical: 3),
                        ),
                      ),
                    ],
                  ),
                ),
                if (widget.trailing != null) widget.trailing!,
              ],
            ),
          ),
        ),
        if (widget.error != null && widget.error!.isNotEmpty) ...[
          const SizedBox(height: 4),
          Text(
            widget.error!,
            style: GebetaText.body(
              size: 11.5,
              weight: FontWeight.w500,
              color: GebetaColors.error,
            ),
          ),
        ],
      ],
    );
  }
}
