import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { created, handleApiError } from "@/lib/api-response";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { validateAndStoreImage } from "@/integrations/storage";
import { AppError } from "@/lib/errors";

export async function POST(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const admin = await requireAdmin(PERMISSIONS.PRODUCTS_MANAGE);
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      throw new AppError("Please upload an image file under the 'file' field.");
    }

    const stored = await validateAndStoreImage(file);
    const asset = await prisma.uploadAsset.create({
      data: {
        filename: file.name.slice(0, 200),
        mimeType: stored.mimeType,
        sizeBytes: stored.sizeBytes,
        storageKey: stored.storageKey,
        url: stored.url,
        provider: stored.provider,
        uploadedById: admin.id,
      },
    });

    return created({ asset, url: stored.url });
  } catch (err) {
    return handleApiError(err);
  }
}
