import { revokeAdminSession, getCurrentAdmin } from "@/lib/auth";
import { ok, handleApiError } from "@/lib/api-response";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";

export async function POST(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    await revokeAdminSession();
    return ok({ loggedOut: true });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function GET() {
  try {
    const admin = await getCurrentAdmin();
    return ok({
      admin: admin
        ? {
            id: admin.id,
            email: admin.email,
            fullName: admin.fullName,
            roleCode: admin.roleCode,
            roleName: admin.roleName,
            permissions: Array.from(admin.permissions),
          }
        : null,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
