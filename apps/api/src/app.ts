import { reportRouter } from "./modules/reports/report.routes.js";
import { financeRouter } from "./modules/finances/finance.routes.js";
import { libraryRouter } from "./modules/catalogue/library.routes.js";
import express from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { config, storefront } from "./lib/config.js";
import { buildInfo } from "./lib/metadata.js";
import { prisma } from "./lib/db.js";
import { errorHandler, HttpError } from "./lib/errors.js";
import { authHandler } from "./modules/access/auth.js";
import { accessRouter } from "./modules/access/routes.js";
import { requireUser } from "./modules/access/middleware.js";
import {
  catalogueRouter,
  publicCatalogue,
} from "./modules/catalogue/catalogue.routes.js";
import {
  publicEnquiries,
  enquiryRouter,
} from "./modules/enquiries/enquiry.routes.js";
import { customerRouter } from "./modules/customers/customer.routes.js";
import { orderRouter } from "./modules/orders/order.routes.js";
import { filesRouter, publicMedia } from "./modules/files/file.routes.js";
import { systemRouter } from "./modules/system/system.routes.js";
import { checkStorage } from "./modules/files/storage.js";
export const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        // WebKit upgrades localhost assets to HTTPS on plain HTTP test and dev servers.
        upgradeInsecureRequests: config.NODE_ENV === "production" ? [] : null,
        imgSrc: ["'self'", "blob:", "data:"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        connectSrc: ["'self'", new URL(config.S3_ENDPOINT).origin],
        frameAncestors: ["'none'"],
      },
    },
  }),
);
app.use((req, res, next) => {
  res.locals.requestId = randomUUID();
  res.setHeader("X-Request-Id", res.locals.requestId);
  if (
    process.env.APP_DEBUG === "1" &&
    !["/healthz", "/readyz"].includes(req.path)
  )
    console.info(
      JSON.stringify({
        event: "request",
        method: req.method,
        requestId: res.locals.requestId,
      }),
    );
  next();
});
app.get("/healthz", (_req, res) => res.json({ status: "ok" }));
app.get("/readyz", async (_req, res) => {
  res.set("Cache-Control", "no-store");
  try {
    await prisma.$queryRaw`SELECT 1`;
    await checkStorage();
    if (buildInfo.tag && buildInfo.commit) {
      res.set("X-Release-Tag", buildInfo.tag);
      res.set("X-Build-Commit", buildInfo.commit);
    }
    res.json({ status: "ready" });
  } catch {
    res.status(503).json({ status: "not ready" });
  }
});
app.use(express.json({ limit: "256kb" }));
app.use("/api", (req, _res, next) => {
  if (
    !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
    req.headers.origin !== new URL(config.BETTER_AUTH_URL).origin
  )
    throw new HttpError(403, "Request origin is not allowed.");
  next();
});
const limit = (max: number) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: max,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many attempts. Please try again later." },
  });
app.use(
  "/api/auth",
  limit(100),
  (req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  },
  authHandler,
);
app.use(
  "/api/access",
  limit(100),
  (req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  },
  accessRouter,
);
app.get("/", (_req, res) => res.redirect("/admin/orders"));
if (storefront) {
  app.use("/api/public/products", publicCatalogue);
  app.use("/api/public/enquiries", limit(20), publicEnquiries);
  app.use("/api/public/media", publicMedia);
}
app.use("/api/admin", requireUser, (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
if (storefront) {
  app.use("/api/admin/products", catalogueRouter);
  app.use("/api/admin/enquiries", enquiryRouter);
}
app.use("/api/admin/finances", financeRouter);
app.use("/api/admin/reports", reportRouter);
app.use("/api/admin/library", libraryRouter);
app.use("/api/admin/customers", customerRouter);
app.use("/api/admin/orders", orderRouter);
app.use("/api/admin", filesRouter, systemRouter);
app.use("/api", (_req, res) =>
  res.status(404).json({ error: "API route not found." }),
);
const adminDist = fileURLToPath(new URL("../../web/dist/", import.meta.url));
app.use("/admin", (_req, res, next) => {
  res.set("X-Robots-Tag", "noindex, nofollow").set("Cache-Control", "no-store");
  next();
});
if (existsSync(adminDist)) {
  app.use("/admin", express.static(adminDist));
  app.get(/^\/admin(?:\/.*)?$/, (_req, res) =>
    res.sendFile(adminDist + "index.html"),
  );
}
app.use((_req, res) => res.status(404).json({ error: "Not found." }));
app.use(errorHandler);
