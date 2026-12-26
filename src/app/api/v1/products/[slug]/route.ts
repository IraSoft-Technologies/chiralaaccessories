import { ok, handleApiError } from "@/lib/api-response";
import { NotFoundError } from "@/lib/errors";
import { getProductBySlug } from "@/services/catalogue.service";

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const result = await getProductBySlug(slug);
    if (!result.product) {
      throw new NotFoundError("Product not found");
    }
    return ok(result);
  } catch (err) {
    return handleApiError(err);
  }
}
