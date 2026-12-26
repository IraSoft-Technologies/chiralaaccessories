import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { ok, created, handleApiError } from "@/lib/api-response";
import { categorySchema } from "@/lib/validators";
import { slugify } from "@/lib/utils";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { recordAuditLog } from "@/services/audit.service";

export async function GET() {
  try {
    await requireAdmin(PERMISSIONS.PRODUCTS_VIEW);
    const categories = await prisma.category.findMany({
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      include: {
        parent: { select: { id: true, name: true } },
        _count: { select: { products: true } },
      },
    });
    return ok({ categories });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const admin = await requireAdmin(PERMISSIONS.CATEGORIES_MANAGE);
    const parsed = categorySchema.parse(await req.json());
    const category = await prisma.category.create({
      data: {
        parentId: parsed.parentId ?? null,
        name: parsed.name,
        slug: parsed.slug ? slugify(parsed.slug) : slugify(parsed.name),
        description: parsed.description ?? null,
        imageUrl: parsed.imageUrl ?? null,
        displayOrder: parsed.displayOrder,
        isActive: parsed.isActive,
        isFeatured: parsed.isFeatured,
      },
    });
    await recordAuditLog({
      adminUserId: admin.id,
      action: "CATEGORY_CREATED",
      entityType: "Category",
      entityId: category.id,
      summary: `Created category ${category.name}`,
    });
    return created({ category });
  } catch (err) {
    return handleApiError(err);
  }
}

const patchSchema = categorySchema.partial().extend({ id: z.string().uuid() });

export async function PATCH(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const admin = await requireAdmin(PERMISSIONS.CATEGORIES_MANAGE);
    const parsed = patchSchema.parse(await req.json());
    const { id, ...rest } = parsed;
    const category = await prisma.category.update({
      where: { id },
      data: rest,
    });
    await recordAuditLog({
      adminUserId: admin.id,
      action: "CATEGORY_UPDATED",
      entityType: "Category",
      entityId: id,
      summary: `Updated category ${category.name}`,
    });
    return ok({ category });
  } catch (err) {
    return handleApiError(err);
  }
}
