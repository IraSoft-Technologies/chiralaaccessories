import { prisma } from "@/lib/prisma";
import { getEnv } from "@/lib/env";
import { ok, handleApiError } from "@/lib/api-response";
import { sendOtpSchema } from "@/lib/validators";
import { generateOtpCode, hashOtp } from "@/lib/crypto";
import { assertRateLimit, getClientIp } from "@/lib/rate-limit";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { sendOtpEmail } from "@/integrations/email";
import { AppError } from "@/lib/errors";

export async function POST(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const ip = getClientIp(req);
    assertRateLimit({ key: `otp-ip:${ip}`, maxRequests: 15, windowSeconds: 300 });

    const body = await req.json();
    const parsed = sendOtpSchema.parse(body);
    const email = parsed.email.toLowerCase();
    const env = getEnv();

    assertRateLimit({
      key: `otp-email:${email}`,
      maxRequests: 5,
      windowSeconds: 300,
    });

    // Enforce resend cooldown
    const recent = await prisma.otpVerification.findFirst({
      where: {
        email,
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
    const codeHash = hashOtp(email, code, env.OTP_HASH_SECRET);
    const expiresAt = new Date(Date.now() + env.OTP_EXPIRY_MINUTES * 60 * 1000);

    const record = await prisma.otpVerification.create({
      data: {
        email,
        mobileNumber: null,
        purpose: parsed.purpose,
        codeHash,
        maxAttempts: env.OTP_MAX_ATTEMPTS,
        expiresAt,
        ipAddress: ip,
      },
    });

    let emailResult;
    try {
      emailResult = await sendOtpEmail(email, code);
    } catch (err) {
      // Remove un-sent OTP so cooldown doesn't lock out the user after SMTP errors
      await prisma.otpVerification.delete({ where: { id: record.id } }).catch(() => {});
      console.error("Email OTP send failed:", err);
      throw new AppError(
        "Unable to send verification email right now. Please try again shortly.",
        502,
        "EMAIL_SEND_FAILED"
      );
    }

    return ok({
      message: "OTP sent to your email address.",
      expiresInSeconds: env.OTP_EXPIRY_MINUTES * 60,
      provider: emailResult.provider,
      ...(emailResult.devOtpHint ? { devOtpHint: emailResult.devOtpHint } : {}),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
