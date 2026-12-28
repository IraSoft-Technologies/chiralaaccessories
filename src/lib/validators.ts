import { z } from "zod";
import { normalizeIndianMobile } from "./utils";

export const uuidSchema = z.string().uuid("Invalid identifier");

export const indianMobileSchema = z
  .string()
  .min(10, "Enter a valid 10-digit mobile number")
  .transform((v) => normalizeIndianMobile(v))
  .refine((v) => /^[6-9]\d{9}$/.test(v), {
    message: "Enter a valid 10-digit Indian mobile number",
  });

export const pincodeSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, "Enter a valid 6-digit Indian pincode");

export const moneySchema = z.coerce
  .number()
  .finite()
  .nonnegative("Amount must be 0 or greater")
  .max(99_999_999.99, "Amount exceeds maximum allowed");

export const positiveIntSchema = z.coerce
  .number()
  .int()
  .positive("Quantity must be at least 1")
  .max(10_000);

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Enter a valid email address")
  .max(180, "Email address is too long");

export const sendOtpSchema = z.object({
  email: emailSchema,
  purpose: z.enum(["LOGIN", "REGISTER"]).default("LOGIN"),
});

export const verifyOtpSchema = z.object({
  email: emailSchema,
  otp: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit OTP"),
  fullName: z.string().trim().min(2).max(120).optional(),
  mobileNumber: indianMobileSchema.optional().or(z.literal("")),
  marketingOptIn: z.boolean().optional(),
});

export const adminLoginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(6, "Password is required").max(200),
});

export const addressSchema = z.object({
  label: z.string().trim().min(1).max(40).default("Home"),
  recipientName: z.string().trim().min(2, "Recipient name is required").max(120),
  mobileNumber: indianMobileSchema,
  line1: z.string().trim().min(4, "Address line 1 is required").max(200),
  line2: z.string().trim().max(200).optional().or(z.literal("")),
  landmark: z.string().trim().max(160).optional().or(z.literal("")),
  city: z.string().trim().min(2, "City is required").max(100),
  state: z.string().trim().min(2, "State is required").max(100),
  pincode: pincodeSchema,
  country: z.string().trim().default("India"),
  isDefault: z.boolean().optional().default(false),
});

export const categorySchema = z.object({
  parentId: z.string().uuid().nullable().optional(),
  name: z.string().trim().min(2).max(100),
  slug: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(1000).optional().nullable(),
  imageUrl: z.string().trim().max(500).optional().nullable(),
  displayOrder: z.coerce.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
});

export const productVariantInputSchema = z.object({
  id: z.string().uuid().optional(),
  sku: z.string().trim().min(2).max(60),
  label: z.string().trim().min(1).max(100),
  color: z.string().trim().max(50).optional().nullable(),
  size: z.string().trim().max(50).optional().nullable(),
  mrp: moneySchema.optional().nullable(),
  regularPrice: moneySchema.optional().nullable(),
  memberPrice: moneySchema.optional().nullable(),
  isActive: z.boolean().optional().default(true),
});

export const productSchema = z.object({
  productCode: z.string().trim().min(2).max(40),
  sku: z.string().trim().min(2).max(60),
  categoryId: z.string().uuid("Select a valid category"),
  name: z.string().trim().min(2).max(180),
  slug: z.string().trim().min(2).max(200).optional(),
  shortDescription: z.string().trim().max(320).optional().nullable(),
  description: z.string().trim().min(5, "Description is required"),
  specifications: z.record(z.string(), z.string()).optional().nullable(),
  brand: z.string().trim().max(100).optional().nullable(),
  mrp: moneySchema.refine((v) => v > 0, "MRP must be greater than 0"),
  regularPrice: moneySchema.refine((v) => v > 0, "Regular price must be greater than 0"),
  memberPrice: moneySchema.refine((v) => v > 0, "Member price must be greater than 0"),
  costPrice: moneySchema.optional().nullable(),
  weightGrams: z.coerce.number().int().positive().max(100_000).optional().nullable(),
  gstRatePercent: z.coerce.number().min(0).max(28).default(0),
  trackInventory: z.boolean().default(true),
  codEligible: z.boolean().default(true),
  initialStock: z.coerce.number().int().min(0).default(0),
  reorderLevel: z.coerce.number().int().min(0).default(5),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).default("DRAFT"),
  isFeatured: z.boolean().default(false),
  isBestSeller: z.boolean().default(false),
  isNewArrival: z.boolean().default(true),
  metaTitle: z.string().trim().max(180).optional().nullable(),
  metaDescription: z.string().trim().max(320).optional().nullable(),
  images: z
    .array(
      z.object({
        url: z.string().trim().min(1).max(600),
        altText: z.string().trim().max(200).optional().nullable(),
        isPrimary: z.boolean().default(false),
        displayOrder: z.coerce.number().int().min(0).default(0),
      })
    )
    .optional(),
  variants: z.array(productVariantInputSchema).optional(),
});

