import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
const path = fileURLToPath(
  new URL("../../../../build-info.json", import.meta.url),
);
export const buildInfo = existsSync(path)
  ? (JSON.parse(readFileSync(path, "utf8")) as Record<string, string>)
  : {
      version: "development",
      releaseTag: "unreleased",
      buildCommit: "unknown",
      buildTime: "unknown",
    };
