import { prisma } from "@/lib/prisma";
import { roundMoney } from "@/lib/utils";
import { checkCourierServiceability } from "@/integrations/shiprocket";

export interface ShippingQuote {
  deliveryType: "LOCAL" | "COURIER";
  serviceable: boolean;
  zoneName: string;
  baseCharge: number;
  codCharge: number;
  totalCharge: number;
  codAvailable: boolean;
  estimatedDaysMin: number;
  estimatedDaysMax: number;
  freeDeliveryApplied: boolean;
  provider: string;
}

export async function calculateShippingQuote(params: {
  pincode: string;
  deliveryType: "LOCAL" | "COURIER";
  subtotal: number;
  paymentMethod: "RAZORPAY" | "RAZORPAY_UPI" | "MANUAL_UPI" | "COD";
  weightGrams?: number;
  memberHasFreeLocalDelivery?: boolean;
}): Promise<ShippingQuote> {
  const zones = await prisma.shippingZone.findMany({
    where: { isActive: true, isLocal: params.deliveryType === "LOCAL" },
    orderBy: { baseCharge: "asc" },
  });

  const matched =
    zones.find((z) => z.pincodes.includes(params.pincode)) ??
    zones.find((z) => z.pincodes.length === 0) ??
    null;

  if (params.deliveryType === "LOCAL") {
    if (!matched) {
      return {
        deliveryType: "LOCAL",
        serviceable: false,
        zoneName: "Local delivery unavailable for this pincode",
        baseCharge: 0,
        codCharge: 0,
        totalCharge: 0,
        codAvailable: false,
        estimatedDaysMin: 0,
        estimatedDaysMax: 0,
        freeDeliveryApplied: false,
        provider: "local",
      };
    }
    const qualifiesFree =
      Boolean(params.memberHasFreeLocalDelivery) ||
      (matched.freeAboveAmount !== null &&
        params.subtotal >= Number(matched.freeAboveAmount));
    const baseCharge = qualifiesFree ? 0 : Number(matched.baseCharge);
    const codCharge =
      params.paymentMethod === "COD" ? Number(matched.codCharge) : 0;

    return {
      deliveryType: "LOCAL",
      serviceable: true,
      zoneName: matched.name,
      baseCharge: roundMoney(baseCharge),
      codCharge: roundMoney(codCharge),
      totalCharge: roundMoney(baseCharge + codCharge),
      codAvailable: matched.codAvailable,
      estimatedDaysMin: matched.estimatedDaysMin,
      estimatedDaysMax: matched.estimatedDaysMax,
      freeDeliveryApplied: qualifiesFree,
      provider: "local",
    };
  }

  // Nationwide courier: check configured zone first, supplement with courier adapter
  const courierCheck = await checkCourierServiceability({
    deliveryPincode: params.pincode,
    weightGrams: params.weightGrams ?? 500,
    cod: params.paymentMethod === "COD",
  });

  if (!courierCheck.serviceable && !matched) {
    return {
      deliveryType: "COURIER",
      serviceable: false,
      zoneName: "Pincode not serviceable",
      baseCharge: 0,
      codCharge: 0,
      totalCharge: 0,
      codAvailable: false,
      estimatedDaysMin: 0,
      estimatedDaysMax: 0,
      freeDeliveryApplied: false,
      provider: courierCheck.provider,
    };
  }

  const freeAbove = matched?.freeAboveAmount ? Number(matched.freeAboveAmount) : 1499;
  const qualifiesFree = params.subtotal >= freeAbove;
  const baseCharge = qualifiesFree
    ? 0
    : matched
      ? Number(matched.baseCharge)
      : courierCheck.estimatedCharge;
  const codCharge =
    params.paymentMethod === "COD"
      ? matched
        ? Number(matched.codCharge)
        : 40
      : 0;

  return {
    deliveryType: "COURIER",
    serviceable: true,
    zoneName: matched?.name || courierCheck.courierName,
    baseCharge: roundMoney(baseCharge),
    codCharge: roundMoney(codCharge),
    totalCharge: roundMoney(baseCharge + codCharge),
    codAvailable: matched ? matched.codAvailable : courierCheck.codAvailable,
    estimatedDaysMin: matched?.estimatedDaysMin ?? Math.max(1, courierCheck.estimatedDays - 1),
    estimatedDaysMax: matched?.estimatedDaysMax ?? courierCheck.estimatedDays + 1,
    freeDeliveryApplied: qualifiesFree,
    provider: courierCheck.provider,
  };
}
