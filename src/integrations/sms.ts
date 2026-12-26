import { getEnv } from "@/lib/env";
import { normalizeIndianMobile } from "@/lib/utils";

export interface SmsSendResult {
  provider: string;
  sent: boolean;
  externalId?: string;
  isMock: boolean;
  devOtpHint?: string;
}

export async function sendOtpSms(
  mobileNumber: string,
  otpCode: string
): Promise<SmsSendResult> {
  const env = getEnv();
  const normalized = normalizeIndianMobile(mobileNumber);

  if (env.SMS_PROVIDER === "msg91" && env.SMS_API_KEY && env.MSG91_TEMPLATE_ID) {
    const res = await fetch("https://control.msg91.com/api/v5/otp", {
      method: "POST",
      headers: {
        authkey: env.SMS_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        template_id: env.MSG91_TEMPLATE_ID,
        mobile: `91${normalized}`,
        otp: otpCode,
      }),
    });
    if (!res.ok) {
      throw new Error(`MSG91 OTP send failed (${res.status})`);
    }
    const data = (await res.json()) as { request_id?: string };
    return {
      provider: "msg91",
      sent: true,
      externalId: data.request_id,
      isMock: false,
    };
  }

  if (env.SMS_PROVIDER === "fast2sms" && env.SMS_API_KEY) {
    const res = await fetch("https://www.fast2sms.com/dev/bulkV2", {
      method: "POST",
      headers: {
        authorization: env.SMS_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        route: "otp",
        variables_values: otpCode,
        numbers: normalized,
      }),
    });
    if (!res.ok) {
      throw new Error(`Fast2SMS OTP send failed (${res.status})`);
    }
    const data = (await res.json()) as { request_id?: string };
    return {
      provider: "fast2sms",
      sent: true,
      externalId: data.request_id,
      isMock: false,
    };
  }

  // Development mock SMS adapter: never return OTP in production!
  console.info(
    `[MOCK SMS OTP] To: +91${normalized} | OTP: ${otpCode} | Expires in ${env.OTP_EXPIRY_MINUTES}m`
  );
  return {
    provider: "mock",
    sent: true,
    externalId: `sms_mock_${Date.now()}`,
    isMock: true,
    devOtpHint: env.NODE_ENV !== "production" ? otpCode : undefined,
  };
}
