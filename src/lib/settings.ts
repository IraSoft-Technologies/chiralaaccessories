import { z } from "zod";
import { SITE_SETTING_KEYS } from "./constants";

export function normalizeSafeHttpUrl(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return "";
  } catch {
    return "";
  }
}

export interface SettingsSectionMeta {
  key: string;
  label: string;
  description: string;
  schema: z.ZodTypeAny;
  defaults: Record<string, unknown>;
}

export const SETTINGS_SECTIONS: SettingsSectionMeta[] = [
  {
    key: SITE_SETTING_KEYS.GENERAL,
    label: "1. General Settings",
    description: "Storefront title, tagline, timezone, language & maintenance toggle.",
    schema: z.object({
      siteName: z.string().trim().min(2).max(120),
      tagline: z.string().trim().max(200),
      timezone: z.string().trim().min(2).max(60),
      defaultLanguage: z.enum(["en", "te", "hi"]),
      maintenanceMode: z.boolean(),
      maintenanceMessage: z.string().trim().max(300),
    }),
    defaults: {
      siteName: "Chirala Accessories",
      tagline: "Premium Retail, Daily Deals & Member Savings",
      timezone: "Asia/Kolkata",
      defaultLanguage: "en",
      maintenanceMode: false,
      maintenanceMessage: "We are upgrading our store. Please check back shortly!",
    },
  },
  {
    key: SITE_SETTING_KEYS.BUSINESS_INFO,
    label: "2. Store & Business Info",
    description: "Legal identity, owner contact, phone, WhatsApp & store address.",
    schema: z.object({
      name: z.string().trim().min(2).max(120),
      owner: z.string().trim().max(100),
      developer: z.string().trim().max(100),
      developerWebsiteUrl: z
        .string()
        .trim()
        .max(300)
        .refine(
          (val) => !val || Boolean(normalizeSafeHttpUrl(val)),
          "Developer Website URL must be a valid http:// or https:// URL"
        )
        .optional()
        .default(""),
      phone: z.string().trim().max(30),
      whatsappNumber: z.string().trim().max(20),
      email: z.string().trim().email(),
      address: z.string().trim().max(300),
      supportHours: z.string().trim().max(120).optional().default("9:00 AM – 8:00 PM IST"),
    }),
    defaults: {
      name: "Chirala Accessories",
      owner: "Mithil",
      developer: "IraSoft Technologies",
      developerWebsiteUrl: "",
      phone: "+91 63003 08778",
      whatsappNumber: "916300308778",
      email: "valivetimithil@gmail.com",
      address: "Main Road, Chirala, Andhra Pradesh 523155",
      supportHours: "9:00 AM – 8:00 PM IST",
    },
  },
  {
    key: SITE_SETTING_KEYS.CURRENCY,
    label: "3. Currency Configuration",
    description: "Display currency code, symbol, decimal precision & formatting.",
    schema: z.object({
      currencyCode: z.enum(["INR", "USD"]),
      symbol: z.string().trim().min(1).max(5),
      decimals: z.coerce.number().int().min(0).max(2),
      roundingMode: z.enum(["NEAREST", "NONE"]),
      locale: z.string().trim().min(2).max(15),
    }),
    defaults: {
      currencyCode: "INR",
      symbol: "₹",
      decimals: 0,
      roundingMode: "NEAREST",
      locale: "en-IN",
    },
  },
  {
    key: SITE_SETTING_KEYS.TAX_GST,
    label: "4. GST & Tax Settings",
    description: "GST registration, inclusive/exclusive pricing & default tax slab.",
    schema: z.object({
      gstEnabled: z.boolean(),
      gstin: z.string().trim().max(20),
      legalBusinessName: z.string().trim().max(150),
      pricesIncludeGst: z.boolean(),
      defaultGstRatePercent: z.coerce.number().min(0).max(28),
      stateCode: z.string().trim().max(5),
    }),
    defaults: {
      gstEnabled: false,
      gstin: "",
      legalBusinessName: "Chirala Accessories",
      pricesIncludeGst: true,
      defaultGstRatePercent: 0,
      stateCode: "37",
    },
  },
  {
    key: SITE_SETTING_KEYS.PAYMENT_SETTINGS,
    label: "5. Payment Gateways",
    description: "Enable/disable COD, Manual UPI & Razorpay (API secrets stay in Vercel env).",
    schema: z.object({
      codEnabled: z.boolean(),
      manualUpiEnabled: z.boolean(),
      razorpayEnabled: z.boolean(),
      directUpiId: z.string().trim().max(120),
      directUpiPayeeName: z.string().trim().max(120),
      codMaxAmount: z.coerce.number().min(0).max(500000),
      manualUpiReservationMinutes: z.coerce.number().int().min(15).max(1440),
    }),
    defaults: {
      codEnabled: true,
      manualUpiEnabled: true,
      razorpayEnabled: true,
      directUpiId: "chiralaaccessories@upi",
      directUpiPayeeName: "Chirala Accessories",
      codMaxAmount: 15000,
      manualUpiReservationMinutes: 120,
    },
  },
  {
    key: SITE_SETTING_KEYS.DELIVERY_SETTINGS,
    label: "6. Shipping Configuration",
    description: "Origin pincode, default courier mode, free shipping threshold & local charges.",
    schema: z.object({
      originPincode: z.string().trim().regex(/^\d{6}$/, "Enter a 6-digit pincode"),
      localDeliveryEnabled: z.boolean(),
      nationwideCourierEnabled: z.boolean(),
      defaultLocalCharge: z.coerce.number().min(0).max(10000),
      freeLocalAboveAmount: z.coerce.number().min(0).max(100000),
      defaultCourierCharge: z.coerce.number().min(0).max(10000),
      freeCourierAboveAmount: z.coerce.number().min(0).max(500000),
    }),
    defaults: {
      originPincode: "523155",
      localDeliveryEnabled: true,
      nationwideCourierEnabled: true,
      defaultLocalCharge: 30,
      freeLocalAboveAmount: 499,
      defaultCourierCharge: 60,
      freeCourierAboveAmount: 1499,
    },
  },
  {
    key: SITE_SETTING_KEYS.SMTP_EMAIL,
    label: "7. SMTP & Email Templates",
    description: "Sender identity & email preferences (SMTP password stays in Vercel env).",
    schema: z.object({
      senderName: z.string().trim().min(2).max(100),
      senderEmail: z.string().trim().email(),
      replyToEmail: z.string().trim().email(),
      otpEmailSubject: z.string().trim().min(4).max(160),
      orderEmailEnabled: z.boolean(),
      flashSaleEmailEnabled: z.boolean(),
    }),
    defaults: {
      senderName: "Chirala Accessories",
      senderEmail: "valivetimithil@gmail.com",
      replyToEmail: "valivetimithil@gmail.com",
      otpEmailSubject: "Your Chirala Accessories verification code",
      orderEmailEnabled: true,
      flashSaleEmailEnabled: true,
    },
  },
  {
    key: SITE_SETTING_KEYS.NOTIFICATIONS_SETTINGS,
    label: "8. Notification Settings",
    description: "Toggle order, payment, dispatch & membership alerts across channels.",
    schema: z.object({
      notifyAdminOnWebsiteOrder: z.boolean(),
      adminAlertWhatsApp: z.string().trim().max(20),
      sendOrderPlacedAlert: z.boolean(),
      sendPaymentConfirmedAlert: z.boolean(),
      sendShipmentDispatchedAlert: z.boolean(),
      sendMembershipExpiryReminder: z.boolean(),
      expiryReminderDaysBefore: z.coerce.number().int().min(1).max(30),
    }),
    defaults: {
      notifyAdminOnWebsiteOrder: true,
      adminAlertWhatsApp: "916300308778",
      sendOrderPlacedAlert: true,
      sendPaymentConfirmedAlert: true,
      sendShipmentDispatchedAlert: true,
      sendMembershipExpiryReminder: true,
      expiryReminderDaysBefore: 3,
    },
  },
  {
    key: SITE_SETTING_KEYS.CUSTOMER_POLICY,
    label: "9. Customer & Account Policies",
    description: "Registration rules, OTP login preferences & marketing consent policy.",
    schema: z.object({
      allowNewRegistrations: z.boolean(),
      loginMethod: z.enum(["EMAIL_OTP", "MOBILE_OTP", "BOTH"]),
      requireConsentCheckbox: z.boolean(),
      autoResubscribeAllowed: z.literal(false),
      guestCartEnabled: z.boolean(),
      privacyPolicySummary: z.string().trim().max(500),
    }),
    defaults: {
      allowNewRegistrations: true,
      loginMethod: "EMAIL_OTP",
      requireConsentCheckbox: true,
      autoResubscribeAllowed: false,
      guestCartEnabled: true,
      privacyPolicySummary: "We respect customer opt-outs and never automatically resubscribe anyone.",
    },
  },
  {
    key: SITE_SETTING_KEYS.SECURITY_AUTH,
    label: "10. Security & Authentication",
    description: "OTP expiry, retry limits, cooldown & session lifetimes.",
    schema: z.object({
      otpExpiryMinutes: z.coerce.number().int().min(1).max(30),
      otpMaxAttempts: z.coerce.number().int().min(2).max(10),
      otpResendCooldownSeconds: z.coerce.number().int().min(15).max(300),
      customerSessionTtlDays: z.coerce.number().int().min(1).max(90),
      adminSessionTtlHours: z.coerce.number().int().min(1).max(72),
      enforceAdminPasswordMinLength: z.coerce.number().int().min(8).max(32),
    }),
    defaults: {
      otpExpiryMinutes: 5,
      otpMaxAttempts: 5,
      otpResendCooldownSeconds: 45,
      customerSessionTtlDays: 30,
      adminSessionTtlHours: 12,
      enforceAdminPasswordMinLength: 10,
    },
  },
  {
    key: SITE_SETTING_KEYS.ROLES_POLICY,
    label: "11. Staff Roles & Permissions",
    description: "Policy defaults for employee accounts & Super Admin protections.",
    schema: z.object({
      requireStrongPasswords: z.boolean(),
      revokeSessionsOnSuspend: z.boolean(),
      auditAllAdminMutations: z.boolean(),
      maxStaffAccounts: z.coerce.number().int().min(1).max(200),
    }),
    defaults: {
      requireStrongPasswords: true,
      revokeSessionsOnSuspend: true,
      auditAllAdminMutations: true,
      maxStaffAccounts: 25,
    },
  },
  {
    key: SITE_SETTING_KEYS.SEO_SETTINGS,
    label: "12. SEO Settings",
    description: "Default page title, meta description, keywords & canonical URL.",
    schema: z.object({
      metaTitle: z.string().trim().min(2).max(120),
      metaDescription: z.string().trim().max(320),
      keywords: z.string().trim().max(300),
      canonicalBaseUrl: z.string().trim().url(),
      robotsIndex: z.boolean(),
    }),
    defaults: {
      metaTitle: "Chirala Accessories | Premium Retail, Flash Sales & Member Savings",
      metaDescription:
        "Shop curated handbags, leather belts, pure desi cow ghee, toys, jewellery & home essentials from Chirala, Andhra Pradesh.",
      keywords: "chirala accessories, handbags, ghee, toys, jewellery, flash sales",
      canonicalBaseUrl: "https://srichiralaaccessories.in",
      robotsIndex: true,
    },
  },
  {
    key: SITE_SETTING_KEYS.SOCIAL_MEDIA,
    label: "13. Social Media Integrations",
    description: "Instagram, Facebook, YouTube & WhatsApp Channel links.",
    schema: z.object({
      whatsappChannelUrl: z.string().trim().max(300),
      instagramUrl: z.string().trim().max(300),
      facebookUrl: z.string().trim().max(300),
      youtubeUrl: z.string().trim().max(300),
      telegramUrl: z.string().trim().max(300),
    }),
    defaults: {
      whatsappChannelUrl: "",
      instagramUrl: "",
      facebookUrl: "",
      youtubeUrl: "",
      telegramUrl: "",
    },
  },
  {
    key: SITE_SETTING_KEYS.HOMEPAGE_CONFIG,
    label: "14. Homepage Configuration",
    description: "Toggle homepage sections & default product counts.",
    schema: z.object({
      showAnnouncementBar: z.boolean(),
      showFlashSalesSection: z.boolean(),
      showCategoriesSection: z.boolean(),
      showNewArrivalsSection: z.boolean(),
      showFeaturedSection: z.boolean(),
      showBestSellersSection: z.boolean(),
      showMembershipBanner: z.boolean(),
      maxProductsPerSection: z.coerce.number().int().min(4).max(24),
    }),
    defaults: {
      showAnnouncementBar: true,
      showFlashSalesSection: true,
      showCategoriesSection: true,
      showNewArrivalsSection: true,
      showFeaturedSection: true,
      showBestSellersSection: true,
      showMembershipBanner: true,
      maxProductsPerSection: 8,
    },
  },
  {
    key: SITE_SETTING_KEYS.FLASH_SALE_CONFIG,
    label: "15. Flash Sale Configuration",
    description: "Default pricing rule, stacking behaviour & reservation window.",
    schema: z.object({
      defaultStackFlashWithMember: z.boolean(),
      defaultPerCustomerLimit: z.coerce.number().int().min(1).max(20),
      stockReservationMinutes: z.coerce.number().int().min(5).max(120),
      autoExpireCampaigns: z.boolean(),
      showCountdownTimer: z.boolean(),
      lowStockThreshold: z.coerce.number().int().min(1).max(50),
    }),
    defaults: {
      defaultStackFlashWithMember: false,
      defaultPerCustomerLimit: 2,
      stockReservationMinutes: 15,
      autoExpireCampaigns: true,
      showCountdownTimer: true,
      lowStockThreshold: 5,
    },
  },
  {
    key: SITE_SETTING_KEYS.ORDER_POLICY,
    label: "16. Order & Cancellation Settings",
    description: "Order prefix, cancellation rules, returns window & WhatsApp checkout.",
    schema: z.object({
      orderPrefix: z.string().trim().min(2).max(10),
      allowCustomerCancellationBeforeShip: z.boolean(),
      returnWindowDays: z.coerce.number().int().min(0).max(60),
      whatsappOrderingEnabled: z.boolean(),
      minOrderAmount: z.coerce.number().min(0).max(50000),
      autoConfirmCod: z.boolean(),
    }),
    defaults: {
      orderPrefix: "CA-ORD",
      allowCustomerCancellationBeforeShip: true,
      returnWindowDays: 7,
      whatsappOrderingEnabled: true,
      minOrderAmount: 0,
      autoConfirmCod: true,
    },
  },
  {
    key: SITE_SETTING_KEYS.INVOICE_SETTINGS,
    label: "17. Invoice Settings",
    description: "Invoice numbering, legal footer notes & signature label.",
    schema: z.object({
      invoicePrefix: z.string().trim().min(2).max(12),
      showGstinOnInvoice: z.boolean(),
      showStorePhoneOnInvoice: z.boolean(),
      footerTerms: z.string().trim().max(400),
      authorizedSignatory: z.string().trim().max(100),
    }),
    defaults: {
      invoicePrefix: "CA-INV",
      showGstinOnInvoice: false,
      showStorePhoneOnInvoice: true,
      footerTerms: "Thank you for shopping with Chirala Accessories! Goods once sold can be exchanged per store policy.",
      authorizedSignatory: "Mithil — Chirala Accessories",
    },
  },
  {
    key: SITE_SETTING_KEYS.BACKUP_MAINTENANCE,
    label: "18. Backup & Maintenance",
    description: "Backup schedule notes & maintenance job configuration.",
    schema: z.object({
      backupFrequencyLabel: z.enum(["DAILY", "WEEKLY", "MANUAL"]),
      retentionDays: z.coerce.number().int().min(7).max(365),
      lastExportedNote: z.string().trim().max(250),
      cronScheduleHint: z.string().trim().max(120),
    }),
    defaults: {
      backupFrequencyLabel: "DAILY",
      retentionDays: 30,
      lastExportedNote: "Supabase automated backups + on-demand JSON config export available below.",
      cronScheduleHint: "Every 15 min POST /api/v1/admin/jobs/tick",
    },
  },
];

export const SETTINGS_SECTION_MAP = new Map(
  SETTINGS_SECTIONS.map((s) => [s.key, s])
);

export function formatCourierTrackingUrl(
  template: string | null | undefined,
  trackingId: string
): string | null {
  if (!template?.trim() || !trackingId.trim()) return null;
  const safeId = encodeURIComponent(trackingId.trim());
  if (template.includes("{trackingId}")) {
    return template.replace(/\{trackingId\}/g, safeId);
  }
  if (template.includes("{awb}")) {
    return template.replace(/\{awb\}/g, safeId);
  }
  return template.trim();
}
