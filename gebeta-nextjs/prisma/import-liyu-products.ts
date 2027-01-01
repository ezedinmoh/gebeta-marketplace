import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { PrismaClient } from "@prisma/client";

const require = createRequire(import.meta.url);

// Target Gebeta Neon DB (uses gebeta-nextjs/.env)
const gebeta = new PrismaClient();

// Source Liyu Cafe Neon DB (STRICTLY READ-ONLY — never writes to Liyu!)
const LIYU_ROOT = "/home/ezedinmoh/Projects/Web-Projects/liyu-cafe";

function readEnvKey(envPath: string, key: string): string | null {
  if (!fs.existsSync(envPath)) return null;
  const content = fs.readFileSync(envPath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const k = trimmed.slice(0, eq).trim();
    if (k === key) {
      return trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    }
  }
  return null;
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

function loadLiyuCloudinaryManifest(): Map<string, string> {
  const src = fs.readFileSync(path.join(LIYU_ROOT, "src/lib/liyu-assets.ts"), "utf8");
  const stems = [...src.matchAll(/"((?:bakery|drinks|fasting|food)\/[^"]+)"/g)].map((m) => m[1]!);
  const byKey = new Map<string, string>();
  for (const stem of stems) {
    const filename = stem.split("/").pop()!;
    const key = norm(filename);
    if (!byKey.has(key)) byKey.set(key, stem);
  }
  return byKey;
}

const ALIASES: Record<string, string> = {
  "avocado-banana-and-date-spris": "avocadobananadatespris",
  "caramella-iced-cake-1kg": "liyuspecialcaramellaicedcake",
  spris: "hotspris",
  "mocha-milk-chocolate-coffee": "mocha",
  "mango-with-date-spris": "mangodatespris",
  "avocado-with-date-spris": "avocadodatespris",
  "banana-with-date-spris": "bananadatespris",
  "mixed-fasting-dishes-beyaynetu": "mixedfastingbeyaynetu",
};

const CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME?.trim() || "dzni6h38z";

function resolveCloudinary(
  id: string,
  name: string,
  manifest: Map<string, string>,
): { publicId: string; secureUrl: string } | null {
  const aliasKey = ALIASES[id];
  const stem =
    (aliasKey ? manifest.get(aliasKey) : undefined) ??
    manifest.get(norm(id)) ??
    manifest.get(norm(name));
  if (!stem) return null;
  const publicId = `liyu/products/${stem}`;
  const secureUrl = `https://res.cloudinary.com/${CLOUD_NAME}/image/upload/w_800,q_auto,f_auto,c_limit/${publicId}`;
  return { publicId, secureUrl };
}

async function main() {
  const liyuDbUrl =
    readEnvKey(path.join(LIYU_ROOT, ".env.local"), "DIRECT_URL") ??
    readEnvKey(path.join(LIYU_ROOT, ".env"), "DIRECT_URL") ??
    readEnvKey(path.join(LIYU_ROOT, ".env.local"), "DATABASE_URL") ??
    readEnvKey(path.join(LIYU_ROOT, ".env"), "DATABASE_URL");
  if (!liyuDbUrl) {
    throw new Error("Could not read Liyu Cafe DATABASE_URL for read-only extraction.");
  }

  // Load Liyu's own generated Prisma Client so we read its schema cleanly without touching Liyu
  const { PrismaClient: LiyuPrismaClient } = require(
    path.join(LIYU_ROOT, "node_modules/@prisma/client"),
  );
  const liyu = new LiyuPrismaClient({
    datasources: { db: { url: liyuDbUrl } },
  });

  try {
    // 1. Verify exactly 6 actual active sellers in Gebeta Neon DB
    const sellers = await gebeta.business.findMany({
      where: { status: "active" },
      orderBy: { createdAt: "asc" },
      select: { id: true, slug: true, name: true },
    });
    if (sellers.length !== 6) {
      throw new Error(`Expected exactly 6 active Gebeta sellers, found ${sellers.length}.`);
    }

    // Exact target distribution: 22, 22, 22, 21, 21, 21 (= 129)
    const quotas = [22, 22, 22, 21, 21, 21];

    // 2. Read all categories & products from Liyu Cafe (READ-ONLY)
    const [liyuCategories, liyuProducts] = await Promise.all([
      liyu.category.findMany({ orderBy: { sortOrder: "asc" } }),
      liyu.product.findMany({ orderBy: { id: "asc" } }),
    ]);

    if (liyuProducts.length !== 129) {
      throw new Error(`Expected 129 Liyu Cafe products, found ${liyuProducts.length}.`);
    }

    const manifest = loadLiyuCloudinaryManifest();

    // 3. Upsert categories safely into Gebeta
    const categoryIdMap = new Map<string, string>();
    for (let i = 0; i < liyuCategories.length; i += 1) {
      const cat = liyuCategories[i];
      const upserted = await gebeta.category.upsert({
        where: { slug: cat.id },
        update: { name: cat.label, sortOrder: cat.sortOrder ?? i },
        create: {
          slug: cat.id,
          name: cat.label,
          sortOrder: cat.sortOrder ?? i,
          active: true,
        },
      });
      categoryIdMap.set(cat.id, upserted.id);
    }

    // 4. Distribute deterministically across the 6 sellers
    const distribution: Record<string, number> = {};
    for (const s of sellers) distribution[s.name] = 0;

    let sellerIndex = 0;
    let assignedToCurrent = 0;
    let cloudinaryMatched = 0;
    let fallbackImage = 0;

    for (const p of liyuProducts) {
      while (sellerIndex < sellers.length && assignedToCurrent >= quotas[sellerIndex]!) {
        sellerIndex += 1;
        assignedToCurrent = 0;
      }
      const seller = sellers[sellerIndex]!;
      assignedToCurrent += 1;
      distribution[seller.name] = (distribution[seller.name] ?? 0) + 1;

      const resolvedCloud = resolveCloudinary(p.id, p.name, manifest);
      let imageUrl: string | null = null;
      let publicId: string | null = null;

      if (resolvedCloud) {
        imageUrl = resolvedCloud.secureUrl;
        publicId = resolvedCloud.publicId;
        cloudinaryMatched += 1;
      } else {
        imageUrl = typeof p.image === "string" && p.image.startsWith("http") ? p.image : null;
        fallbackImage += 1;
      }

      const galleryList: string[] = [];
      if (imageUrl) galleryList.push(imageUrl);
      if (Array.isArray(p.gallery)) {
        for (const g of p.gallery) {
          if (typeof g === "string" && g.startsWith("https://") && !galleryList.includes(g)) {
            galleryList.push(g);
          }
        }
      }

      const categoryId = categoryIdMap.get(p.categoryId) ?? null;
      const priceInt = Math.max(0, Math.round(Number(p.price) || 0));
      const oldPriceInt = p.oldPrice ? Math.round(Number(p.oldPrice)) : null;

      const product = await gebeta.product.upsert({
        where: {
          externalSource_externalId: {
            externalSource: "liyu-cafe",
            externalId: p.id,
          },
        },
        update: {
          businessId: seller.id,
          categoryId,
          name: p.name,
          amharicName: p.nameAm ?? null,
          description: p.description ?? null,
          price: priceInt,
          originalPrice: oldPriceInt,
          image: imageUrl,
          cloudinaryPublicId: publicId,
          gallery: galleryList.length ? JSON.stringify(galleryList) : null,
          family: p.subcategory ?? null,
          rating: typeof p.rating === "number" ? p.rating : null,
          reviewCount: typeof p.reviewCount === "number" ? p.reviewCount : 0,
          available: Boolean(p.available),
        },
        create: {
          businessId: seller.id,
          categoryId,
          name: p.name,
          amharicName: p.nameAm ?? null,
          description: p.description ?? null,
          price: priceInt,
          originalPrice: oldPriceInt,
          image: imageUrl,
          cloudinaryPublicId: publicId,
          gallery: galleryList.length ? JSON.stringify(galleryList) : null,
          family: p.subcategory ?? null,
          rating: typeof p.rating === "number" ? p.rating : null,
          reviewCount: typeof p.reviewCount === "number" ? p.reviewCount : 0,
          available: Boolean(p.available),
          externalSource: "liyu-cafe",
          externalId: p.id,
        },
      });

      if (publicId && imageUrl) {
        const asset = await gebeta.asset.upsert({
          where: { publicId },
          update: { secureUrl: imageUrl },
          create: {
            publicId,
            secureUrl: imageUrl,
            resourceType: "image",
            format: "auto",
            originalFilename: `${p.id}.png`,
            mimeType: "image/png",
            size: 0,
            folder: "liyu/products",
            isPrivate: false,
            ownerType: "product",
            ownerId: seller.id,
          },
        });
        await gebeta.productImage.upsert({
          where: {
            productId_assetId: {
              productId: product.id,
              assetId: asset.id,
            },
          },
          update: { isPrimary: true, sortOrder: 0 },
          create: {
            productId: product.id,
            assetId: asset.id,
            isPrimary: true,
            sortOrder: 0,
          },
        });
      }
    }

    const totalGebetaProducts = await gebeta.product.count();
    const totalImported = await gebeta.product.count({ where: { externalSource: "liyu-cafe" } });
    const totalAssets = await gebeta.asset.count();

    console.log(
      JSON.stringify(
        {
          status: "SUCCESS",
          imported: totalImported,
          totalGebetaProducts,
          totalAssets,
          cloudinaryMatched,
          fallbackImage,
          distribution,
        },
        null,
        2,
      ),
    );
  } finally {
    await liyu.$disconnect();
    await gebeta.$disconnect();
  }
}

main().catch((err) => {
  console.error("IMPORT_FAILED:", err);
  process.exit(1);
});
