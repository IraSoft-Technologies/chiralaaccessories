import { revokeCustomerSession } from "@/lib/auth";
import { ok, handleApiError } from "@/lib/api-response";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";

export async function POST(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    await revokeCustomerSession();
    return ok({ loggedOut: true });
  } catch (err) {
    return handleApiError(err);
  }
}
