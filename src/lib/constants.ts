export const APP_BRAND = {
  name: "Chirala Accessories",
  tagline: "Premium Retail, Daily Deals & Member Savings",
  developer: "IraSoft Technologies",
  city: "Chirala",
  state: "Andhra Pradesh",
  pincode: "523155",
  country: "India",
  colors: {
    navy: "#142B4A",
    white: "#FFFFFF",
    gold: "#D6AD62",
    lightGrey: "#F3F5F8",
    darkText: "#202936",
  },
} as const;

export const COOKIES = {
  customerSession: "ca_customer_session",
  adminSession: "ca_admin_session",
  guestCart: "ca_guest_cart",
} as const;

export const ADMIN_ROLE_CODES = {
  SUPER_ADMIN: "SUPER_ADMIN",
  PRODUCT_MANAGER: "PRODUCT_MANAGER",
  ORDER_MANAGER: "ORDER_MANAGER",
  INVENTORY_MANAGER: "INVENTORY_MANAGER",
  ACCOUNTS_MANAGER: "ACCOUNTS_MANAGER",
  SUPPORT_STAFF: "SUPPORT_STAFF",
} as const;

export const PERMISSIONS = {
  DASHBOARD_VIEW: "dashboard.view",
  PRODUCTS_VIEW: "products.view",
  PRODUCTS_MANAGE: "products.manage",
  CATEGORIES_MANAGE: "categories.manage",
  INVENTORY_VIEW: "inventory.view",
  INVENTORY_MANAGE: "inventory.manage",
  FLASH_SALES_MANAGE: "flash_sales.manage",
  ORDERS_VIEW: "orders.view",
  ORDERS_MANAGE: "orders.manage",
  CUSTOMERS_VIEW: "customers.view",
  CUSTOMERS_MANAGE: "customers.manage",
  MEMBERSHIPS_MANAGE: "memberships.manage",
  PAYMENTS_VIEW: "payments.view",
  PAYMENTS_VERIFY: "payments.verify",
  REFUNDS_MANAGE: "refunds.manage",
  DELIVERY_MANAGE: "delivery.manage",
  PROMOTIONS_MANAGE: "promotions.manage",
  WHATSAPP_MANAGE: "whatsapp.manage",
  NOTIFICATIONS_MANAGE: "notifications.manage",
  REPORTS_VIEW: "reports.view",
  SETTINGS_MANAGE: "settings.manage",
  ADMIN_USERS_MANAGE: "admin_users.manage",
  AUDIT_LOGS_VIEW: "audit_logs.view",
} as const;

export const ALL_PERMISSIONS = Object.values(PERMISSIONS);

export const ROLE_PERMISSION_MATRIX: Record<string, string[]> = {
  [ADMIN_ROLE_CODES.SUPER_ADMIN]: ALL_PERMISSIONS,
  [ADMIN_ROLE_CODES.PRODUCT_MANAGER]: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.PRODUCTS_VIEW,
    PERMISSIONS.PRODUCTS_MANAGE,
    PERMISSIONS.CATEGORIES_MANAGE,
    PERMISSIONS.FLASH_SALES_MANAGE,
    PERMISSIONS.PROMOTIONS_MANAGE,
  ],
  [ADMIN_ROLE_CODES.ORDER_MANAGER]: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.ORDERS_VIEW,
    PERMISSIONS.ORDERS_MANAGE,
    PERMISSIONS.CUSTOMERS_VIEW,
    PERMISSIONS.DELIVERY_MANAGE,
    PERMISSIONS.WHATSAPP_MANAGE,
  ],
  [ADMIN_ROLE_CODES.INVENTORY_MANAGER]: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.PRODUCTS_VIEW,
    PERMISSIONS.INVENTORY_VIEW,
    PERMISSIONS.INVENTORY_MANAGE,
  ],
  [ADMIN_ROLE_CODES.ACCOUNTS_MANAGER]: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.ORDERS_VIEW,
    PERMISSIONS.PAYMENTS_VIEW,
    PERMISSIONS.PAYMENTS_VERIFY,
    PERMISSIONS.REFUNDS_MANAGE,
    PERMISSIONS.MEMBERSHIPS_MANAGE,
    PERMISSIONS.REPORTS_VIEW,
  ],
  [ADMIN_ROLE_CODES.SUPPORT_STAFF]: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.ORDERS_VIEW,
    PERMISSIONS.CUSTOMERS_VIEW,
    PERMISSIONS.WHATSAPP_MANAGE,
    PERMISSIONS.NOTIFICATIONS_MANAGE,
  ],
};

export const ORDER_STATUS_TRANSITIONS: Record<string, string[]> = {
  PENDING: ["CONFIRMED", "PROCESSING", "CANCELLED", "PAYMENT_FAILED"],
  CONFIRMED: ["PROCESSING", "PACKED", "CANCELLED"],
  PROCESSING: ["PACKED", "CANCELLED"],
  PACKED: ["SHIPPED", "OUT_FOR_DELIVERY", "CANCELLED"],
  SHIPPED: ["OUT_FOR_DELIVERY", "DELIVERED", "RETURNED"],
  OUT_FOR_DELIVERY: ["DELIVERED", "RETURNED"],
  DELIVERED: ["RETURNED"],
  CANCELLED: ["REFUNDED"],
  PAYMENT_FAILED: ["PENDING", "CANCELLED"],
  RETURNED: ["REFUNDED"],
  REFUNDED: [],
};

export const SITE_SETTING_KEYS = {
  BUSINESS_INFO: "business_info",
  PRICING_RULES: "pricing_rules",
  PAYMENT_SETTINGS: "payment_settings",
  DELIVERY_SETTINGS: "delivery_settings",
  WHATSAPP_SETTINGS: "whatsapp_settings",
  NOTIFICATIONS_SETTINGS: "notifications_settings",
} as const;
