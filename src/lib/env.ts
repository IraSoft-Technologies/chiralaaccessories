import { z } from "zod";

const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().min(1).default("postgresql://localhost:5432/chirala_accessories"),
  DIRECT_URL: z.string().optional(),

  APP_TIMEZONE: z.string().default("Asia/Kolkata"),
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  NEXT_PUBLIC_APP_NAME: z.string().default("Chirala Accessories"),
  NEXT_PUBLIC_SUPPORT_EMAIL: z.string().email().default("valivetimithil@gmail.com"),
  NEXT_PUBLIC_BUSINESS_WHATSAPP_NUMBER: z.string().default("916300308778"),
  NEXT_PUBLIC_CURRENCY: z.string().default("INR"),

  SESSION_SECRET: z.string().min(16).default("dev-only-session-secret-change-in-production"),
  CSRF_SECRET: z.string().min(16).default("dev-only-csrf-secret-change-in-production"),
  OTP_HASH_SECRET: z.string().min(16).default("dev-only-otp-hash-secret-change-in-production"),
  CRON_SECRET: z.string().min(8).default("dev-only-cron-secret"),

  COOKIE_SECURE: z
    .string()
    .transform((v) => v === "true")
    .default("false"),
  CUSTOMER_SESSION_TTL_DAYS: z.coerce.number().int().positive().default(30),
  ADMIN_SESSION_TTL_HOURS: z.coerce.number().int().positive().default(12),

  OTP_EXPIRY_MINUTES: z.coerce.number().int().min(1).max(30).default(5),
  OTP_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(10).default(5),
  OTP_RESEND_COOLDOWN_SECONDS: z.coerce.number().int().min(10).max(300).default(45),

  STOCK_RESERVATION_MINUTES: z.coerce.number().int().min(5).max(120).default(15),
  MANUAL_UPI_RESERVATION_MINUTES: z.coerce.number().int().min(15).max(1440).default(120),

  SMS_PROVIDER: z.enum(["mock", "msg91", "fast2sms", "twilio"]).default("mock"),
  SMS_SENDER_ID: z.string().default("CHIRAL"),
  SMS_API_KEY: z.string().optional(),
  MSG91_TEMPLATE_ID: z.string().optional(),

  PAYMENT_PROVIDER: z.enum(["mock", "razorpay"]).default("mock"),
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  DIRECT_UPI_ID: z.string().default("chiralaaccessories@upi"),
  DIRECT_UPI_PAYEE_NAME: z.string().default("Chirala Accessories"),

  WHATSAPP_PROVIDER: z.enum(["mock", "meta_cloud"]).default("mock"),
  WHATSAPP_CLOUD_API_VERSION: z.string().default("v21.0"),
  WHATSAPP_PHONE_NUMBER_ID: z.string().optional(),
  WHATSAPP_BUSINESS_ACCOUNT_ID: z.string().optional(),
  WHATSAPP_ACCESS_TOKEN: z.string().optional(),
  WHATSAPP_WEBHOOK_VERIFY_TOKEN: z.string().optional(),
  WHATSAPP_APP_SECRET: z.string().optional(),

  COURIER_PROVIDER: z.enum(["mock", "shiprocket"]).default("mock"),
  SHIPROCKET_BASE_URL: z
    .string()
    .url()
    .default("https://apiv2.shiprocket.in/v1/external"),
  SHIPROCKET_EMAIL: z.string().optional(),
  SHIPROCKET_PASSWORD: z.string().optional(),
  SHIPROCKET_PICKUP_LOCATION: z.string().default("Primary"),
  ORIGIN_PINCODE: z.string().default("523155"),

  STORAGE_PROVIDER: z.enum(["local", "cloudinary", "s3"]).default("local"),
  LOCAL_UPLOAD_DIR: z.string().default("public/uploads"),
  MAX_UPLOAD_SIZE_MB: z.coerce.number().positive().max(20).default(5),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  S3_BUCKET: z.string().optional(),
  S3_REGION: z.string().default("ap-south-1"),
  S3_ENDPOINT: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  S3_PUBLIC_BASE_URL: z.string().optional(),

  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive().default(120),
  RATE_LIMIT_WINDOW_SECONDS: z.coerce.number().int().positive().default(60),
  REDIS_URL: z.string().optional(),

  EMAIL_PROVIDER: z.enum(["mock", "smtp"]).default("mock"),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().default("Chirala Accessories <no-reply@srichiralaaccessories.in>"),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cachedEnv: ServerEnv | null = null;

export function getEnv(): ServerEnv {
  if (cachedEnv) return cachedEnv;
  // Treat empty strings ("") pasted in Vercel/Netlify/Docker UIs as undefined so defaults apply
  const sanitizedEnv: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(process.env)) {
    sanitizedEnv[k] = typeof v === "string" && v.trim() === "" ? undefined : v;
  }
  const parsed = serverEnvSchema.safeParse(sanitizedEnv);
  if (!parsed.success) {
    console.error("Invalid environment variables:", parsed.error.flatten().fieldErrors);
    throw new Error("Environment validation failed");
  }
  if (
    parsed.data.NODE_ENV === "production" &&
    parsed.data.SESSION_SECRET.startsWith("dev-only-")
  ) {
    throw new Error("SESSION_SECRET must be set to a strong secret in production");
  }
  cachedEnv = parsed.data;
  return cachedEnv;
}

export function isProd(): boolean {
  return process.env.NODE_ENV === "production";
}
