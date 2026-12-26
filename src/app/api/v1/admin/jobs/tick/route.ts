import { getEnv } from "@/lib/env";
import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { ok, handleApiError } from "@/lib/api-response";
import { runScheduledJobs } from "@/services/jobs.service";
import { UnauthorizedError } from "@/lib/errors";

export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get("authorization");
    const env = getEnv();
    const isCron = authHeader === `Bearer ${env.CRON_SECRET}`;
    if (!isCron) {
      await requireAdmin(PERMISSIONS.SETTINGS_MANAGE).catch(() => {
        throw new UnauthorizedError("Provide a valid CRON_SECRET or admin session.");
      });
    }
    const summary = await runScheduledJobs();
    return ok({ summary });
  } catch (err) {
    return handleApiError(err);
  }
}
