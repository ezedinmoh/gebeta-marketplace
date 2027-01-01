import "server-only";
import crypto from "crypto";

export type ChapaMode = "test" | "live";

export function isChapaConfigured(): boolean {
  return Boolean(process.env["CHAPA_SECRET_KEY"]);
}

export interface ChapaPaymentConfig {
  mode: ChapaMode;
  secretKey: string;
  publicKey?: string;
  webhookSecret: string;
  apiBaseUrl: string;
  appBaseUrl: string;
  webhookUrl: string;
  returnUrl: string;
}

/**
 * Determine the current Chapa mode from CHAPA_MODE or key prefix.
 */
export function getChapaMode(): ChapaMode {
  const explicitMode = process.env["CHAPA_MODE"]?.toLowerCase();
  if (explicitMode === "live") return "live";
  if (explicitMode === "test") return "test";

  const secret = process.env["CHAPA_SECRET_KEY"] || "";
  if (secret.startsWith("CHASECK_TEST-") || secret.startsWith("CHAPA_TEST_")) return "test";
  if (secret.startsWith("CHASECK-") || secret.startsWith("CHAPA_LIVE_")) return "live";

  return process.env["NODE_ENV"] === "production" ? "live" : "test";
}

/**
 * Centralized Gebeta Marketplace Chapa configuration.
 * Guards against accidental live/test key mismatch.
 */
export function getChapaPaymentConfig(): ChapaPaymentConfig {
  const secretKey = process.env["CHAPA_SECRET_KEY"];
  if (!secretKey) {
    throw new Error(
      "Chapa payment gateway is not configured. Set CHAPA_SECRET_KEY in the server environment.",
    );
  }

  const mode = getChapaMode();
  const isTestKey =
    secretKey.startsWith("CHASECK_TEST-") || secretKey.startsWith("CHAPA_TEST_");
  const isLiveKey =
    (secretKey.startsWith("CHASECK-") && !secretKey.startsWith("CHASECK_TEST-")) ||
    secretKey.startsWith("CHAPA_LIVE_");

  if (mode === "live" && isTestKey) {
    throw new Error(
      "Configuration safety error: CHAPA_MODE is 'live' but a test key is set.",
    );
  }

  if (mode === "test" && isLiveKey) {
    throw new Error(
      "Configuration safety error: CHAPA_MODE is 'test' but a live key is set.",
    );
  }

  const rawAppUrl =
    process.env["NEXT_PUBLIC_APP_URL"] ||
    process.env["NEXT_PUBLIC_SITE_URL"] ||
    "http://localhost:3000";
  const appBaseUrl = rawAppUrl.replace(/\/+$/, "");

  const apiBaseUrl = (
    process.env["CHAPA_API_BASE_URL"] ||
    process.env["CHAPA_BASE_URL"] ||
    "https://api.chapa.co/v1"
  ).replace(/\/+$/, "");

  const webhookSecret =
    process.env["CHAPA_WEBHOOK_SECRET"] ||
    process.env["CHAPA_ENCRYPTION_KEY"] ||
    secretKey;

  return {
    mode,
    secretKey,
    publicKey: process.env["CHAPA_PUBLIC_KEY"],
    webhookSecret,
    apiBaseUrl,
    appBaseUrl,
    webhookUrl:
      process.env["CHAPA_CALLBACK_URL"] || `${appBaseUrl}/api/v1/payments/chapa/webhook`,
    returnUrl:
      process.env["CHAPA_RETURN_URL"] || `${appBaseUrl}/checkout/chapa-return`,
  };
}

/**
 * Verifies Chapa webhook HMAC-SHA256 signatures using timing-safe comparison.
 * Supports both raw-payload HMAC and CLI ping secret HMAC.
 */
export function verifyChapaWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
): boolean {
  if (!signatureHeader || !rawBody) return false;

  try {
    const config = getChapaPaymentConfig();
    const secret = config.webhookSecret || config.secretKey;

    const payloadHmac = crypto
      .createHmac("sha256", secret)
      .update(rawBody)
      .digest("hex")
      .toLowerCase();
    const keyHmac = crypto
      .createHmac("sha256", secret)
      .update(secret)
      .digest("hex")
      .toLowerCase();

    const bufSig = Buffer.from(signatureHeader.trim().toLowerCase());
    const bufPayload = Buffer.from(payloadHmac);
    const bufKey = Buffer.from(keyHmac);

    const matchesPayload =
      bufSig.length === bufPayload.length && crypto.timingSafeEqual(bufSig, bufPayload);
    const matchesKey =
      bufSig.length === bufKey.length && crypto.timingSafeEqual(bufSig, bufKey);

    return matchesPayload || matchesKey;
  } catch {
    return false;
  }
}
