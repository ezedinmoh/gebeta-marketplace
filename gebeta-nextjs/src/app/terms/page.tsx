"use client";

import { LegalPage } from "@/components/auth-pages";
import { pageMeta } from "@/lib/page-meta";

function TermsRoute() {
  return <LegalPage kind="terms" />;
}

export default function Page() {
  return <TermsRoute />;
}
