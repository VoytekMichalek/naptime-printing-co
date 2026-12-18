import type { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { Router } from "express";
import multer from "multer";
import { z } from "zod";
import { approvedIds, approvedPhotosSchema } from "@naptime/shared";
import { prisma } from "../../lib/db.js";
import { HttpError } from "../../lib/errors.js";
import { activity, lockOrder } from "../orders/order.service.js";
import { approvedStage } from "../orders/stages.js";
import { inspectFile } from "./validation.js";
import { deleteStored, storeFile, storePreview } from "./storage.js";

const upload = multer({
  dest: join(tmpdir(), "naptime-uploads"),
  limits: {
    fileSize: 20 * 1024 * 1024,
    files: 10,
    fields: 14,
    fieldSize: 4096,
  },
}).array("file", 10);

export const approvedPhotos = Router();
approvedPhotos.post("/orders/:id/approved-photos", upload, async (req, res) => {
  const files = Array.isArray(req.files) ? req.files : [];
  const keys: string[] = [];
  try {
    const id = z.uuid().parse(req.params.id);
    const version = z.coerce.number().int().positive().parse(req.query.version);
    const input = approvedPhotosSchema.parse(req.body);
    if (files.length !== input.itemIds.length)
      throw new HttpError(
        400,
        "Choose an item or the whole order for each photo.",
      );

    // Store originals and previews outside the transaction. A failed upload or
    // stale version leaves the entire previous approval in place.
    const photos: (Prisma.AssetCreateManyInput & {
      id: string;
      version: number;
    })[] = [];
    for (const [i, file] of files.entries()) {
      const { contentType, preview } = await inspectFile(file, true);
      if (!preview)
        throw new HttpError(400, "Choose a JPEG, PNG or WebP photo.");
      const assetId = randomUUID();
      const storageKey = `private/${assetId}/original`;
      const previewKey = `private/${assetId}/preview.webp`;
      keys.push(storageKey, previewKey);
      await storeFile(storageKey, file.path, contentType, file.size);
      await storePreview(previewKey, preview);
      photos.push({
        id: assetId,
        groupId: assetId,
        version: 1,
        category: "draft",
        orderId: id,
        orderItemId: input.itemIds[i] ?? null,
        originalName: basename(file.originalname).slice(0, 240),
        storageKey,
        previewKey,
        contentType,
        size: file.size,
        actorId: res.locals.user.id,
      });
    }
    await prisma.$transaction(async (tx) => {
      const order = await lockOrder(tx, id, version);
      const previous = approvedIds(order);
      const ids = input.mode === "append" ? [...previous] : [];
      for (const photo of photos) {
        if (
          photo.orderItemId &&
          !order.items.some((item) => item.id === photo.orderItemId)
        )
          throw new HttpError(400, "Choose an item from this order.");
        ids.push(photo.id);
        // Revisions of a single photo remain in its existing version history.
        if (
          input.mode === "replace" &&
          previous.length === 1 &&
          photos.length === 1
        ) {
          const old = order.assets.find(
            (a) => a.id === previous[0] && a.orderItemId === photo.orderItemId,
          );
          if (old) {
            photo.groupId = old.groupId;
            photo.version = old.version + 1;
          }
        }
      }
      const changes = approvedStage(order, ids[0]!, ids.slice(1));
      const approvalNote = input.approvalNote || "Customer approval confirmed";
      await tx.asset.createMany({ data: photos });
      await tx.order.update({
        where: { id },
        data: {
          ...changes,
          approvedAt: input.approvedAt,
          approvalNote,
          version: { increment: 1 },
        },
      });
      const names = photos
        .map((a) => a.originalName + " v" + a.version)
        .join(", ");
      await activity(
        tx,
        id,
        res.locals.user.id,
        "File",
        "Draft photos uploaded — " + names,
      );
      await activity(
        tx,
        id,
        res.locals.user.id,
        "Approval",
        `${names} approved ${input.approvedAt}. ${ids.length} ${ids.length === 1 ? "photo" : "photos"} in this approval. ${approvalNote}`,
      );
    });
    keys.length = 0;
    res.status(201).json({ orderVersion: version + 1 });
  } finally {
    for (const file of files) await unlink(file.path).catch(() => undefined);
    for (const key of keys)
      await deleteStored(key).catch(() =>
        console.warn(
          JSON.stringify({ event: "upload_cleanup_failed", level: "warn" }),
        ),
      );
  }
});
