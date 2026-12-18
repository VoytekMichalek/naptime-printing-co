import { spawn } from "node:child_process";
import { config } from "dotenv";
config({ quiet: true });
const base = Object.fromEntries(
  Object.entries(process.env).filter(
    ([k]) =>
      ![
        "DATABASE_URL",
        "BETTER_AUTH_SECRET",
        "FIRST_USER_TOKEN",
        "REVALIDATION_SECRET",
      ].includes(k) && !k.startsWith("S3_"),
  ),
);
const jobs = [
  ["@naptime/api", process.env],
  ["@naptime/web", base],
].map(([name, env]) =>
  spawn("pnpm", ["--filter", name, "dev"], { stdio: "inherit", env }),
);
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const job of jobs) job.kill("SIGTERM");
  setTimeout(() => process.exit(code), 500).unref();
}
for (const job of jobs)
  job.on("exit", (code) => {
    if (!stopping) stop(code ?? 1);
  });
process.on("SIGINT", () => stop());
process.on("SIGTERM", () => stop());
