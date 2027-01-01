export type Category =
  | "Juices"
  | "Coffee"
  | "Burgers"
  | "Pizza"
  | "Ethiopian"
  | "Fasting"
  | "Bakery"
  | "Desserts"
  | "Groceries"
  | "Drinks";

export type FoodFamily =
  | "Burgers & fries"
  | "Pizza"
  | "Ethiopian & fasting"
  | "Juices & smoothies"
  | "Coffee"
  | "Desserts & bakery";

export type Nutrition = { calories: number; protein: number; carbs: number; fibre: number };
export type SizePrices = { S: number; M: number; L: number };

export type Product = {
  id: string;
  name: string;
  amharic: string;
  short: string;
  ingredient: string;
  description: string;
  price: number;
  detailPrice?: number;
  originalPrice?: number;
  image: string;
  vendorId: string;
  category: Category;
  family: FoodFamily;
  rating: number;
  reviews: number;
  sold: number;
  deliveryTime: number;
  freeDelivery: boolean;
  fasting: boolean;
  isNew: boolean;
  available?: boolean;
  sku?: string;
  shortDescription?: string;
  gallery?: string[];
  tags?: string[];
  discountStart?: string;
  discountEnd?: string;
  priceHistory?: Array<{ id: string; previousPrice: number; newPrice: number; actor: string; timestamp: string }>;
  publicationStatus?: "draft" | "published" | "hidden" | "archived";
  allergens?: string[];
  servingSize?: string;
  archivedAt?: string;
  variantItems?: Array<{ id: string; name: string; priceAdjustment: number; sku?: string; available: boolean }>;
  addonGroups?: Array<{
    id: string;
    name: string;
    required: boolean;
    min: number;
    max: number;
    options: Array<{ name: string; price: number }>;
  }>;
  branchAvailability?: Record<string, "available" | "unavailable" | "out_of_stock">;
  branchSettings?: Record<
    string,
    {
      availability: "available" | "unavailable" | "out_of_stock";
      stock?: number;
      price?: number;
      prepMinutes?: number;
    }
  >;
  stock?: number;
  trackStock?: boolean;
  availabilityState?: "available" | "unavailable" | "temporarily_unavailable" | "out_of_stock";
  published?: boolean;
  featured?: boolean;
  prepMinutes?: number;
  variants?: Array<{ name: string; price: number }>;
  addons?: Array<{ name: string; price: number }>;
  dietaryTags?: string[];
  menuCategory?: string;
  updatedAt?: string;
  editHistory?: Array<{ id: string; actor: string; summary: string; timestamp: string }>;
  tone: "avocado" | "mango" | "spris" | "orange" | "violet";
  tint: string;
  tintEnd: string;
  accent: string;
  ink: "dark" | "light";
  nutrition: Nutrition;
  sprites: string[];
  sized: boolean;
  sizePrices?: SizePrices;
  kcal?: number;
  protein?: number;
  fiber?: number;
};

export type BusinessVerificationStatus = "pending" | "approved" | "rejected" | "expired";
export type BusinessAccountStatus = "active" | "pending" | "incomplete" | "rejected" | "suspended" | "closed";
export type BusinessOperationalStatus = "open" | "closed" | "unavailable";
export type OwnerAccountStatus = "active" | "pending" | "restricted" | "suspended" | "deactivated";

export type BusinessCommissionChange = {
  id: string;
  previousRate: number;
  newRate: number;
  effectiveDate: string;
  reason?: string;
  actor: string;
  timestamp: string;
};

export type BusinessOwnerProfile = {
  name: string;
  email: string;
  phone: string;
  altContact?: string;
  address?: string;
  idReference?: string;
  dateOfBirth?: string;
  accountStatus: OwnerAccountStatus;
  emailVerified: boolean;
  phoneVerified: boolean;
  identityVerified: boolean;
  identityDocStatus: "verified" | "pending" | "rejected" | "missing";
  lastLogin?: string;
  failedAttempts?: number;
  activeSessions?: number;
  securityEvents?: Array<{ id: string; label: string; timestamp: string }>;
  notes?: Array<{ id: string; author: string; text: string; createdAt: string }>;
  createdAt?: string;
};

