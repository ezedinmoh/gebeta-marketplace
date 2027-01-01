import 'dart:convert';
import 'dart:typed_data';

import 'package:material_ui/material_ui.dart';

import '../utils/gebeta_images.dart';
import 'gebeta_logo.dart';

/// Displays bundled Gebeta assets by web path (`/assets/*.webp`) or base64 data URIs.
class GebetaImage extends StatelessWidget {
  const GebetaImage({
    super.key,
    required this.src,
    this.width,
    this.height,
    this.fit = BoxFit.contain,
    this.semanticLabel,
    this.borderRadius,
  });

  final String? src;
  final double? width;
  final double? height;
  final BoxFit fit;
  final String? semanticLabel;
  final BorderRadius? borderRadius;

  @override
  Widget build(BuildContext context) {
    Widget child;
    if (src != null && (src!.startsWith('https://') || src!.startsWith('http://'))) {
      child = Image.network(
        src!,
        width: width,
        height: height,
        fit: fit == BoxFit.contain ? BoxFit.cover : fit,
        semanticLabel: semanticLabel,
        loadingBuilder: (context, img, progress) {
          if (progress == null) return img;
          return SizedBox(
            width: width,
            height: height,
            child: const ColoredBox(color: Color(0xFFF3EFEA)),
          );
        },
        errorBuilder: (_, _, _) => _fallback(),
      );
    } else if (src != null && src!.startsWith('data:image/')) {
      try {
        final comma = src!.indexOf(',');
        final Uint8List bytes = base64Decode(src!.substring(comma + 1));
        child = Image.memory(
          bytes,
          width: width,
          height: height,
          fit: fit,
          semanticLabel: semanticLabel,
          errorBuilder: (_, _, _) => _fallback(),
        );
      } catch (_) {
        child = _fallback();
      }
    } else {
      final path = GebetaImages.assetPath(src);
      if (path == null) {
        child = _fallback();
      } else {
        child = Image.asset(
          path,
          width: width,
          height: height,
          fit: fit,
          semanticLabel: semanticLabel,
          errorBuilder: (_, _, _) => _fallback(),
        );
      }
    }

    if (borderRadius != null) {
      return ClipRRect(borderRadius: borderRadius!, child: child);
    }
    return child;
  }

  Widget _fallback() {
    final s = (width ?? height ?? 44).clamp(22.0, 56.0);
    return SizedBox(
      width: width,
      height: height,
      child: Center(child: GebetaSymbol(size: s)),
    );
  }
}
