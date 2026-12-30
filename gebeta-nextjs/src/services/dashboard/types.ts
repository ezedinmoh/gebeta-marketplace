export type StaffRole = "super_admin" | "manager" | "seller" | "delivery";
export type Resource =
  | "dashboard"
  | "businesses"
  | "products"
  | "orders"
  | "customers"
  | "delivery"
  | "finance"
  | "team"
  | "promotions"
  | "support"
  | "reports"
  | "notifications"
  | "activity"
  | "settings"
  | "profile"
  | "deliveries"
  | "history"
  | "earnings"
  | "performance"
  | "roles"
  | "categories"
  | "reviews"
  | "riders"
  | "payouts"
  | "disputes"
  | "campaigns"
  | "banners"
  | "integrations"
  | "health";
export type Action = "view" | "create" | "update" | "delete" | "assign" | "refund" | "review";
export type FinancialNote = {
  id: string;
  author: string;
  text: string;
  createdAt: string;
};

export type ReconciliationStatus = "matched" | "unmatched" | "pending_review" | "discrepancy" | "duplicate" | "resolved";

export type RefundCommissionPolicy = "proportional" | "retained" | "recalculated";

export type CommissionBaseConfig = {
  includeItemSubtotal: boolean;
  includeDeliveryFee: boolean;
  deductDiscounts: boolean;
  includeTax: boolean;
  taxRatePct: number;
  includeOtherCharges?: boolean;
  refundCommissionPolicy?: RefundCommissionPolicy;
};

export type CommissionHistoryEntry = {
  id: string;
  previousRate: number;
  newRate: number;
  previousBase: CommissionBaseConfig;
  newBase: CommissionBaseConfig;
  effectiveDate: string;
  actor: string;
  reason: string;
  createdAt: string;
};

export type SettlementPolicy = {
  frequency: "monthly";
  processingMode: "manual";
  minimumThreshold: number;
  allowedDestinations: Array<"bank" | "mobile_money">;
  settlementDayOfMonth: number;
  updatedAt?: string;
  updatedBy?: string;
};

export type Payment = {
  id: string;
  orderId: string;
  shopId: string;
  amount: number;
  method: string;
  status: string;
  date: string;
  demo: boolean;
  providerRef?: string;
  reconciliationStatus?: ReconciliationStatus;
  reconciledAt?: string;
  reconciledBy?: string;
  providerNote?: string;
  suspicious?: boolean;
  suspiciousReason?: string;
  verificationEvidence?: string;
  notes?: FinancialNote[];
};
export type Refund = {
  id: string;
  orderId: string;
  shopId: string;
  amount: number;
  reason: string;
  status: string;
  date: string;
  demo: boolean;
  paymentId?: string;
  refundType?: "full" | "partial";
  requestedBy?: string;
  reviewedBy?: string;
  reviewNote?: string;
  providerRef?: string;
  notes?: FinancialNote[];
  updatedAt?: string;
};
export type Settlement = {
  id: string;
  shopId: string;
  amount: number;
  status: string;
  date: string;
  demo: boolean;
  branchId?: string;
  period?: string;
  destinationType?: "bank" | "mobile_money";
  destinationAccount?: string;
  bankRef?: string;
  holdReason?: string;
};
export type RiderEarning = {
  id: string;
  riderId: string;
  orderId: string;
  amount: number;
  date: string;
  demo: boolean;
};
export type PromotionFunding = "platform" | "business" | "shared";
export type PromotionLifecycleStatus = "draft" | "scheduled" | "active" | "paused" | "expired" | "archived";
export type Promotion = {
  id: string;
  vendorId: string;
  amount: number;
  minimum: number;
  startsAt: string;
  endsAt: string;
  limit: number;
  used: number;
  active: boolean;
  type?: "percentage" | "fixed" | "free_delivery" | "buy_x_get_y" | "product" | "first_order" | "minimum_order";
  target?: string;
  demo: boolean;
  name?: string;
  title?: string;
  description?: string;
  terms?: string;
  funding?: PromotionFunding;
  platformSharePct?: number;
  maxDiscount?: number;
  perCustomerLimit?: number;
  budget?: number;
  couponRequired?: boolean;
  eligibleProductIds?: string[];
  activeHours?: string;
  status?: PromotionLifecycleStatus;
  archived?: boolean;
  branchIds?: string[];
  approvalStatus?: "draft" | "pending_approval" | "approved" | "rejected" | "cancelled";
  requestedFunding?: PromotionFunding;
  adminFeedback?: string;
  placement?: "offer" | "shop_banner" | "featured_product";
  image?: string;
  ctaAction?: string;
  displayOrder?: number;
  impressions?: number;
  views?: number;
  clicks?: number;
};

