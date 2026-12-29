import 'package:material_ui/material_ui.dart';
import 'package:google_fonts/google_fonts.dart';

import 'gebeta_tokens.dart';

/// Typography helpers matching DM Sans (body) and Manrope (display) from Expo.
class GebetaText {
  static TextStyle body({
    double size = 14,
    FontWeight weight = FontWeight.w400,
    Color color = GebetaColors.ink,
    double? height,
    double? letterSpacing,
    TextDecoration? decoration,
    List<FontFeature>? fontFeatures,
  }) {
    return GoogleFonts.dmSans(
      fontSize: size,
      fontWeight: weight,
      color: color,
      height: height,
      letterSpacing: letterSpacing,
      decoration: decoration,
      fontFeatures: fontFeatures,
    );
  }

  static TextStyle display({
    double size = 28,
    FontWeight weight = FontWeight.w800,
    Color color = GebetaColors.ink,
    double? height,
    double? letterSpacing,
  }) {
    return GoogleFonts.manrope(
      fontSize: size,
      fontWeight: weight,
      color: color,
      height: height,
      letterSpacing: letterSpacing,
    );
  }
}

ThemeData buildGebetaTheme() {
  final baseText = GoogleFonts.dmSansTextTheme();
  return ThemeData(
    useMaterial3: true,
    brightness: Brightness.light,
    scaffoldBackgroundColor: GebetaColors.ivory,
    colorScheme: const ColorScheme.light(
      primary: GebetaColors.plum,
      onPrimary: GebetaColors.ivory,
      secondary: GebetaColors.plumSoft,
      onSecondary: GebetaColors.plum,
      surface: GebetaColors.paper,
      onSurface: GebetaColors.ink,
      error: GebetaColors.error,
      onError: GebetaColors.white,
    ),
    textTheme: baseText.apply(
      bodyColor: GebetaColors.ink,
      displayColor: GebetaColors.ink,
    ),
    dividerColor: GebetaColors.line,
    appBarTheme: const AppBarTheme(
      backgroundColor: GebetaColors.ivory,
      foregroundColor: GebetaColors.plum,
      elevation: 0,
      scrolledUnderElevation: 0,
    ),
    splashFactory: InkRipple.splashFactory,
  );
}