export type BusinessLegalDocType =
  | "registration_certificate"
  | "trade_license"
  | "tax_id"
  | "owner_id"
  | "address_evidence"
  | "food_permit"
  | "bank_proof";

export type BusinessLegalDocument = {
  id: string;
  type: BusinessLegalDocType;
  label: string;
  scope?: "business" | "branch";
  branchId?: string;
  reference?: string;
  fileName?: string;
  issueDate?: string;
  expiryDate?: string;
  status: "verified" | "pending" | "rejected" | "expired" | "missing";
  rejectionReason?: string;
  reviewer?: string;
  reviewedAt?: string;
  version: number;
  history?: Array<{
    version: number;
    status: "verified" | "pending" | "rejected" | "expired" | "missing";
    fileName?: string;
    note?: string;
    actor: string;
    timestamp: string;
  }>;
};

export type BusinessAuditEntry = {
  id: string;
  section: string;
  action: string;
  actor: string;
  target?: string;
  previousValue?: string;
  newValue?: string;
  reason?: string;
  status?: "ok" | "warning" | "danger";
  timestamp: string;
};

export type BusinessBranch = {
  id: string;
  code?: string;
  name: string;
  address: string;
  city: string;
  zone: string;
  phone: string;
  email?: string;
  managerName?: string;
  hours: string;
  holidaySchedule?: string;
  temporaryClosureReason?: string;
  prepMinutes?: number;
  operationalStatus: BusinessOperationalStatus;
  accountStatus: "active" | "inactive";
  verificationStatus?: BusinessVerificationStatus;
  creationMode?: "direct" | "request";
  rejectionReason?: string;
  documents?: BusinessLegalDocument[];
  coordinates?: { lat: number; lng: number };
  createdAt?: string;
};

export type Vendor = {
  status?: BusinessAccountStatus;
  verificationStatus?: BusinessVerificationStatus;
  operationalStatus?: BusinessOperationalStatus;
  storefrontVisible?: boolean;
  featured?: boolean;
  isOpen?: boolean;
  verified?: boolean;
  id: string;
  name: string;
  initials: string;
  cover?: string;
  category: string;
  cuisineType?: string;
  registrationNumber?: string;
  rating: number;
  reviews: number;
  followers: string;
  deliveryTime: string;
  hours: string;
  operatingDays?: string[];
  holidayNote?: string;
  temporaryClosureReason?: string;
  location: string;
  city?: string;
  subCity?: string;
  address?: string;
  zone?: string;
  coordinates?: { lat: number; lng: number };
  phone?: string;
  email?: string;
  minOrderAmount?: number;
  prepMinutes?: number;
  autoAccept?: boolean;
  badge: "Top Seller" | "Fast delivery" | "New store";
  tone: "green" | "violet" | "orange" | "plum" | "rose";
  description: string;
  deliveryFee?: number;
  commissionRate?: number;
  commissionHistory?: BusinessCommissionChange[];
  ownerId?: string;
  ownerInfo?: BusinessOwnerProfile;
  legalDocuments?: BusinessLegalDocument[];
  verificationEvents?: BusinessAuditEntry[];
  internalNotes?: Array<{ id: string; author: string; text: string; createdAt: string }>;
  branches?: BusinessBranch[];
  menuCategories?: string[];
  activityHistory?: BusinessAuditEntry[];
  createdAt?: string;
  lastReviewedAt?: string;
  lastReviewedBy?: string;
  nextReviewDate?: string;
};

