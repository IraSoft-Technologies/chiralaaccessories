import { prisma } from "@/lib/prisma";
import { getEnv } from "@/lib/env";
import { ok, handleApiError } from "@/lib/api-response";
import { verifyOtpSchema } from "@/lib/validators";
import { hashOtp, timingSafeHexEqual } from "@/lib/crypto";
import { createCustomerSession, getGuestCartToken } from "@/lib/auth";
import { assertRateLimit, getClientIp } from "@/lib/rate-limit";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { generateCode } from "@/lib/utils";
import { AppError } from "@/lib/errors";

export async function POST(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const ip = getClientIp(req);
    assertRateLimit({ key: `otp-verify:${ip}`, maxRequests: 25, windowSeconds: 300 });

    const body = await req.json();
    const parsed = verifyOtpSchema.parse(body);
    const email = parsed.email.toLowerCase();
    const mobileNumber = parsed.mobileNumber ? parsed.mobileNumber : null;
    const env = getEnv();
    const now = new Date();

    const record = await prisma.otpVerification.findFirst({
      where: {
        email,
        consumedAt: null,
        expiresAt: { gt: now },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!record) {
      throw new AppError("OTP has expired or was not requested.", 400, "OTP_EXPIRED");
    }
    if (record.attemptCount >= record.maxAttempts) {
      throw new AppError(
        "Maximum OTP verification attempts exceeded. Request a new OTP.",
        429,
        "OTP_MAX_ATTEMPTS"
      );
    }

    const candidateHash = hashOtp(email, parsed.otp, env.OTP_HASH_SECRET);
    const isMatch = timingSafeHexEqual(candidateHash, record.codeHash);

    if (!isMatch) {
      await prisma.otpVerification.update({
        where: { id: record.id },
        data: { attemptCount: { increment: 1 } },
      });
      throw new AppError("Invalid OTP entered.", 400, "OTP_INVALID");
    }

    await prisma.otpVerification.update({
      where: { id: record.id },
      data: { consumedAt: now },
    });

    let customer = await prisma.customer.findUnique({
      where: { email },
    });

    let safeMobileToAssign: string | undefined;
    if (mobileNumber) {
      const existingByMobile = await prisma.customer.findUnique({
        where: { mobileNumber },
        select: { id: true },
      });
      if (!existingByMobile || (customer && existingByMobile.id === customer.id)) {
        safeMobileToAssign = mobileNumber;
      }
    }

    if (!customer) {
      const fallbackName = email.split("@")[0]?.slice(0, 100) || "Customer";
      customer = await prisma.customer.create({
        data: {
          customerCode: generateCode("CA-CUST"),
          email,
          mobileNumber: safeMobileToAssign ?? null,
          fullName: parsed.fullName || fallbackName,
          isVerified: true,
          marketingOptIn: Boolean(parsed.marketingOptIn),
          consentAt: parsed.marketingOptIn ? now : null,
          lastLoginAt: now,
        },
      });
    } else {
      customer = await prisma.customer.update({
        where: { id: customer.id },
        data: {
          isVerified: true,
          lastLoginAt: now,
          ...(parsed.fullName ? { fullName: parsed.fullName } : {}),
          ...(safeMobileToAssign && !customer.mobileNumber
            ? { mobileNumber: safeMobileToAssign }
            : {}),
          ...(parsed.marketingOptIn !== undefined
            ? {
                marketingOptIn: parsed.marketingOptIn,
                consentAt: parsed.marketingOptIn ? now : customer.consentAt,
              }
            : {}),
        },
      });
    }

    if (customer.status !== "ACTIVE") {
      throw new AppError("This customer account is suspended.", 403, "ACCOUNT_SUSPENDED");
    }

    // Merge guest cart into customer cart if present
    const guestToken = await getGuestCartToken();
    if (guestToken) {
      const guestCart = await prisma.cart.findUnique({
        where: { guestToken },
        include: { items: true },
      });
      if (guestCart && guestCart.items.length > 0) {
        const custCart = await prisma.cart.upsert({
          where: { customerId: customer.id },
          update: {},
          create: { customerId: customer.id },
        });
        for (const gi of guestCart.items) {
          await prisma.cartItem.upsert({
            where: {
              cartId_productId_variantKey: {
                cartId: custCart.id,
                productId: gi.productId,
                variantKey: gi.variantKey,
              },
            },
            update: { quantity: { increment: gi.quantity } },
            create: {
              cartId: custCart.id,
              productId: gi.productId,
              variantId: gi.variantId,
              variantKey: gi.variantKey,
              quantity: gi.quantity,
            },
          });
        }
        await prisma.cart.delete({ where: { id: guestCart.id } }).catch(() => {});
      }
    }

    await createCustomerSession(customer.id, {
      userAgent: req.headers.get("user-agent"),
      ipAddress: ip,
    });

    return ok({
      customer: {
        id: customer.id,
        customerCode: customer.customerCode,
        fullName: customer.fullName,
        mobileNumber: customer.mobileNumber,
        email: customer.email,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
