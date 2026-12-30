import type { Product, Vendor, Category } from "@/lib/catalog";
import type { CartItem, Size } from "@/lib/juices";

export type Role = "customer" | "seller" | "delivery" | "super_admin" | "manager";

export type User = {
  id: string;
  email: string;
  verified: boolean;
};

export type CustomerAddressRecord = {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  city: string;
  area: string;
  street: string;
  isDefault: boolean;
  active: boolean;
  updatedAt: string;
};

export type CustomerRestrictionRecord = {
  id: string;
  type: "suspend" | "block" | "activate" | "unblock" | "deactivate";
  reason: string;
  reference?: string;
  actor: string;
  startedAt: string;
  expiresAt?: string;
  status: "active" | "resolved";
};

export type Account = User & {
  status?: "active" | "suspended" | "blocked" | "pending" | "deactivated";
  phoneVerified?: boolean;
  lastActiveAt?: string;
  lastLoginAt?: string;
  failedLoginAttempts?: number;
  activeSessions?: number;
  preferredLanguage?: "EN" | "AM";
  city?: string;
  employeeId?: string;
  jobTitle?: string;
  departmentId?: string;
  accessScope?: "global" | "department" | "assigned" | "zone";
  mfaEnrolled?: boolean;
  forcePasswordChange?: boolean;
  manualSegments?: string[];
  deletionRequestedAt?: string;
  addresses?: CustomerAddressRecord[];
  notes?: Array<{ id: string; author: string; text: string; createdAt: string }>;
  restrictions?: CustomerRestrictionRecord[];
  securityEvents?: Array<{ id: string; label: string; actor: string; timestamp: string }>;
  activityHistory?: Array<{ id: string; action: string; actor: string; detail?: string; timestamp: string }>;
  password: string;
  name: string;
  phone: string;
  roles: Role[];
  createdAt: string;
  cover?: string;
  avatar?: string;
  preferences?: ProfilePreferences;
};

export type ProfilePreferences = { showPhone: boolean; orderUpdates: boolean; offers: boolean; newStores: boolean; email: boolean; sms: boolean };

export type ShoppingState = {
  cart: CartItem[];
  favorites: string[];
  claimedCoupons: string[];
  followedStores: string[];
  orderedName: string;
  hasOrder: boolean;
};

export type OrderStatus = "placed" | "accepted" | "ready" | "picked_up" | "delivered" | "cancelled";

export type OrderItem = {
  productId: string;
  name: string;
  size: Size;
  quantity: number;
  unitPrice: number;
};

export type OrderNote = {
  id: string;
  author: string;
  text: string;
  createdAt: string;
};

export type OrderEvent = {
  id: string;
  label: string;
  description: string;
  actor: string;
  timestamp: string;
  recipient?: string;
};

export type DeliveryLifecycleStatus =
  | "unassigned"
  | "assigned"
  | "picked_up"
  | "in_transit"
  | "delivered"
  | "failed"
  | "cancelled";

export type AssignmentRecord = {
  id: string;
  riderId: string;
  riderName: string;
  previousRiderId?: string;
  previousRiderName?: string;
  reason?: string;
  assignedBy: string;
  timestamp: string;
};

export type DeliveryIssueRecord = {
  id: string;
  category: string;
  description: string;
  evidence?: string;
  status: "open" | "resolved";
  reportedBy: string;
  timestamp: string;
};

export type Order = {
  id: string;
  demo?: boolean;
  /** Parent checkout code (customer-visible #GBT number) for this seller order. */
  parent_code?: string;
  /** Parent checkout id this seller order belongs to. */
  checkout_id?: string;
  assignedBy?: string;
  adminNote?: string;
  notes?: OrderNote[];
  events?: OrderEvent[];
  deliveryStatus?: DeliveryLifecycleStatus;
  assignmentHistory?: AssignmentRecord[];
  deliveryIssues?: DeliveryIssueRecord[];
  deliveryNotes?: OrderNote[];
  deliveryFailedReason?: string;
  discount?: number;
  cancelReason?: string;
  cancelNote?: string;
  cancelledBy?: string;
  updatedAt?: string;
  source?: "marketplace" | "demo";
  paymentReference?: string;
  issue?: string;
  customer_id: string;
  shop_id: string;
  branchId?: string;
  items: OrderItem[];
  status: OrderStatus;
  address: string;
  zone: string;
  payment_method: string;
  subtotal: number;
  delivery_fee: number;
  commissionRate?: number;
  delivery_minutes: number;
  rider_id: string | null;
  request_id?: string;
  request_payload?: string;
  created_at: string;
  /** When the order reached each stage; "assigned" is when a delivery partner was assigned. */
  status_times?: Partial<Record<OrderStatus | "assigned", string>>;
  checkout?: {
    name: string;
    phone: string;
    location: { lat: number; lng: number; address: string } | null;
    provider: string | null;
    receipt: string | null;
    paymentStatus: "PENDING" | "PENDING_VERIFICATION" | "PAID" | "FAILED" | "CANCELLED" | "REJECTED";
    rating?: number;
  };
};

export type RiderVehicle = {
  id: string;
  type: "motorcycle" | "bicycle" | "car" | "other";
  brandModel: string;
  plateNumber: string;
  color?: string;
  insuranceRef?: string;
  active: boolean;
  verified: boolean;
  addedAt: string;
};

