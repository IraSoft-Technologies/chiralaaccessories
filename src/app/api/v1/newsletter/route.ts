import { prisma } from "@/lib/prisma";
import { created, handleApiError } from "@/lib/api-response";
import { newsletterSchema } from "@/lib/validators";
import { assertRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(req: Request) {
  try {
    assertRateLimit({
      key: `newsletter:${getClientIp(req)}`,
      maxRequests: 10,
      windowSeconds: 300,
    });
    const parsed = newsletterSchema.parse(await req.json());
    const subscriber = await prisma.newsletterSubscriber.upsert({
      where: { email: parsed.email.toLowerCase() },
      update: { isActive: true, consentGiven: true },
      create: { email: parsed.email.toLowerCase(), consentGiven: true, isActive: true },
    });
    return created({ subscriber });
  } catch (err) {
    return handleApiError(err);
  }
}
