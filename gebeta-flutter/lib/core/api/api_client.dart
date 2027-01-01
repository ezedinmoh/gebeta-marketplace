import 'dart:convert';

import 'package:http/http.dart' as http;

import '../config/app_config.dart';
import '../storage/token_store.dart';

class ApiException implements Exception {
  const ApiException({
    required this.code,
    required this.message,
    required this.statusCode,
    this.fieldErrors,
    this.requestId,
  });

  final String code;
  final String message;
  final int statusCode;
  final Map<String, List<String>>? fieldErrors;
  final String? requestId;

  @override
  String toString() => 'ApiException($statusCode $code): $message';
}

/// Shared REST/JSON client for Gebeta's `/api/v1/*` backend.
/// Supports Bearer authentication, standard error envelopes, idempotency keys,
/// and automatic single-retry refresh on `401`.
class GebetaApiClient {
  GebetaApiClient({
    required this._tokenStore,
    http.Client? httpClient,
    String? baseUrl,
  })  : _http = httpClient ?? http.Client(),
        _baseUrl = (baseUrl ?? AppConfig.apiBaseUrl).replaceAll(RegExp(r'/+$'), '');

  final TokenStore _tokenStore;
  final http.Client _http;
  final String _baseUrl;

  Future<Map<String, dynamic>> get(
    String path, {
    bool auth = true,
  }) =>
      _request('GET', path, auth: auth);

  Future<Map<String, dynamic>> post(
    String path, {
    Map<String, dynamic>? body,
    bool auth = true,
    String? idempotencyKey,
  }) =>
      _request(
        'POST',
        path,
        body: body,
        auth: auth,
        idempotencyKey: idempotencyKey,
      );

  /// Uploads a file via multipart POST to the shared backend upload API
  /// (e.g. `/api/uploads` on the same host origin as `apiBaseUrl`).
  Future<Map<String, dynamic>> uploadMultipart({
    required String url,
    required List<int> bytes,
    required String filename,
    required String ownerType,
    String? ownerId,
  }) async {
    final req = http.MultipartRequest('POST', Uri.parse(url));
    req.headers['Accept'] = 'application/json';
    final accessToken = await _tokenStore.readAccessToken();
    if (accessToken != null && accessToken.isNotEmpty) {
      req.headers['Authorization'] = 'Bearer $accessToken';
    }
    req.fields['ownerType'] = ownerType;
    if (ownerId != null && ownerId.isNotEmpty) {
      req.fields['ownerId'] = ownerId;
    }
    req.files.add(http.MultipartFile.fromBytes('file', bytes, filename: filename));
    final streamed = await _http.send(req);
    final response = await http.Response.fromStream(streamed);
    final decoded = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode < 200 || response.statusCode >= 300 || decoded['success'] == false) {
      throw ApiException(
        code: 'UPLOAD_FAILED',
        message: (decoded['message'] as String?) ?? 'File upload failed.',
        statusCode: response.statusCode,
      );
    }
    return (decoded['data'] as Map<String, dynamic>?) ?? decoded;
  }

  /// Resolves root-level `/api/*` URL from `apiBaseUrl` (strips trailing `/v1`).
  String rootApiUrl(String path) {
    final root = _baseUrl.replaceAll(RegExp(r'/v1$'), '');
    return '$root$path';
  }

  Future<Map<String, dynamic>> _request(
    String method,
    String path, {
    Map<String, dynamic>? body,
    required bool auth,
    String? idempotencyKey,
    bool isRetry = false,
  }) async {
    final uri = Uri.parse('$_baseUrl$path');
    final headers = <String, String>{
      'Accept': 'application/json',
      'Content-Type': 'application/json',
    };

    if (idempotencyKey != null && idempotencyKey.isNotEmpty) {
      headers['Idempotency-Key'] = idempotencyKey;
    }

    if (auth) {
      final accessToken = await _tokenStore.readAccessToken();
      if (accessToken != null && accessToken.isNotEmpty) {
        headers['Authorization'] = 'Bearer $accessToken';
      }
    }

    final encoded = body != null ? jsonEncode(body) : null;
    final response = method == 'GET'
        ? await _http.get(uri, headers: headers)
        : await _http.post(uri, headers: headers, body: encoded);

    if (response.statusCode == 401 && auth && !isRetry) {
      final refreshed = await _tryRefreshToken();
      if (refreshed) {
        return _request(
          method,
          path,
          body: body,
          auth: auth,
          idempotencyKey: idempotencyKey,
          isRetry: true,
        );
      }
    }

    Map<String, dynamic>? decoded;
    if (response.body.isNotEmpty) {
      final raw = jsonDecode(response.body);
      if (raw is Map<String, dynamic>) {
        decoded = raw;
      }
    }

    if (response.statusCode >= 200 && response.statusCode < 300) {
      final data = decoded?['data'];
      if (data is Map<String, dynamic>) return data;
      return decoded ?? <String, dynamic>{};
    }

    Map<String, List<String>>? fieldErrors;
    final rawFields = decoded?['fieldErrors'];
    if (rawFields is Map) {
      fieldErrors = rawFields.map(
        (key, value) => MapEntry(
          key.toString(),
          value is List ? value.map((e) => e.toString()).toList() : [value.toString()],
        ),
      );
    }

    throw ApiException(
      code: (decoded?['code'] as String?) ?? 'REQUEST_FAILED',
      message: (decoded?['message'] as String?) ?? 'Request failed with status ${response.statusCode}.',
      statusCode: response.statusCode,
      fieldErrors: fieldErrors,
      requestId: decoded?['requestId'] as String?,
    );
  }

  Future<bool> _tryRefreshToken() async {
    final refreshToken = await _tokenStore.readRefreshToken();
    if (refreshToken == null || refreshToken.isEmpty) return false;

    final response = await _http.post(
      Uri.parse('$_baseUrl/auth/refresh'),
      headers: const {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
      body: jsonEncode({'refreshToken': refreshToken}),
    );

    if (response.statusCode != 200 || response.body.isEmpty) {
      await _tokenStore.clear();
      return false;
    }

    final raw = jsonDecode(response.body);
    final data = raw is Map<String, dynamic> ? raw['data'] : null;
    if (data is Map<String, dynamic>) {
      final newAccess = data['accessToken'];
      final newRefresh = data['refreshToken'];
      if (newAccess is String && newRefresh is String) {
        await _tokenStore.saveTokens(
          accessToken: newAccess,
          refreshToken: newRefresh,
        );
        return true;
      }
    }

    await _tokenStore.clear();
    return false;
  }
}
