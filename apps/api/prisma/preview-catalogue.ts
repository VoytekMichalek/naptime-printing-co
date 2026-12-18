// Explicit local preview import. Production seeds remain unpublished drafts.
import { randomUUID } from "node:crypto";
import { stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { prisma } from "../src/lib/db.js";
import { config } from "../src/lib/config.js";
import {
  storeFile,
  storePreview,
  deleteStored,
} from "../src/modules/files/storage.js";
import {
  changed,
  syncPublication,
} from "../src/modules/catalogue/publication.js";
const local = (value: string) =>
  ["localhost", "127.0.0.1"].includes(new URL(value).hostname);
if (
  config.NODE_ENV !== "development" ||
  !local(config.DATABASE_URL) ||
  new URL(config.DATABASE_URL).pathname !== "/naptime" ||
  !local(config.S3_ENDPOINT) ||
  !local(config.BETTER_AUTH_URL) ||
  !local(config.SITE_INTERNAL_URL)
)
  throw new Error(
    "Preview import requires the local development database, storage and website.",
  );
const content = [
  {
    slug: "bubble-letters-small",
    description: "Personalised bubble letters in a smaller size.",
    personalisation:
      "Send your name or word and preferred colours. Photo shows an example design; confirm dimensions when ordering.",
    photos: [
      [
        "bubble-letters-camilla.jpg",
        "Pastel bubble letters spelling Camilla on a wooden surface; example design.",
      ],
    ],
  },
  {
    slug: "bubble-letters-large",
    description: "Personalised bubble letters in a larger size.",
    personalisation:
      "Send your name or word and preferred colours. Photo shows an example design; confirm dimensions when ordering.",
    photos: [
      [
        "bubble-letters-isla.jpg",
        "Pastel bubble letters spelling Isla above a wooden cot; example design.",
      ],
    ],
  },
  {
    slug: "santa-board",
    description:
      "A personalised Dear Santa board with space for a name and Christmas wish list.",
    personalisation: "Send the name and preferred colours for your board.",
    photos: [
      [
        "santa-board.jpg",
        "Dear Santa board with a red Santa hat, Christmas wish list and space for a name.",
      ],
      [
        "santa-and-school-boards.jpg",
        "Two personalised Dear Santa boards beside a blue school milestone board.",
      ],
    ],
  },
  {
    slug: "first-last-day-board",
    description: "A personalised board for first and last day school photos.",
    personalisation:
      "Send the name and preferred design. Ask about first and last day options.",
    photos: [
      [
        "first-last-day-board.jpg",
        "Blue Luka school milestone board with a red car, racing flags and a last-day heading.",
      ],
    ],
  },
  {
    slug: "christmas-baubles",
    description: "Personalised Christmas baubles for your tree.",
    personalisation: "Send the names, preferred colours and quantity.",
    photos: [
      [
        "christmas-bauble.jpg",
        "Red personalised Isla first-Christmas bauble hanging on a Christmas tree.",
      ],
    ],
  },
  {
    slug: "christmas-dog-baubles",
    description: "Christmas baubles personalised with your dog’s name.",
    personalisation: "Send your dog’s name and preferred colours.",
    photos: [],
  },
];
try {
  for (const item of content) {
    const product = await prisma.product.findUnique({
      where: { slug: item.slug },
      include: { assets: true },
    });
    if (
      !product ||
      product.version !== 1 ||
      product.status !== "draft" ||
      product.description ||
      product.assets.length
    ) {
      console.log(`Preserved existing content: ${item.slug}`);
      continue;
    }
    const assets = [];
    const stored: string[] = [];
    let committed = false;
    try {
      for (const [sortOrder, [file, alt]] of item.photos.entries()) {
        const path = fileURLToPath(
          new URL(`../../../content/instagram/${file}`, import.meta.url),
        );
        const size = (await stat(path)).size;
        const id = randomUUID();
        const storageKey = `private/${id}/original`;
        const previewKey = `private/${id}/preview.webp`;
        const preview = await sharp(path)
          .rotate()
          .resize({
            width: 1400,
            height: 1400,
            fit: "inside",
            withoutEnlargement: true,
          })
          .webp({ quality: 88 })
          .toBuffer();
        stored.push(storageKey, previewKey);
        await storeFile(storageKey, path, "image/jpeg", size);
        await storePreview(previewKey, preview);
        assets.push({
          id,
          storageKey,
          previewKey,
          originalName: file!,
          contentType: "image/jpeg",
          size,
          category: "product",
          groupId: id,
          actorId: "local-catalogue-setup",
          alt: alt!,
          sortOrder,
        });
      }
      await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "Product" WHERE id=${product.id} FOR UPDATE`;
        const latest = await tx.product.findUniqueOrThrow({
          where: { id: product.id },
        });
        if (latest.version !== 1)
          throw new Error(
            "Product changed during import; existing edit preserved.",
          );
        await tx.product.update({
          where: { id: product.id },
          data: {
            description: item.description,
            personalisation: item.personalisation,
            turnaround: "Confirmed when you enquire.",
            status: "published",
            priceMode: "quote",
            priceCents: null,
            version: { increment: 1 },
            assets: { create: assets },
          },
        });
        await tx.auditEvent.create({
          data: {
            actorId: "local-catalogue-setup",
            subjectId: product.id,
            action: "product.published",
          },
        });
        await changed(tx);
      });
      committed = true;
      console.log(`Local catalogue ready: ${product.name}`);
    } finally {
      if (!committed)
        for (const key of stored)
          await deleteStored(key).catch(() => undefined);
    }
  }
  await syncPublication();
} finally {
  await prisma.$disconnect();
}
