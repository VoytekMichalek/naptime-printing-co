import type { Prisma } from "@prisma/client";
import { prisma } from "../../lib/db.js";
import { config, storefront } from "../../lib/config.js";
export async function changed(tx: Prisma.TransactionClient) {
  if (!storefront) return;
  await tx.publication.upsert({
    where: { id: 1 },
    create: { id: 1, revision: 1 },
    update: { revision: { increment: 1 } },
  });
}
let running = false;
export async function syncPublication() {
  if (running || !storefront || !config.SITE_INTERNAL_URL) return;
  const state = await prisma.publication.findUnique({ where: { id: 1 } });
  if (!state || state.syncedRevision >= state.revision) return;
  running = true;
  try {
    const response = await fetch(
      new URL("/internal/revalidate", config.SITE_INTERNAL_URL),
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + config.REVALIDATION_SECRET,
        },
        body: JSON.stringify({ revision: state.revision }),
        signal: AbortSignal.timeout(5000),
      },
    );
    if (!response.ok) throw new Error("RevalidationFailure");
    await prisma.publication.update({
      where: { id: 1 },
      data: { syncedRevision: state.revision, lastError: null },
    });
  } catch {
    await prisma.publication.update({
      where: { id: 1 },
      data: {
        lastError:
          "The storefront could not be refreshed. Retry when the site is available.",
      },
    });
    if (!state.lastError)
      console.warn(
        JSON.stringify({
          level: "warn",
          event: "publication_refresh_failed",
          revision: state.revision,
        }),
      );
  } finally {
    running = false;
  }
}
