import type { Metadata } from "next";
import type { ReactNode } from "react";
import { prisma } from "@/server/db/prisma";

const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL || "https://gebetamarket.vercel.app").replace(/\/+$/, "");

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  try {
    const business = await prisma.business.findUnique({
      where: { id },
      select: { name: true, description: true, cover: true },
    });
    if (!business) {
      return { title: "Store Not Found", robots: { index: false, follow: false } };
    }
    const desc =
      business.description?.trim() ||
      `Browse the menu and order online from ${business.name} on Gebeta Food Marketplace in Addis Ababa.`;
    return {
      title: business.name,
      description: desc,
      alternates: { canonical: `/shop/${encodeURIComponent(id)}` },
      openGraph: {
        title: `${business.name} | Gebeta`,
        description: desc,
        url: `${SITE_URL}/shop/${encodeURIComponent(id)}`,
        ...(business.cover ? { images: [{ url: business.cover, alt: business.name }] } : {}),
      },
    };
  } catch {
    return { title: "Store", alternates: { canonical: `/shop/${encodeURIComponent(id)}` } };
  }
}

export default async function ShopLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  let breadcrumbLd: Record<string, unknown> | null = null;
  try {
    const business = await prisma.business.findUnique({
      where: { id },
      select: { id: true, name: true },
    });
    if (business) {
      breadcrumbLd = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
          { "@type": "ListItem", position: 2, name: "Stores", item: `${SITE_URL}/shops` },
          {
            "@type": "ListItem",
            position: 3,
            name: business.name,
            item: `${SITE_URL}/shop/${encodeURIComponent(business.id)}`,
          },
        ],
      };
    }
  } catch {
    breadcrumbLd = null;
  }

  return (
    <>
      {breadcrumbLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
        />
      )}
      {children}
    </>
  );
}