export type CouponRecord = {
  id: string;
  code: string;
  promotionId: string;
  scope: "public" | "unique";
  targetSegment: string;
  usageLimit: number;
  used: number;
  expiresAt: string;
  active: boolean;
  demo: boolean;
};

export type GrowthBroadcast = {
  id: string;
  title: string;
  body: string;
  channel: "Push" | "Email";
  segment: string;
  excludeRedeemedPromoId?: string;
  deepLink?: string;
  promotionId?: string;
  audienceCount: number;
  optOutExcluded: number;
  status: "draft" | "scheduled" | "sending" | "sent_demo" | "partially_failed_demo" | "failed_demo" | "cancelled";
  scheduledFor?: string;
  sentAt?: string;
  createdBy: string;
  createdAt: string;
  demo: boolean;
};

export type HomeSectionSource = "manual" | "automatic";
export type HomeSectionType =
  | "main_banners"
  | "categories"
  | "featured_businesses"
  | "popular_products"
  | "recommended"
  | "new_arrivals"
  | "special_offers"
  | "nearby_businesses"
  | "featured_menus"
  | "seasonal";

export type HomeSection = {
  id: string;
  title: string;
  subtitle?: string;
  type: HomeSectionType;
  source: HomeSectionSource;
  rule?: "best_selling" | "newest" | "popular_categories" | "active_promotions";
  selectedIds: string[];
  order: number;
  maxItems: number;
  visible: boolean;
  audience: string;
  startsAt?: string;
  endsAt?: string;
  archived?: boolean;
  demo: boolean;
};
export type Zone = { id: string; name: string; fee: number; minutes: number; active: boolean };
export type SupportTicket = {
  id: string;
  accountId: string;
  shopId: string;
  subject: string;
  status: string;
  priority: string;
  date: string;
  demo: boolean;
  assignedTo?: string;
  tags?: string[];
  slaMinutes?: number;
  messages: Array<{ id: string; sender: string; body: string; date: string; internal?: boolean }>;
};
export type Notification = {
  id: string;
  accountId: string;
  title: string;
  body: string;
  read: boolean;
  date: string;
  demo: boolean;
  kind?: "mention" | "alert" | "update";
};
export type ActivityLog = {
  id: string;
  accountId: string;
  title: string;
  date: string;
  demo: boolean;
  resource?: string;
  before?: string;
  after?: string;
};
export type PlatformSettings = {
  name: string;
  supportEmail: string;
  commission: number;
  maintenance: boolean;
  paymentAccount: string;
  brandName?: string;
  brandTagline?: string;
  brandColor?: string;
  language?: string;
  timezone?: string;
  passwordPolicy?: string;
  require2fa?: boolean;
  sessionHours?: number;
  orderTemplate?: string;
  supportTemplate?: string;
  maintenanceMessage?: string;
  serviceMaintenance?: Record<string, boolean>;
  configVersion?: number;
  configValues?: Record<string, string | number | boolean>;
  configOverrides?: Array<{
    id: string;
    key: string;
    scope: "business" | "branch";
    targetId: string;
    targetLabel: string;
    value: string | number | boolean;
    updatedBy: string;
    updatedAt: string;
  }>;
  configHistory?: Array<{
    id: string;
    version: number;
    key: string;
    label: string;
    category: string;
    previousValue: string | number | boolean;
    newValue: string | number | boolean;
    reason: string;
    actor: string;
    timestamp: string;
    rollbackOfVersion?: number;
  }>;
  commissionBase?: CommissionBaseConfig;
  commissionHistory?: CommissionHistoryEntry[];
  settlementPolicy?: SettlementPolicy;
};

export type CategoryRecord = {
  id: string;
  name: string;
  icon: string;
  description?: string;
  parentId?: string;
  image?: string;
  kind?: "category" | "cuisine";
  productCount: number;
  active: boolean;
  order: number;
  demo: boolean;
};

export type BusinessMenuCategory = {
  id: string;
  name: string;
  hidden?: boolean;
  order: number;
  productIds: string[];
};

export type BusinessMenu = {
  id: string;
  name: string;
  scope?: "global" | "business";
  businessId?: string;
  branchIds: string[];
  schedule?: string;
  status: "draft" | "published" | "hidden";
  categories: BusinessMenuCategory[];
  updatedAt: string;
  demo?: boolean;
};

export type CatalogCollection = {
  id: string;
  name: string;
  scope: "global" | "business";
  businessId?: string;
  description?: string;
  productIds: string[];
  status: "active" | "hidden";
  updatedAt: string;
  demo?: boolean;
};
export type ReviewTargetType = "product" | "business" | "branch" | "rider" | "platform";

