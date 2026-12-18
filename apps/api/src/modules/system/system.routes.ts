import { Router } from "express";
import { readFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { buildInfo } from "../../lib/metadata.js";
import { prisma } from "../../lib/db.js";
import { HttpError } from "../../lib/errors.js";
export const systemRouter = Router();
systemRouter.get("/system", (_req, res) => res.json(buildInfo));
systemRouter.get("/summary", async (_req, res) => {
  const [orders, customers] = await Promise.all([
    prisma.order.count({
      where: {
        stage: { notIn: ["Completed", "Shipped / Picked Up", "Cancelled"] },
      },
    }),
    prisma.customer.count(),
  ]);
  res.json({ orders, customers });
});
const guideRoot = fileURLToPath(
  new URL("../../../../../docs/user-guide/", import.meta.url),
);
systemRouter.get("/guides", async (_req, res) =>
  res.json(
    (await readdir(guideRoot))
      .filter((f) => f.endsWith(".md"))
      .map((f) => ({ slug: f.slice(0, -3) })),
  ),
);
systemRouter.get("/guides/:slug", async (req, res) => {
  const slug = z
    .string()
    .regex(/^[a-z-]+$/)
    .parse(req.params.slug);
  res.json({
    markdown: await readFile(guideRoot + slug + ".md", "utf8").catch(
      (error) => {
        if (error.code === "ENOENT")
          throw new HttpError(404, "Guide not found.");
        throw error;
      },
    ),
  });
});
