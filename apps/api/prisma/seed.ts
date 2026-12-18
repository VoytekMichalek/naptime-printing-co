import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
const products = [
  ["Bubble letters (small)", "bubble-letters-small", "Bubble letters"],
  ["Bubble letters (large)", "bubble-letters-large", "Bubble letters"],
  ["Santa Board", "santa-board", "Boards"],
  ["First / Last Day Board", "first-last-day-board", "Boards"],
  ["Christmas baubles", "christmas-baubles", "Christmas"],
  ["Christmas Dog Baubles", "christmas-dog-baubles", "Christmas"],
];
try {
  for (const [sortOrder, p] of products.entries()) {
    const [name, slug, category] = p as [string, string, string];
    await prisma.product.upsert({
      where: { slug },
      create: {
        name,
        slug,
        category,
        requiresVinyl: slug === "first-last-day-board",
        sortOrder,
        status: "draft",
        priceMode: "quote",
      },
      update: {},
    });
  }
  console.log("Six catalogue drafts prepared. Existing content was preserved.");
} finally {
  await prisma.$disconnect();
}
