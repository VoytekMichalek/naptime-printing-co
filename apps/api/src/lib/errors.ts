import { APIError } from "better-auth/api";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import type { ErrorRequestHandler } from "express";
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export const errorHandler: ErrorRequestHandler = (
  error: unknown,
  _req,
  res,
  _next,
) => {
  if (error instanceof HttpError || error instanceof APIError) {
    res
      .status(error instanceof HttpError ? error.status : error.statusCode)
      .json({ error: error.message });
    return;
  }
  if (error instanceof ZodError) {
    res.status(400).json({
      error: error.issues
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join("; "),
    });
    return;
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      res
        .status(409)
        .json({ error: "This record already exists. Refresh and try again." });
      return;
    }
    if (error.code === "P2025") {
      res.status(404).json({ error: "Record not found." });
      return;
    }
    if (error.code === "P2003") {
      res
        .status(409)
        .json({ error: "This record is referenced by another record." });
      return;
    }
  }
  if (error instanceof Error && error.name === "MulterError") {
    res.status(400).json({
      error: "Upload one supported file, up to 250 MB (20 MB for photos).",
    });
    return;
  }
  if (error instanceof SyntaxError && "body" in error) {
    res.status(400).json({ error: "Invalid JSON request." });
    return;
  }
  if (
    error &&
    typeof error === "object" &&
    "type" in error &&
    error.type === "entity.too.large"
  ) {
    res.status(413).json({ error: "This request is too large." });
    return;
  }
  console.error(
    JSON.stringify({
      level: "error",
      event: "request_failed",
      requestId: res.locals.requestId,
      type: error instanceof Error ? error.name : "unknown",
    }),
  );
  res.status(500).json({ error: "Something went wrong. Please try again." });
};
