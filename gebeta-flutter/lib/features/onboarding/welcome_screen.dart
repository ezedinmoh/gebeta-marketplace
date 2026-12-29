import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../../core/state/gebeta_state.dart';
import '../../core/theme/gebeta_theme.dart';
import '../../core/theme/gebeta_tokens.dart';
import '../../core/widgets/gebeta_image.dart';
import '../../core/widgets/gebeta_logo.dart';
import '../../core/widgets/gebeta_widgets.dart';

const _steps = [
  (
    title: 'Discover Delicious Food\nNear You',
    description: 'Explore a wide variety of foods and drinks from local businesses.',
    image: '/assets/welcome-discover.webp',
    alt: 'A local restaurant with a burger, fresh salad and orange juice',
  ),
  (
    title: 'Support Local\nBusinesses',
    description: 'Order from trusted food owners and help them grow.',
    image: '/assets/local-business-handoff.webp',
    alt: 'A customer receiving a takeaway order from an independent food owner',
  ),
  (
    title: 'Fast & Reliable\nDelivery',
    description: 'Our Gebeta Partners bring your order safely.',
    image: '/assets/delivery-partner.webp',
    alt: 'A Gebeta delivery partner riding a purple scooter',
  ),
];

const _captions = ['Warming up the kitchen...', 'Gathering local favorites...', 'Ready'];
const _skyline = [26, 11, 33, 0, 20, 38, 17, 31, 7, 26, 13, 37, 19, 32];

class WelcomeScreen extends StatefulWidget {
  const WelcomeScreen({super.key});

  @override
  State<WelcomeScreen> createState() => _WelcomeScreenState();
}

class _WelcomeScreenState extends State<WelcomeScreen> {
  bool _showTour = false;
  bool _precached = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (!_precached) {
      _precached = true;
      for (final step in _steps) {
        precacheImage(
          AssetImage('assets/gebeta/${step.image.substring('/assets/'.length)}'),
          context,
        );
      }
    }
  }

  void _finish() {
    context.read<GebetaPreferencesState>().update(onboardingComplete: true);
    context.go('/login');
  }

  @override
  Widget build(BuildContext context) {
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: _showTour ? SystemUiOverlayStyle.dark : SystemUiOverlayStyle.light,
      child: _showTour
          ? _OnboardingTour(onFinish: _finish)
          : _SplashView(
              onExplore: () => setState(() => _showTour = true),
              onSkip: _finish,
            ),
    );
  }
}

class _SplashView extends StatefulWidget {
  const _SplashView({required this.onExplore, required this.onSkip});

  final VoidCallback onExplore;
  final VoidCallback onSkip;

  @override
  State<_SplashView> createState() => _SplashViewState();
}

class _SplashViewState extends State<_SplashView> with SingleTickerProviderStateMixin {
  late final AnimationController _ctrl;
  int _caption = 0;
  final List<Timer> _timers = [];

