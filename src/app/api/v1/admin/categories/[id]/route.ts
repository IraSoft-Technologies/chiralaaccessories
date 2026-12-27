import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminAny } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { ok, handleApiError } from "@/lib/api-response";
import { categorySchema } from "@/lib/validators";
import { slugify } from "@/lib/utils";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { recordAuditLog } from "@/services/audit.service";
import { AppError, NotFoundError } from "@/lib/errors";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdminAny([
      PERMISSIONS.CATEGORIES_VIEW,
      PERMISSIONS.CATEGORIES_MANAGE,
      PERMISSIONS.PRODUCTS_VIEW,
    ]);
    const { id } = await context.params;
    const category = await prisma.category.findUnique({
      where: { id },
      include: {
        parent: { select: { id: true, name: true } },
        children: { orderBy: { displayOrder: "asc" } },
        products: {
          orderBy: { name: "asc" },
          select: { id: true, name: true, productCode: true, status: true },
        },
        _count: { select: { products: true, children: true } },
      },
    });
    if (!category) throw new NotFoundError("Category not found.");
    return ok({ category });
  } catch (err) {
    return handleApiError(err);
  }
}

const patchCategoryDetailSchema = categorySchema.partial().extend({
  assignProductIds: z.array(z.string().uuid()).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const admin = await requireAdminAny([
      PERMISSIONS.CATEGORIES_EDIT,
      PERMISSIONS.CATEGORIES_MANAGE,
    ]);
    const { id } = await context.params;
    const existing = await prisma.category.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Category not found.");

    const { assignProductIds, ...rest } = patchCategoryDetailSchema.parse(
      await req.json()
    );
    if (rest.parentId === id) {
      throw new AppError("A category cannot be its own parent.", 400, "INVALID_PARENT");
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (assignProductIds && assignProductIds.length > 0) {
        await tx.product.updateMany({
          where: { id: { in: assignProductIds } },
          data: { categoryId: id },
        });
      }
      return tx.category.update({
        where: { id },
        data: {
          ...rest,
          ...(rest.slug ? { slug: slugify(rest.slug) } : {}),
        },
        include: {
          parent: { select: { id: true, name: true } },
          _count: { select: { products: true, children: true } },
        },
      });
    });

    await recordAuditLog({
      adminUserId: admin.id,
      action: "CATEGORY_UPDATED",
      entityType: "Category",
      entityId: id,
      summary: `Updated category "${updated.name}"${assignProductIds?.length ? ` (assigned ${assignProductIds.length} product(s))` : ""}`,
    });
    return ok({ category: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const admin = await requireAdminAny([
      PERMISSIONS.CATEGORIES_DELETE,
      PERMISSIONS.CATEGORIES_MANAGE,
    ]);
    const { id } = await context.params;
    const reassignTo = new URL(req.url).searchParams.get("reassignTo");

    const existing = await prisma.category.findUnique({
      where: { id },
      include: { _count: { select: { products: true, children: true } } },
    });
    if (!existing) throw new NotFoundError("Category not found.");

    if (existing._count.children > 0) {
      throw new AppError(
        `Cannot delete "${existing.name}" because it has ${existing._count.children} subcategory/subcategories. Reassign or delete them first.`,
        409,
        "CATEGORY_HAS_CHILDREN"
      );
    }

    if (existing._count.products > 0) {
      if (!reassignTo || reassignTo === id) {
        throw new AppError(
          `Cannot delete "${existing.name}" because ${existing._count.products} product(s) are assigned to it. Select a target category to reassign products first.`,
          409,
          "CATEGORY_HAS_PRODUCTS"
        );
      }
      const targetCat = await prisma.category.findUnique({ where: { id: reassignTo } });
      if (!targetCat) throw new NotFoundError("Target category for reassignment not found.");

      await prisma.$transaction(async (tx) => {
        await tx.product.updateMany({
          where: { categoryId: id },
          data: { categoryId: reassignTo },
        });
        await tx.category.delete({ where: { id } });
      });
    } else {
      await prisma.category.delete({ where: { id } });
    }

    await recordAuditLog({
      adminUserId: admin.id,
      action: "CATEGORY_DELETED",
      entityType: "Category",
      entityId: id,
      summary: `Deleted category "${existing.name}"${reassignTo ? ` (reassigned ${existing._count.products} product(s))` : ""}`,
    });

    return ok({ deleted: true, id });
  } catch (err) {
    return handleApiError(err);
  }
}
