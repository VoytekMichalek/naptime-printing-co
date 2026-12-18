import { Router } from "express";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { productSchema } from "@naptime/shared";
import { storefront } from "../../lib/config.js";
import { prisma } from "../../lib/db.js";
import { HttpError } from "../../lib/errors.js";
import { changed, syncPublication } from "./publication.js";
const include = {
  assets: {
    where: { category: "product" },
    orderBy: { sortOrder: "asc" as const },
  },
};
type Row = Prisma.ProductGetPayload<{ include: typeof include }>;
export function productView(product: Row, publicOnly = false) {
  const { assets, ...data } = product;
  const images = assets.map((asset) => ({
    id: asset.id,
    url: `/api/${publicOnly ? "public" : "admin"}/media/${asset.id}`,
    alt: asset.alt,
    sortOrder: asset.sortOrder,
  }));
  if (publicOnly) {
    const {
      id,
      name,
      slug,
      category,
      description,
      personalisation,
      turnaround,
      priceMode,
      priceCents,
      availability,
      updatedAt,
    } = data;
    return {
      id,
      name,
      slug,
      category,
      description,
      personalisation,
      turnaround,
      priceMode,
      priceCents,
      availability,
      updatedAt,
      images,
    };
  }
  return { ...data, images };
}
export const publicCatalogue = Router();
publicCatalogue.get("/", async (_req, res) =>
  res.json(
    (
      await prisma.product.findMany({
        where: { status: "published" },
        include,
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      })
    ).map((p) => productView(p, true)),
  ),
);
publicCatalogue.get("/:slug", async (req, res) => {
  const product = await prisma.product.findFirst({
    where: {
      slug: z.string().max(140).parse(req.params.slug),
      status: "published",
    },
    include,
  });
  if (!product) throw new HttpError(404, "Product not found.");
  res.json(productView(product, true));
});
export const catalogueRouter = Router();
catalogueRouter.get("/", async (_req, res) =>
  res.json(
    (
      await prisma.product.findMany({
        include,
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      })
    ).map((p) => productView(p)),
  ),
);
catalogueRouter.get("/publication", async (_req, res) =>
  res.json(
    storefront
      ? await prisma.publication.findUnique({ where: { id: 1 } })
      : null,
  ),
);
catalogueRouter.post("/publication/retry", async (_req, res) => {
  await syncPublication();
  res.json(
    storefront
      ? await prisma.publication.findUnique({ where: { id: 1 } })
      : null,
  );
});
catalogueRouter.post("/", async (req, res) => {
  const { version: _version, ...data } = productSchema.parse(req.body);
  if (data.status === "published")
    throw new HttpError(400, "Save and review a draft before publishing.");
  res
    .status(201)
    .json(productView(await prisma.product.create({ data, include })));
});
catalogueRouter.get("/:id", async (req, res) =>
  res.json(
    productView(
      await prisma.product.findUniqueOrThrow({
        where: { id: z.uuid().parse(req.params.id) },
        include,
      }),
    ),
  ),
);
catalogueRouter.put("/:id", async (req, res) => {
  const id = z.uuid().parse(req.params.id);
  const { version, ...data } = productSchema.parse(req.body);
  if (!version) throw new HttpError(400, "A record version is required.");
  const result = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Product" WHERE id=${id} FOR UPDATE`;
    const before = await tx.product.findUniqueOrThrow({
      where: { id },
      include,
    });
    if (before.version !== version)
      throw new HttpError(
        409,
        "This product changed in another window. Reload before saving.",
      );
    if (
      before.slug !== data.slug &&
      (before.status === "published" ||
        (await tx.auditEvent.count({
          where: { subjectId: id, action: "product.published" },
        })))
    )
      throw new HttpError(
        409,
        "This product has been published. Keep its URL stable.",
      );
    if (
      data.status === "published" &&
      (data.description.length < 20 || before.assets.some((a) => !a.alt.trim()))
    )
      throw new HttpError(
        400,
        "Add a description and alt text for every photo before publishing.",
      );
    const row = await tx.product.update({
      where: { id },
      data: { ...data, version: { increment: 1 } },
      include,
    });
    await tx.auditEvent.create({
      data: {
        actorId: res.locals.user.id,
        subjectId: id,
        action: "product." + data.status,
      },
    });
    await changed(tx);
    return row;
  });
  void syncPublication();
  res.json(productView(result));
});
catalogueRouter.put("/:id/images", async (req, res) => {
  const id = z.uuid().parse(req.params.id);
  const input = z
    .object({
      version: z.number().int().positive(),
      images: z
        .array(
          z.object({ id: z.uuid(), alt: z.string().trim().min(1).max(300) }),
        )
        .max(30),
    })
    .parse(req.body);
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Product" WHERE id=${id} FOR UPDATE`;
    const product = await tx.product.findUniqueOrThrow({
      where: { id },
      include,
    });
    if (product.version !== input.version)
      throw new HttpError(409, "Product changed; reload before saving photos.");
    if (
      input.images.length !== product.assets.length ||
      new Set(input.images.map((i) => i.id)).size !== product.assets.length ||
      input.images.some((i) => !product.assets.some((a) => a.id === i.id))
    )
      throw new HttpError(400, "Provide every photo exactly once.");
    for (const [sortOrder, image] of input.images.entries())
      await tx.asset.update({
        where: { id: image.id },
        data: { alt: image.alt, sortOrder },
      });
    await tx.product.update({
      where: { id },
      data: { version: { increment: 1 } },
    });
    await changed(tx);
  });
  void syncPublication();
  res.json({ ok: true });
});
