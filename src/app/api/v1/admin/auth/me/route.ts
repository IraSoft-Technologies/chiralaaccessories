import { getCurrentAdmin } from "@/lib/auth";
import { ok, handleApiError } from "@/lib/api-response";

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
