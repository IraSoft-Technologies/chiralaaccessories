import { ok, handleApiError } from "@/lib/api-response";
import { getMembershipPlansPublic } from "@/services/catalogue.service";

export async function GET() {
  try {
    const result = await getMembershipPlansPublic();
    return ok(result);
  } catch (err) {
    return handleApiError(err);
  }
}
