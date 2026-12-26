import crypto from "node:crypto";
import { getEnv } from "@/lib/env";

export interface ServiceabilityResult {
  provider: "mock" | "shiprocket";
  serviceable: boolean;
  courierName: string;
  estimatedDays: number;
  estimatedCharge: number;
  codAvailable: boolean;
  isMock: boolean;
}

export interface CreateShipmentResult {
  provider: "mock" | "shiprocket";
  providerOrderId: string;
  providerShipmentId: string;
  courierName: string;
  awbNumber: string;
  trackingUrl: string;
  labelUrl: string | null;
  shippingCost: number;
  isMock: boolean;
}

let cachedShiprocketToken: { token: string; expiresAt: number } | null = null;

async function getShiprocketToken(): Promise<string> {
  const env = getEnv();
  if (cachedShiprocketToken && cachedShiprocketToken.expiresAt > Date.now()) {
    return cachedShiprocketToken.token;
  }
  const res = await fetch(`${env.SHIPROCKET_BASE_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: env.SHIPROCKET_EMAIL,
      password: env.SHIPROCKET_PASSWORD,
    }),
  });
  if (!res.ok) {
    throw new Error(`Shiprocket auth failed (${res.status})`);
  }
  const data = (await res.json()) as { token: string };
  cachedShiprocketToken = {
    token: data.token,
    expiresAt: Date.now() + 8 * 24 * 60 * 60 * 1000,
  };
  return data.token;
}

export async function checkCourierServiceability(params: {
  deliveryPincode: string;
  weightGrams: number;
  cod: boolean;
}): Promise<ServiceabilityResult> {
  const env = getEnv();

  if (
    env.COURIER_PROVIDER === "shiprocket" &&
    env.SHIPROCKET_EMAIL &&
    env.SHIPROCKET_PASSWORD
  ) {
    const token = await getShiprocketToken();
    const weightKg = Math.max(0.25, params.weightGrams / 1000);
    const url = new URL(`${env.SHIPROCKET_BASE_URL}/courier/serviceability/`);
    url.searchParams.set("pickup_postcode", env.ORIGIN_PINCODE);
    url.searchParams.set("delivery_postcode", params.deliveryPincode);
    url.searchParams.set("weight", String(weightKg));
    url.searchParams.set("cod", params.cod ? "1" : "0");

    const res = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      throw new Error(`Shiprocket serviceability failed (${res.status})`);
    }
    const json = (await res.json()) as {
      data?: {
        available_courier_companies?: {
          courier_name: string;
          estimated_delivery_days: string;
          rate: number;
          cod: number;
        }[];
      };
    };
    const best = json.data?.available_courier_companies?.sort(
      (a, b) => a.rate - b.rate
    )[0];
    if (!best) {
      return {
        provider: "shiprocket",
        serviceable: false,
        courierName: "",
        estimatedDays: 0,
        estimatedCharge: 0,
        codAvailable: false,
        isMock: false,
      };
    }
    return {
      provider: "shiprocket",
      serviceable: true,
      courierName: best.courier_name,
      estimatedDays: Number(best.estimated_delivery_days) || 5,
      estimatedCharge: Number(best.rate) || 80,
      codAvailable: best.cod === 1,
      isMock: false,
    };
  }

  // Clearly labelled development mock adapter
  const isLocalChirala = params.deliveryPincode === "523155" || params.deliveryPincode.startsWith("5231");
  const isAP = params.deliveryPincode.startsWith("5");
  return {
    provider: "mock",
    serviceable: /^\d{6}$/.test(params.deliveryPincode),
    courierName: isLocalChirala
      ? "Chirala Local Runner (Mock)"
      : isAP
        ? "Delhivery Surface AP (Mock)"
        : "Shiprocket Standard (Mock)",
    estimatedDays: isLocalChirala ? 1 : isAP ? 3 : 6,
    estimatedCharge: isLocalChirala ? 30 : isAP ? 60 : 90,
    codAvailable: true,
    isMock: true,
  };
}

export async function createCourierShipment(params: {
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  addressLine1: string;
  city: string;
  state: string;
  pincode: string;
  items: { name: string; sku: string; units: number; sellingPrice: number }[];
  subtotal: number;
  weightGrams: number;
  paymentMethod: "COD" | "Prepaid";
}): Promise<CreateShipmentResult> {
  const env = getEnv();

  if (
    env.COURIER_PROVIDER === "shiprocket" &&
    env.SHIPROCKET_EMAIL &&
    env.SHIPROCKET_PASSWORD
  ) {
    const token = await getShiprocketToken();
    const res = await fetch(`${env.SHIPROCKET_BASE_URL}/orders/create/adhoc`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        order_id: params.orderNumber,
        order_date: new Date().toISOString().slice(0, 16).replace("T", " "),
        pickup_location: env.SHIPROCKET_PICKUP_LOCATION,
        billing_customer_name: params.customerName,
        billing_last_name: "",
        billing_address: params.addressLine1,
        billing_city: params.city,
        billing_pincode: params.pincode,
        billing_state: params.state,
        billing_country: "India",
        billing_phone: params.customerPhone,
        shipping_is_billing: true,
        order_items: params.items.map((item) => ({
          name: item.name,
          sku: item.sku,
          units: item.units,
          selling_price: item.sellingPrice,
        })),
        payment_method: params.paymentMethod,
        sub_total: params.subtotal,
        length: 25,
        breadth: 20,
        height: 15,
        weight: Math.max(0.25, params.weightGrams / 1000),
      }),
    });

    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Shiprocket shipment creation failed (${res.status}): ${body}`);
    }

    const data = (await res.json()) as {
      order_id: number;
      shipment_id: number;
      courier_name?: string;
      awb_code?: string;
    };

    const awb = data.awb_code || `SR-${data.shipment_id}`;
    return {
      provider: "shiprocket",
      providerOrderId: String(data.order_id),
      providerShipmentId: String(data.shipment_id),
      courierName: data.courier_name || "Shiprocket Partner",
      awbNumber: awb,
      trackingUrl: `https://shiprocket.co/tracking/${awb}`,
      labelUrl: null,
      shippingCost: 0,
      isMock: false,
    };
  }

  const mockAwb = `CAMOCK${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
  return {
    provider: "mock",
    providerOrderId: `SR_MOCK_${params.orderNumber}`,
    providerShipmentId: `SHP_MOCK_${Date.now()}`,
    courierName: "Shiprocket Demo Courier (Mock)",
    awbNumber: mockAwb,
    trackingUrl: `https://shiprocket.co/tracking/${mockAwb}`,
    labelUrl: null,
    shippingCost: params.pincode.startsWith("5") ? 60 : 90,
    isMock: true,
  };
}
