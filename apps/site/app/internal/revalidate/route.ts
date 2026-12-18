import { timingSafeEqual, createHash } from "node:crypto";
import { revalidateTag, revalidatePath } from "next/cache";
import { z } from "zod";
export async function POST(request: Request) {
  const secret = process.env.REVALIDATION_SECRET;
  if (!secret)
    return Response.json(
      { error: "Revalidation is not configured" },
      { status: 503 },
    );
  const received = request.headers.get("authorization") ?? "";
  const hash = (value: string) => createHash("sha256").update(value).digest();
  if (!timingSafeEqual(hash(received), hash("Bearer " + secret)))
    return Response.json({ error: "Forbidden" }, { status: 403 });
  const parsed = z
    .object({ revision: z.number().int().positive() })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return Response.json({ error: "Invalid request" }, { status: 400 });
  revalidateTag("catalogue", { expire: 0 });
  revalidatePath("/");
  revalidatePath("/sitemap.xml");
  return Response.json({ ok: true, revision: parsed.data.revision });
}