export const vendors: Vendor[] = [
  { id: "fresh-press", cover: "/assets/store-fresh-press.webp", name: "Fresh Press Addis", initials: "FP", category: "Juices & smoothies", rating: 4.9, reviews: 2100, followers: "18.2k", deliveryTime: "15–25 min", hours: "07:00–21:30", location: "Bole, Addis Ababa", badge: "Top Seller", tone: "green", description: "Cold-pressed juices, layered spris and bright smoothies made to order." },
  { id: "habesha-kitchen", cover: "/assets/store-habesha.webp", name: "Habesha Kitchen", initials: "HK", category: "Ethiopian & fasting", rating: 4.9, reviews: 1840, followers: "12.4k", deliveryTime: "25–35 min", hours: "08:00–22:00", location: "Bole, Addis Ababa", badge: "Top Seller", tone: "green", description: "Ethiopian favourites and generous fasting plates from a neighbourhood kitchen." },
  { id: "burger-house", cover: "/assets/store-burger.webp", name: "Burger House", initials: "BH", category: "Burgers & fries", rating: 4.8, reviews: 1320, followers: "9.8k", deliveryTime: "20–30 min", hours: "10:00–23:00", location: "Kazanchis, Addis Ababa", badge: "Fast delivery", tone: "violet", description: "Smash burgers, crispy chicken and loaded sides, packed hot for delivery." },
  { id: "slice-co", cover: "/assets/store-slice.webp", name: "Slice & Co.", initials: "SC", category: "Pizza & shares", rating: 4.7, reviews: 960, followers: "7.1k", deliveryTime: "25–40 min", hours: "11:00–22:30", location: "Bole, Addis Ababa", badge: "Fast delivery", tone: "orange", description: "Stone-baked pizzas with generous toppings, made for sharing." },
  { id: "kaffa-roasters", cover: "/assets/store-kaffa.webp", name: "Kaffa Roasters", initials: "KR", category: "Coffee & bakery", rating: 4.8, reviews: 740, followers: "5.6k", deliveryTime: "15–25 min", hours: "06:30–21:00", location: "Piassa, Addis Ababa", badge: "Top Seller", tone: "plum", description: "Ethiopian coffee, macchiato and small-batch bakes for any time of day." },
  { id: "sweet-addis", cover: "/assets/store-sweet.webp", name: "Sweet Addis", initials: "SA", category: "Desserts & bakery", rating: 4.6, reviews: 320, followers: "1.9k", deliveryTime: "25–35 min", hours: "09:00–21:00", location: "CMC, Addis Ababa", badge: "New store", tone: "rose", description: "Cake slices, cheesecake and little treats from a new independent bakery." },
];

const sprite = (name: string) => `/assets/sprite-${name}.webp`;
const drinkSizes = (medium: number): SizePrices => ({ S: medium - 20, M: medium, L: medium + 30 });
const pizzaSizes = (medium: number): SizePrices => ({ S: medium - 100, M: medium, L: medium + 150 });

type ProductOptions = Omit<Product, "detailPrice" | "kcal" | "protein" | "fiber"> & Partial<Pick<Product, "detailPrice">>;
function makeProduct(product: ProductOptions): Product {
  return { ...product, detailPrice: product.detailPrice ?? product.price, kcal: product.nutrition.calories, protein: product.nutrition.protein, fiber: product.nutrition.fibre };
}

