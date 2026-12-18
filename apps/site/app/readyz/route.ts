export async function GET() {
  try {
    const response = await fetch(
      new URL(
        "/api/public/products",
        process.env.INTERNAL_API_URL ?? "http://127.0.0.1:4017",
      ),
      { cache: "no-store", signal: AbortSignal.timeout(3000) },
    );
    return Response.json(
      { status: response.ok ? "ready" : "not ready" },
      { status: response.ok ? 200 : 503 },
    );
  } catch {
    return Response.json({ status: "not ready" }, { status: 503 });
  }
}
