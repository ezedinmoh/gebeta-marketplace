import 'package:material_ui/material_ui.dart';

/// Exact Gebeta brand tokens copied from expo-reference/expo/lib/tokens.ts.
class GebetaColors {
  static const Color plum = Color(0xFF42104F);
  static const Color plumDark = Color(0xFF2B0A34);
  static const Color plumSoft = Color(0xFFF1E5F3);
  static const Color orange = Color(0xFFFF8A24);
  static const Color orangeSoft = Color(0xFFFFF0DF);
  static const Color orangeDeep = Color(0xFFB45A08);
  static const Color green = Color(0xFF65B84A);
  static const Color greenDark = Color(0xFF397A2B);
  static const Color greenSoft = Color(0xFFEEF5DC);
  static const Color ivory = Color(0xFFFFF9F0);
  static const Color paper = Color(0xFFFFFDFA);
  static const Color ink = Color(0xFF241C29);
  static const Color mutedInk = Color(0xFF756779);
  static const Color line = Color(0xFFEEE2E5);
  static const Color error = Color(0xFFA3363E);
  static const Color errorSoft = Color(0xFFFFF0F1);
  static const Color errorText = Color(0xFF9F2239);
  static const Color errorBorder = Color(0xFFB52B45);
  static const Color roseSoft = Color(0xFFF9E5E9);
  static const Color mango = Color(0xFFFFF0BD);
  static const Color spris = Color(0xFFFFE7D7);
  static const Color field = Color(0xFFFFFFFF);
  static const Color fieldBorder = Color(0xFFE5DCE6);
  static const Color placeholder = Color(0xFFAAA0AD);
  static const Color search = Color(0xFFF4ECE7);
  static const Color white = Color(0xFFFFFFFF);

  // Order status tones from expo/lib/tokens.ts
  static const Color tonePreparing = Color(0xFF7A2F8D);
  static const Color tonePreparingSoft = Color(0xFFF4E3F8);
  static const Color toneAssigned = Color(0xFFA05A00);
  static const Color toneOnway = Color(0xFF1F5FAE);
  static const Color toneOnwaySoft = Color(0xFFE3EFFD);
  static const Color toneCurrent = Color(0xFFC96200);
  static const Color stepIdle = Color(0xFFCFC6D2);
  static const Color plumGlow = Color(0xFF652774);
  static const Color mapGround = Color(0xFFF5EFDF);
  static const Color mapBlock = Color(0xFFE8E0CF);
  static const Color mapPark = Color(0xFFD9E6BD);
  static const Color mapRoute = Color(0xFFC5B3CA);
  static const Color mapStore = Color(0xFF7D2591);
  static const Color dotInactive = Color(0xFFDDD3DF);
  static const Color authOutline = Color(0xFFD9CCDD);
  static const Color authSubtle = Color(0xFF857B88);
  static const Color authRadioBorder = Color(0xFFCFC4D1);
  static const Color keyBg = Color(0xFFF6F2F5);
  static const Color keyBorder = Color(0xFFE8E0E8);

  static Color forProductTone(String tone) {
    switch (tone) {
      case 'avocado':
        return greenSoft;
      case 'mango':
        return mango;
      case 'spris':
        return spris;
      case 'orange':
        return orangeSoft;
      case 'violet':
        return plumSoft;
      default:
        return plumSoft;
    }
  }

  static ({Color bg, Color fg}) forStoreTone(String tone) {
    switch (tone) {
      case 'green':
        return (bg: green, fg: white);
      case 'violet':
        return (bg: plum, fg: ivory);
      case 'orange':
        return (bg: orange, fg: ink);
      case 'plum':
        return (bg: plumDark, fg: ivory);
      case 'rose':
        return (bg: roseSoft, fg: plum);
      default:
        return (bg: plum, fg: ivory);
    }
  }

  static Color parseHex(String hex, [Color fallback = plumSoft]) {
    final clean = hex.replaceFirst('#', '').trim();
    if (clean.length == 6) {
      final parsed = int.tryParse('FF$clean', radix: 16);
      if (parsed != null) return Color(parsed);
    }
    return fallback;
  }
}

class GebetaRadius {
  static const double control = 12;
  static const double button = 17;
  static const double card = 20;
  static const double cardLarge = 22;
  static const double hero = 28;
}

class GebetaSpace {
  static const double inline = 4;
  static const double stack = 8;
  static const double item = 12;
  static const double homeMargin = 14;
  static const double journeyMargin = 16;
  static const double margin = 20;
  static const double group = 32;
  static const double sectionGap = 34;
}
