import { NextResponse } from "next/server";
import {
  isChapaConfigured,
  verifyChapaWebhookSignature,
} from "@/server/payments/chapa-config";
import { verifyCheckoutChapaPayment } from "@/server/payments/chapa-service";

/**
 * GET /api/v1/payments/chapa/webhook
 * Handles Chapa CLI health checks and hosted-checkout GET/JSONP callbacks.
 * Never trusts query status alone — always verifies against Chapa API.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const txRef =
    url.searchParams.get("trx_ref") ||
    url.searchParams.get("tx_ref") ||
    url.searchParams.get("reference");
  const callbackName = url.searchParams.get("callback")?.trim();
  const isSafeJsonp = Boolean(
    callbackName && /^[a-zA-Z0-9_$.]{1,64}$/.test(callbackName),
  );

  if (txRef) {
    try {
      const result = await verifyCheckoutChapaPayment({
        txRef: txRef.trim(),
        requireOwnership: false,
      });
      const payload = {
        status: result.success ? "ok" : "pending",
        received: true,
        verified: result.success,
        paymentStatus: result.status,
        checkoutId: result.checkoutId,
      };
      if (isSafeJsonp) {
        return new NextResponse(
          `/**/typeof ${callbackName}==="function"&&${callbackName}(${JSON.stringify(payload)});`,
          {
            status: 200,
            headers: {
              "Content-Type": "application/javascript; charset=utf-8",
              "Cache-Control": "no-store",
            },
          },
        );
      }
      return NextResponse.json(payload, { status: 200 });
    } catch {
      const errPayload = { status: "error", received: true, verified: false };
      if (isSafeJsonp) {
        return new NextResponse(
          `/**/typeof ${callbackName}==="function"&&${callbackName}(${JSON.stringify(errPayload)});`,
          {
            status: 200,
            headers: {
              "Content-Type": "application/javascript; charset=utf-8",
              "Cache-Control": "no-store",
            },
          },
        );
      }
      return NextResponse.json(errPayload, { status: 200 });
    }
  }

  return NextResponse.json(
    {
      status: "ok",
      service: "Gebeta Chapa Webhook Receiver",
      configured: isChapaConfigured(),
      timestamp: new Date().toISOString(),
    },
    { status: 200 },
  );
}

/**
 * POST /api/v1/payments/chapa/webhook
 * HMAC-SHA256 authenticated Chapa webhook receiver.
 * Always re-verifies transactions server-side with Chapa API.
 */
export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const signature =
      req.headers.get("x-chapa-signature") ||
      req.headers.get("chapa-signature") ||
      null;

    if (
      signature ||
      process.env["CHAPA_WEBHOOK_SECRET"] ||
      process.env["CHAPA_SECRET_KEY"]
    ) {
      if (!verifyChapaWebhookSignature(rawBody, signature)) {
        return NextResponse.json(
          { error: "Invalid webhook signature." },
          { status: 401 },
        );
      }
    }

    let body: Record<string, unknown>;
    try {
      body = JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { error: "Malformed JSON payload in webhook body." },
        { status: 400 },
      );
    }

    if (body["event"] === "cli.test" || body["event"] === "ping") {
      return NextResponse.json(
        {
          received: true,
          test: true,
          message: "Gebeta Chapa test notification received.",
        },
        { status: 200 },
      );
    }

    const txRef = body["tx_ref"] || body["trx_ref"] || body["reference"];
    if (!txRef) {
      return NextResponse.json(
        { error: "Missing required 'tx_ref' field in webhook payload." },
        { status: 400 },
      );
    }

    const result = await verifyCheckoutChapaPayment({
      txRef: String(txRef),
      requireOwnership: false,
    });

    if (result.alreadyVerified) {
      return NextResponse.json(
        { received: true, verified: true, idempotent: true },
        { status: 200 },
      );
    }

    return NextResponse.json(
      {
        received: true,
        verified: result.success,
        status: result.status,
        checkoutId: result.checkoutId,
      },
      { status: 200 },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Webhook processing error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
