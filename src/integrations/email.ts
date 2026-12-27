import nodemailer from "nodemailer";
import { getEnv } from "@/lib/env";

export interface EmailSendResult {
  provider: string;
  sent: boolean;
  externalId: string;
  isMock: boolean;
  devOtpHint?: string;
}

function createSmtpTransport() {
  const env = getEnv();
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) {
    throw new Error(
      "SMTP is not fully configured. Set SMTP_HOST, SMTP_USER, and SMTP_PASS."
    );
  }
  const pass =
    env.SMTP_HOST.toLowerCase().includes("gmail.com")
      ? env.SMTP_PASS.replace(/\s+/g, "")
      : env.SMTP_PASS;

  return nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: {
      user: env.SMTP_USER,
      pass,
    },
  });
}

export async function sendEmailMessage(params: {
  to: string;
  subject: string;
  bodyText: string;
  bodyHtml?: string;
}): Promise<EmailSendResult> {
  const env = getEnv();

  if (env.EMAIL_PROVIDER === "smtp") {
    const transporter = createSmtpTransport();
    const info = await transporter.sendMail({
      from: env.SMTP_FROM || env.SMTP_USER,
      to: params.to,
      subject: params.subject,
      text: params.bodyText,
      ...(params.bodyHtml ? { html: params.bodyHtml } : {}),
    });

    return {
      provider: "smtp",
      sent: true,
      externalId: info.messageId || `smtp_${Date.now()}`,
      isMock: false,
    };
  }

  console.info(`[MOCK EMAIL] To: ${params.to} | Subject: ${params.subject}`);
  return {
    provider: "mock",
    sent: true,
    externalId: `email_mock_${Date.now()}`,
    isMock: true,
  };
}

export async function sendOtpEmail(
  email: string,
  otpCode: string
): Promise<EmailSendResult> {
  const env = getEnv();
  const normalizedEmail = email.trim().toLowerCase();
  const subject = `${otpCode} is your Chirala Accessories verification code`;
  const bodyText = [
    "Hello,",
    "",
    `Your Chirala Accessories sign-in OTP is: ${otpCode}`,
    "",
    `This code expires in ${env.OTP_EXPIRY_MINUTES} minutes. Do not share it with anyone.`,
    "",
    "If you did not request this code, you can safely ignore this email.",
    "",
    "— Chirala Accessories",
  ].join("\n");

  const bodyHtml = `
    <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; background: #F3F5F8; border-radius: 16px;">
      <div style="background: #142B4A; color: #FFFFFF; padding: 20px 24px; border-radius: 12px 12px 0 0; text-align: center;">
        <h1 style="margin: 0; font-size: 20px; letter-spacing: 0.5px;">Chirala Accessories</h1>
        <p style="margin: 6px 0 0; font-size: 12px; color: #D6AD62;">Verification Code</p>
      </div>
      <div style="background: #FFFFFF; padding: 28px 24px; border-radius: 0 0 12px 12px; color: #202936; border: 1px solid #E2E8F0; border-top: none;">
        <p style="margin: 0 0 14px; font-size: 14px;">Use the 6-digit code below to sign in or create your account:</p>
        <div style="background: #F3F5F8; border: 1px solid #CBD5E1; border-radius: 10px; padding: 16px; text-align: center; font-size: 28px; font-weight: bold; letter-spacing: 8px; color: #142B4A; font-family: monospace;">
          ${otpCode}
        </div>
        <p style="margin: 16px 0 0; font-size: 12px; color: #5C6777;">
          This code expires in <strong>${env.OTP_EXPIRY_MINUTES} minutes</strong>. Never share your OTP with anyone.
        </p>
        <p style="margin: 12px 0 0; font-size: 11px; color: #64748B;">
          If you didn't request this email, you can safely ignore it.
        </p>
      </div>
    </div>
  `.trim();

  if (env.EMAIL_PROVIDER === "smtp") {
    return sendEmailMessage({
      to: normalizedEmail,
      subject,
      bodyText,
      bodyHtml,
    });
  }

  // Development mock email adapter: never return OTP in production!
  console.info(
    `[MOCK EMAIL OTP] To: ${normalizedEmail} | OTP: ${otpCode} | Expires in ${env.OTP_EXPIRY_MINUTES}m`
  );
  return {
    provider: "mock",
    sent: true,
    externalId: `email_mock_${Date.now()}`,
    isMock: true,
    devOtpHint: env.NODE_ENV !== "production" ? otpCode : undefined,
  };
}
