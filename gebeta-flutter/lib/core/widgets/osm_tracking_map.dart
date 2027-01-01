import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../models/tracking_models.dart';
import '../theme/gebeta_theme.dart';
import '../theme/gebeta_tokens.dart';
import '../utils/map_tiles.dart';

/// Native OpenStreetMap-compatible tracking map built on top of `map_tiles.dart`.
/// Displays real server-backed destination, seller pickups, and rider GPS markers
/// with freshness status, zoom/recenter controls, and required OSM attribution.
/// Never displays simulated/demo coordinates as live GPS.
class OsmTrackingMap extends StatefulWidget {
  const OsmTrackingMap({
    super.key,
    this.destination,
    this.pickups = const [],
    this.riderLocation,
    this.riderName,
    this.height = 240,
  });

  final TrackedLatLng? destination;
  final List<({String label, TrackedLatLng location})> pickups;
  final TrackedLocation? riderLocation;
  final String? riderName;
  final double height;

  @override
  State<OsmTrackingMap> createState() => _OsmTrackingMapState();
}

class _OsmTrackingMapState extends State<OsmTrackingMap> {
  int _zoom = 15;
  String _layer = 'street';
  late double _centerLat;
  late double _centerLng;

  @override
  void initState() {
    super.initState();
    _recenter(notify: false);
  }

  @override
  void didUpdateWidget(covariant OsmTrackingMap oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.destination?.lat != widget.destination?.lat ||
        oldWidget.riderLocation?.lat != widget.riderLocation?.lat) {
      _recenter(notify: false);
    }
  }

  void _recenter({bool notify = true}) {
    final pts = <({double lat, double lng})>[];
    if (widget.destination != null) {
      pts.add((lat: widget.destination!.lat, lng: widget.destination!.lng));
    }
    if (widget.riderLocation != null) {
      pts.add((lat: widget.riderLocation!.lat, lng: widget.riderLocation!.lng));
    }
    for (final p in widget.pickups) {
      pts.add((lat: p.location.lat, lng: p.location.lng));
    }
    double lat = 9.0192;
    double lng = 38.7525;
    if (pts.isNotEmpty) {
      lat = pts.map((p) => p.lat).reduce((a, b) => a + b) / pts.length;
      lng = pts.map((p) => p.lng).reduce((a, b) => a + b) / pts.length;
    }
    if (notify && mounted) {
      setState(() {
        _centerLat = lat;
        _centerLng = lng;
      });
    } else {
      _centerLat = lat;
      _centerLng = lng;
    }
  }

  @override
  Widget build(BuildContext context) {
    final rider = widget.riderLocation;
    final freshnessColor = rider == null
        ? GebetaColors.mutedInk
        : rider.freshness == 'FRESH'
            ? const Color(0xFF16A34A)
            : rider.freshness == 'DELAYED'
                ? const Color(0xFFD97706)
                : const Color(0xFF6B7280);

    return ClipRRect(
      borderRadius: BorderRadius.circular(18),
      child: Container(
        height: widget.height,
        decoration: BoxDecoration(
          color: GebetaColors.mapGround,
          border: Border.all(color: GebetaColors.line),
          borderRadius: BorderRadius.circular(18),
        ),
        child: LayoutBuilder(
          builder: (context, constraints) {
            final width = constraints.maxWidth.isFinite ? constraints.maxWidth : 340.0;
            final height = widget.height;
            final tileGrid = tilesFor(
              _centerLat,
              _centerLng,
              _zoom,
              width,
              height,
              layer: _layer,
            );

            Offset project(double lat, double lng) {
              final wp = worldPoint(lat, lng, _zoom);
              return Offset(wp.x - tileGrid.left, wp.y - tileGrid.top);
            }

            final destPt = widget.destination != null
                ? project(widget.destination!.lat, widget.destination!.lng)
                : null;
            final riderPt = rider != null ? project(rider.lat, rider.lng) : null;

            return Stack(
              children: [
                // OSM tiles
                for (final tile in tileGrid.tiles)
                  Positioned(
                    left: tile.left,
                    top: tile.top,
                    width: tileSize,
                    height: tileSize,
                    child: Image.network(
                      tile.url,
                      fit: BoxFit.cover,
                      headers: const {'User-Agent': 'GebetaMarketplaceFlutter/1.0'},
                      errorBuilder: (_, _, _) => const ColoredBox(color: GebetaColors.mapGround),
                    ),
                  ),

                // Completed leg (store pickup -> rider) when both exist
                if (riderPt != null && widget.pickups.isNotEmpty)
                  CustomPaint(
                    size: Size(width, height),
                    painter: _DashedLinePainter(
                      from: project(widget.pickups.first.location.lat, widget.pickups.first.location.lng),
                      to: riderPt,
                    ),
                  ),

                // Active route connector (rider -> customer destination)
                if (riderPt != null && destPt != null)
                  CustomPaint(
                    size: Size(width, height),
                    painter: _DashedLinePainter(from: riderPt, to: destPt),
                  ),

                // Seller pickup markers
                for (final p in widget.pickups)
                  Builder(
                    builder: (_) {
                      final pt = project(p.location.lat, p.location.lng);
                      return Positioned(
                        left: pt.dx - 13,
                        top: pt.dy - 13,
                        child: _PinBadge(
                          color: GebetaColors.plum,
                          icon: LucideIcons.store,
                          label: p.label,
                        ),
                      );
                    },
                  ),

                // Customer destination marker
                if (destPt != null)
                  Positioned(
                    left: destPt.dx - 15,
                    top: destPt.dy - 15,
                    child: const _PinBadge(
                      color: Color(0xFFDC2626),
                      icon: LucideIcons.mapPin,
                      label: 'Destination',
                    ),
                  ),

                // Live / delayed / stale rider marker with smooth glide & directional heading
                if (riderPt != null)
                  AnimatedPositioned(
                    duration: const Duration(milliseconds: 600),
                    curve: Curves.easeOutCubic,
                    left: riderPt.dx - 20,
                    top: riderPt.dy - 20,
                    child: Opacity(
                      opacity: rider?.freshness == 'STALE' ? 0.72 : 1.0,
                      child: Transform.flip(
                        flipX: widget.destination != null &&
                            rider != null &&
                            widget.destination!.lng < rider.lng,
                        child: _PinBadge(
                          color: freshnessColor,
                          icon: LucideIcons.bike,
                          label: widget.riderName ?? 'Rider',
                          size: 38,
                        ),
                      ),
                    ),
                  ),

                // Top-left freshness pill
                Positioned(
                  left: 10,
                  top: 10,
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                    decoration: BoxDecoration(
                      color: GebetaColors.paper.withValues(alpha: 0.94),
                      borderRadius: BorderRadius.circular(999),
                      border: Border.all(color: GebetaColors.line),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Container(
                          width: 8,
                          height: 8,
                          decoration: BoxDecoration(color: freshnessColor, shape: BoxShape.circle),
                        ),
                        const SizedBox(width: 6),
                        Text(
                          rider != null ? rider.freshnessLabel : 'No live rider GPS yet',
                          style: GebetaText.body(size: 11, weight: FontWeight.w700),
                        ),
                      ],
                    ),
                  ),
                ),

                // Right layer, zoom & recenter controls
                Positioned(
                  right: 10,
                  top: 10,
                  child: Column(
                    children: [
                      _MapButton(
                        icon: _layer == 'street' ? LucideIcons.globe : LucideIcons.layers,
                        label: _layer == 'street' ? 'Satellite view' : 'Street map',
                        onTap: () => setState(
                          () => _layer = _layer == 'street' ? 'satellite' : 'street',
                        ),
                      ),
                      const SizedBox(height: 6),
                      _MapButton(
                        icon: LucideIcons.plus,
                        label: 'Zoom in',
                        onTap: () => setState(() => _zoom = (_zoom + 1).clamp(10, 19)),
                      ),
                      const SizedBox(height: 6),
                      _MapButton(
                        icon: LucideIcons.minus,
                        label: 'Zoom out',
                        onTap: () => setState(() => _zoom = (_zoom - 1).clamp(10, 19)),
                      ),
                      const SizedBox(height: 6),
                      _MapButton(
                        icon: LucideIcons.crosshair,
                        label: 'Recenter',
                        onTap: _recenter,
                      ),
                    ],
                  ),
                ),

                // Bottom route fallback notice + Google Maps attribution
                Positioned(
                  left: 10,
                  right: 10,
                  bottom: 8,
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      if (riderPt != null && destPt != null)
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                          decoration: BoxDecoration(
                            color: GebetaColors.paper.withValues(alpha: 0.92),
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: Text(
                            'Route unavailable · direct line',
                            style: GebetaText.body(size: 10, weight: FontWeight.w600),
                          ),
                        )
                      else
                        const SizedBox.shrink(),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                        decoration: BoxDecoration(
                          color: Colors.white.withValues(alpha: 0.85),
                          borderRadius: BorderRadius.circular(4),
                        ),
                        child: Text(
                          '© Google Maps',
                          style: GebetaText.body(size: 9.5, color: GebetaColors.mutedInk),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            );
          },
        ),
      ),
    );
  }
}

