import "server-only";
import { getChapaPaymentConfig } from "./chapa-config";

export interface ChapaInitializeResult {
  checkoutUrl: string;
  txRef: string;
  rawResponse: unknown;
}

export interface ChapaVerifyResult {
  success: boolean;
  status: "SUCCEEDED" | "PENDING" | "FAILED" | "CANCELLED";
  isTemporary: boolean;
  isCancelled: boolean;
  amount: number;
  currency: string;
  txRef: string;
  gatewayReference: string;
  message: string;
  rawResponse: unknown;
}

/**
 * Generates a unique Gebeta Chapa transaction reference tied to the parent checkout code.
 */
export function generateChapaTxRef(parentCode: string): string {
  const clean = parentCode.replace(/[^a-zA-Z0-9]/g, "").toUpperCase() || "ORDER";
  const ts = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `GBT-CHP-${clean}-${ts}-${rand}`;
}

/**
 * Initializes a hosted Chapa checkout session for Gebeta Marketplace.
 * Adapted independently from the proven Liyu Cafe Chapa client.
 */
export async function initializeChapaPayment(params: {
  parentCode: string;
  amount: number;
  email: string;
  firstName: string;
  lastName?: string;
  callbackUrl: string;
  returnUrl: string;
  txRef?: string;
  title?: string;
}): Promise<ChapaInitializeResult> {
  const config = getChapaPaymentConfig();
  const txRef = params.txRef || generateChapaTxRef(params.parentCode);

  const cleanEmail =
    params.email &&
    params.email.includes("@") &&
    !params.email.endsWith(".example.com") &&
    !params.email.endsWith("@example.com")
      ? params.email
      : "customer@gmail.com";

  // Chapa customization rules: title <= 16 chars; letters, numbers, -, _, spaces, dots.
  const rawTitle = (params.title || "Gebeta Market")
    .replace(/[^a-zA-Z0-9\-_. ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const safeTitle = (rawTitle || "Gebeta").substring(0, 16);

  const cleanOrderNum = params.parentCode.replace(/[^a-zA-Z0-9]/g, "");
  const safeDescription =
    `Order GBT${cleanOrderNum}`
      .replace(/[^a-zA-Z0-9\-_. ]/g, " ")
      .replace(/\s+/g, " ")
      .trim() || "Gebeta Order";

  const payload = {
    amount: params.amount.toFixed(2),
    currency: "ETB",
    email: cleanEmail,
    first_name: (params.firstName || "Customer").replace(/[^a-zA-Z]/g, "") || "Customer",
    last_name: (params.lastName || "Customer").replace(/[^a-zA-Z]/g, "") || "Customer",
    tx_ref: txRef,
    callback_url: params.callbackUrl,
    return_url: params.returnUrl,
    customization: {
      title: safeTitle,
      description: safeDescription,
    },
  };

  const res = await fetch(`${config.apiBaseUrl}/transaction/initialize`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.secretKey}`,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(15000),
  });

  const resJson = (await res.json().catch(() => null)) as
    | { status?: string; message?: unknown; data?: { checkout_url?: string } }
    | null;

  if (!res.ok || !resJson || resJson.status !== "success" || !resJson.data?.checkout_url) {
    const errorDetails =
      resJson && typeof resJson.message === "object"
        ? JSON.stringify(resJson.message)
        : String(resJson?.message ?? `HTTP ${res.status}`);
    throw new Error(
      `Chapa payment initialization failed: ${errorDetails || "Unknown gateway error"}`,
    );
  }

  return {
    checkoutUrl: resJson.data.checkout_url,
    txRef,
    rawResponse: resJson,
  };
}

/**
 * Authoritative server-side transaction verification against Chapa API.
 * Never trusts client-side redirects alone.
 */
export async function verifyChapaPayment(txRef: string): Promise<ChapaVerifyResult> {
  const config = getChapaPaymentConfig();

  let res: Response;
  let resJson: {
    status?: string;
    message?: string;
    data?: {
      status?: string;
      amount?: string | number;
      currency?: string;
      tx_ref?: string;
      reference?: string;
      transaction_id?: string;
    };
  } | null;

  try {
    res = await fetch(
      `${config.apiBaseUrl}/transaction/verify/${encodeURIComponent(txRef)}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${config.secretKey}`,
        },
        signal: AbortSignal.timeout(15000),
      },
    );
    resJson = await res.json().catch(() => null);
  } catch (err) {
    return {
      success: false,
      status: "FAILED",
      isTemporary: true,
      isCancelled: false,
      amount: 0,
      currency: "ETB",
      txRef,
      gatewayReference: txRef,
      message: `Chapa gateway connection error: ${err instanceof Error ? err.message : "Timeout or unreachable"}`,
      rawResponse: null,
    };
  }

  if (!res.ok || !resJson || resJson.status !== "success" || !resJson.data) {
    const msg = String(resJson?.message || `Chapa verification failed (HTTP ${res.status})`);
    const isConfigOrAuthError =
      res.status === 401 || res.status === 403 || /rotate your api key/i.test(msg);
    return {
      success: false,
      status: "FAILED",
      isTemporary: res.status >= 500 || isConfigOrAuthError,
      isCancelled: false,
      amount: 0,
      currency: "ETB",
      txRef,
      gatewayReference: txRef,
      message: msg,
      rawResponse: resJson,
    };
  }

  const data = resJson.data;
  const rawStatus = String(data.status || "").toLowerCase();
  const isPaid = rawStatus === "success";
  const isCancelled = rawStatus === "cancelled" || rawStatus === "canceled";
  const isPending =
    rawStatus === "pending" || rawStatus === "initiated" || rawStatus === "processing";

  return {
    success: isPaid,
    isCancelled,
    isTemporary: false,
    status: isPaid
      ? "SUCCEEDED"
      : isCancelled
        ? "CANCELLED"
        : isPending
          ? "PENDING"
          : "FAILED",
    amount: parseFloat(String(data.amount ?? "0")),
    currency: String(data.currency || "ETB").toUpperCase(),
    txRef: String(data.tx_ref || txRef),
    gatewayReference: String(data.reference || data.transaction_id || txRef),
    message:
      resJson.message ||
      (isPaid ? "Transaction verified successfully." : `Transaction status is '${rawStatus}'`),
    rawResponse: resJson,
  };
}
