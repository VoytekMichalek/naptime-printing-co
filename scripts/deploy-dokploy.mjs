import { readFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";

const origin = "https://naptime.michalek.app";
const image = "ghcr.io/voytekmichalek/naptime-printing-co-api:production";
const original = "a832f13fb6a5a0429121272a7f9929e88e3c84c1";

export function releaseIdentity(metadata, tag, commit) {
  if (
    !/^v\d+\.\d+\.\d+$/.test(tag) ||
    !/^[\da-f]{40}$/.test(commit) ||
    metadata.tag !== tag ||
    metadata.version !== tag.slice(1) ||
    metadata.commit !== commit
  )
    throw new Error(
      "Release image does not match the published tag and commit.",
    );
  return { tag, commit };
}

export function webhook(value) {
  const url = value?.trim();
  if (!/^https:\/\/app\.dokploy\.com\/api\/deploy\/[A-Za-z0-9_-]+$/.test(url))
    throw new Error(
      "Set DOKPLOY_DEPLOY_WEBHOOK to the Naptime CRM application webhook.",
    );
  return url;
}

export async function deploy(url, { tag, commit }, request = fetch) {
  // The Docker provider matches the configured image tag against this event.
  // Never log the bearer URL, the transport error, or Dokploy's response body.
  try {
    const response = await request(webhook(url), {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(30000),
      headers: {
        "Content-Type": "application/json",
        "X-GitHub-Event": "registry_package",
      },
      body: JSON.stringify({
        registry_package: {
          package_version: {
            package_url: image,
            container_metadata: { tag: { name: "production" } },
          },
        },
        head_commit: { id: commit, message: "Naptime CRM " + tag },
      }),
    });
    if (
      response.status === 200 &&
      (await response.json()).message === "Application deployed successfully"
    )
      return;
  } catch {
    // Network diagnostics can contain the webhook secret.
  }
  throw new Error(
    "Dokploy did not accept the release. Check the application webhook and production image tag.",
  );
}

export async function waitUntilLive(
  { tag, commit },
  { request = fetch, attempts = 75, pause = sleep, firstPage } = {},
) {
  const get = (path) =>
    request(origin + path, {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(7000),
    });
  let matches = 0;
  for (let i = 0; i < attempts; i++) {
    let correct = false;
    try {
      const ready = await get("/readyz");
      if (ready.status === 200 && (await ready.json()).status === "ready") {
        const release = ready.headers.get("x-release-tag");
        const revision = ready.headers.get("x-build-commit");
        if (release === tag && revision === commit) correct = true;
        // The original image predates readiness headers. Only that exact build
        // may instead match the image's HTML with its hashed JS and CSS links.
        if (
          !release &&
          !revision &&
          tag === "v0.0.1" &&
          commit === original &&
          firstPage
        ) {
          const page = await get("/admin/orders");
          correct = page.ok && (await page.text()) === firstPage;
        }
      }
    } catch {
      // The proxy may briefly lose the upstream while the container changes.
    }
    matches = correct ? matches + 1 : 0;
    if (matches === 3) return;
    if (i + 1 < attempts) await pause(5000);
  }
  throw new Error(
    "The expected CRM build did not become ready. Check the Dokploy deployment and application logs.",
  );
}

if (import.meta.main) {
  const {
    RELEASE_TAG: tag,
    BUILD_COMMIT: commit,
    DOKPLOY_DEPLOY_WEBHOOK: url,
  } = process.env;
  const identity = releaseIdentity(
    JSON.parse(readFileSync("image-build.json", "utf8")),
    tag,
    commit,
  );
  webhook(url);
  if (!process.argv.includes("--check")) {
    await deploy(url, identity);
    console.log(
      "Dokploy accepted " +
        tag +
        ". Waiting for the CRM, database and private storage.",
    );
    await waitUntilLive(identity, {
      firstPage:
        tag === "v0.0.1" ? readFileSync("image-index.html", "utf8") : undefined,
    });
    console.log("Live at " + origin + " — " + tag + " (" + commit + ")");
  }
}
