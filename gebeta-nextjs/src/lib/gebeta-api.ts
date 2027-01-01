import { apiRequest } from "./api-client";

export type ApiUser = {
  id: string;
  email: string;
  phone: string | null;
  name: string;
  verified: boolean;
  status: string;
  roles: string[];
  createdAt: string;
};

export type ApiBusiness = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  ownerId: string | null;
  status: string;
  deliveryFee: number;
  deliveryMinutes?: number;
  cover?: string | null;
  address?: string | null;
};

export type ApiProduct = {
  id: string;
  businessId: string;
  categoryId: string | null;
  name: string;
  amharicName?: string | null;
  description: string | null;
  price: number;
  originalPrice?: number | null;
  image?: string | null;
  family?: string | null;
  sizePrices?: string | null;
  sold?: number;
  rating?: number | null;
  reviewCount?: number;
  stock?: number | null;
  available: boolean;
  business?: Pick<ApiBusiness, "id" | "slug" | "name" | "deliveryFee">;
  category?: { id: string; slug: string; name: string } | null;
};

export type ApiOrderStatusEvent = {
  id: string;
  orderId: string;
  status: string;
  actorId: string | null;
  note: string | null;
  createdAt: string;
};

export type ApiOrderItem = {
  id: string;
  orderId: string;
  productId: string;
  businessId: string;
  name: string;
  image: string | null;
  size: string | null;
  quantity: number;
  unitPrice: number;
  sellerDiscount: number;
  gebetaDiscount: number;
  finalPrice: number;
  promotionId: string | null;
  currency: string;
};

export type ApiSellerOrder = {
  id: string;
  requestId: string;
  customerId: string;
  businessId: string;
  checkoutId: string | null;
  status: "placed" | "accepted" | "ready" | "picked_up" | "delivered" | "cancelled";
  address: string;
  zone: string;
  paymentMethod: string;
  paymentStatus: string;
  subtotal: number;
  deliveryFee: number;
  discount: number;
  serviceFee: number;
  total: number;
  deliveryMinutes: number;
  cancelReason?: string | null;
  cancelledBy?: string | null;
  riderId?: string | null;
  createdAt: string;
  items: ApiOrderItem[];
  statusEvents: ApiOrderStatusEvent[];
  checkout?: ApiCheckoutSummary | null;
};

export type ApiCheckoutSummary = {
  id: string;
  parentCode: string;
  customerId: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  paymentProvider: string | null;
  customerName: string;
  customerPhone: string;
  address: string;
  zone: string;
  subtotal: number;
  deliveryFee: number;
  discount: number;
  serviceFee: number;
  total: number;
  createdAt: string;
};

export type ApiCheckout = ApiCheckoutSummary & {
  requestId: string;
  requestHash: string;
  customerName: string;
  customerPhone: string;
  locationLat: number | null;
  locationLng: number | null;
  promoCode: string | null;
  rating?: number | null;
  updatedAt: string;
  orders: ApiSellerOrder[];
};

