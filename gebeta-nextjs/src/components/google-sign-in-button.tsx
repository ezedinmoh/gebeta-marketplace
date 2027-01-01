"use client";

import { useEffect, useRef, useState } from "react";
import { gebetaApi, type ApiUser } from "@/lib/gebeta-api";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              theme?: "outline" | "filled_blue" | "filled_black";
              size?: "large" | "medium" | "small";
              shape?: "rectangular" | "pill" | "circle" | "square";
              text?: "signin_with" | "signup_with" | "continue_with" | "signin";
              width?: number;
            },
          ) => void;
        };
      };
    };
  }
}

const GSI_SCRIPT_ID = "google-identity-services";

function loadGsiScript(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.google?.accounts?.id) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existing = document.getElementById(GSI_SCRIPT_ID) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Failed to load Google Sign-In.")), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.id = GSI_SCRIPT_ID;
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load Google Sign-In."));
    document.head.appendChild(script);
  });
}

export function GoogleSignInButton({
  text = "continue_with",
  disabled = false,
  onSuccess,
  onError,
}: {
  text?: "signin_with" | "signup_with" | "continue_with" | "signin";
  disabled?: boolean;
  onSuccess: (user: ApiUser) => void | Promise<void>;
  onError: (message: string) => void;
}) {
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim();
  const containerRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);

  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);
  useEffect(() => {
    onSuccessRef.current = onSuccess;
    onErrorRef.current = onError;
  }, [onSuccess, onError]);

  useEffect(() => {
    if (!clientId || !containerRef.current) return;
    let cancelled = false;

    void loadGsiScript()
      .then(() => {
        if (cancelled || !containerRef.current || !window.google?.accounts?.id) return;
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: (response) => {
            const credential = response.credential;
            if (!credential) {
              onErrorRef.current("Google did not return a sign-in token.");
              return;
            }
            setBusy(true);
            void gebetaApi.auth
              .loginWithGoogle(credential)
              .then((res) => onSuccessRef.current(res.user))
              .catch((error) => {
                onErrorRef.current(
                  error instanceof Error ? error.message : "Google sign-in failed. Please try again.",
                );
              })
              .finally(() => setBusy(false));
          },
        });
        containerRef.current.innerHTML = "";
        window.google.accounts.id.renderButton(containerRef.current, {
          theme: "outline",
          size: "large",
          shape: "pill",
          text,
          width: 320,
        });
      })
      .catch(() => {
        if (!cancelled) onErrorRef.current("Unable to load Google Sign-In. Check your connection.");
      });

    return () => {
      cancelled = true;
    };
  }, [clientId, text]);

  if (!clientId) return null;

  return (
    <div className={`my-3 flex flex-col items-center gap-2 ${disabled || busy ? "pointer-events-none opacity-60" : ""}`}>
      <div className="flex w-full items-center gap-3 text-xs text-gray-500">
        <span className="h-px flex-1 bg-black/10" />
        <span>or</span>
        <span className="h-px flex-1 bg-black/10" />
      </div>
      <div ref={containerRef} className="flex min-h-[44px] items-center justify-center" />
    </div>
  );
}
