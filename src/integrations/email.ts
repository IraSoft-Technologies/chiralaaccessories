import { getEnv } from "@/lib/env";

export async function sendEmailMessage(params: {
  to: string;
  subject: string;
  bodyText: string;
}): Promise<{ provider: string; sent: boolean; externalId: string; isMock: boolean }> {
  const env = getEnv();
  if (env.EMAIL_PROVIDER === "smtp" && env.SMTP_HOST) {
    // SMTP relay integration point (add nodemailer if SMTP is enabled in prod)
    console.info(`[SMTP CONFIGURED - PLACEHOLDER] To: ${params.to} | ${params.subject}`);
  } else {
    console.info(`[MOCK EMAIL] To: ${params.to} | Subject: ${params.subject}`);
  }
  return {
    provider: env.EMAIL_PROVIDER,
    sent: true,
    externalId: `email_mock_${Date.now()}`,
    isMock: env.EMAIL_PROVIDER === "mock",
  };
}
