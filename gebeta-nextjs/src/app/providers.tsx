"use client";

import React, { Suspense, useEffect, useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "framer-motion";
import { AccountProvider } from "@/components/account-store";
import { CatalogProvider } from "@/components/catalog-store";
import { PreferencesProvider } from "@/components/preferences-store";
import { ShoppingProvider } from "@/components/shopping-store";
import { MobileMarketNav } from "@/components/marketplace";

export function Providers({ children }: { children: ReactNode }) {
  const [mounted, setMounted] = useState(false);
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
        },
      }),
  );

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  return (
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <PreferencesProvider>
          <AccountProvider>
            <CatalogProvider>
              <ShoppingProvider>
                <Suspense fallback={null}>
                  <div className="app-shell">{children}</div>
                  <MobileMarketNav />
                </Suspense>
              </ShoppingProvider>
            </CatalogProvider>
          </AccountProvider>
        </PreferencesProvider>
      </QueryClientProvider>
    </MotionConfig>
  );
}
