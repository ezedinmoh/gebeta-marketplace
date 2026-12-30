import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/server/auth/password";

const prisma = new PrismaClient();
const SEED_PASSWORD = process.env.SEED_PASSWORD ?? "Gebeta2026!";

const ROLES = [
  { name: "customer", label: "Customer" },
  { name: "seller", label: "Business Owner" },
  { name: "delivery", label: "Delivery Partner" },
  { name: "manager", label: "Team Manager" },
  { name: "super_admin", label: "Super Admin" },
] as const;

const USERS = [
  { id: "user-admin", email: "admin@gebeta.com", name: "Gebeta Super Admin", phone: "+251900000001", roles: ["super_admin"] },
  { id: "user-manager", email: "manager@gebeta.com", name: "Gebeta Manager", phone: "+251900000002", roles: ["manager"] },
  { id: "user-customer", email: "customer@gebeta.com", name: "Ezedin Mohammed", phone: "+251911234567", roles: ["customer"] },
  { id: "user-seller", email: "seller@gebeta.com", name: "Marta Tesfaye", phone: "+251922345678", roles: ["customer", "seller"] },
  { id: "user-delivery", email: "rider@gebeta.com", name: "Abel Bekele", phone: "+251933456789", roles: ["customer", "delivery"] },
] as const;

async function main() {
  for (const role of ROLES) {
    await prisma.role.upsert({ where: { name: role.name }, update: { label: role.label }, create: { name: role.name, label: role.label } });
  }
  const passwordHash = hashPassword(SEED_PASSWORD);
  for (const seed of USERS) {
    const user = await prisma.user.upsert({
      where: { email: seed.email },
      update: { name: seed.name, phone: seed.phone },
      create: { id: seed.id, email: seed.email, name: seed.name, phone: seed.phone, passwordHash, verified: true, status: "active" },
    });
    for (const roleName of seed.roles) {
      const role = await prisma.role.findUniqueOrThrow({ where: { name: roleName } });
      await prisma.userRole.upsert({ where: { userId_roleId: { userId: user.id, roleId: role.id } }, update: {}, create: { userId: user.id, roleId: role.id } });
    }
  }
  console.log(`Seeded ${ROLES.length} roles and ${USERS.length} users.`);
  await seedCatalog();
}

main().catch((error) => { console.error(error); process.exit(1); }).finally(async () => { await prisma.$disconnect(); });

