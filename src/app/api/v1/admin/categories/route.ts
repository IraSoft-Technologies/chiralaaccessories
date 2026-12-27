import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdminAny } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { ok, created, handleApiError, getPagination } from "@/lib/api-response";
import { categorySchema } from "@/lib/validators";
import { slugify } from "@/lib/utils";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { recordAuditLog } from "@/services/audit.service";
import { AppError } from "@/lib/errors";

export async function GET(req: Request) {
  try {
    await requireAdminAny([
      PERMISSIONS.CATEGORIES_VIEW,
      PERMISSIONS.CATEGORIES_MANAGE,
      PERMISSIONS.PRODUCTS_VIEW,
    ]);
    const sp = new URL(req.url).searchParams;
    const q = sp.get("q")?.trim();
    const status = sp.get("status")?.trim();
    const paginated = sp.get("paginated") === "true";

    const where: Prisma.CategoryWhereInput = {
      ...(status === "ACTIVE"
        ? { isActive: true }
        : status === "INACTIVE"
          ? { isActive: false }
          : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { slug: { contains: q, mode: "insensitive" } },
              { description: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const { page, limit, skip } = getPagination(sp);
    const [categories, total] = await Promise.all([
      prisma.category.findMany({
        where,
        orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
        ...(paginated ? { skip, take: limit } : {}),
        include: {
          parent: { select: { id: true, name: true } },
          _count: { select: { products: true, children: true } },
        },
      }),
      prisma.category.count({ where }),
    ]);

    return ok({ categories }, 200, {
      page: paginated ? page : 1,
      limit: paginated ? limit : total || 100,
      total,
      totalPages: paginated ? Math.max(1, Math.ceil(total / limit)) : 1,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const admin = await requireAdminAny([
      PERMISSIONS.CATEGORIES_CREATE,
      PERMISSIONS.CATEGORIES_MANAGE,
    ]);
    const parsed = categorySchema.parse(await req.json());
    const slug = parsed.slug ? slugify(parsed.slug) : slugify(parsed.name);

    const dup = await prisma.category.findUnique({ where: { slug }, select: { id: true } });
    if (dup) {
      throw new AppError("A category with this slug already exists.", 409, "DUPLICATE_SLUG");
    }

    const category = await prisma.category.create({
      data: {
        parentId: parsed.parentId ?? null,
        name: parsed.name,
        slug,
        description: parsed.description ?? null,
        imageUrl: parsed.imageUrl ?? null,
        displayOrder: parsed.displayOrder,
        isActive: parsed.isActive,
        isFeatured: parsed.isFeatured,
      },
      include: {
        parent: { select: { id: true, name: true } },
        _count: { select: { products: true, children: true } },
      },
    });
    await recordAuditLog({
      adminUserId: admin.id,
      action: "CATEGORY_CREATED",
      entityType: "Category",
      entityId: category.id,
      summary: `Created category "${category.name}"`,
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
    const admin = await requireAdminAny([
      PERMISSIONS.CATEGORIES_EDIT,
      PERMISSIONS.CATEGORIES_MANAGE,
    ]);
    const parsed = patchSchema.parse(await req.json());
    const { id, ...rest } = parsed;
    if (rest.parentId === id) {
      throw new AppError("A category cannot be its own parent.", 400, "INVALID_PARENT");
    }
    const category = await prisma.category.update({
      where: { id },
      data: {
        ...rest,
        ...(rest.slug ? { slug: slugify(rest.slug) } : {}),
      },
    });
    await recordAuditLog({
      adminUserId: admin.id,
      action: "CATEGORY_UPDATED",
      entityType: "Category",
      entityId: id,
      summary: `Updated category "${category.name}"`,
    });
    return ok({ category });
  } catch (err) {
    return handleApiError(err);
  }
}
