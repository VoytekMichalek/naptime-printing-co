import {
  awaitingVinyl,
  boardMoveBlock,
  productionStages,
  readyForHandover,
  vinyl,
  workStage,
  type boardMoveSchema,
} from "@naptime/shared";
import type { z } from "zod";
import { prisma } from "../../lib/db.js";
import { HttpError } from "../../lib/errors.js";
import { activity, lockOrder } from "./order.service.js";
import { stageChange, stageOf } from "./stages.js";

export async function moveCard(
  id: string,
  input: z.output<typeof boardMoveSchema>,
  actorId: string,
) {
  await prisma.$transaction(async (tx) => {
    // Resolve relative drops against the latest full column, including cards
    // hidden by a filter. Serialise moves so two makers cannot lose a reorder.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('studio-order-board'))`;
    const order = await lockOrder(tx, id, input.version);
    const job = {
      stage: stageOf(order),
      vinylCut: order.vinylCut,
      items: order.items,
      needsVinyl: order.items.some((item) => item.requiresVinyl),
    };
    const current = workStage(job);
    const { stage, anchorId, placement } = input;
    // One ready column spans both ways to finish production.
    const milestone =
      stage === readyForHandover
        ? job.needsVinyl
          ? vinyl
          : "Printed"
        : stage === awaitingVinyl
          ? "Printed"
          : stage;
    if (current !== stage) {
      const blocked = boardMoveBlock(job, stage);
      if (blocked) throw new HttpError(409, blocked);
      const printingAfterCut =
        current === "Approved" && order.vinylCut && milestone === vinyl;
      const changes = stageChange(order, {
        ...input,
        stage: printingAfterCut ? "Printed" : milestone,
        note: "",
      });
      if (changes.stage !== milestone)
        throw new HttpError(
          409,
          "Finish the remaining production steps on the order first.",
        );
      await tx.order.update({
        where: { id },
        data: { ...changes, version: { increment: 1 } },
      });
      await activity(
        tx,
        id,
        actorId,
        "Status",
        `${current} → ${stage}${input.noDraftRequired && current === "Design" && stage === "Approved" ? " (no draft required)" : ""}`,
      );
    } else {
      await tx.order.update({
        where: { id },
        data: { version: { increment: 1 } },
      });
    }

    if (anchorId) {
      await tx.$queryRaw`SELECT id FROM "Order" WHERE id=${anchorId} FOR UPDATE`;
    }
    const rows = await tx.order.findMany({
      where: {
        id: { not: id },
        OR: [
          {
            stage: {
              in: stage === readyForHandover ? ["Printed", vinyl] : [milestone],
            },
          },
          { stage: { notIn: [...productionStages] } },
        ],
      },
      select: {
        id: true,
        stage: true,
        approvedAssetId: true,
        _count: { select: { items: { where: { requiresVinyl: true } } } },
      },
      orderBy: [
        { boardPosition: { sort: "asc", nulls: "last" } },
        { number: "desc" },
      ],
    });
    const column = rows.filter(
      (row) =>
        workStage({ stage: stageOf(row), needsVinyl: row._count.items > 0 }) ===
        stage,
    );
    const ids = column.map((row) => row.id);
    const stages = column.map((row) => row.stage);
    const anchor = anchorId ? ids.indexOf(anchorId) : ids.length;
    if (anchor < 0)
      throw new HttpError(
        409,
        "That card moved. Check the board and try again.",
      );
    const index = anchor + Number(Boolean(anchorId) && placement === "after");
    ids.splice(index, 0, id);
    stages.splice(index, 0, current === stage ? order.stage : milestone);
    // Positions are ordering metadata. Neighbours keep their edit versions and dates.
    await tx.$executeRaw`UPDATE "Order" o SET "boardPosition" = pos.n::integer
      FROM unnest(${ids}::text[], ${stages}::text[]) WITH ORDINALITY AS pos(id, stage, n)
      WHERE o.id = pos.id AND o.stage = pos.stage AND o."boardPosition" IS DISTINCT FROM pos.n`;
    if (current === stage)
      await activity(
        tx,
        id,
        actorId,
        "Priority",
        `${stage} · Position ${index + 1}`,
      );
  });
}
