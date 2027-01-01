import type { MetadataRoute } from "next";

const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL || "https://gebetamarket.vercel.app").replace(/\/+$/, "");

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/menu", "/shops", "/shop/", "/product/", "/sell", "/privacy", "/terms"],
        disallow: [
          "/dashboard/",
          "/business/",
          "/seller/",
          "/rider/",
          "/delivery/",
          "/api/",
          "/checkout/",
          "/cart",
          "/bag",
          "/orders/",
          "/order-placed/",
          "/profile/",
          "/account",
          "/account-created",
          "/login",
          "/create-account",
          "/forgot-password",
          "/reset-password",
          "/verify-email",
          "/auth/",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
