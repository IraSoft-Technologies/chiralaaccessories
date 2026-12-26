import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { ok, handleApiError } from "@/lib/api-response";
import { stockAdjustmentSchema } from "@/lib/validators";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { adjustInventoryTx } from "@/services/inventory.service";
import { recordAuditLog } from "@/services/audit.service";

export async function GET(req: Request) {
  try {
    await requireAdmin(PERMISSIONS.INVENTORY_VIEW);
    const filter = new URL(req.url).searchParams.get("filter");

    const rows = await prisma.inventory.findMany({
      orderBy: { updatedAt: "desc" },
      include: {
        product: {
          select: {
            id: true,
            name: true,
            productCode: true,
            sku: true,
            status: true,
            trackInventory: true,
            images: { take: 1, orderBy: { isPrimary: "desc" } },
          },
        },
        location: { select: { id: true, name: true, code: true } },
      },
    });

    let mapped = rows.map((r) => ({
      ...r,
      availableStock: Math.max(0, r.quantityOnHand - r.quantityReserved),
      isLowStock:
        r.product.trackInventory &&
        r.quantityOnHand - r.quantityReserved > 0 &&
        r.quantityOnHand - r.quantityReserved <= r.reorderLevel,
      isOutOfStock:
        r.product.trackInventory && r.quantityOnHand - r.quantityReserved <= 0,
    }));

    if (filter === "low") mapped = mapped.filter((r) => r.isLowStock);
    if (filter === "out") mapped = mapped.filter((r) => r.isOutOfStock);

    return ok({ inventory: mapped });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const admin = await requireAdmin(PERMISSIONS.INVENTORY_MANAGE);
    const parsed = stockAdjustmentSchema.parse(await req.json());

    const result = await prisma.$transaction((tx) =>
      adjustInventoryTx(tx, {
        ...parsed,
        adminUserId: admin.id,
      })
    );

    await recordAuditLog({
      adminUserId: admin.id,
      action: "INVENTORY_ADJUSTED",
      entityType: "Inventory",
      entityId: result.inventory.id,
      summary: `${parsed.movementType} ${parsed.quantity} unit(s): ${parsed.reason}`,
      afterJson: {
        productId: parsed.productId,
        quantityOnHand: result.inventory.quantityOnHand,
        quantityReserved: result.inventory.quantityReserved,
      },
    });

    return ok(result);
  } catch (err) {
    return handleApiError(err);
  }
}