export type RiderDocument = {
  id: string;
  type: "national_id" | "driving_licence" | "vehicle_registration" | "vehicle_insurance" | "profile_photo";
  label: string;
  reference?: string;
  expiryDate?: string;
  status: "verified" | "pending" | "rejected" | "expired" | "missing";
  reason?: string;
  reviewer?: string;
  reviewedAt?: string;
};

export type RiderAvailabilityState = "available" | "on_delivery" | "offline" | "temporarily_unavailable" | "restricted";

export type Rider = {
  id: string;
  name: string;
  email: string;
  phone?: string;
  address?: string;
  emergencyContact?: string;
  preferredLanguage?: "EN" | "AM";
  accountId?: string;
  online?: boolean;
  availabilityState?: RiderAvailabilityState;
  zone?: string;
  zones?: string[];
  active: boolean;
  accountStatus?: "active" | "suspended" | "pending" | "deactivated";
  verificationStatus?: "pending" | "approved" | "rejected";
  vehicles?: RiderVehicle[];
  documents?: RiderDocument[];
  notes?: Array<{ id: string; author: string; text: string; createdAt: string }>;
  restrictions?: Array<{ id: string; type: string; reason: string; actor: string; timestamp: string }>;
  history?: Array<{ id: string; action: string; actor: string; detail?: string; timestamp: string }>;
  securityEvents?: Array<{ id: string; label: string; actor: string; timestamp: string }>;
  createdAt?: string;
};

export type SellerApplication = {
  status?: "pending" | "approved" | "rejected" | "changes_requested";
  reviewedBy?: string;
  reviewedAt?: string;
  note?: string;
  vendorId?: string;
  id: string;
  business: string;
  contact: string;
  email?: string;
  phone: string;
  type: string;
  location: string;
  createdAt: string;
};

export type AppData = {
  version: 3;
  demoOrders: Order[];
  payments: import("./dashboard/types").Payment[];
  refunds: import("./dashboard/types").Refund[];
  settlements: import("./dashboard/types").Settlement[];
  riderEarnings: import("./dashboard/types").RiderEarning[];
  promotions: import("./dashboard/types").Promotion[];
  zones: import("./dashboard/types").Zone[];
  supportTickets: import("./dashboard/types").SupportTicket[];
  notifications: import("./dashboard/types").Notification[];
  activityLogs: import("./dashboard/types").ActivityLog[];
  platformSettings: import("./dashboard/types").PlatformSettings;
  accounts: Account[];
  vendors: Vendor[];
  products: Product[];
  orders: Order[];
  riders: Rider[];
  shoppingByUser: Record<string, ShoppingState>;
  sellerApplications: SellerApplication[];
  superAdmin: SuperAdminState;
};

export type SuperAdminState = {
  orders: Order[];
  accounts: Account[];
  vendors: Vendor[];
  products: Product[];
  riders: Rider[];
  payments: import("./dashboard/types").Payment[];
  refunds: import("./dashboard/types").Refund[];
  settlements: import("./dashboard/types").Settlement[];
  riderEarnings: import("./dashboard/types").RiderEarning[];
  promotions: import("./dashboard/types").Promotion[];
  supportTickets: import("./dashboard/types").SupportTicket[];
  notifications: import("./dashboard/types").Notification[];
  activityLogs: import("./dashboard/types").ActivityLog[];
  sellerApplications: SellerApplication[];
  reviews: import("./dashboard/types").Review[];
  categories: import("./dashboard/types").CategoryRecord[];
  menus?: import("./dashboard/types").BusinessMenu[];
  collections?: import("./dashboard/types").CatalogCollection[];
  dismissedHealthIssues?: string[];
  riderApplications: import("./dashboard/types").RiderApplication[];
  payoutRuns: import("./dashboard/types").PayoutRun[];
  disputes: import("./dashboard/types").Dispute[];
  campaigns: import("./dashboard/types").Campaign[];
  banners: import("./dashboard/types").Banner[];
  broadcasts?: import("./dashboard/types").GrowthBroadcast[];
  homeSections?: import("./dashboard/types").HomeSection[];
  coupons?: import("./dashboard/types").CouponRecord[];
  integrations: import("./dashboard/types").Integration[];
  incidents: import("./dashboard/types").Incident[];
  customRoles: import("./dashboard/types").CustomRole[];
  rbacVersion?: number;
  roleAssignments?: import("./dashboard/types").RoleAssignmentRecord[];
  accessAuditLogs?: import("./dashboard/types").AccessAuditRecord[];
  departments?: Array<{ id: string; name: string; managerId?: string; active: boolean; description?: string }>;
  teamInvitations?: Array<{
    id: string;
    name: string;
    email: string;
    role: "super_admin" | "manager";
    departmentId: string;
    jobTitle?: string;
    accessScope: "global" | "department" | "assigned" | "zone";
    status: "pending" | "accepted" | "expired" | "revoked";
    createdAt: string;
    expiresAt: string;
    invitedBy: string;
  }>;
};

export type Preferences = {
  language: "EN" | "AM";
  location: string;
  landmark: string;
  zone: string;
  onboardingComplete: boolean;
};

export type ProductInput = {
  name: string;
  price: number;
  image: string;
  category: Category;
};

export type PlaceOrderInput = {
  customerId: string;
  items: Array<{ productId: string; size: Size; quantity: number; unitPrice: number }>;
  address: string;
  zone: string;
  payment: string;
  requestId: string;
  promo?: string;
  payload?: string;
};
