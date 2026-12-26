import { runScheduledJobs } from "../src/services/jobs.service";

async function main() {
  const summary = await runScheduledJobs();
  console.log("Scheduled jobs completed:", JSON.stringify(summary, null, 2));
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Scheduled jobs failed:", err);
    process.exit(1);
  });
