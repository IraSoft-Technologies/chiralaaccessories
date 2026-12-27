import { cookies } from "next/headers";
import { prisma } from "./prisma";
import { COOKIES } from "./constants";
import { generateSessionToken, sha256Hex } from "./crypto";
import { getEnv } from "./env";
import { ForbiddenError, UnauthorizedError } from "./errors";

export interface AuthenticatedCustomer {
  id: string;
  customerCode: string;
  fullName: string;
  mobileNumber: string | null;
  email: string | null;
  isVerified: boolean;
  marketingOptIn: boolean;
  activeMembership: {
    id: string;
    membershipNumber: string;
    planId: string;
    planName: string;
    discountMode: string;
    discountValue: number;
    freeLocalDelivery: boolean;
    flashSaleEarlyAccess: boolean;
    startDate: Date | null;
    endDate: Date | null;
  } | null;
}

export interface AuthenticatedAdmin {
  id: string;
  email: string;
  fullName: string;
  roleCode: string;
  roleName: string;
  permissions: Set<string>;
}

export async function createCustomerSession(
  customerId: string,
  meta?: { userAgent?: string | null; ipAddress?: string | null }
): Promise<{ token: string; expiresAt: Date }> {
  const env = getEnv();
  const token = generateSessionToken();
  const tokenHash = sha256Hex(token);
  const expiresAt = new Date(
    Date.now() + env.CUSTOMER_SESSION_TTL_DAYS * 24 * 60 * 60 * 1000
  );

  await prisma.customerSession.create({
    data: {
      customerId,
      tokenHash,
      userAgent: meta?.userAgent?.slice(0, 300) ?? null,
      ipAddress: meta?.ipAddress?.slice(0, 64) ?? null,
      expiresAt,
    },
  });

  const cookieStore = await cookies();
  cookieStore.set(COOKIES.customerSession, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.COOKIE_SECURE,
    path: "/",
    expires: expiresAt,
  });

  return { token, expiresAt };
}

export async function revokeCustomerSession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIES.customerSession)?.value;
  if (token) {
    await prisma.customerSession
      .updateMany({
        where: { tokenHash: sha256Hex(token), revokedAt: null },
        data: { revokedAt: new Date() },
      })
      .catch(() => {});
  }
  cookieStore.delete(COOKIES.customerSession);
}

export async function getCurrentCustomer(): Promise<AuthenticatedCustomer | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIES.customerSession)?.value;
  if (!token) return null;

  const now = new Date();
  const session = await prisma.customerSession.findFirst({
    where: {
      tokenHash: sha256Hex(token),
      revokedAt: null,
      expiresAt: { gt: now },
    },
    include: {
      customer: {
        include: {
          memberships: {
            where: {
              status: "ACTIVE",
              OR: [{ endDate: null }, { endDate: { gt: now } }],
            },
            orderBy: { endDate: "desc" },
            take: 1,
            include: { plan: true },
          },
        },
      },
    },
  });

  if (!session || session.customer.status !== "ACTIVE") return null;

  const active = session.customer.memberships[0] ?? null;
  return {
    id: session.customer.id,
    customerCode: session.customer.customerCode,
    fullName: session.customer.fullName,
    mobileNumber: session.customer.mobileNumber,
    email: session.customer.email,
    isVerified: session.customer.isVerified,
    marketingOptIn: session.customer.marketingOptIn,
    activeMembership: active
      ? {
          id: active.id,
          membershipNumber: active.membershipNumber,
          planId: active.planId,
          planName: active.plan.name,
          discountMode: active.plan.discountMode,
          discountValue: Number(active.plan.discountValue),
          freeLocalDelivery: active.plan.freeLocalDelivery,
          flashSaleEarlyAccess: active.plan.flashSaleEarlyAccess,
          startDate: active.startDate,
          endDate: active.endDate,
        }
      : null,
  };
}

