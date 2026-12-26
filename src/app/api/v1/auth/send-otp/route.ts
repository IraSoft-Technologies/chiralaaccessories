import { prisma } from "@/lib/prisma";
import { getEnv } from "@/lib/env";
import { ok, handleApiError } from "@/lib/api-response";
import { sendOtpSchema } from "@/lib/validators";
import { generateOtpCode, hashOtp } from "@/lib/crypto";
import { assertRateLimit, getClientIp } from "@/lib/rate-limit";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { sendOtpSms } from "@/integrations/sms";
import { AppError } from "@/lib/errors";

export async function POST(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const ip = getClientIp(req);
    assertRateLimit({ key: `otp-ip:${ip}`, maxRequests: 15, windowSeconds: 300 });

    const body = await req.json();
    const parsed = sendOtpSchema.parse(body);
    const env = getEnv();

    assertRateLimit({
      key: `otp-mobile:${parsed.mobileNumber}`,
      maxRequests: 5,
      windowSeconds: 300,
    });

    // Enforce resend cooldown
    const recent = await prisma.otpVerification.findFirst({
      where: {
        mobileNumber: parsed.mobileNumber,
        purpose: parsed.purpose,
        createdAt: {
          gt: new Date(Date.now() - env.OTP_RESEND_COOLDOWN_SECONDS * 1000),
        },
      },
      orderBy: { createdAt: "desc" },
    });
    if (recent) {
      throw new AppError(
        `Please wait ${env.OTP_RESEND_COOLDOWN_SECONDS} seconds before requesting another OTP.`,
        429,
        "OTP_COOLDOWN"
      );
    }

    const code = generateOtpCode();
    const codeHash = hashOtp(parsed.mobileNumber, code, env.OTP_HASH_SECRET);
    const expiresAt = new Date(Date.now() + env.OTP_EXPIRY_MINUTES * 60 * 1000);

    await prisma.otpVerification.create({
      data: {
        mobileNumber: parsed.mobileNumber,
        purpose: parsed.purpose,
        codeHash,
        maxAttempts: env.OTP_MAX_ATTEMPTS,
        expiresAt,
        ipAddress: ip,
      },
    });

    const smsResult = await sendOtpSms(parsed.mobileNumber, code);

    return ok({
      message: "OTP sent successfully.",
      expiresInSeconds: env.OTP_EXPIRY_MINUTES * 60,
      provider: smsResult.provider,
      ...(smsResult.devOtpHint ? { devOtpHint: smsResult.devOtpHint } : {}),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