  @override
  void initState() {
    super.initState();
    _ctrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 2900),
    )..forward();
    _timers.add(Timer(const Duration(milliseconds: 1100), () {
      if (mounted) setState(() => _caption = 1);
    }));
    _timers.add(Timer(const Duration(milliseconds: 2400), () {
      if (mounted) setState(() => _caption = 2);
    }));
    _timers.add(Timer(const Duration(milliseconds: 3000), () {
      if (mounted) widget.onExplore();
    }));
  }

  @override
  void dispose() {
    for (final t in _timers) {
      t.cancel();
    }
    _ctrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final size = MediaQuery.sizeOf(context);
    final pad = MediaQuery.paddingOf(context);
    final short = size.height < 700;

    return GestureDetector(
      onTap: widget.onExplore,
      child: Scaffold(
        body: Container(
          width: double.infinity,
          height: double.infinity,
          decoration: const BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topCenter,
              end: Alignment.bottomCenter,
              colors: [GebetaColors.plum, Color(0xFF2E0B38)],
            ),
          ),
          child: Stack(
            children: [
              // Subtle skyline silhouette matching Expo splash.
              Positioned(
                top: 0,
                left: 0,
                right: 0,
                height: size.height * 0.4,
                child: IgnorePointer(
                  child: Opacity(
                    opacity: 0.14,
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 16),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: _skyline.map((cut) {
                          return Expanded(
                            child: Container(
                              margin: const EdgeInsets.symmetric(horizontal: 4),
                              height: size.height * 0.4 * ((72 - cut) / 100),
                              color: const Color(0xFFAA74B7),
                            ),
                          );
                        }).toList(),
                      ),
                    ),
                  ),
                ),
              ),
              Column(
                children: [
                  SizedBox(height: pad.top + (short ? 40 : (size.height * 0.11).clamp(48.0, 120.0))),
                  RidingSymbol(size: short ? 95 : 128, onDark: true),
                  AnimatedBuilder(
                    animation: _ctrl,
                    builder: (_, child) {
                      final t = ((_ctrl.value - 0.34) / 0.25).clamp(0.0, 1.0);
                      return Opacity(
                        opacity: t,
                        child: Transform.translate(
                          offset: Offset(0, (1 - t) * 12),
                          child: child,
                        ),
                      );
                    },
                    child: Column(
                      children: [
                        Text(
                          'Gebeta',
                          style: GebetaText.display(
                            size: short ? 54 : 64,
                            weight: FontWeight.w800,
                            color: GebetaColors.ivory,
                            height: 1.15,
                            letterSpacing: -3,
                          ),
                        ),
                        const SizedBox(height: 6),
                        Text(
                          'Good Food. Closer to You.',
                          style: GebetaText.body(
                            size: 12,
                            color: GebetaColors.ivory.withValues(alpha: 0.8),
                            letterSpacing: 1.8,
                          ),
                        ),
                      ],
                    ),
                  ),
                  Expanded(
                    child: Center(
                      child: AnimatedBuilder(
                        animation: _ctrl,
                        builder: (_, child) {
                          final t = ((_ctrl.value - 0.1) / 0.3).clamp(0.0, 1.0);
                          final eased = Curves.easeOutBack.transform(t);
                          return Opacity(
                            opacity: t,
                            child: Transform.translate(
                              offset: Offset(0, (1 - eased) * 45),
                              child: Transform.scale(scale: 0.92 + eased * 0.08, child: child),
                            ),
                          );
                        },
                        child: GebetaImage(
                          src: '/assets/splash-food.webp',
                          width: short ? 190 : 240,
                          height: short ? 190 : 240,
                          semanticLabel: 'An ivory serving cloche with an orange rim',
                        ),
                      ),
                    ),
                  ),
                  Padding(
                    padding: EdgeInsets.only(bottom: (pad.bottom + 8).clamp(24.0, 56.0)),
                    child: Column(
                      children: [
                        AnimatedBuilder(
                          animation: _ctrl,
                          builder: (_, _) {
                            final pct = Curves.easeInOut.transform(_ctrl.value).clamp(0.04, 1.0);
                            return Container(
                              width: 160,
                              height: 5,
                              decoration: BoxDecoration(
                                color: GebetaColors.ivory.withValues(alpha: 0.13),
                                borderRadius: BorderRadius.circular(99),
                              ),
                              alignment: Alignment.centerLeft,
                              child: FractionallySizedBox(
                                widthFactor: pct,
                                child: Stack(
                                  clipBehavior: Clip.none,
                                  children: [
                                    Container(
                                      height: 5,
                                      decoration: BoxDecoration(
                                        color: GebetaColors.orange,
                                        borderRadius: BorderRadius.circular(99),
                                      ),
                                    ),
                                    Positioned(
                                      right: -3,
                                      top: -2,
                                      child: Container(
                                        width: 9,
                                        height: 9,
                                        decoration: const BoxDecoration(
                                          color: GebetaColors.ivory,
                                          shape: BoxShape.circle,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            );
                          },
                        ),
                        const SizedBox(height: 16),
                        Text(
                          _captions[_caption],
                          style: GebetaText.body(
                            size: 11,
                            color: GebetaColors.ivory,
                            letterSpacing: 0.4,
                          ),
                        ),
                        TextButton(
                          onPressed: widget.onExplore,
                          child: Text(
                            'Tap to explore',
                            style: GebetaText.body(
                              size: 11,
                              color: GebetaColors.ivory.withValues(alpha: 0.78),
                            ),
                          ),
                        ),
                        Transform.translate(
                          offset: const Offset(0, -8),
                          child: TextButton(
                            onPressed: widget.onSkip,
                            child: Text(
                              'Skip intro',
                              style: GebetaText.body(
                                size: 11,
                                color: GebetaColors.ivory.withValues(alpha: 0.78),
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _OnboardingTour extends StatefulWidget {
  const _OnboardingTour({required this.onFinish});

  final VoidCallback onFinish;

  @override
  State<_OnboardingTour> createState() => _OnboardingTourState();
}

class _OnboardingTourState extends State<_OnboardingTour> {
  final PageController _pageCtrl = PageController();
  int _phase = 0;

  void _goTo(int next) {
    if (next < 0 || next >= _steps.length) return;
    _pageCtrl.animateToPage(
      next,
      duration: const Duration(milliseconds: 360),
      curve: Curves.easeOutCubic,
    );
  }

  @override
  void dispose() {
    _pageCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final size = MediaQuery.sizeOf(context);
    final pad = MediaQuery.paddingOf(context);
    final short = size.height < 720;
    final narrow = size.width < 360;
    final step = _steps[_phase];
    final isLast = _phase == _steps.length - 1;

    return Scaffold(
      backgroundColor: GebetaColors.ivory,
      body: Column(
        children: [
          Padding(
            padding: EdgeInsets.fromLTRB(
              22,
              (pad.top + 6).clamp(short ? 10.0 : 16.0, 56.0),
              22,
              0,
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                if (_phase > 0)
                  GebetaBackButton(
                    label: 'Previous onboarding screen',
                    onPressed: () => _goTo(_phase - 1),
                  )
                else
                  const SizedBox(width: 44, height: 44),
                TextButton(
                  onPressed: widget.onFinish,
                  child: Text(
                    'Skip',
                    style: GebetaText.body(
                      size: 15,
                      weight: FontWeight.w700,
                      color: GebetaColors.plum,
                    ),
                  ),
                ),
              ],
            ),
          ),
          Expanded(
            child: Stack(
              children: [
                Positioned(
                  top: size.height * 0.08,
                  right: -42,
                  child: Container(
                    width: 150,
                    height: 150,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: GebetaColors.orange.withValues(alpha: 0.10),
                    ),
                  ),
                ),
                Positioned(
                  bottom: 18,
                  left: -62,
                  child: Container(
                    width: 160,
                    height: 160,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      border: Border.all(
                        color: GebetaColors.plum.withValues(alpha: 0.05),
                        width: 28,
                      ),
                    ),
                  ),
                ),
                PageView.builder(
                  controller: _pageCtrl,
                  itemCount: _steps.length,
                  onPageChanged: (i) => setState(() => _phase = i),
                  itemBuilder: (_, index) {
                    final s = _steps[index];
                    return Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 16),
                      child: Center(
                        child: SizedBox(
                          width: size.width - 32 > 430 ? 430 : size.width - 32,
                          height: short ? 290 : 380,
                          child: GebetaImage(src: s.image, semanticLabel: s.alt),
                        ),
                      ),
                    );
                  },
                ),
              ],
            ),
          ),
          Padding(
            padding: EdgeInsets.fromLTRB(
              narrow ? 20 : 28,
              8,
              narrow ? 20 : 28,
              (pad.bottom + 18).clamp(short ? 20.0 : 28.0, 54.0),
            ),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 440),
              child: Column(
                children: [
                  SizedBox(
                    height: short ? 117 : 132,
                    child: AnimatedSwitcher(
                      duration: const Duration(milliseconds: 240),
                      child: Column(
                        key: ValueKey(_phase),
                        children: [
                          Text(
                            step.title,
                            textAlign: TextAlign.center,
                            style: GebetaText.display(
                              size: narrow ? 26 : short ? 27 : 30,
                              weight: FontWeight.w800,
                              color: GebetaColors.ink,
                              height: 1.15,
                              letterSpacing: -1.3,
                            ),
                          ),
                          SizedBox(height: short ? 10 : 14),
                          ConstrainedBox(
                            constraints: const BoxConstraints(maxWidth: 325),
                            child: Text(
                              step.description,
                              textAlign: TextAlign.center,
                              style: GebetaText.body(
                                size: short ? 12.5 : 14,
                                weight: FontWeight.w500,
                                color: GebetaColors.mutedInk,
                                height: 1.55,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 6),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: List.generate(_steps.length, (i) {
                      final active = i == _phase;
                      return AnimatedContainer(
                        duration: const Duration(milliseconds: 220),
                        width: active ? 26 : 7,
                        height: 7,
                        margin: const EdgeInsets.symmetric(horizontal: 3.5),
                        decoration: BoxDecoration(
                          color: active ? GebetaColors.orange : GebetaColors.dotInactive,
                          borderRadius: BorderRadius.circular(99),
                        ),
                      );
                    }),
                  ),
                  const SizedBox(height: 16),
                  GebetaPrimaryButton(
                    label: isLast ? 'Get Started' : 'Continue',
                    onPressed: () => isLast ? widget.onFinish() : _goTo(_phase + 1),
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