export type ReviewStatus =
  | "published"
  | "pending"
  | "hidden"
  | "flagged"
  | "reported"
  | "rejected"
  | "removed";

export type Review = {
  id: string;
  orderId: string;
  customerId: string;
  businessId: string;
  targetType?: ReviewTargetType;
  productId?: string;
  branchId?: string;
  riderId?: string;
  rating: number;
  comment: string;
  dimensions?: Record<string, number>;
  media?: string[];
  status: ReviewStatus;
  reply?: string;
  officialResponse?: {
    author: string;
    body: string;
    isPlatformAdmin: boolean;
    updatedAt: string;
  };
  reports?: Array<{
    id: string;
    reason: string;
    reporterId: string;
    detail?: string;
    timestamp: string;
  }>;
  moderationHistory?: Array<{
    id: string;
    action: string;
    actor: string;
    previousStatus: string;
    newStatus: string;
    reason?: string;
    timestamp: string;
  }>;
  adminNotes?: Array<{
    id: string;
    author: string;
    text: string;
    createdAt: string;
  }>;
  editHistory?: Array<{
    id: string;
    previousRating: number;
    previousComment: string;
    timestamp: string;
  }>;
  appVersion?: string;
  platform?: "android" | "ios" | "web";
  supportTicketId?: string;
  date: string;
  demo: boolean;
};
export type RiderApplication = { id: string; name: string; phone: string; zone: string; status: "pending" | "approved" | "rejected"; date: string; documents: string[]; demo: boolean };
export type PayoutRunStatus = "draft" | "pending" | "review" | "approved" | "processing" | "paid" | "failed" | "held" | "cancelled";
export type PayoutRun = {
  id: string;
  period: string;
  businessCount: number;
  amount: number;
  status: PayoutRunStatus;
  createdAt: string;
  demo: boolean;
  shopId?: string;
  branchId?: string;
  orderIds?: string[];
  eligibleGross?: number;
  eligibleEarnings?: number;
  commissionDeducted?: number;
  refundDeductions?: number;
  otherAdjustments?: number;
  approvedCredits?: number;
  destinationType?: "bank" | "mobile_money";
  destinationAccount?: string;
  providerRef?: string;
  holdReason?: string;
  approvedBy?: string;
  paidAt?: string;
  notes?: FinancialNote[];
};
export type DisputeStatus =
  | "open"
  | "under_review"
  | "investigating"
  | "evidence_required"
  | "awaiting_provider"
  | "resolved"
  | "rejected"
  | "closed";
export type Dispute = {
  id: string;
  orderId: string;
  customerId: string;
  amount: number;
  type: string;
  status: DisputeStatus;
  priority: string;
  evidence: string;
  date: string;
  demo: boolean;
  paymentId?: string;
  shopId?: string;
  reason?: string;
  assignedTo?: string;
  resolution?: string;
  financialImpact?: string;
  notes?: FinancialNote[];
  updatedAt?: string;
};
export type Campaign = {
  id: string;
  name: string;
  channel: string;
  segment: string;
  subject: string;
  body: string;
  status: string;
  audience: number;
  sentAt?: string;
  demo: boolean;
  objective?: string;
  startsAt?: string;
  endsAt?: string;
  promotionId?: string;
  bannerId?: string;
  budget?: number;
  excludeSegment?: string;
};
export type Banner = {
  id: string;
  title: string;
  subtitle: string;
  image: string;
  slot: string;
  status: string;
  startsAt: string;
  endsAt: string;
  demo: boolean;
  ctaLabel?: string;
  destinationType?: "business" | "product" | "promotion" | "category" | "campaign" | "route";
  destinationId?: string;
  audience?: string;
  priority?: number;
  archived?: boolean;
};
export type Integration = { id: string; name: string; category: string; status: string; description: string; demo: boolean };
export type Incident = { id: string; title: string; severity: string; status: string; duration: string; date: string; demo: boolean };
export type AccessScopeType = "global" | "department" | "assigned" | "zone";
export type CustomRole = {
  id: string;
  name: string;
  description: string;
  permissions: string;
  demo: boolean;
  roleType?: "system" | "custom";
  permissionKeys?: string[];
  accessScope?: AccessScopeType;
  departmentId?: string;
  active?: boolean;
  protected?: boolean;
  createdBy?: string;
  updatedAt?: string;
};
export type RoleAssignmentRecord = {
  id: string;
  memberId: string;
  roleId: string;
  assignedBy: string;
  assignedAt: string;
};
export type AccessAuditRecord = {
  id: string;
  version: number;
  action: string;
  targetType: "role" | "permission" | "assignment" | "scope";
  targetId: string;
  targetLabel: string;
  before: string;
  after: string;
  reason: string;
  actor: string;
  timestamp: string;
};