export async function requireCustomer(): Promise<AuthenticatedCustomer> {
  const customer = await getCurrentCustomer();
  if (!customer) {
    throw new UnauthorizedError("Please sign in with your email to continue.");
  }
  return customer;
}

export async function createAdminSession(
  adminUserId: string,
  meta?: { userAgent?: string | null; ipAddress?: string | null }
): Promise<{ token: string; expiresAt: Date }> {
  const env = getEnv();
  const token = generateSessionToken();
  const tokenHash = sha256Hex(token);
  const expiresAt = new Date(
    Date.now() + env.ADMIN_SESSION_TTL_HOURS * 60 * 60 * 1000
  );

  await prisma.adminSession.create({
    data: {
      adminUserId,
      tokenHash,
      userAgent: meta?.userAgent?.slice(0, 300) ?? null,
      ipAddress: meta?.ipAddress?.slice(0, 64) ?? null,
      expiresAt,
    },
  });

  const cookieStore = await cookies();
  cookieStore.set(COOKIES.adminSession, token, {
    httpOnly: true,
    sameSite: "strict",
    secure: env.COOKIE_SECURE,
    path: "/",
    expires: expiresAt,
  });

  return { token, expiresAt };
}

export async function revokeAdminSession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIES.adminSession)?.value;
  if (token) {
    await prisma.adminSession
      .updateMany({
        where: { tokenHash: sha256Hex(token), revokedAt: null },
        data: { revokedAt: new Date() },
      })
      .catch(() => {});
  }
  cookieStore.delete(COOKIES.adminSession);
}

export async function getCurrentAdmin(): Promise<AuthenticatedAdmin | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIES.adminSession)?.value;
  if (!token) return null;

  const session = await prisma.adminSession.findFirst({
    where: {
      tokenHash: sha256Hex(token),
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    include: {
      adminUser: {
        include: {
          role: {
            include: {
              rolePermissions: {
                include: { permission: true },
              },
            },
          },
        },
      },
    },
  });

  if (!session || session.adminUser.status !== "ACTIVE") return null;

  const permissions = new Set(
    session.adminUser.role.rolePermissions.map((rp) => rp.permission.code)
  );

  return {
    id: session.adminUser.id,
    email: session.adminUser.email,
    fullName: session.adminUser.fullName,
    roleCode: session.adminUser.role.code,
    roleName: session.adminUser.role.name,
    permissions,
  };
}

export async function requireAdmin(
  requiredPermission?: string
): Promise<AuthenticatedAdmin> {
  const admin = await getCurrentAdmin();
  if (!admin) {
    throw new UnauthorizedError("Admin authentication required.");
  }
  if (
    requiredPermission &&
    admin.roleCode !== "SUPER_ADMIN" &&
    !admin.permissions.has(requiredPermission)
  ) {
    throw new ForbiddenError(
      `Missing required permission: ${requiredPermission}`
    );
  }
  return admin;
}

export async function requireAdminAny(
  requiredPermissions: string[]
): Promise<AuthenticatedAdmin> {
  const admin = await getCurrentAdmin();
  if (!admin) {
    throw new UnauthorizedError("Admin authentication required.");
  }
  if (
    admin.roleCode !== "SUPER_ADMIN" &&
    requiredPermissions.length > 0 &&
    !requiredPermissions.some((p) => admin.permissions.has(p))
  ) {
    throw new ForbiddenError(
      `Missing required permission (one of: ${requiredPermissions.join(", ")})`
    );
  }
  return admin;
}

export async function getOrCreateGuestCartToken(): Promise<string> {
  const cookieStore = await cookies();
  const existing = cookieStore.get(COOKIES.guestCart)?.value;
  if (existing) return existing;
  const token = generateSessionToken();
  cookieStore.set(COOKIES.guestCart, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: getEnv().COOKIE_SECURE,
    path: "/",
    maxAge: 30 * 24 * 60 * 60,
  });
  return token;
}

export async function getGuestCartToken(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(COOKIES.guestCart)?.value ?? null;
}