// Mirrors src/lib/catalog.ts vendors/products/coupons so the API serves the same data the storefront renders.
// D13 resolution: extend seed to match UI catalog; delivery.ts zone surcharges preserved.
async function seedCatalog() {
  const seller = await prisma.user.findUnique({ where: { email: "seller@gebeta.com" } });

  // --- Categories (superset of what catalog.ts uses) ---
  const categories = [
    { slug: "burgers", name: "Burgers", sortOrder: 1 },
    { slug: "juices", name: "Fresh Juices", sortOrder: 2 },
    { slug: "traditional", name: "Traditional Ethiopian", sortOrder: 3 },
    { slug: "pizza", name: "Pizza", sortOrder: 4 },
    { slug: "coffee", name: "Coffee", sortOrder: 5 },
    { slug: "desserts", name: "Desserts & Bakery", sortOrder: 6 },
    { slug: "drinks", name: "Drinks", sortOrder: 7 },
    { slug: "fasting", name: "Fasting", sortOrder: 8 },
    { slug: "ethiopian", name: "Ethiopian", sortOrder: 9 },
  ];
  const catMap = new Map<string, string>();
  for (const cat of categories) {
    const saved = await prisma.category.upsert({ where: { slug: cat.slug }, update: { name: cat.name, sortOrder: cat.sortOrder }, create: cat });
    catMap.set(cat.slug, saved.id);
  }

  // drinkSizes helper: mirroring catalog.ts drinkSizes
  const ds = (medium: number) => JSON.stringify({ S: medium - 20, M: medium, L: medium + 30 });
  const ps = (medium: number) => JSON.stringify({ S: medium - 100, M: medium, L: medium + 150 });

  // --- Businesses ---
  type Biz = { slug: string; name: string; description: string; ownerId: string | null; cover: string; deliveryFee: number; deliveryMinutes: number };
  const bizDefs: Biz[] = [
    { slug: "fresh-press", name: "Fresh Press Addis", description: "Cold-pressed juices, layered spris and bright smoothies made to order.", ownerId: null, cover: "/assets/store-fresh-press.webp", deliveryFee: 40, deliveryMinutes: 20 },
    { slug: "habesha-kitchen", name: "Habesha Kitchen", description: "Ethiopian favourites and generous fasting plates from a neighbourhood kitchen.", ownerId: null, cover: "/assets/store-habesha.webp", deliveryFee: 40, deliveryMinutes: 30 },
    { slug: "burger-house", name: "Burger House", description: "Smash burgers, crispy chicken and loaded sides, packed hot for delivery.", ownerId: seller?.id ?? null, cover: "/assets/store-burger.webp", deliveryFee: 40, deliveryMinutes: 25 },
    { slug: "slice-co", name: "Slice & Co.", description: "Stone-baked pizzas with generous toppings, made for sharing.", ownerId: null, cover: "/assets/store-slice.webp", deliveryFee: 40, deliveryMinutes: 32 },
    { slug: "kaffa-roasters", name: "Kaffa Roasters", description: "Ethiopian coffee, macchiato and small-batch bakes for any time of day.", ownerId: null, cover: "/assets/store-kaffa.webp", deliveryFee: 35, deliveryMinutes: 18 },
    { slug: "sweet-addis", name: "Sweet Addis", description: "Cake slices, cheesecake and little treats from a new independent bakery.", ownerId: null, cover: "/assets/store-sweet.webp", deliveryFee: 45, deliveryMinutes: 28 },
  ];
  const bizMap = new Map<string, string>();
  for (const b of bizDefs) {
    const saved = await prisma.business.upsert({
      where: { slug: b.slug },
      update: { name: b.name, description: b.description, ownerId: b.ownerId, deliveryFee: b.deliveryFee, deliveryMinutes: b.deliveryMinutes, cover: b.cover },
      create: { slug: b.slug, name: b.name, description: b.description, ownerId: b.ownerId, status: "active", deliveryFee: b.deliveryFee, deliveryMinutes: b.deliveryMinutes, cover: b.cover },
    });
    bizMap.set(b.slug, saved.id);
  }

  // --- Products (mirrors catalog.ts baseProducts) ---
  type Prod = { id: string; bizSlug: string; catSlug: string; name: string; amharicName: string; description: string; price: number; originalPrice?: number; image: string; family: string; sizePrices?: string };
  const products: Prod[] = [
    // Fresh Press
    { id: "avocado", bizSlug: "fresh-press", catSlug: "juices", name: "Avocado Gold", amharicName: "አቮካዶ ጎልድ", description: "Velvety avocado with a squeeze of lime — simple, nourishing, and blended fresh for you.", price: 150, originalPrice: 160, image: "/assets/product-avocado-gold.webp", family: "Juices & smoothies", sizePrices: ds(150) },
    { id: "mango", bizSlug: "fresh-press", catSlug: "juices", name: "Mango Sunrise", amharicName: "ማንጎ ሰንራይዝ", description: "Sun-ripened Arba Minch mango meets bright passion fruit.", price: 140, originalPrice: 145, image: "/assets/product-mango-sunrise.webp", family: "Juices & smoothies", sizePrices: ds(140) },
    { id: "spris", bizSlug: "fresh-press", catSlug: "juices", name: "Spris Special", amharicName: "ስፕሪስ ስፔሻል", description: "Layers of avocado, mango and papaya with a squeeze of lime.", price: 180, originalPrice: 200, image: "/assets/product-spris-special.webp", family: "Juices & smoothies", sizePrices: ds(180) },
    { id: "mango-smoothie", bizSlug: "fresh-press", catSlug: "drinks", name: "Mango Smoothie", amharicName: "ማንጎ ስሙዚ", description: "Ripe mango blended with yogurt and passion fruit.", price: 210, image: "/assets/food-mango-smoothie.webp", family: "Juices & smoothies", sizePrices: ds(210) },
    // Burger House
    { id: "classic-cheeseburger", bizSlug: "burger-house", catSlug: "burgers", name: "Classic Cheeseburger", amharicName: "ክላሲክ ቺዝበርገር", description: "A toasted sesame bun, juicy beef patty, melted cheddar and crisp house toppings.", price: 390, originalPrice: 480, image: "/assets/food-cheeseburger.webp", family: "Burgers & fries" },
    { id: "crispy-chicken-burger", bizSlug: "burger-house", catSlug: "burgers", name: "Crispy Chicken Burger", amharicName: "የዶሮ ቺዝበርገር", description: "Golden crispy chicken, cool slaw and pickles in a soft toasted bun.", price: 380, originalPrice: 450, image: "/assets/food-chicken-burger.webp", family: "Burgers & fries" },
    { id: "loaded-fries", bizSlug: "burger-house", catSlug: "burgers", name: "Loaded Fries", amharicName: "ሎደድ ፍሬንች ፍራይ", description: "Crisp golden fries with melted cheese and herb salt.", price: 190, originalPrice: 230, image: "/assets/food-fries.webp", family: "Burgers & fries" },
    // Slice & Co.
    { id: "pepperoni-pizza", bizSlug: "slice-co", catSlug: "pizza", name: "Pepperoni Pizza", amharicName: "ፔፔሮኒ ፒዛ", description: "Stone-baked dough with tomato, mozzarella and crisp-edged pepperoni.", price: 460, originalPrice: 550, image: "/assets/food-pepperoni-pizza.webp", family: "Pizza", sizePrices: ps(460) },
    { id: "margherita-pizza", bizSlug: "slice-co", catSlug: "pizza", name: "Margherita Pizza", amharicName: "ማርጋሪታ ፒዛ", description: "A basil-green classic with tomato, creamy mozzarella and a blistered stone-baked crust.", price: 420, originalPrice: 490, image: "/assets/food-margherita-pizza.webp", family: "Pizza", sizePrices: ps(420) },
    { id: "bbq-chicken-pizza", bizSlug: "slice-co", catSlug: "pizza", name: "BBQ Chicken Pizza", amharicName: "ባርቤኪው የዶሮ ፒዛ", description: "Smoky barbecue sauce, grilled chicken, red onion and melted mozzarella.", price: 520, originalPrice: 590, image: "/assets/food-bbq-chicken-pizza.webp", family: "Pizza", sizePrices: ps(520) },
    // Habesha Kitchen
    { id: "beyaynetu", bizSlug: "habesha-kitchen", catSlug: "fasting", name: "Beyaynetu on Injera", amharicName: "በያይነቱ", description: "A colourful fasting plate of seasonal lentils, vegetables and greens over fresh injera.", price: 280, originalPrice: 330, image: "/assets/food-beyaynetu.webp", family: "Ethiopian & fasting" },
    { id: "doro-wat", bizSlug: "habesha-kitchen", catSlug: "ethiopian", name: "Doro Wat with Injera", amharicName: "ዶሮ ወት", description: "Slow-cooked chicken in a deep berbere sauce with egg and fresh injera.", price: 420, originalPrice: 490, image: "/assets/food-doro-wat.webp", family: "Ethiopian & fasting" },
    { id: "shawarma-wrap", bizSlug: "habesha-kitchen", catSlug: "ethiopian", name: "Shawarma Wrap", amharicName: "ሻዋርማ", description: "Spiced beef, fresh vegetables and garlic sauce wrapped in warm flatbread.", price: 320, originalPrice: 380, image: "/assets/food-shawarma.webp", family: "Ethiopian & fasting" },
    // Kaffa Roasters
    { id: "ethiopian-macchiato", bizSlug: "kaffa-roasters", catSlug: "coffee", name: "Ethiopian Macchiato", amharicName: "ማኪያቶ", description: "A double shot of Ethiopian espresso marked with steamed milk.", price: 150, image: "/assets/food-macchiato.webp", family: "Coffee", sizePrices: ds(150) },
    { id: "cappuccino", bizSlug: "kaffa-roasters", catSlug: "coffee", name: "Cappuccino", amharicName: "ካፑቺኖ", description: "Ethiopian espresso under a generous layer of velvety microfoam.", price: 140, image: "/assets/food-cappuccino.webp", family: "Coffee", sizePrices: ds(140) },
    { id: "ethiopian-buna", bizSlug: "kaffa-roasters", catSlug: "coffee", name: "Ethiopian Buna", amharicName: "የኢትዮጵያ ቡና", description: "A small, powerful cup of traditionally brewed Ethiopian coffee.", price: 100, image: "/assets/food-ethiopian-buna.webp", family: "Coffee", sizePrices: ds(100) },
    // Sweet Addis
    { id: "cheesecake-slice", bizSlug: "sweet-addis", catSlug: "desserts", name: "Cheesecake Slice", amharicName: "ቺዝኬክ", description: "Silky vanilla cheesecake with a buttery base and bright berry compote.", price: 260, originalPrice: 310, image: "/assets/food-cheesecake.webp", family: "Desserts & bakery" },
    { id: "chocolate-cake", bizSlug: "sweet-addis", catSlug: "desserts", name: "Chocolate Cake", amharicName: "ቸኮሌት ኬክ", description: "Three layers of moist cocoa sponge with silky chocolate ganache.", price: 290, image: "/assets/food-chocolate-cake.webp", family: "Desserts & bakery" },
    { id: "butter-croissant", bizSlug: "sweet-addis", catSlug: "desserts", name: "Butter Croissant", amharicName: "የቅቤ ክሮዳሳን", description: "A golden, flaky croissant with delicate buttery layers.", price: 160, image: "/assets/food-butter-croissant.webp", family: "Desserts & bakery" },
  ];
  // Keep legacy prod-* IDs working as aliases (upsert by id)
  const legacyAliases = [
    { id: "prod-cheeseburger", aliasOf: "classic-cheeseburger" },
    { id: "prod-double-burger", bizSlug: "burger-house", catSlug: "burgers", name: "Double Smash Burger", amharicName: "ደብል ስማሽ በርገር", description: "Two smash patties with double cheddar.", price: 520, originalPrice: 580, image: "/assets/food-cheeseburger.webp", family: "Burgers & fries" },
    { id: "prod-avocado", aliasOf: "avocado" },
    { id: "prod-mango", aliasOf: "mango" },
    { id: "prod-doro-wat", aliasOf: "doro-wat" },
    { id: "prod-shiro", bizSlug: "habesha-kitchen", catSlug: "traditional", name: "Special Shiro", amharicName: "ስፔሻል ሽሮ", description: "Rich, spiced chickpea stew served with fresh injera.", price: 240, originalPrice: 280, image: "/assets/food-beyaynetu.webp", family: "Ethiopian & fasting" },
  ];
  let productCount = 0;
  for (const p of products) {
    const bizId = bizMap.get(p.bizSlug);
    if (!bizId) continue;
    await prisma.product.upsert({
      where: { id: p.id },
      update: { name: p.name, amharicName: p.amharicName, description: p.description, price: p.price, originalPrice: p.originalPrice ?? null, image: p.image, family: p.family, sizePrices: p.sizePrices ?? null, available: true },
      create: { id: p.id, businessId: bizId, categoryId: catMap.get(p.catSlug) ?? null, name: p.name, amharicName: p.amharicName, description: p.description, price: p.price, originalPrice: p.originalPrice ?? null, image: p.image, family: p.family, sizePrices: p.sizePrices ?? null, available: true },
    });
    productCount++;
  }
  for (const alias of legacyAliases) {
    if ("aliasOf" in alias) continue; // skip pure aliases; original ID already seeded above
    const bizId = bizMap.get(alias.bizSlug);
    if (!bizId) continue;
    await prisma.product.upsert({
      where: { id: alias.id },
      update: { name: alias.name, description: alias.description, price: alias.price, available: true },
      create: { id: alias.id, businessId: bizId, categoryId: catMap.get(alias.catSlug) ?? null, name: alias.name, amharicName: alias.amharicName, description: alias.description, price: alias.price, originalPrice: alias.originalPrice ?? null, image: alias.image, family: alias.family, available: true },
    });
    productCount++;
  }

  // --- Promotions (mirroring coupons in src/lib/catalog.ts) ---
  type PromoDef = { code: string; title: string; discountValue: number; minSubtotal: number; bizSlug: string };
  const promos: PromoDef[] = [
    { code: "HABESHA50", title: "Habesha Kitchen 50 ETB off", discountValue: 50, minSubtotal: 400, bizSlug: "habesha-kitchen" },
    { code: "BURGER40", title: "Burger House 40 ETB off", discountValue: 40, minSubtotal: 350, bizSlug: "burger-house" },
    { code: "FRESH30", title: "Fresh Press 30 ETB off", discountValue: 30, minSubtotal: 300, bizSlug: "fresh-press" },
    { code: "SWEET60", title: "Sweet Addis 60 ETB off", discountValue: 60, minSubtotal: 500, bizSlug: "sweet-addis" },
  ];
  for (const promo of promos) {
    const bizId = bizMap.get(promo.bizSlug);
    await prisma.promotion.upsert({
      where: { code: promo.code },
      update: { title: promo.title, discountValue: promo.discountValue, minSubtotal: promo.minSubtotal, businessId: bizId ?? null, active: true },
      create: { code: promo.code, title: promo.title, discountType: "fixed", discountValue: promo.discountValue, businessId: bizId ?? null, minSubtotal: promo.minSubtotal, active: true },
    });
  }

  // --- Platform fee default ---
  await prisma.feeConfig.upsert({ where: { key: "platform" }, update: {}, create: { key: "platform", serviceFee: 0, currency: "ETB" } });

  console.log(`Seeded ${categories.length} categories, ${bizDefs.length} businesses, ${productCount} products, ${promos.length} promotions, and fee config.`);
}
