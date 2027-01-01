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
    const product = await prisma.product.findUnique({
      where: { id },
      select: { name: true, description: true, image: true, price: true },
    });
    if (!product) {
      return { title: "Product Not Found", robots: { index: false, follow: false } };
    }
    const desc =
      product.description?.trim() ||
      `Order ${product.name} online for ${product.price} ETB on Gebeta Food Marketplace in Addis Ababa.`;
    return {
      title: product.name,
      description: desc,
      alternates: { canonical: `/product/${encodeURIComponent(id)}` },
      openGraph: {
        title: `${product.name} | Gebeta`,
        description: desc,
        url: `${SITE_URL}/product/${encodeURIComponent(id)}`,
        ...(product.image ? { images: [{ url: product.image, alt: product.name }] } : {}),
      },
    };
  } catch {
    return { title: "Product", alternates: { canonical: `/product/${encodeURIComponent(id)}` } };
  }
}

export default async function ProductLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  let productLd: Record<string, unknown> | null = null;
  try {
    const product = await prisma.product.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        description: true,
        image: true,
        price: true,
        available: true,
        business: { select: { name: true } },
      },
    });
    if (product) {
      productLd = {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "Product",
            name: product.name,
            description: product.description || product.name,
            ...(product.image ? { image: [product.image] } : {}),
            sku: product.id,
            brand: { "@type": "Brand", name: product.business.name },
            offers: {
              "@type": "Offer",
              url: `${SITE_URL}/product/${encodeURIComponent(product.id)}`,
              priceCurrency: "ETB",
              price: product.price,
              availability: product.available
                ? "https://schema.org/InStock"
                : "https://schema.org/OutOfStock",
            },
          },
          {
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
              { "@type": "ListItem", position: 2, name: "Menu", item: `${SITE_URL}/menu` },
              {
                "@type": "ListItem",
                position: 3,
                name: product.name,
                item: `${SITE_URL}/product/${encodeURIComponent(product.id)}`,
              },
            ],
          },
        ],
      };
    }
  } catch {
    productLd = null;
  }

  return (
    <>
      {productLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(productLd) }}
        />
      )}
      {children}
    </>
  );
}
