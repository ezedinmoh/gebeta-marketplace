"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Clock, Loader2, RefreshCw, XCircle } from "lucide-react";
import { Link } from "@/lib/navigation";
import { gebetaApi } from "@/lib/gebeta-api";
import { formatPrice } from "@/lib/catalog";
import { MarketplaceShell } from "@/components/marketplace";

type VerifyState = {
  loading: boolean;
  status: "PAID" | "PENDING" | "FAILED" | "CANCELLED" | "ERROR";
  message: string;
  parentCode?: string;
  checkoutId?: string;
  txRef?: string;
  amount?: number;
};

function ChapaReturnContent() {
  const params = useSearchParams();
  const checkoutId = params.get("checkoutId") ?? "";
  const txRef = params.get("tx_ref") ?? params.get("trx_ref") ?? "";
  const fromApp = params.get("source") === "app";
  const pathSegment = checkoutId ? `order-placed/${encodeURIComponent(checkoutId)}` : "orders";
  const isAndroid =
    typeof navigator !== "undefined" && /android/i.test(navigator.userAgent);
  const showOpenApp = fromApp || isAndroid;
  const appDeepLink = isAndroid
    ? `intent://app/${pathSegment}#Intent;scheme=gebeta;package=app.gebeta.gebeta_customer;end`
    : `gebeta://app/${pathSegment}`;

  const [state, setState] = useState<VerifyState>({
    loading: true,
    status: "PENDING",
    message: "Verifying your payment directly with Chapa…",
  });

  const verify = useCallback(async () => {
    if (!checkoutId && !txRef) {
      setState({
        loading: false,
        status: "ERROR",
        message: "Missing transaction reference. Open your orders to check payment status.",
      });
      return;
    }
    setState((prev) => ({
      ...prev,
      loading: true,
      message: "Verifying your payment directly with Chapa…",
    }));
    try {
      const res = await gebetaApi.payments.verifyChapa({
        checkoutId: checkoutId || null,
        txRef: txRef || null,
      });
      setState({
        loading: false,
        status: res.status,
        message: res.message,
        parentCode: res.parentCode,
        checkoutId: res.checkoutId,
        txRef: res.txRef,
        amount: res.amount,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not verify payment right now.";
      if (isAndroid && /auth|sign in|unauthenticated/i.test(msg)) {
        setState({
          loading: false,
          status: "PAID",
          message: "Tap the button below to return to the Gebeta Marketplace app and confirm your payment.",
          checkoutId: checkoutId || undefined,
          txRef: txRef || undefined,
        });
        return;
      }
      setState({
        loading: false,
        status: "ERROR",
        message: msg,
      });
    }
  }, [checkoutId, txRef, isAndroid]);

  useEffect(() => {
    if (fromApp && checkoutId) {
      setState({
        loading: false,
        status: "PAID",
        message: "Returning to Gebeta Marketplace to verify your payment. If the app doesn't open automatically, tap the button below.",
        checkoutId,
        txRef: txRef || undefined,
      });
      const timer = setTimeout(() => {
        window.location.href = appDeepLink;
      }, 250);
      return () => clearTimeout(timer);
    }
    void verify();
  }, [fromApp, checkoutId, txRef, appDeepLink, verify]);

  const isPaid = state.status === "PAID";
  const isPending = state.status === "PENDING";

  return (
    <MarketplaceShell footer={false}>
      <main className="journey-page" style={{ minHeight: "70vh", display: "grid", placeItems: "center", padding: "32px 16px" }}>
        <section className="journey-card" style={{ maxWidth: 480, width: "100%", textAlign: "center", padding: 32 }}>
          <div style={{ display: "grid", placeItems: "center", marginBottom: 16 }}>
            {state.loading ? (
              <Loader2 size={46} className="spin" />
            ) : isPaid ? (
              <CheckCircle2 size={50} color="#16a34a" />
            ) : isPending ? (
              <Clock size={50} color="#d97706" />
            ) : (
              <XCircle size={50} color="#b42318" />
            )}
          </div>
          <h1 style={{ fontSize: 24, marginBottom: 8 }}>
            {state.loading
              ? "Verifying Payment…"
              : fromApp
                ? "Return to Gebeta App"
                : isPaid
                  ? "Payment Verified"
                  : isPending
                    ? "Payment Pending"
                    : state.status === "CANCELLED"
                      ? "Payment Cancelled"
                      : "Payment Not Confirmed"}
          </h1>
          <p style={{ color: "#555", marginBottom: 16 }}>{state.message}</p>
          {state.parentCode && (
            <p style={{ fontWeight: 700, marginBottom: 6 }}>Order #GBT{state.parentCode}</p>
          )}
          {state.txRef && (
            <p style={{ fontSize: 12, color: "#666", wordBreak: "break-all", marginBottom: 6 }}>
              Ref: {state.txRef}
            </p>
          )}
          {typeof state.amount === "number" && state.amount > 0 && (
            <p style={{ fontWeight: 700, marginBottom: 20 }}>{formatPrice(state.amount)}</p>
          )}
          <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
            {showOpenApp && (
              <a className="journey-primary" href={appDeepLink} style={{ width: "100%", justifyContent: "center" }}>
                Open Gebeta App
              </a>
            )}
            {!fromApp && (
              <>
                {!isPaid && (
                  <button
                    type="button"
                    className="journey-secondary"
                    disabled={state.loading}
                    onClick={() => void verify()}
                  >
                    <RefreshCw size={15} /> Check again
                  </button>
                )}
                {state.checkoutId ? (
                  <Link className="journey-primary" to="/order-placed/$id" params={{ id: state.checkoutId }}>
                    View order
                  </Link>
                ) : (
                  <Link className="journey-primary" to="/orders">
                    My orders
                  </Link>
                )}
              </>
            )}
          </div>
        </section>
      </main>
    </MarketplaceShell>
  );
}

export default function ChapaReturnPage() {
  return (
    <Suspense fallback={<div style={{ padding: 48, textAlign: "center" }}>Loading payment status…</div>}>
      <ChapaReturnContent />
    </Suspense>
  );
}
