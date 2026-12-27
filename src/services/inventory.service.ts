import type { Prisma, StockMovementType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { InsufficientStockError, NotFoundError } from "@/lib/errors";

export interface StockReservationLine {
  productId: string;
  variantId?: string | null;
  flashSaleItemId?: string | null;
  quantity: number;
  trackInventory: boolean;
}

export async function getDefaultLocationId(
  tx: Prisma.TransactionClient = prisma
): Promise<string> {
  const location = await tx.inventoryLocation.findFirst({
    where: { isDefault: true, isActive: true },
  });
  if (location) return location.id;
  const anyLoc = await tx.inventoryLocation.findFirst({
    where: { isActive: true },
  });
  if (anyLoc) return anyLoc.id;
  const created = await tx.inventoryLocation.create({
    data: {
      code: "CHIRALA-MAIN",
      name: "Chirala Main Store & Warehouse",
      city: "Chirala",
      state: "Andhra Pradesh",
      pincode: "523155",
      isDefault: true,
      isActive: true,
    },
  });
  return created.id;
}

/**
 * Pure helper computing Available Stock = On Hand - Reserved
 */
export function computeAvailableStock(onHand: number, reserved: number): number {
  return Math.max(0, onHand - reserved);
}

/**
 * Atomically reserves stock & flash-sale item quantity inside an existing
 * PostgreSQL transaction. Locks rows in deterministic sorted order to prevent
 * deadlocks under high concurrent checkout load.
 */
export async function reserveStockTx(
  tx: Prisma.TransactionClient,
  params: {
    orderId: string;
    locationId: string;
    expiresAt: Date;
    lines: StockReservationLine[];
  }
): Promise<void> {
  // Deterministic lock ordering: sort by productId + variantId to avoid deadlocks
  const sorted = [...params.lines].sort((a, b) => {
    const ka = `${a.productId}:${a.variantId ?? ""}`;
    const kb = `${b.productId}:${b.variantId ?? ""}`;
    return ka.localeCompare(kb);
  });

  for (const line of sorted) {
    if (line.quantity <= 0) continue;

    // 1. Lock and enforce flash-sale cap atomically if item is part of a flash sale
    if (line.flashSaleItemId) {
      const flashRows = await tx.$queryRaw<
        {
          id: string;
          max_quantity: number;
          reserved_quantity: number;
          sold_quantity: number;
          is_active: boolean;
        }[]
      >`
        SELECT id, max_quantity, reserved_quantity, sold_quantity, is_active
        FROM flash_sale_items
        WHERE id = ${line.flashSaleItemId}::uuid
        FOR UPDATE
      `;
      const fItem = flashRows[0];
      if (!fItem || !fItem.is_active) {
        throw new InsufficientStockError("This flash sale deal is no longer active.");
      }
      const flashAvail =
        fItem.max_quantity - fItem.reserved_quantity - fItem.sold_quantity;
      if (flashAvail < line.quantity) {
        throw new InsufficientStockError(
          `Only ${Math.max(0, flashAvail)} flash sale unit(s) remaining.`
        );
      }
      await tx.flashSaleItem.update({
        where: { id: line.flashSaleItemId },
        data: { reservedQuantity: { increment: line.quantity } },
      });
    }

    // 2. Lock and reserve main catalogue inventory atomically
    //    If a colour/size variant shares the product's main stock pool, fall back to variant_key = ''
    let lockedVariantId: string | null = line.variantId ?? null;
    if (line.trackInventory) {
      const variantKey = line.variantId ?? "";
      let invRows = await tx.$queryRaw<
        {
          id: string;
          quantity_on_hand: number;
          quantity_reserved: number;
          variant_id: string | null;
        }[]
      >`
        SELECT id, quantity_on_hand, quantity_reserved, variant_id
        FROM inventory
        WHERE product_id = ${line.productId}::uuid
          AND variant_key = ${variantKey}
          AND location_id = ${params.locationId}::uuid
        FOR UPDATE
      `;

      if (!invRows[0] && variantKey !== "") {
        invRows = await tx.$queryRaw<
          {
            id: string;
            quantity_on_hand: number;
            quantity_reserved: number;
            variant_id: string | null;
          }[]
        >`
          SELECT id, quantity_on_hand, quantity_reserved, variant_id
          FROM inventory
          WHERE product_id = ${line.productId}::uuid
            AND variant_key = ''
            AND location_id = ${params.locationId}::uuid
          FOR UPDATE
        `;
      }

      const inv = invRows[0];
      if (!inv) {
        throw new InsufficientStockError(
          "Product inventory record not found for checkout."
        );
      }
      lockedVariantId = inv.variant_id ?? null;

      const available = inv.quantity_on_hand - inv.quantity_reserved;
      if (available < line.quantity) {
        throw new InsufficientStockError(
          `Only ${Math.max(0, available)} unit(s) left in stock.`,
          { productId: line.productId, available: Math.max(0, available) }
        );
      }

      await tx.inventory.update({
        where: { id: inv.id },
        data: { quantityReserved: { increment: line.quantity } },
      });

      await tx.stockMovement.create({
        data: {
          productId: line.productId,
          variantId: lockedVariantId,
          locationId: params.locationId,
          movementType: "RESERVE",
          quantityDelta: 0,
          balanceAfter: inv.quantity_on_hand,
          referenceType: "ORDER",
          referenceId: params.orderId,
          reason: `Reserved ${line.quantity} unit(s) at checkout`,
        },
      });
    }

    await tx.stockReservation.create({
      data: {
        orderId: params.orderId,
        productId: line.productId,
        variantId: lockedVariantId,
        locationId: params.locationId,
        flashSaleItemId: line.flashSaleItemId ?? null,
        quantity: line.quantity,
        status: "ACTIVE",
        expiresAt: params.expiresAt,
      },
    });
  }
}

/**
 * Converts ACTIVE reservations for an order into finalized SOLD stock upon
 * payment verification or COD confirmation.
 */
export async function convertOrderReservationsToSaleTx(
  tx: Prisma.TransactionClient,
  orderId: string
): Promise<void> {
  const reservations = await tx.stockReservation.findMany({
    where: { orderId, status: "ACTIVE" },
    orderBy: [{ productId: "asc" }, { variantId: "asc" }],
  });

  const now = new Date();
  for (const res of reservations) {
    // Flip status conditionally to guarantee idempotency
    const updated = await tx.stockReservation.updateMany({
      where: { id: res.id, status: "ACTIVE" },
      data: { status: "CONVERTED", convertedAt: now },
    });
    if (updated.count === 0) continue;

    if (res.flashSaleItemId) {
      await tx.flashSaleItem.update({
        where: { id: res.flashSaleItemId },
        data: {
          reservedQuantity: { decrement: res.quantity },
          soldQuantity: { increment: res.quantity },
        },
      });
    }

    const product = await tx.product.findUnique({
      where: { id: res.productId },
      select: { trackInventory: true },
    });

    if (product?.trackInventory) {
      const variantKey = res.variantId ?? "";
      const invRows = await tx.$queryRaw<
        { id: string; quantity_on_hand: number; quantity_reserved: number }[]
      >`
        SELECT id, quantity_on_hand, quantity_reserved
        FROM inventory
        WHERE product_id = ${res.productId}::uuid
          AND variant_key = ${variantKey}
          AND location_id = ${res.locationId}::uuid
        FOR UPDATE
      `;
      const inv = invRows[0];
      if (inv) {
        const newOnHand = Math.max(0, inv.quantity_on_hand - res.quantity);
        const newReserved = Math.max(0, inv.quantity_reserved - res.quantity);
        await tx.inventory.update({
          where: { id: inv.id },
          data: {
            quantityOnHand: newOnHand,
            quantityReserved: newReserved,
          },
        });
        await tx.stockMovement.create({
          data: {
            productId: res.productId,
            variantId: res.variantId,
            locationId: res.locationId,
            movementType: "SALE_OUT",
            quantityDelta: -res.quantity,
            balanceAfter: newOnHand,
            referenceType: "ORDER",
            referenceId: orderId,
            reason: `Sold ${res.quantity} unit(s) upon order confirmation`,
          },
        });
      }
    }
  }
}

/**
 * Releases ACTIVE reservations back to available pool (cancellation / failed payment / expiry).
 * If reservation was already CONVERTED (paid order cancelled), restores on-hand stock.
 */
export async function releaseOrderStockTx(
  tx: Prisma.TransactionClient,
  orderId: string,
  targetStatus: "RELEASED" | "EXPIRED" = "RELEASED",
  reason = "Order reservation released",
  adminUserId?: string | null
): Promise<void> {
  const reservations = await tx.stockReservation.findMany({
    where: { orderId, status: { in: ["ACTIVE", "CONVERTED"] } },
    orderBy: [{ productId: "asc" }, { variantId: "asc" }],
  });

  const now = new Date();
  for (const res of reservations) {
    if (res.status === "ACTIVE") {
      const updated = await tx.stockReservation.updateMany({
        where: { id: res.id, status: "ACTIVE" },
        data: { status: targetStatus, releasedAt: now },
      });
      if (updated.count === 0) continue;

      if (res.flashSaleItemId) {
        await tx.flashSaleItem.update({
          where: { id: res.flashSaleItemId },
          data: { reservedQuantity: { decrement: res.quantity } },
        });
      }

      const product = await tx.product.findUnique({
        where: { id: res.productId },
        select: { trackInventory: true },
      });
      if (product?.trackInventory) {
        const variantKey = res.variantId ?? "";
        const inv = await tx.inventory.findUnique({
          where: {
            productId_variantKey_locationId: {
              productId: res.productId,
              variantKey,
              locationId: res.locationId,
            },
          },
        });
        if (inv) {
          const newReserved = Math.max(0, inv.quantityReserved - res.quantity);
          await tx.inventory.update({
            where: { id: inv.id },
            data: { quantityReserved: newReserved },
          });
          await tx.stockMovement.create({
            data: {
              productId: res.productId,
              variantId: res.variantId,
              locationId: res.locationId,
              movementType: "RESERVE_RELEASE",
              quantityDelta: 0,
              balanceAfter: inv.quantityOnHand,
              referenceType: "ORDER",
              referenceId: orderId,
              reason,
              performedById: adminUserId ?? null,
            },
          });
        }
      }
    } else if (res.status === "CONVERTED" && targetStatus === "RELEASED") {
      const updated = await tx.stockReservation.updateMany({
        where: { id: res.id, status: "CONVERTED" },
        data: { status: "RELEASED", releasedAt: now },
      });
      if (updated.count === 0) continue;

      if (res.flashSaleItemId) {
        await tx.flashSaleItem.update({
          where: { id: res.flashSaleItemId },
          data: { soldQuantity: { decrement: res.quantity } },
        });
      }

      const product = await tx.product.findUnique({
        where: { id: res.productId },
        select: { trackInventory: true },
      });
      if (product?.trackInventory) {
        const variantKey = res.variantId ?? "";
        const inv = await tx.inventory.findUnique({
          where: {
            productId_variantKey_locationId: {
              productId: res.productId,
              variantKey,
              locationId: res.locationId,
            },
          },
        });
        if (inv) {
          const newOnHand = inv.quantityOnHand + res.quantity;
          await tx.inventory.update({
            where: { id: inv.id },
            data: { quantityOnHand: newOnHand },
          });
          await tx.stockMovement.create({
            data: {
              productId: res.productId,
              variantId: res.variantId,
              locationId: res.locationId,
              movementType: "CANCEL_RESTORE",
              quantityDelta: res.quantity,
              balanceAfter: newOnHand,
              referenceType: "ORDER",
              referenceId: orderId,
              reason,
              performedById: adminUserId ?? null,
            },
          });
        }
      }
    }
  }
}

export async function adjustInventoryTx(
  tx: Prisma.TransactionClient,
  params: {
    productId: string;
    variantId?: string | null;
    locationId?: string;
    movementType: Extract<
      StockMovementType,
      | "OPENING"
      | "PURCHASE_IN"
      | "ADJUSTMENT_IN"
      | "ADJUSTMENT_OUT"
      | "DAMAGE_OUT"
      | "RETURN_RESTORE"
    >;
    quantity: number;
    reason: string;
    reorderLevel?: number;
    adminUserId?: string | null;
  }
) {
  const product = await tx.product.findUnique({ where: { id: params.productId } });
  if (!product) throw new NotFoundError("Product not found");

  const locationId = params.locationId ?? (await getDefaultLocationId(tx));
  const variantKey = params.variantId ?? "";
  const isDecrease =
    params.movementType === "ADJUSTMENT_OUT" ||
    params.movementType === "DAMAGE_OUT";
  const delta = isDecrease ? -Math.abs(params.quantity) : Math.abs(params.quantity);

  let inv = await tx.inventory.findUnique({
    where: {
      productId_variantKey_locationId: {
        productId: params.productId,
        variantKey,
        locationId,
      },
    },
  });

  if (!inv) {
    inv = await tx.inventory.create({
      data: {
        productId: params.productId,
        variantId: params.variantId ?? null,
        variantKey,
        locationId,
        quantityOnHand: 0,
        quantityReserved: 0,
        reorderLevel: params.reorderLevel ?? 5,
      },
    });
  }

  const nextOnHand = inv.quantityOnHand + delta;
  if (nextOnHand < inv.quantityReserved) {
    throw new InsufficientStockError(
      `Cannot reduce stock below reserved quantity (${inv.quantityReserved}).`
    );
  }

  const updated = await tx.inventory.update({
    where: { id: inv.id },
    data: {
      quantityOnHand: nextOnHand,
      ...(params.reorderLevel !== undefined
        ? { reorderLevel: params.reorderLevel }
        : {}),
    },
  });

  const movement = await tx.stockMovement.create({
    data: {
      productId: params.productId,
      variantId: params.variantId ?? null,
      locationId,
      movementType: params.movementType,
      quantityDelta: delta,
      balanceAfter: nextOnHand,
      referenceType: "MANUAL_ADJUSTMENT",
      reason: params.reason,
      performedById: params.adminUserId ?? null,
    },
  });

  return { inventory: updated, movement };
}
