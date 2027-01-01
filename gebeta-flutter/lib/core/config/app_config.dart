import 'package:flutter/foundation.dart';

/// App-wide constants and storage keys matching Expo's config.ts.
class AppConfig {
  static const String appName = 'Gebeta';

  static const String _envApiBaseUrl = String.fromEnvironment('API_BASE_URL');

  /// Shared backend API base URL. Override with:
  /// `--dart-define=API_BASE_URL=http://localhost:3000/api/v1`
  /// Defaults to `10.0.2.2` only on Android emulators, and `127.0.0.1`
  /// on Linux/macOS/Windows/Web so desktop & web connect directly.
  static String get apiBaseUrl {
    if (_envApiBaseUrl.isNotEmpty) return _envApiBaseUrl;
    if (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) {
      return 'http://10.0.2.2:3000/api/v1';
    }
    return 'http://127.0.0.1:3000/api/v1';
  }

  /// Google OAuth Web Client ID used as `serverClientId` so the returned
  /// ID token passes audience verification on `POST /api/v1/auth/google`.
  static const String googleServerClientId = String.fromEnvironment(
    'GOOGLE_SERVER_CLIENT_ID',
    defaultValue: '942756009949-62il4r3hsl4ba5r40g4rcpge92ehal8h.apps.googleusercontent.com',
  );

  static const String storageDataKey = 'gebeta.data.v2';
  static const String storageSessionKey = 'gebeta.session.v1';
  static const String storageRecoveryKey = 'gebeta.recovery.v1';
  static const String storagePreferencesKey = 'gebeta.preferences.v1';
  static const String storageCheckoutDraftKey = 'gebeta.checkout.draft';
  static const String storageCheckoutRequestKey = 'gebeta.checkout.request';
  static const String storageCheckoutReceiptKey = 'gebeta.checkout.receipt';
  static const String storageGuestIdKey = 'gebeta.guest.id';
  static const String storagePlaceholderOrdersKey = 'gebeta.placeholder-orders.v1';
  static const String storagePlaceholderProfileKey = 'gebeta.placeholder-profile.v1';
  static const String storagePlaceholderFeedbackKey = 'gebeta.placeholder-feedback.v1';

  static const String seedCustomerId = 'user-customer';
  static const bool demoOrderProgressEnabled = false;
}

/// DEMO ONLY: Kept isolated from production logic, matching expo/demo/credentials.ts.
class DemoCredentials {
  static const String verificationCode = '123456';
  static const String seedPassword = 'Gebeta2026!';
  static const String customerEmail = 'customer@gebeta.com';
  static const String customerRole = 'Customer';

  static const List<({String role, String email})> accounts = [
    (role: customerRole, email: customerEmail),
  ];
}
