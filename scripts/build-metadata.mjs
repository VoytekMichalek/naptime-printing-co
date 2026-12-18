import { writeFileSync, readFileSync } from "node:fs";
const pkg = JSON.parse(readFileSync("package.json", "utf8"));
const metadata = {
  version: process.env.RELEASE_VERSION ?? pkg.version,
  tag: process.env.RELEASE_TAG ?? "unreleased",
  commit: process.env.GIT_SHA ?? "uncommitted",
  builtAt: process.env.BUILD_TIME ?? new Date().toISOString(),
};
if (
  !/^\d+\.\d+\.\d+(?:[-+][\w.-]+)?$/.test(metadata.version) ||
  !/^([a-f0-9]{40}|uncommitted)$/.test(metadata.commit) ||
  !Number.isFinite(Date.parse(metadata.builtAt))
)
  throw new Error("Invalid build identity");
writeFileSync("build-info.json", JSON.stringify(metadata, null, 2) + "\n");
