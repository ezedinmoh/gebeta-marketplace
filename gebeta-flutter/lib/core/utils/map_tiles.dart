import 'dart:math' as math;

/// OpenStreetMap Web Mercator tile maths matching expo-reference/expo/lib/map-tiles.ts.
const double tileSize = 256.0;

({double x, double y}) worldPoint(double lat, double lng, int zoom) {
  final scale = tileSize * math.pow(2, zoom);
  final clamped = lat.clamp(-85.0511, 85.0511);
  final radians = (clamped * math.pi) / 180.0;
  return (
    x: ((lng + 180.0) / 360.0) * scale,
    y: ((1.0 - math.log(math.tan(radians) + 1.0 / math.cos(radians)) / math.pi) / 2.0) * scale,
  );
}

({double lat, double lng}) pointToCoordinate(double x, double y, int zoom) {
  final scale = tileSize * math.pow(2, zoom);
  final n = math.pi - (2.0 * math.pi * y) / scale;
  final expN = math.exp(n);
  final expNegN = math.exp(-n);
  return (
    lat: (180.0 / math.pi) * math.atan(0.5 * (expN - expNegN)),
    lng: (x / scale) * 360.0 - 180.0,
  );
}

class MapTile {
  final String key;
  final String url;
  final double left;
  final double top;

  const MapTile({
    required this.key,
    required this.url,
    required this.left,
    required this.top,
  });
}

({List<MapTile> tiles, double left, double top}) tilesFor(
  double lat,
  double lng,
  int zoom,
  double width,
  double height, {
  String layer = 'street',
}) {
  final centre = worldPoint(lat, lng, zoom);
  final left = centre.x - width / 2.0;
  final top = centre.y - height / 2.0;
  final count = math.pow(2, zoom).toInt();
  final tiles = <MapTile>[];
  final minTy = (top / tileSize).floor();
  final maxTy = ((top + height) / tileSize).floor();
  final minTx = (left / tileSize).floor();
  final maxTx = ((left + width) / tileSize).floor();

  for (var ty = minTy; ty <= maxTy; ty++) {
    if (ty < 0 || ty >= count) continue;
    for (var tx = minTx; tx <= maxTx; tx++) {
      final wrapped = ((tx % count) + count) % count;
      final url = layer == 'satellite'
          ? 'https://mt${(wrapped + ty) % 4}.google.com/vt/lyrs=y&x=$wrapped&y=$ty&z=$zoom'
          : 'https://mt${(wrapped + ty) % 4}.google.com/vt/lyrs=m&x=$wrapped&y=$ty&z=$zoom';
      tiles.add(
        MapTile(
          key: '$layer/$zoom/$tx/$ty',
          url: url,
          left: tx * tileSize - left,
          top: ty * tileSize - top,
        ),
      );
    }
  }
  return (tiles: tiles, left: left, top: top);
}
