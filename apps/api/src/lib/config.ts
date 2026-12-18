import { config as dotenv } from "dotenv";
import { fileURLToPath } from "node:url";
import { z } from "zod";
dotenv({
  path: fileURLToPath(new URL("../../../../.env", import.meta.url)),
  quiet: true,
});
const schema = z.object({
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  DATABASE_URL: z.url(),
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.url(),
  FIRST_USER_TOKEN: z.string().min(32).optional(),
  S3_ENDPOINT: z.url(),
  S3_REGION: z.string().default("auto"),
  S3_BUCKET: z.string().min(1),
  S3_ACCESS_KEY_ID: z.string().min(1),
  S3_SECRET_ACCESS_KEY: z.string().min(1),
  STOREFRONT_ENABLED: z.enum(["true", "false"]).default("false"),
  REVALIDATION_SECRET: z.string().min(32).optional(),
  SITE_INTERNAL_URL: z.url().optional(),
});
const parsed = schema.safeParse(process.env);
if (!parsed.success)
  throw new Error(
    "Invalid configuration: " +
      parsed.error.issues.map((i) => i.path.join(".")).join(", "),
  );
export const config = parsed.data;
export const storefront = config.STOREFRONT_ENABLED === "true";
if (storefront && (!config.REVALIDATION_SECRET || !config.SITE_INTERNAL_URL))
  throw new Error(
    "The optional storefront requires SITE_INTERNAL_URL and REVALIDATION_SECRET.",
  );
if (config.NODE_ENV === "production") {
  for (const key of [
    "BETTER_AUTH_SECRET",
    "S3_SECRET_ACCESS_KEY",
    "REVALIDATION_SECRET",
    "FIRST_USER_TOKEN",
  ] as const) {
    if (
      /replace.with|placeholder|change.?me|local.only|example/i.test(
        config[key] ?? "",
      )
    )
      throw new Error("Production placeholder rejected: " + key);
  }
  if (!config.BETTER_AUTH_URL.startsWith("https://"))
    throw new Error("Production requires an HTTPS canonical origin");
  const independent = [
    config.BETTER_AUTH_SECRET,
    config.REVALIDATION_SECRET,
    ...(config.FIRST_USER_TOKEN ? [config.FIRST_USER_TOKEN] : []),
  ];
  if (new Set(independent).size !== independent.length)
    throw new Error(
      "Authentication, setup and revalidation secrets must be independent",
    );
}
