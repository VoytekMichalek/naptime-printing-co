import { approvedPhotos } from "./approved-photos.js";
import { approvedStage, stageOf, clearApproval } from "../orders/stages.js";
import { Router } from "express";
import type { Response } from "express";
import { approvedUploadSchema } from "@naptime/shared";
import { storefront } from "../../lib/config.js";
import { z } from "zod";
import multer from "multer";
import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import { join, basename } from "node:path";
import { unlink } from "node:fs/promises";
import { prisma } from "../../lib/db.js";
import { HttpError } from "../../lib/errors.js";
import { lockOrder, activity } from "../orders/order.service.js";
import { changed, syncPublication } from "../catalogue/publication.js";
import { inspectFile } from "./validation.js";
import {
  storeFile,
  storePreview,
  signedDownload,
  storedImage,
  deleteStored,
} from "./storage.js";
const upload = multer({
  dest: join(tmpdir(), "naptime-uploads"),
  limits: { fileSize: 250 * 1024 * 1024, files: 1, fields: 3, fieldSize: 4096 },
}).single("file");
export const filesRouter = Router();
filesRouter.use(approvedPhotos);
filesRouter.post("/:parent/:id/files", upload, async (req, res) => {
  const file = req.file;
  if (!file) throw new HttpError(400, "Choose a file.");
  const keys: string[] = [];
  let committed = false;
  try {
    const parent = z
      .enum(["orders", "products", "library"])
      .parse(req.params.parent);
    if (parent === "products" && !storefront)
      throw new HttpError(404, "Route not found.");
    const id = z.uuid().parse(req.params.id);
    const version = z.coerce.number().int().positive().parse(req.query.version);
    const category =
      parent === "library"
        ? "library"
        : parent === "products"
          ? "product"
          : z
              .enum(["reference", "draft", "print", "finished"])
              .parse(req.query.category);
    const approval = Object.keys(req.body).length
      ? approvedUploadSchema.parse(req.body)
      : null;
    if (approval && category !== "draft")
      throw new HttpError(400, "Only a design draft can be approved.");
    const approvalNote =
      approval?.approvalNote || "Customer approval confirmed";
    const orderItemId = req.query.itemId
      ? z.uuid().parse(req.query.itemId)
      : null;
    const previousId = req.query.previousId
      ? z.uuid().parse(req.query.previousId)
      : null;
    const inspected = await inspectFile(
      file,
      parent === "products" || category !== "print",
    );
    const assetId = randomUUID();
    const storageKey = `private/${assetId}/original`;
    const previewKey = inspected.preview
      ? `private/${assetId}/preview.webp`
      : null;
    keys.push(storageKey);
    await storeFile(storageKey, file.path, inspected.contentType, file.size);
    if (previewKey && inspected.preview) {
      keys.push(previewKey);
      await storePreview(previewKey, inspected.preview);
    }
    const result = await prisma.$transaction(async (tx) => {
      let groupId: string = assetId;
      let fileVersion = 1;
      if (parent === "orders") {
        const order = await lockOrder(tx, id, version);
        if (orderItemId && !order.items.some((item) => item.id === orderItemId))
          throw new HttpError(400, "Choose an item from this order.");
        if (previousId) {
          const previous = order.assets.find(
            (a) =>
              a.id === previousId &&
              a.category === category &&
              a.orderItemId === orderItemId,
          );
          if (!previous)
            throw new HttpError(
              400,
              "The previous file must be in the same order, item and category.",
            );
          groupId = previous.groupId;
          fileVersion =
            Math.max(
              ...order.assets
                .filter((a) => a.groupId === groupId)
                .map((a) => a.version),
            ) + 1;
        }
        await tx.order.update({
          where: { id },
          data: {
            version: { increment: 1 },
            ...(approval
              ? {
                  ...approvedStage(order, assetId),
                  approvedAt: approval.approvedAt,
                  approvalNote,
                }
              : category === "draft"
                ? {
                    ...clearApproval,
                    fulfilmentDate: null,
                    stage:
                      stageOf(order) === "Cancelled" ? "Cancelled" : "Design",
                  }
                : {}),
          },
        });
        await activity(
          tx,
          id,
          res.locals.user.id,
          "File",
          `${category}: ${basename(file.originalname)} v${fileVersion}${!approval && category === "draft" && order.approvedAssetId ? " — previous approval cleared" : ""}`,
        );
        if (approval)
          await activity(
            tx,
            id,
            res.locals.user.id,
            "Approval",
            `${basename(file.originalname)} v${fileVersion} approved ${approval.approvedAt}. ${approvalNote}`,
          );
      } else {
        await tx.$queryRaw`SELECT id FROM "Product" WHERE id=${id} FOR UPDATE`;
        const product = await tx.product.findUniqueOrThrow({
          where: {
            id,
            ...(parent === "library" ? { removedFromLibraryAt: null } : {}),
          },
          include: { assets: true },
        });
        if (product.version !== version)
          throw new HttpError(409, "Product changed. Reload before uploading.");
        if (
          parent === "products" &&
          product.assets.filter((a) => a.category === "product").length >= 30
        )
          throw new HttpError(400, "A product can have up to 30 photos.");
        await tx.product.update({
          where: { id },
          data: { version: { increment: 1 } },
        });
        if (parent === "products") await changed(tx);
      }
      return tx.asset.create({
        data: {
          id: assetId,
          orderId: parent === "orders" ? id : null,
          productId: parent !== "orders" ? id : null,
          orderItemId: parent === "orders" ? orderItemId : null,
          originalName: basename(file.originalname).slice(0, 240),
          storageKey,
          previewKey,
          contentType: inspected.contentType,
          size: file.size,
          category,
          groupId,
          version: fileVersion,
          actorId: res.locals.user.id,
          alt:
            parent === "products"
              ? z.string().trim().min(1).max(300).parse(req.query.alt)
              : "",
          sortOrder:
            parent === "products"
              ? await tx.asset.count({ where: { productId: id } })
              : 0,
        },
      });
    });
    committed = true;
    if (parent === "products") void syncPublication();
    res.status(201).json({
      id: result.id,
      ...(parent === "orders"
        ? { orderVersion: version + 1 }
        : { productVersion: version + 1 }),
    });
  } finally {
    await unlink(file.path).catch(() => undefined);
    if (!committed)
      for (const key of keys)
        await deleteStored(key).catch(() =>
          console.warn(
            JSON.stringify({ event: "upload_cleanup_failed", level: "warn" }),
          ),
        );
  }
});
filesRouter.get("/files/:id/download", async (req, res) => {
  const asset = await prisma.asset.findUniqueOrThrow({
    where: { id: z.uuid().parse(req.params.id) },
  });
  res.json({ url: await signedDownload(asset.storageKey, asset.originalName) });
});
async function imageResponse(res: Response, key: string) {
  const object = await storedImage(key);
  if (!object.Body)
    throw new HttpError(502, "Image storage returned an empty response.");
  res
    .type("image/webp")
    .set("Cache-Control", "no-store")
    .set("X-Content-Type-Options", "nosniff");
  // Previews are bounded, re-encoded images; source print files are never buffered here.
  res.send(Buffer.from(await object.Body.transformToByteArray()));
}
filesRouter.get("/media/:id", async (req, res) => {
  const asset = await prisma.asset.findUniqueOrThrow({
    where: { id: z.uuid().parse(req.params.id) },
  });
  if (!asset.previewKey) throw new HttpError(404, "No image preview.");
  await imageResponse(res, asset.previewKey);
});
filesRouter.delete("/products/:productId/images/:id", async (req, res) => {
  if (!storefront) throw new HttpError(404, "Route not found.");
  const productId = z.uuid().parse(req.params.productId);
  const id = z.uuid().parse(req.params.id);
  const version = z.coerce.number().int().positive().parse(req.query.version);
  const removed = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Product" WHERE id=${productId} FOR UPDATE`;
    const product = await tx.product.findUniqueOrThrow({
      where: { id: productId },
      include: { assets: true },
    });
    if (product.version !== version)
      throw new HttpError(
        409,
        "Product changed. Reload before removing a photo.",
      );
    const asset = product.assets.find((a) => a.id === id);
    if (!asset) throw new HttpError(404, "Photo not found.");
    await tx.asset.delete({ where: { id } });
    await tx.product.update({
      where: { id: productId },
      data: { version: { increment: 1 } },
    });
    await changed(tx);
    return asset;
  });
  for (const key of [removed.storageKey, removed.previewKey])
    if (key)
      await deleteStored(key).catch(() =>
        console.warn(
          JSON.stringify({
            level: "warn",
            event: "unused_image_cleanup_failed",
          }),
        ),
      );
  void syncPublication();
  res.json({ ok: true });
});
export const publicMedia = Router();
publicMedia.get("/:id", async (req, res) => {
  const asset = await prisma.asset.findFirst({
    where: {
      id: z.uuid().parse(req.params.id),
      category: "product",
      product: { status: "published" },
    },
  });
  if (!asset?.previewKey) throw new HttpError(404, "Image not found.");
  await imageResponse(res, asset.previewKey);
});