const baseProducts: Product[] = [
  makeProduct({ id: "avocado", name: "Avocado Gold", amharic: "አቮካዶ ጎልድ", short: "AVOCADO", ingredient: "Creamy avocado · A squeeze of lime", description: "Velvety avocado with a squeeze of lime — simple, nourishing, and blended fresh for you.", price: 120, detailPrice: 150, originalPrice: 160, image: "/assets/product-avocado-gold.webp", vendorId: "fresh-press", category: "Juices", family: "Juices & smoothies", rating: 4.9, reviews: 812, sold: 2100, deliveryTime: 18, freeDelivery: true, fasting: true, isNew: false, tone: "avocado", tint: "#dcebc8", tintEnd: "#f3f7df", accent: "#6d9c45", ink: "dark", nutrition: { calories: 240, protein: 5, carbs: 18, fibre: 12 }, sprites: ["/assets/decor-leaf.webp", "/assets/decor-lime.webp", sprite("mint")], sized: true, sizePrices: drinkSizes(150) }),
  makeProduct({ id: "mango", name: "Mango Sunrise", amharic: "ማንጎ ሰንራይዝ", short: "MANGO", ingredient: "Arba Minch mango · Passion fruit", description: "Sun-ripened Arba Minch mango meets bright passion fruit. A little sunshine in every sip.", price: 110, detailPrice: 140, originalPrice: 145, image: "/assets/product-mango-sunrise.webp", vendorId: "fresh-press", category: "Juices", family: "Juices & smoothies", rating: 4.8, reviews: 640, sold: 1800, deliveryTime: 16, freeDelivery: true, fasting: true, isNew: false, tone: "mango", tint: "#ffe7a8", tintEnd: "#fff5cf", accent: "#dc9b20", ink: "dark", nutrition: { calories: 210, protein: 3, carbs: 42, fibre: 8 }, sprites: ["/assets/decor-mango.webp", "/assets/decor-passion.webp", sprite("mango-cube")], sized: true, sizePrices: drinkSizes(140) }),
  makeProduct({ id: "spris", name: "Spris Special", amharic: "ስፕሪስ ስፔሻል", short: "SPRIS", ingredient: "Avocado · Mango · Papaya", description: "Layers of avocado, mango and papaya with a squeeze of lime — Addis’ favourite juice, made fresh today.", price: 150, detailPrice: 180, originalPrice: 200, image: "/assets/product-spris-special.webp", vendorId: "fresh-press", category: "Juices", family: "Juices & smoothies", rating: 4.9, reviews: 1100, sold: 2900, deliveryTime: 20, freeDelivery: false, fasting: true, isNew: false, tone: "spris", tint: "#ffd5bd", tintEnd: "#fff0dc", accent: "#e68b62", ink: "dark", nutrition: { calories: 260, protein: 6, carbs: 45, fibre: 18 }, sprites: ["/assets/decor-papaya.webp", "/assets/decor-lime.webp", "/assets/decor-mint.webp"], sized: true, sizePrices: drinkSizes(180) }),
  makeProduct({ id: "classic-cheeseburger", name: "Classic Cheeseburger", amharic: "ክላሲክ ቺዝበርገር", short: "CLASSIC", ingredient: "Beef patty · Cheddar · House sauce", description: "A toasted sesame bun, juicy beef patty, melted cheddar and crisp house toppings, prepared when you order.", price: 390, originalPrice: 480, image: "/assets/food-cheeseburger.webp", vendorId: "burger-house", category: "Burgers", family: "Burgers & fries", rating: 4.8, reviews: 524, sold: 1400, deliveryTime: 24, freeDelivery: false, fasting: false, isNew: false, tone: "orange", tint: "#efd0a0", tintEnd: "#faead0", accent: "#b56d24", ink: "dark", nutrition: { calories: 680, protein: 34, carbs: 48, fibre: 4 }, sprites: [sprite("lettuce"), sprite("tomato"), sprite("cheese"), sprite("sesame")], sized: false }),
  makeProduct({ id: "crispy-chicken-burger", name: "Crispy Chicken Burger", amharic: "የዶሮ ቺዝበርገር", short: "CRISPY", ingredient: "Crispy chicken · Slaw · Pickles", description: "Golden crispy chicken, cool slaw and pickles in a soft toasted bun, with just enough house sauce.", price: 380, originalPrice: 450, image: "/assets/food-chicken-burger.webp", vendorId: "burger-house", category: "Burgers", family: "Burgers & fries", rating: 4.7, reviews: 506, sold: 1200, deliveryTime: 22, freeDelivery: true, fasting: false, isNew: false, tone: "mango", tint: "#f2d88e", tintEnd: "#fff1c9", accent: "#c79a32", ink: "dark", nutrition: { calories: 640, protein: 31, carbs: 55, fibre: 4 }, sprites: [sprite("lettuce"), sprite("pickle"), sprite("sesame"), sprite("tomato")], sized: false }),
  makeProduct({ id: "pepperoni-pizza", name: "Pepperoni Pizza", amharic: "ፔፔሮኒ ፒዛ", short: "PEPPERONI", ingredient: "Mozzarella · Pepperoni · Tomato", description: "Stone-baked dough with tomato, mozzarella and crisp-edged pepperoni, made for sharing.", price: 460, originalPrice: 550, image: "/assets/food-pepperoni-pizza.webp", vendorId: "slice-co", category: "Pizza", family: "Pizza", rating: 4.8, reviews: 1300, sold: 2200, deliveryTime: 32, freeDelivery: false, fasting: false, isNew: false, tone: "spris", tint: "#efc0ae", tintEnd: "#fae1d2", accent: "#b94e3b", ink: "dark", nutrition: { calories: 860, protein: 39, carbs: 88, fibre: 5 }, sprites: [sprite("pepperoni"), sprite("basil"), sprite("chilli"), sprite("cheese")], sized: true, sizePrices: pizzaSizes(460) }),
  makeProduct({ id: "beyaynetu", name: "Beyaynetu on Injera", amharic: "በያይነቱ", short: "BEYAYNETU", ingredient: "Seasonal lentils · Greens · Injera", description: "A colourful fasting plate of seasonal lentils, vegetables and greens over fresh injera.", price: 280, originalPrice: 330, image: "/assets/food-beyaynetu.webp", vendorId: "habesha-kitchen", category: "Fasting", family: "Ethiopian & fasting", rating: 4.9, reviews: 780, sold: 1700, deliveryTime: 28, freeDelivery: true, fasting: true, isNew: false, tone: "avocado", tint: "#e9df9c", tintEnd: "#e5edc6", accent: "#879044", ink: "dark", nutrition: { calories: 520, protein: 21, carbs: 82, fibre: 19 }, sprites: [sprite("lentils"), sprite("injera"), sprite("tomato"), sprite("mint")], sized: false }),
  makeProduct({ id: "doro-wat", name: "Doro Wat with Injera", amharic: "ዶሮ ወት", short: "DORO", ingredient: "Slow-cooked chicken · Berbere · Egg", description: "Slow-cooked chicken in a deep berbere sauce with egg and fresh injera, rich and comforting.", price: 420, originalPrice: 490, image: "/assets/food-doro-wat.webp", vendorId: "habesha-kitchen", category: "Ethiopian", family: "Ethiopian & fasting", rating: 4.9, reviews: 910, sold: 1900, deliveryTime: 35, freeDelivery: false, fasting: false, isNew: false, tone: "spris", tint: "#7f302f", tintEnd: "#b65a45", accent: "#ffab72", ink: "light", nutrition: { calories: 610, protein: 42, carbs: 49, fibre: 7 }, sprites: [sprite("chilli"), sprite("injera"), sprite("onion-ring"), sprite("lentils")], sized: false }),
  makeProduct({ id: "shawarma-wrap", name: "Shawarma Wrap", amharic: "ሻዋርማ", short: "SHAWARMA", ingredient: "Spiced beef · Garlic sauce · Flatbread", description: "Spiced beef, fresh vegetables and garlic sauce wrapped in warm flatbread and packed for delivery.", price: 320, originalPrice: 380, image: "/assets/food-shawarma.webp", vendorId: "habesha-kitchen", category: "Ethiopian", family: "Ethiopian & fasting", rating: 4.6, reviews: 430, sold: 980, deliveryTime: 26, freeDelivery: true, fasting: false, isNew: false, tone: "mango", tint: "#f1cf77", tintEnd: "#f9e8b7", accent: "#c28b25", ink: "dark", nutrition: { calories: 590, protein: 30, carbs: 58, fibre: 5 }, sprites: [sprite("onion-ring"), sprite("tomato"), sprite("chilli"), sprite("pickle")], sized: false }),
  makeProduct({ id: "loaded-fries", name: "Loaded Fries", amharic: "ሎደድ ፍሬንች ፍራይ", short: "LOADED", ingredient: "Crisp fries · Cheese · Herb salt", description: "Crisp golden fries with melted cheese and herb salt, finished only when your order comes in.", price: 190, originalPrice: 230, image: "/assets/food-fries.webp", vendorId: "burger-house", category: "Burgers", family: "Burgers & fries", rating: 4.5, reviews: 380, sold: 1100, deliveryTime: 20, freeDelivery: true, fasting: false, isNew: false, tone: "mango", tint: "#f4dd72", tintEnd: "#fff1b9", accent: "#c09a22", ink: "dark", nutrition: { calories: 480, protein: 10, carbs: 58, fibre: 5 }, sprites: [sprite("cheese"), sprite("chilli"), sprite("sesame"), sprite("onion-ring")], sized: false }),
  makeProduct({ id: "ethiopian-macchiato", name: "Ethiopian Macchiato", amharic: "ማኪያቶ", short: "MACCHIATO", ingredient: "Double espresso · Steamed milk", description: "A double shot of Ethiopian espresso marked with steamed milk, balanced and caramel-smooth.", price: 120, detailPrice: 150, image: "/assets/food-macchiato.webp", vendorId: "kaffa-roasters", category: "Coffee", family: "Coffee", rating: 4.9, reviews: 620, sold: 1600, deliveryTime: 16, freeDelivery: true, fasting: true, isNew: true, tone: "orange", tint: "#deb28c", tintEnd: "#f3dfca", accent: "#9d633b", ink: "dark", nutrition: { calories: 90, protein: 5, carbs: 9, fibre: 0 }, sprites: [sprite("coffee-beans"), sprite("cinnamon"), sprite("cocoa")], sized: true, sizePrices: drinkSizes(150) }),
  makeProduct({ id: "mango-smoothie", name: "Mango Smoothie", amharic: "ማንጎ ስሙዚ", short: "SMOOTHIE", ingredient: "Mango · Yogurt · Passion fruit", description: "Ripe mango blended with yogurt and passion fruit for a thick, bright and refreshing smoothie.", price: 180, detailPrice: 210, image: "/assets/food-mango-smoothie.webp", vendorId: "fresh-press", category: "Drinks", family: "Juices & smoothies", rating: 4.8, reviews: 490, sold: 1300, deliveryTime: 18, freeDelivery: true, fasting: true, isNew: true, tone: "orange", tint: "#ffc680", tintEnd: "#ffe7bd", accent: "#d7802b", ink: "dark", nutrition: { calories: 280, protein: 8, carbs: 48, fibre: 6 }, sprites: [sprite("mango-cube"), "/assets/decor-passion.webp", sprite("mint")], sized: true, sizePrices: drinkSizes(210) }),
  makeProduct({ id: "cheesecake-slice", name: "Cheesecake Slice", amharic: "ቺዝኬክ", short: "BERRY", ingredient: "Vanilla cream · Berry compote", description: "Silky vanilla cheesecake with a buttery base and bright berry compote, baked by Sweet Addis.", price: 260, originalPrice: 310, image: "/assets/food-cheesecake.webp", vendorId: "sweet-addis", category: "Desserts", family: "Desserts & bakery", rating: 4.7, reviews: 210, sold: 560, deliveryTime: 28, freeDelivery: false, fasting: false, isNew: true, tone: "spris", tint: "#efc0cf", tintEnd: "#f9e2e8", accent: "#bd5d7b", ink: "dark", nutrition: { calories: 410, protein: 7, carbs: 38, fibre: 2 }, sprites: [sprite("strawberry"), sprite("blueberry"), sprite("mint")], sized: false }),
  makeProduct({ id: "margherita-pizza", name: "Margherita Pizza", amharic: "ማርጋሪታ ፒዛ", short: "MARGHERITA", ingredient: "Basil · Mozzarella · Tomato", description: "A basil-green classic with tomato, creamy mozzarella and a blistered stone-baked crust.", price: 420, originalPrice: 490, image: "/assets/food-margherita-pizza.webp", vendorId: "slice-co", category: "Pizza", family: "Pizza", rating: 4.8, reviews: 186, sold: 430, deliveryTime: 30, freeDelivery: false, fasting: true, isNew: true, tone: "avocado", tint: "#d8e2b8", tintEnd: "#f4efcf", accent: "#668647", ink: "dark", nutrition: { calories: 760, protein: 32, carbs: 86, fibre: 6 }, sprites: [sprite("basil"), sprite("tomato"), sprite("cheese"), sprite("mushroom")], sized: true, sizePrices: pizzaSizes(420) }),
  makeProduct({ id: "bbq-chicken-pizza", name: "BBQ Chicken Pizza", amharic: "ባርቤኪው የዶሮ ፒዛ", short: "SMOKY BBQ", ingredient: "Smoky barbecue · Chicken · Red onion", description: "Smoky barbecue sauce, grilled chicken, red onion and melted mozzarella on a golden crust.", price: 520, originalPrice: 590, image: "/assets/food-bbq-chicken-pizza.webp", vendorId: "slice-co", category: "Pizza", family: "Pizza", rating: 4.7, reviews: 142, sold: 360, deliveryTime: 34, freeDelivery: false, fasting: false, isNew: true, tone: "orange", tint: "#d89c6f", tintEnd: "#f0d0ad", accent: "#9b5733", ink: "dark", nutrition: { calories: 920, protein: 46, carbs: 91, fibre: 5 }, sprites: [sprite("onion-ring"), sprite("chilli"), sprite("mushroom"), sprite("cheese")], sized: true, sizePrices: pizzaSizes(520) }),
  makeProduct({ id: "cappuccino", name: "Cappuccino", amharic: "ካፑቺኖ", short: "CAPPUCCINO", ingredient: "Espresso · Velvet microfoam", description: "Ethiopian espresso under a generous layer of velvety microfoam, warm, balanced and comforting.", price: 140, image: "/assets/food-cappuccino.webp", vendorId: "kaffa-roasters", category: "Coffee", family: "Coffee", rating: 4.8, reviews: 228, sold: 690, deliveryTime: 16, freeDelivery: true, fasting: true, isNew: true, tone: "orange", tint: "#ead8bc", tintEnd: "#f8edda", accent: "#aa8055", ink: "dark", nutrition: { calories: 120, protein: 7, carbs: 12, fibre: 0 }, sprites: [sprite("coffee-beans"), sprite("cinnamon"), sprite("cocoa")], sized: true, sizePrices: drinkSizes(140) }),
  makeProduct({ id: "ethiopian-buna", name: "Ethiopian Buna", amharic: "የኢትዮጵያ ቡና", short: "BUNA", ingredient: "Dark roast · Traditional brew", description: "A small, powerful cup of traditionally brewed Ethiopian coffee with a deep dark-roast finish.", price: 100, image: "/assets/food-ethiopian-buna.webp", vendorId: "kaffa-roasters", category: "Coffee", family: "Coffee", rating: 4.9, reviews: 318, sold: 980, deliveryTime: 15, freeDelivery: true, fasting: true, isNew: true, tone: "orange", tint: "#4e332d", tintEnd: "#825746", accent: "#e0ac78", ink: "light", nutrition: { calories: 8, protein: 1, carbs: 1, fibre: 0 }, sprites: [sprite("coffee-beans"), sprite("cinnamon"), sprite("cocoa")], sized: true, sizePrices: drinkSizes(100) }),
  makeProduct({ id: "chocolate-cake", name: "Chocolate Cake", amharic: "ቸኮሌት ኬክ", short: "CHOCOLATE", ingredient: "Cocoa sponge · Silky ganache", description: "Three layers of moist cocoa sponge with silky chocolate ganache, rich without being too sweet.", price: 290, image: "/assets/food-chocolate-cake.webp", vendorId: "sweet-addis", category: "Desserts", family: "Desserts & bakery", rating: 4.8, reviews: 176, sold: 410, deliveryTime: 28, freeDelivery: false, fasting: false, isNew: true, tone: "orange", tint: "#604139", tintEnd: "#9b6c55", accent: "#f0be93", ink: "light", nutrition: { calories: 480, protein: 7, carbs: 55, fibre: 4 }, sprites: [sprite("cocoa"), sprite("strawberry"), sprite("blueberry")], sized: false }),
  makeProduct({ id: "butter-croissant", name: "Butter Croissant", amharic: "የቅቤ ክሮዳሳን", short: "CROISSANT", ingredient: "Butter layers · Golden pastry", description: "A golden, flaky croissant with delicate buttery layers, baked fresh by Sweet Addis.", price: 160, image: "/assets/food-butter-croissant.webp", vendorId: "sweet-addis", category: "Bakery", family: "Desserts & bakery", rating: 4.7, reviews: 154, sold: 520, deliveryTime: 25, freeDelivery: false, fasting: false, isNew: true, tone: "mango", tint: "#f0d28a", tintEnd: "#faebc6", accent: "#b88936", ink: "dark", nutrition: { calories: 330, protein: 6, carbs: 36, fibre: 2 }, sprites: [sprite("croissant-crumb"), sprite("cocoa"), sprite("strawberry")], sized: false }),
];

