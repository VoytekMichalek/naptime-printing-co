import { Router } from "express";
import { z } from "zod";
import { photoLinksSchema } from "@naptime/shared";
import { prisma } from "../../lib/db.js";
import { HttpError } from "../../lib/errors.js";
import { lockOrder, activity } from "../orders/order.service.js";

export const photoLinks = Router();
photoLinks.put("/orders/:id/photo-links", async (req, res) => {
  const id = z.uuid().parse(req.params.id);
  const { version, links } = photoLinksSchema.parse(req.body);
  await prisma.$transaction(async (tx) => {
    const order = await lockOrder(tx, id, version);
    const assets = new Map(order.assets.map((a) => [a.id, a]));
    const items = new Map(
      order.items.map((item, i) => [item.id, `${i + 1} · ${item.description}`]),
    );
    const describe = (item: string | null) =>
      item ? items.get(item) : "Whole order";
    const seen = new Set<string>();
    const changes = new Map<string | null, string[]>();
    const history: string[] = [];
    for (const { assetId, orderItemId } of links) {
      const photo = assets.get(assetId);
      if (
        !photo ||
        !["reference", "draft", "finished"].includes(photo.category) ||
        !photo.contentType.startsWith("image/")
      )
        throw new HttpError(400, "Choose a photo from this order.");
      if (orderItemId && !items.has(orderItemId))
        throw new HttpError(400, "Choose an item from this order.");
      if (seen.has(photo.groupId))
        throw new HttpError(
          400,
          "Choose one item per photo, including its earlier versions.",
        );
      seen.add(photo.groupId);
      if (photo.orderItemId === orderItemId) continue;
      const groups = changes.get(orderItemId) ?? [];
      groups.push(photo.groupId);
      changes.set(orderItemId, groups);
      history.push(
        `${photo.originalName} · ${describe(photo.orderItemId)} → ${describe(orderItemId)}`,
      );
    }
    if (!changes.size) return;
    // Keep each file's entire version history together. No content or approvals change.
    for (const [orderItemId, groups] of changes)
      await tx.asset.updateMany({
        where: { orderId: id, groupId: { in: groups } },
        data: { orderItemId },
      });
    await tx.order.update({
      where: { id },
      data: { version: { increment: 1 } },
    });
    await activity(
      tx,
      id,
      res.locals.user.id,
      "Photo links",
      history.join("\n"),
    );
  });
  res.json({ ok: true });
});
