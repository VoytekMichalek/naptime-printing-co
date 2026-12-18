import { execFileSync } from "node:child_process";
import { writeFileSync, readFileSync, cpSync } from "node:fs";
const run = (args) => execFileSync("pnpm", args, { stdio: "inherit" });
run(["ci:prepare"]);
let commit = process.env.GIT_SHA ?? "uncommitted";
try {
  if (!process.env.GIT_SHA)
    commit = execFileSync("git", ["rev-parse", "HEAD"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
} catch {}
const version = JSON.parse(readFileSync("package.json", "utf8")).version;
writeFileSync(
  "build-info.json",
  JSON.stringify(
    {
      version,
      tag: process.env.RELEASE_TAG ?? "unreleased",
      commit,
      builtAt: new Date().toISOString(),
    },
    null,
    2,
  ) + "\n",
);
run(["--filter", "@naptime/api", "build"]);
run(["--filter", "@naptime/web", "build"]);
run(["--filter", "@naptime/site", "build"]);
cpSync("apps/site/public", "apps/site/.next/standalone/apps/site/public", {
  recursive: true,
});
cpSync(
  "apps/site/.next/static",
  "apps/site/.next/standalone/apps/site/.next/static",
  { recursive: true },
);
