import { app } from "./app.js";
import { prisma } from "./lib/db.js";
import { config } from "./lib/config.js";
import { initialiseStorage } from "./modules/files/storage.js";
import { syncPublication } from "./modules/catalogue/publication.js";
await prisma.$connect();
const setup = await prisma.setup.findUnique({ where: { id: 1 } });
if (!setup?.completedAt && !config.FIRST_USER_TOKEN)
  throw new Error(
    "FIRST_USER_TOKEN is required until first-admin setup is complete",
  );
await initialiseStorage();
const port = Number(process.env.PORT ?? 4017);
const server = app.listen(
  port,
  config.NODE_ENV === "production" ? "0.0.0.0" : "127.0.0.1",
  () => console.info(JSON.stringify({ event: "server_started", port })),
);
const timer = setInterval(
  () =>
    void syncPublication().catch(() =>
      console.error(
        JSON.stringify({ event: "publication_worker_failed", level: "error" }),
      ),
    ),
  15000,
);
timer.unref();
for (const signal of ["SIGTERM", "SIGINT"])
  process.on(signal, () => {
    clearInterval(timer);
    server.close(() => {
      void prisma.$disconnect().then(() => process.exit(0));
    });
  });