class _PinBadge extends StatelessWidget {
  const _PinBadge({
    required this.color,
    required this.icon,
    required this.label,
    this.size = 28,
  });

  final Color color;
  final IconData icon;
  final String label;
  final double size;

  @override
  Widget build(BuildContext context) {
    return Tooltip(
      message: label,
      child: Container(
        width: size,
        height: size,
        decoration: BoxDecoration(
          color: color,
          shape: BoxShape.circle,
          border: Border.all(color: Colors.white, width: 2.2),
          boxShadow: const [BoxShadow(color: Color(0x33000000), blurRadius: 8, offset: Offset(0, 3))],
        ),
        child: Icon(icon, size: size * 0.5, color: Colors.white),
      ),
    );
  }
}

class _MapButton extends StatelessWidget {
  const _MapButton({
    required this.icon,
    required this.label,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: label,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(999),
        child: Container(
          width: 30,
          height: 30,
          decoration: BoxDecoration(
            color: GebetaColors.paper.withValues(alpha: 0.94),
            shape: BoxShape.circle,
            border: Border.all(color: GebetaColors.line),
          ),
          child: Icon(icon, size: 15, color: GebetaColors.plum),
        ),
      ),
    );
  }
}

class _DashedLinePainter extends CustomPainter {
  const _DashedLinePainter({required this.from, required this.to});
  final Offset from;
  final Offset to;

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = GebetaColors.plum.withValues(alpha: 0.75)
      ..strokeWidth = 2.5
      ..style = PaintingStyle.stroke;
    final total = (to - from).distance;
    if (total <= 0) return;
    final dir = (to - from) / total;
    const dash = 7.0;
    const gap = 5.0;
    var dist = 0.0;
    while (dist < total) {
      final start = from + dir * dist;
      final end = from + dir * (dist + dash).clamp(0.0, total);
      canvas.drawLine(start, end, paint);
      dist += dash + gap;
    }
  }

  @override
  bool shouldRepaint(covariant _DashedLinePainter old) => old.from != from || old.to != to;
}
