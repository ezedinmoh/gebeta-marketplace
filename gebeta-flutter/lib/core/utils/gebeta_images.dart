/// Registry mapping Expo's web asset paths (`/assets/*.webp`) to Flutter bundled assets.
class GebetaImages {
  static String? assetPath(String? webPath) {
    if (webPath == null || webPath.isEmpty) return null;
    if (webPath.startsWith('assets/')) return webPath;
    if (webPath.startsWith('/assets/')) {
      return 'assets/gebeta/${webPath.substring('/assets/'.length)}';
    }
    return null;
  }

  static const String profileAvatar = '/assets/profile-avatar.webp';
  static const String profileCover = '/assets/profile-cover.webp';
  static const List<String> coverPresets = [
    profileCover,
    '/assets/hero-market.webp',
    '/assets/offer-juice-trio-banner.webp',
  ];
}
