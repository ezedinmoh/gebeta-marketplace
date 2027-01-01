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
      final optimizedUrl = _optimizeImageUrl(src!);
      child = Image.network(
        optimizedUrl,
        width: width,
        height: height,
        cacheWidth: 480,
        fit: fit == BoxFit.contain ? BoxFit.cover : fit,
        semanticLabel: semanticLabel,
        loadingBuilder: (context, img, progress) {
          if (progress == null) return img;
          return _AnimatedGebetaLoader(width: width, height: height);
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

  /// Shrink Cloudinary and Unsplash URLs on mobile for 3-5x faster loading on slow networks.
  static String _optimizeImageUrl(String url) {
    if (url.contains('res.cloudinary.com') && url.contains('/upload/')) {
      return url.replaceAll(RegExp(r'w_\d+'), 'w_400');
    }
    if (url.contains('images.unsplash.com')) {
      return url
          .replaceAll(RegExp(r'w=\d+'), 'w=400')
          .replaceAll(RegExp(r'q=\d+'), 'q=65');
    }
    return url;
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

class _AnimatedGebetaLoader extends StatefulWidget {
  const _AnimatedGebetaLoader({this.width, this.height});

  final double? width;
  final double? height;

  @override
  State<_AnimatedGebetaLoader> createState() => _AnimatedGebetaLoaderState();
}

class _AnimatedGebetaLoaderState extends State<_AnimatedGebetaLoader>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1100),
  )..repeat(reverse: true);

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final s = (widget.width ?? widget.height ?? 44).clamp(26.0, 46.0);
    return Container(
      width: widget.width,
      height: widget.height,
      color: const Color(0xFFF4EFF8),
      child: Center(
        child: AnimatedBuilder(
          animation: _controller,
          builder: (context, child) {
            final t = Curves.easeInOut.transform(_controller.value);
            return Opacity(
              opacity: 0.48 + 0.52 * t,
              child: Transform.translate(
                offset: Offset((t - 0.5) * 18, -3 * (1 - (2 * t - 1).abs())),
                child: child,
              ),
            );
          },
          child: GebetaSymbol(size: s),
        ),
      ),
    );
  }
}