export const juiceProducts: [Product, Product, Product] = [baseProducts[0]!, baseProducts[1]!, baseProducts[2]!];
export const products = baseProducts;
export const categories: { name: Category; icon: string }[] = [
  { name: "Juices", icon: "juice" }, { name: "Coffee", icon: "coffee" }, { name: "Burgers", icon: "burger" }, { name: "Pizza", icon: "pizza" }, { name: "Ethiopian", icon: "ethiopian" }, { name: "Fasting", icon: "fasting" }, { name: "Bakery", icon: "bakery" }, { name: "Desserts", icon: "dessert" }, { name: "Groceries", icon: "groceries" }, { name: "Drinks", icon: "drinks" },
];

export const coupons = [
  { id: "habesha-50", amount: 50, minimum: 400, vendorId: "habesha-kitchen" },
  { id: "burger-40", amount: 40, minimum: 350, vendorId: "burger-house" },
  { id: "fresh-30", amount: 30, minimum: 300, vendorId: "fresh-press" },
  { id: "sweet-60", amount: 60, minimum: 500, vendorId: "sweet-addis" },
];

export function getProduct(id: string) { return products.find((product) => product.id === id); }
export function getVendor(id: string) { return vendors.find((vendor) => vendor.id === id); }
export function vendorProducts(id: string) { return products.filter((product) => product.vendorId === id); }
export function productFamily(product: Product, catalog: Product[] = products) { return catalog.filter((item) => item.family === product.family && item.available !== false); }
export function familyStep(product: Product, direction: number, catalog: Product[] = products) {
  const family = productFamily(product, catalog);
  const index = family.findIndex((item) => item.id === product.id);
  return family[(Math.max(0, index) + direction + family.length) % family.length] ?? product;
}
export function formatSold(value: number) { return value >= 1000 ? `${(value / 1000).toFixed(1).replace(".0", "")}k` : `${value}`; }
export function formatPrice(value: number) { const num = Number.isFinite(Number(value)) ? Number(value) : 0; return `${num.toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(num) ? 0 : 2, maximumFractionDigits: 2 })} ETB`; }
