import 'package:material_ui/material_ui.dart';
import 'package:flutter_svg/flutter_svg.dart';

import '../theme/gebeta_theme.dart';
import '../theme/gebeta_tokens.dart';

const String _gPath =
    'M740 -30Q604 -30 481.0 18.5Q358 67 263.5 162.0Q169 257 114.5 397.0Q60 537 60 720Q60 959 151.5 1126.5Q243 1294 397.5 1382.0Q552 1470 740 1470Q1018 1470 1177.0 1341.0Q1336 1212 1390 976L1112 936Q1073 1062 984.5 1137.5Q896 1213 758 1214Q621 1216 530.0 1155.0Q439 1094 393.5 982.0Q348 870 348 720Q348 570 393.5 460.0Q439 350 530.0 289.0Q621 228 758 226Q851 224 926.5 258.0Q1002 292 1054.0 365.0Q1106 438 1128 552H900V762H1418Q1420 749 1421.0 716.0Q1422 683 1422 678Q1422 471 1338.0 311.0Q1254 151 1101.0 60.5Q948 -30 740 -30Z';
const String _hatPath =
    'M53 43 C46 43 41 38 42 31 C43 24 48 20 55 21 C57 13 63 9 70 10 C77 10 81 14 82 21 C89 19 96 24 96 31 C96 37 91 42 85 43 L83 49 H55 Z';

/// Exact Gebeta SVG mark from expo/components/gebeta/GebetaLogo.tsx.
class GebetaSymbol extends StatelessWidget {
  const GebetaSymbol({super.key, this.size = 40, this.onDark = false});

  final double size;
  final bool onDark;

  @override
  Widget build(BuildContext context) {
    final hatHex = onDark ? '#FFF9F0' : '#42104F';
    final svg = '''
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 110">
  <g stroke-linecap="round" stroke-linejoin="round">
    <path d="M8 52 H29 M4 64 H25 M12 76 H31" fill="none" stroke="#FF8A24" stroke-width="5"/>
    <path d="$_gPath" fill="#FF8A24" transform="translate(34 94) scale(0.038 -0.038)"/>
    <path d="$_hatPath" fill="#FFF9F0" stroke="$hatHex" stroke-width="3.6"/>
    <path d="M55 42 H84" fill="none" stroke="$hatHex" stroke-width="3.6"/>
  </g>
</svg>
''';
    return SvgPicture.string(
      svg,
      width: size,
      height: size,
      semanticsLabel: 'Gebeta G with a chef hat',
    );
  }
}

class GebetaLogo extends StatelessWidget {
  const GebetaLogo({
    super.key,
    this.size = 40,
    this.onDark = false,
    this.tagline = false,
  });

  final double size;
  final bool onDark;
  final bool tagline;

  @override
  Widget build(BuildContext context) {
    final fg = onDark ? GebetaColors.ivory : GebetaColors.plum;
    return Semantics(
      image: true,
      label: 'Gebeta',
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Row(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              GebetaSymbol(size: size, onDark: onDark),
              SizedBox(width: size * 0.08),
              Text(
                'Gebeta',
                style: GebetaText.display(
                  size: size * 0.5,
                  weight: FontWeight.w800,
                  color: fg,
                  height: 1.0,
                  letterSpacing: -0.8,
                ),
              ),
            ],
          ),
          if (tagline)
            Transform.translate(
              offset: const Offset(0, -2),
              child: Text(
                'Good Food. Closer to You.',
                style: GebetaText.body(
                  size: 9.5,
                  weight: FontWeight.w600,
                  color: fg,
                  letterSpacing: 0.3,
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class RidingSymbol extends StatefulWidget {
  const RidingSymbol({super.key, this.size = 128, this.onDark = false});

  final double size;
  final bool onDark;

  @override
  State<RidingSymbol> createState() => _RidingSymbolState();
}

class _RidingSymbolState extends State<RidingSymbol> with SingleTickerProviderStateMixin {
  late final AnimationController _controller;
  late final Animation<double> _slide;
  late final Animation<double> _tilt;
  late final Animation<double> _fade;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 900),
    );
    _slide = Tween<double>(begin: -180, end: 0).animate(
      CurvedAnimation(parent: _controller, curve: Curves.easeOutBack),
    );
    _tilt = Tween<double>(begin: -0.24, end: 0).animate(
      CurvedAnimation(parent: _controller, curve: Curves.easeOutBack),
    );
    _fade = Tween<double>(begin: 0, end: 1).animate(
      CurvedAnimation(parent: _controller, curve: const Interval(0, 0.45, curve: Curves.easeOut)),
    );
    Future<void>.delayed(const Duration(milliseconds: 80), () {
      if (mounted) _controller.forward();
    });
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        AnimatedBuilder(
          animation: _controller,
          builder: (_, child) => Opacity(
            opacity: _fade.value,
            child: Transform.translate(
              offset: Offset(_slide.value, 0),
              child: Transform.rotate(angle: _tilt.value, child: child),
            ),
          ),
          child: GebetaSymbol(size: widget.size, onDark: widget.onDark),
        ),
        const SizedBox(height: 2),
        Row(
          mainAxisSize: MainAxisSize.min,
          children: List.generate(
            6,
            (i) => Container(
              width: 10,
              height: 2,
              margin: EdgeInsets.only(right: i == 5 ? 0 : 6),
              decoration: BoxDecoration(
                color: GebetaColors.orange,
                borderRadius: BorderRadius.circular(2),
              ),
            ),
          ),
        ),
      ],
    );
  }
}
