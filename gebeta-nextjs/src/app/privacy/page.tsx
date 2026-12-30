"use client";

import { LegalPage } from "@/components/auth-pages";
import { pageMeta } from "@/lib/page-meta";

function PrivacyRoute() {
  return <LegalPage kind="privacy" />;
}

export default function Page() {
  return <PrivacyRoute />;
}
