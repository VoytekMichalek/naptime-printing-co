import { afterAll, expect, vi } from "vitest";
import * as publication from "../apps/api/src/modules/catalogue/publication.js";
import { prisma } from "../apps/api/src/lib/db.js";

export function disconnectAfterPublication() {
  // The routes return before the refresh records its result. Observe the real
  // calls so teardown can await their writes even when the site is offline.
  const refresh = vi.spyOn(publication, "syncPublication");
  afterAll(async () => {
    try {
      expect(refresh).toHaveBeenCalled();
      await Promise.all(refresh.mock.results.map((result) => result.value));
    } finally {
      refresh.mockRestore();
      await prisma.$disconnect();
    }
  });
}
