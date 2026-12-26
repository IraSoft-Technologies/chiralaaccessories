import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  getCurrentCustomer,
  getOrCreateGuestCartToken,
} from "@/lib/auth";
import { ok, handleApiError } from "@/lib/api-response";
import { cartItemSchema } from "@/lib/validators";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { AppError, InsufficientStockError, NotFoundError } from "@/lib/errors";

async function resolveOrCreateCart() {
  const customer = await getCurrentCustomer();
  if (customer) {
    return prisma.cart.upsert({
      where: { customerId: customer.id },
      update: {},
      create: { customerId: customer.id },
    });
  }
  const guestToken = await getOrCreateGuestCartToken();
  return prisma.cart.upsert({
    where: { guestToken },
    update: {},
    create: { guestToken },
  });
}

/**
 * Adds or updates a cart line.
 * IMPORTANT: Adding to cart validates stock availability but does NOT permanently deduct or reserve stock.
 */
export async function POST(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const parsed = cartItemSchema.parse(await req.json());
    const product = await prisma.product.findUnique({
      where: { id: parsed.productId },
      include: { inventories: true },
    });
    if (!product || product.status !== "PUBLISHED") {
      throw new NotFoundError("Product is not available.");
    }

    const onHand = product.inventories.reduce((a, i) => a + i.quantityOnHand, 0);
    const reserved = product.inventories.reduce((a, i) => a + i.quantityReserved, 0);
    const available = product.trackInventory ? Math.max(0, onHand - reserved) : 999;

    const cart = await resolveOrCreateCart();
    const variantKey = parsed.variantId ?? "";
    const existing = await prisma.cartItem.findUnique({
      where: {
        cartId_productId_variantKey: {
          cartId: cart.id,
          productId: product.id,
          variantKey,
        },
      },
    });
    const desiredQty = (existing?.quantity ?? 0) + parsed.quantity;
    if (desiredQty > available) {
      throw new InsufficientStockError(
        available === 0
          ? "This product is currently sold out."
          : `Only ${available} unit(s) currently available.`
      );
    }

    const item = await prisma.cartItem.upsert({
      where: {
        cartId_productId_variantKey: {
          cartId: cart.id,
          productId: product.id,
          variantKey,
        },
      },
      update: { quantity: desiredQty },
      create: {
        cartId: cart.id,
        productId: product.id,
        variantId: parsed.variantId ?? null,
        variantKey,
        quantity: desiredQty,
      },
    });

    return ok({ item });
  } catch (err) {
    return handleApiError(err);
  }
}

const patchItemSchema = z.object({
  itemId: z.string().uuid(),
  quantity: z.coerce.number().int().min(1).max(100),
});

export async function PATCH(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const parsed = patchItemSchema.parse(await req.json());
    const cart = await resolveOrCreateCart();
    const item = await prisma.cartItem.findFirst({
      where: { id: parsed.itemId, cartId: cart.id },
      include: { product: { include: { inventories: true } } },
    });
    if (!item) throw new NotFoundError("Cart item not found.");

    const onHand = item.product.inventories.reduce((a, i) => a + i.quantityOnHand, 0);
    const reserved = item.product.inventories.reduce((a, i) => a + i.quantityReserved, 0);
    const available = item.product.trackInventory ? Math.max(0, onHand - reserved) : 999;

    if (parsed.quantity > available) {
      throw new InsufficientStockError(`Only ${available} unit(s) available.`);
    }

    const updated = await prisma.cartItem.update({
      where: { id: item.id },
      data: { quantity: parsed.quantity },
    });
    return ok({ item: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const url = new URL(req.url);
    const itemId = url.searchParams.get("itemId");
    if (!itemId) throw new AppError("itemId query parameter is required.");
    const cart = await resolveOrCreateCart();
    await prisma.cartItem.deleteMany({
      where: { id: itemId, cartId: cart.id },
    });
    return ok({ removed: true });
  } catch (err) {
    return handleApiError(err);
  }
}
