import 'dart:convert';
import 'dart:math';

import 'package:shared_preferences/shared_preferences.dart';

/// Synchronous in-memory cache backed by SharedPreferences for "local" keys,
/// plus in-memory "session" keys (matching Expo's services/storage.ts).
class AppStorage {
  AppStorage._();

  static final AppStorage instance = AppStorage._();

  SharedPreferences? _prefs;
  final Map<String, String> _local = {};
  final Map<String, String> _session = {};

  static const List<String> _persistedKeys = [
    'gebeta.data.v2',
    'gebeta.session.v1',
    'gebeta.preferences.v1',
    'gebeta.checkout.draft',
    'gebeta.checkout.request',
    'gebeta.guest.id',
    'gebeta.placeholder-orders.v1',
  ];

  Future<void> init() async {
    try {
      _prefs = await SharedPreferences.getInstance();
      for (final key in _prefs!.getKeys()) {
        final val = _prefs!.getString(key);
        if (val != null) _local[key] = val;
      }
      // Ensure persisted keys are synced if already stored
      for (final key in _persistedKeys) {
        final val = _prefs!.getString(key);
        if (val != null) _local[key] = val;
      }
    } catch (_) {
      // Fall back to in-memory storage if SharedPreferences is unavailable.
    }
  }

  void clearMemoryForTests() {
    _local.clear();
    _session.clear();
  }

  dynamic readJson(String key, {dynamic fallback, bool session = false}) {
    try {
      final raw = (session ? _session : _local)[key];
      if (raw == null || raw.isEmpty) return fallback;
      return jsonDecode(raw);
    } catch (_) {
      return fallback;
    }
  }

  bool writeJson(String key, dynamic value, {bool session = false}) {
    final raw = jsonEncode(value);
    (session ? _session : _local)[key] = raw;
    if (!session) {
      _prefs?.setString(key, raw);
    }
    return true;
  }

  void remove(String key, {bool session = false}) {
    (session ? _session : _local).remove(key);
    if (!session) {
      _prefs?.remove(key);
    }
  }

  String readString(String key, {String fallback = '', bool session = false}) {
    final val = readJson(key, fallback: fallback, session: session);
    return val is String ? val : fallback;
  }

  static final Random _rng = Random();

  static String createId(String prefix) {
    final ts = DateTime.now().millisecondsSinceEpoch.toRadixString(36);
    final rand = List.generate(8, (_) => _rng.nextInt(36).toRadixString(36)).join();
    return '$prefix-$ts-$rand';
  }
}
