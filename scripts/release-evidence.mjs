import { execFileSync } from "node:child_process";
const repo = process.env.GITHUB_REPOSITORY,
  sha =
    process.argv[2] ??
    execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
if (!/^[0-9a-f]{40}$/.test(sha))
  throw new Error("Expected a full release commit");
if (!repo || !process.env.GH_TOKEN)
  throw new Error("GitHub release evidence context is missing");
const result = JSON.parse(
  execFileSync(
    "gh",
    [
      "api",
      `repos/${repo}/actions/workflows/ci.yml/runs?head_sha=${sha}&status=success&per_page=100`,
    ],
    { encoding: "utf8" },
  ),
);
const run = result.workflow_runs.find(
  (r) =>
    r.head_sha === sha &&
    r.conclusion === "success" &&
    r.event === "push" &&
    r.head_branch === "main",
);
if (!run)
  throw new Error(
    "No complete successful main CI run exists for the exact tagged commit",
  );
console.log("Verified exact-commit CI: " + run.html_url);