export type ApiPayment = {
  id: string;
  checkoutId: string | null;
  orderId: string;
  provider: string;
  amount: number;
  status: "PENDING" | "PENDING_VERIFICATION" | "PAID" | "REJECTED" | "REFUNDED" | "PARTIALLY_REFUNDED";
  reference: string | null;
  receiptPath?: string | null;
  receiptMimeType?: string | null;
  receiptSize?: number | null;
  receiptProvider?: string | null;
  reviewedById?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ApiRefund = {
  id: string;
  orderId: string;
  checkoutId: string | null;
  paymentId: string | null;
  amount: number;
  reason: string;
  status: "requested" | "approved" | "rejected" | "completed";
  processedById: string | null;
  createdAt: string;
};

export type ApiPromotion = {
  id: string;
  code: string;
  title: string;
  discountType: "percent" | "fixed";
  discountValue: number;
  businessId: string | null;
  minSubtotal: number;
  maxUses: number | null;
  active: boolean;
  expiresAt: string | null;
  createdAt: string;
};

export type ApiCampaign = {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  audience: "all" | "customers" | "new_customers";
  status: "draft" | "active" | "paused" | "ended";
  startsAt: string | null;
  endsAt: string | null;
  sortOrder: number;
  createdAt: string;
};

export type ApiBanner = {
  id: string;
  campaignId: string | null;
  title: string;
  subtitle: string | null;
  imageUrl: string | null;
  ctaLabel: string | null;
  ctaHref: string | null;
  placement: "home_hero" | "home_strip" | "deals";
  active: boolean;
  sortOrder: number;
  createdAt: string;
};

export type ApiFeeConfig = {
  id: string;
  key: string;
  serviceFee: number;
  currency: string;
};

export type ApiNotification = {
  id: string;
  userId: string;
  type: string | null;
  title: string;
  body: string;
  data: string | null;
  read: boolean;
  readAt: string | null;
  createdAt: string;
};

export type ApiQuoteGroup = {
  businessId: string;
  businessName: string;
  subtotal: number;
  deliveryFee: number;
  discount: number;
  serviceFee: number;
  total: number;
  deliveryMinutes: number;
  items: Array<{ productId: string; businessId: string; name: string; image: string | null; size: string | null; quantity: number; unitPrice: number; currency: string }>;
};

export type ApiQuote = {
  groups: ApiQuoteGroup[];
  subtotal: number;
  deliveryFee: number;
  discount: number;
  serviceFee: number;
  total: number;
  deliveryMinutes: number;
  currency: string;
};

export type ApiTrackedCheckout = {
  number: string;
  status: string;
  rider: string | null;
  created_at: string;
  status_times: Record<string, string>;
  delivery_minutes: number;
  sellerCount: number;
  zone: string;
  itemCount: number;
  ownCheckoutId: string | null;
  paymentStatus: string;
};

export type ApiCartLine = { productId: string; size?: "S" | "M" | "L" | null; quantity: number };

export type ApiPlaceOrderInput = {
  requestId: string;
  address: string;
  zone: string;
  customerName: string;
  customerPhone: string;
  location?: { lat: number; lng: number } | null;
  paymentMethod: "Chapa" | "Direct Bank Transfer" | "Telebirr" | "CBE Birr" | "Cash on delivery";
  paymentProvider?: string | null;
  promoCode?: string | null;
  items: ApiCartLine[];
};

export const gebetaApi = {
  auth: {
    me: () => apiRequest<{ user: ApiUser }>("/auth/me"),
    register: (input: { name: string; email: string; phone?: string | null; password: string }) =>
      apiRequest<{ user: ApiUser; verificationCodeForDev?: string }>("/auth/register", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    login: (input: { email: string; password: string }) =>
      apiRequest<{ user: ApiUser; expiresAt: string }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ ...input, clientType: "web" }),
      }),
    loginWithGoogle: (idToken: string) =>
      apiRequest<{ user: ApiUser; expiresAt: string }>("/auth/google", {
        method: "POST",
        body: JSON.stringify({ idToken, clientType: "web" }),
      }),
    logout: () =>
      apiRequest<{ loggedOut: boolean }>("/auth/logout", {
        method: "POST",
      }),
  },
  catalog: {
    listVendors: () => apiRequest<{ vendors: ApiBusiness[] }>("/vendors"),
    updateVendor: (
      businessId: string,
      input: Partial<{
        name: string;
        description: string | null;
        deliveryFee: number;
        deliveryMinutes: number;
        cover: string | null;
        address: string | null;
        status: "pending" | "active" | "suspended";
      }>,
    ) =>
      apiRequest<{ business: ApiBusiness }>(`/vendors/${encodeURIComponent(businessId)}`, {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
    listProducts: (filter?: { businessId?: string; categoryId?: string }) => {
      const params = new URLSearchParams();
      if (filter?.businessId) params.set("businessId", filter.businessId);
      if (filter?.categoryId) params.set("categoryId", filter.categoryId);
      const qs = params.toString();
      return apiRequest<{ products: ApiProduct[] }>(`/products${qs ? `?${qs}` : ""}`);
    },
    createProduct: (input: {
      businessId: string;
      categoryId?: string | null;
      name: string;
      description?: string | null;
      price: number;
      available?: boolean;
    }) =>
      apiRequest<{ product: ApiProduct }>("/products/create", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    updateProduct: (productId: string, input: Partial<{
      name: string;
      description: string | null;
      price: number;
      originalPrice: number | null;
      categoryId: string | null;
      image: string | null;
      amharicName: string | null;
      family: string | null;
      sizePrices: Record<string, number> | null;
      stock: number | null;
      available: boolean;
    }>) =>
      apiRequest<{ product: ApiProduct }>(`/products/${productId}`, {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
    deleteProduct: (productId: string) =>
      apiRequest<{ deleted: boolean }>(`/products/${productId}`, { method: "DELETE" }),
    updateBusiness: (businessId: string, input: Partial<{
      name: string;
      description: string | null;
      deliveryFee: number;
      deliveryMinutes: number;
      cover: string | null;
    }>) =>
      apiRequest<{ business: ApiBusiness }>(`/vendors/${businessId}`, {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
    applySeller: (input: { businessName: string; description?: string | null }) =>
      apiRequest<{ application: unknown }>("/vendors/apply", {
        method: "POST",
        body: JSON.stringify(input),
      }),
  },
  checkout: {
    quote: (input: { zone: string; promoCode?: string | null; items: ApiCartLine[] }) =>
      apiRequest<{ quote: ApiQuote; promotion: { code: string; valid: boolean; message: string } }>("/checkout/quote", {
        method: "POST",
        body: JSON.stringify(input),
      }),
  },
  orders: {
    listMine: () => apiRequest<{ checkouts: ApiCheckout[] }>("/orders"),
    place: (input: ApiPlaceOrderInput) =>
      apiRequest<{ checkout: ApiCheckout; orders: ApiSellerOrder[]; payment: ApiPayment }>("/orders", {
        method: "POST",
        headers: { "Idempotency-Key": input.requestId },
        body: JSON.stringify(input),
      }),
    get: (idOrCode: string) => apiRequest<{ checkout: ApiCheckout; orders: ApiSellerOrder[]; payment: ApiPayment | null }>(`/orders/${idOrCode}`),
    tracking: (idOrCode: string) =>
      apiRequest<{ tracking: import("@/server/delivery/tracking-domain").CheckoutTrackingSnapshotDTO }>(
        `/orders/${encodeURIComponent(idOrCode)}/tracking`,
      ),
    cancel: (id: string, reason: string) =>
      apiRequest<{ checkout: ApiCheckout }>(`/orders/${id}/cancel`, {
        method: "POST",
        body: JSON.stringify({ reason }),
      }),
    transitionStatus: (orderId: string, input: { status: string; note?: string; reason?: string }) =>
      apiRequest<{ order: ApiSellerOrder }>(`/orders/${orderId}/status`, {
        method: "POST",
        body: JSON.stringify(input),
      }),
    trackByCode: (code: string) => apiRequest<{ tracked: ApiTrackedCheckout }>(`/track?code=${encodeURIComponent(code)}`),
  },
  payments: {
    getForCheckout: (checkoutId: string) => apiRequest<{ payment: ApiPayment }>(`/payments?checkoutId=${encodeURIComponent(checkoutId)}`),
    get: (paymentId: string) => apiRequest<{ payment: ApiPayment }>(`/payments/${paymentId}`),
    initializeChapa: (input: { checkoutId: string; returnUrl?: string | null }) =>
      apiRequest<{
        alreadyPaid: boolean;
        checkoutId: string;
        parentCode: string;
        paymentId: string;
        txRef: string | null;
        checkoutUrl: string | null;
        amount: number;
        currency: string;
        status: string;
      }>("/payments/chapa/initialize", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    verifyChapa: (input: { txRef?: string | null; checkoutId?: string | null }) =>
      apiRequest<{
        success: boolean;
        alreadyVerified: boolean;
        isTemporary?: boolean;
        status: "PAID" | "PENDING" | "FAILED" | "CANCELLED";
        checkoutId: string;
        parentCode: string;
        paymentId: string;
        txRef: string;
        amount: number;
        currency: string;
        message: string;
      }>("/payments/chapa/verify", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    uploadReceipt: (input: {
      checkoutId: string;
      receiptBase64: string;
      mimeType: "image/jpeg" | "image/png" | "application/pdf";
      provider?: string | null;
      reference?: string | null;
    }) =>
      apiRequest<{ payment: ApiPayment }>("/payments/receipt", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    verify: (input: { paymentId: string; approve: boolean }) =>
      apiRequest<{ payment: ApiPayment }>("/payments/verify", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    requestRefund: (input: { checkoutId: string; amount: number; reason: string }) =>
      apiRequest<{ refund: ApiRefund }>("/payments/refund", {
        method: "POST",
        body: JSON.stringify(input),
      }),
  },
  seller: {
    listOrders: () => apiRequest<{ orders: ApiSellerOrder[] }>("/seller/orders"),
    getOrder: (orderId: string) => apiRequest<{ order: ApiSellerOrder }>(`/seller/orders/${orderId}`),
  },
  admin: {
    listCheckouts: (filter?: { paymentStatus?: string; status?: string }) => {
      const params = new URLSearchParams();
      if (filter?.paymentStatus) params.set("paymentStatus", filter.paymentStatus);
      if (filter?.status) params.set("status", filter.status);
      const qs = params.toString();
      return apiRequest<{ checkouts: ApiCheckout[] }>(`/admin/orders${qs ? `?${qs}` : ""}`);
    },
    listRiders: () =>
      apiRequest<{
        riders: Array<{
          id: string;
          accountId: string;
          name: string;
          email: string;
          active: boolean;
          online: boolean;
          zone: string;
          createdAt: string;
        }>;
      }>("/admin/riders"),
    listRefunds: () => apiRequest<{ refunds: ApiRefund[] }>("/admin/refunds"),
    rejectRefund: (refundId: string, reason?: string) =>
      apiRequest<{ refund: ApiRefund }>(`/admin/refunds?action=reject`, {
        method: "POST",
        body: JSON.stringify({ refundId, reason }),
      }),
    approveRefund: (refundId: string) =>
      apiRequest<{ refund: ApiRefund }>("/admin/refunds/approve", {
        method: "POST",
        body: JSON.stringify({ refundId }),
      }),
    approveApplication: (applicationId: string) =>
      apiRequest<{ application: unknown; business: unknown }>("/admin/applications/approve", {
        method: "POST",
        body: JSON.stringify({ applicationId }),
      }),
    moderateReview: (input: { reviewId: string; status: "approved" | "hidden" | "removed" }) =>
      apiRequest<{ review: unknown }>("/admin/reviews/moderate", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    getFees: () => apiRequest<{ config: ApiFeeConfig }>("/admin/fees"),
    updateFees: (serviceFee: number) =>
      apiRequest<{ config: ApiFeeConfig }>("/admin/fees", {
        method: "POST",
        body: JSON.stringify({ serviceFee }),
      }),
  },
  promotions: {
    list: (includeInactive?: boolean) =>
      apiRequest<{ promotions: ApiPromotion[] }>(`/promotions${includeInactive ? "?includeInactive=true" : ""}`),
    create: (input: {
      code: string;
      title: string;
      discountType: "percent" | "fixed";
      discountValue: number;
      businessId?: string | null;
      minSubtotal?: number;
      maxUses?: number | null;
      expiresAt?: string | null;
    }) =>
      apiRequest<{ promotion: ApiPromotion }>("/promotions", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    update: (input: {
      promotionId: string;
      title?: string;
      discountValue?: number;
      minSubtotal?: number;
      maxUses?: number | null;
      active?: boolean;
      expiresAt?: string | null;
    }) =>
      apiRequest<{ promotion: ApiPromotion }>("/promotions/update", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    redeem: (input: { code: string; subtotal: number; orderId?: string }) =>
      apiRequest<{ promo: ApiPromotion; redemption: unknown; discount: number }>("/promotions/redeem", {
        method: "POST",
        body: JSON.stringify(input),
      }),
  },
  campaigns: {
    list: () => apiRequest<{ campaigns: ApiCampaign[] }>("/campaigns"),
    create: (input: {
      slug: string;
      title: string;
      subtitle?: string | null;
      audience?: "all" | "customers" | "new_customers";
      status?: "draft" | "active" | "paused" | "ended";
      startsAt?: string | null;
      endsAt?: string | null;
      sortOrder?: number;
    }) =>
      apiRequest<{ campaign: ApiCampaign }>("/campaigns", {
        method: "POST",
        body: JSON.stringify(input),
      }),
  },
  banners: {
    list: (placement?: "home_hero" | "home_strip" | "deals") =>
      apiRequest<{ banners: ApiBanner[] }>(`/banners${placement ? `?placement=${encodeURIComponent(placement)}` : ""}`),
    create: (input: {
      campaignId?: string | null;
      title: string;
      subtitle?: string | null;
      imageUrl?: string | null;
      ctaLabel?: string | null;
      ctaHref?: string | null;
      placement?: "home_hero" | "home_strip" | "deals";
      active?: boolean;
      sortOrder?: number;
    }) =>
      apiRequest<{ banner: ApiBanner }>("/banners", {
        method: "POST",
        body: JSON.stringify(input),
      }),
  },
  deliveries: {
    listMine: () => apiRequest<{ deliveries: unknown[] }>("/deliveries"),
    assign: (input: {
      orderId: string;
      riderId: string;
      lat?: number | null;
      lng?: number | null;
      accuracy?: number | null;
    }) =>
      apiRequest<{ assignment: unknown }>("/deliveries/assign", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    sendLocation: (input: {
      assignmentId?: string;
      orderId?: string;
      lat: number;
      lng: number;
      accuracy?: number | null;
      heading?: number | null;
      speed?: number | null;
      recordedAt?: string | null;
    }) =>
      apiRequest<{ ping: unknown }>("/deliveries/location", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    latestLocation: (orderId: string) => apiRequest<{ location: unknown }>(`/deliveries/location?orderId=${encodeURIComponent(orderId)}`),
  },
  reviews: {
    listApproved: (targetType: "product" | "business" | "rider", targetId: string) =>
      apiRequest<{ reviews: unknown[] }>(
        `/reviews?targetType=${encodeURIComponent(targetType)}&targetId=${encodeURIComponent(targetId)}`,
      ),
    submit: (input: { targetType: "product" | "business" | "rider"; targetId: string; rating: number; text: string }) =>
      apiRequest<{ review: unknown }>("/reviews", {
        method: "POST",
        body: JSON.stringify(input),
      }),
  },
  support: {
    createTicket: (input: { subject: string; message: string }) =>
      apiRequest<{ ticket: unknown }>("/support/tickets", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    reply: (input: { ticketId: string; body: string }) =>
      apiRequest<{ message: unknown }>("/support/tickets/reply", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    listTickets: () => apiRequest<{ tickets: unknown[] }>("/support/tickets"),
  },
  notifications: {
    list: (limit = 20) =>
      apiRequest<{ notifications: ApiNotification[]; total: number; unreadCount: number }>(`/notifications?limit=${limit}`),
    unreadCount: () => apiRequest<{ unreadCount: number }>("/notifications/unread-count"),
    markRead: (notificationId: string) =>
      apiRequest<{ read: boolean }>(`/notifications/${encodeURIComponent(notificationId)}/read`, {
        method: "POST",
      }),
    readAll: () => apiRequest<{ updatedCount: number }>("/notifications/read-all", { method: "POST" }),
  },
};