export const stockAdjustmentSchema = z.object({
  productId: z.string().uuid(),
  variantId: z.string().uuid().nullable().optional(),
  locationId: z.string().uuid().optional(),
  movementType: z.enum([
    "PURCHASE_IN",
    "ADJUSTMENT_IN",
    "ADJUSTMENT_OUT",
    "DAMAGE_OUT",
    "RETURN_RESTORE",
  ]),
  quantity: z.coerce.number().int().positive().max(100_000),
  reason: z.string().trim().min(3, "Reason is required").max(300),
  reorderLevel: z.coerce.number().int().min(0).optional(),
});

export const membershipPlanSchema = z.object({
  code: z.string().trim().min(2).max(40),
  name: z.string().trim().min(2).max(100),
  slug: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().min(5),
  fee: moneySchema,
  validityDays: z.coerce.number().int().min(1).max(3650),
  discountMode: z
    .enum(["PRODUCT_MEMBER_PRICE", "PERCENTAGE_OFF_REGULAR", "FLAT_OFF_REGULAR"])
    .default("PRODUCT_MEMBER_PRICE"),
  discountValue: moneySchema.default(0),
  flashSaleEarlyAccess: z.boolean().default(false),
  freeLocalDelivery: z.boolean().default(false),
  displayOrder: z.coerce.number().int().min(0).default(0),
  isPopular: z.boolean().default(false),
  isActive: z.boolean().default(true),
  benefits: z.array(z.string().trim().min(2).max(200)).default([]),
});

export const flashSaleSchema = z.object({
  name: z.string().trim().min(2).max(160),
  slug: z.string().trim().min(2).max(180).optional(),
  description: z.string().trim().max(2000).optional().nullable(),
  bannerUrl: z.string().trim().max(500).optional().nullable(),
  startAt: z.string().datetime({ offset: true }).or(z.string().min(10)),
  endAt: z.string().datetime({ offset: true }).or(z.string().min(10)),
  status: z
    .enum(["DRAFT", "SCHEDULED", "ACTIVE", "EXPIRED", "DISABLED"])
    .default("DRAFT"),
  membersOnly: z.boolean().default(false),
  stackWithMember: z.boolean().default(false),
  items: z
    .array(
      z.object({
        productId: z.string().uuid(),
        variantId: z.string().uuid().nullable().optional(),
        flashPrice: moneySchema.refine((v) => v > 0),
        memberFlashPrice: moneySchema.optional().nullable(),
        maxQuantity: z.coerce.number().int().positive(),
        perCustomerLimit: z.coerce.number().int().positive().optional().nullable(),
        isActive: z.boolean().default(true),
      })
    )
    .optional(),
});

export const cartItemSchema = z.object({
  productId: z.string().uuid(),
  variantId: z.string().uuid().nullable().optional(),
  quantity: positiveIntSchema,
});

export const checkoutSchema = z.object({
  addressId: z.string().uuid().optional(),
  newAddress: addressSchema.optional(),
  deliveryType: z.enum(["LOCAL", "COURIER"]),
  paymentMethod: z.enum(["RAZORPAY", "RAZORPAY_UPI", "MANUAL_UPI", "COD"]),
  couponCode: z.string().trim().max(40).optional().nullable(),
  manualReferenceUtr: z.string().trim().max(120).optional().nullable(),
  customerNotes: z.string().trim().max(500).optional().nullable(),
});

export const couponSchema = z.object({
  code: z.string().trim().min(3).max(40).transform((v) => v.toUpperCase()),
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().max(300).optional().nullable(),
  discountType: z.enum(["PERCENTAGE", "FIXED_AMOUNT"]),
  discountValue: moneySchema.refine((v) => v > 0),
  minOrderAmount: moneySchema.default(0),
  maxDiscountAmount: moneySchema.optional().nullable(),
  usageLimitTotal: z.coerce.number().int().positive().optional().nullable(),
  usageLimitPerUser: z.coerce.number().int().positive().optional().nullable(),
  membersOnly: z.boolean().default(false),
  categoryId: z.string().uuid().optional().nullable(),
  startAt: z.string().min(10),
  endAt: z.string().min(10),
  isActive: z.boolean().default(true),
});

export const whatsAppEnquirySchema = z.object({
  productId: z.string().uuid(),
  quantity: positiveIntSchema.default(1),
  customerName: z.string().trim().max(120).optional(),
  customerPhone: z.string().trim().max(20).optional(),
  notes: z.string().trim().max(400).optional(),
});

export const newsletterSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  consentGiven: z.boolean().refine((v) => v === true, {
    message: "Please confirm you agree to receive updates",
  }),
});
