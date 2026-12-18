import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { harness, secret, waitFor, assert, docker } from "./smoke-support.mjs";
const h = harness("site-smoke");
try {
  const fixture = join(h.folder, "fixture.cjs");
  writeFileSync(
    fixture,
    `let failed=false;require('node:http').createServer((req,res)=>{if(req.url==='/fixture-fail'){failed=true;res.end('ok');return;}if(failed){res.statusCode=503;res.end('Unavailable fixture');return;}res.setHeader('Content-Type','application/json');const p={id:'fixture',name:'Smoke fixture print',slug:'smoke-print',category:'Test',description:'A representative published product used only for image verification.',personalisation:'A name',turnaround:'Contact us',priceMode:'quote',priceCents:null,availability:'Made to order',updatedAt:'2026-11-15T00:00:00.000Z',images:[]};if(req.url==='/api/public/products')res.end(JSON.stringify([p]));else if(req.url==='/api/public/products/smoke-print')res.end(JSON.stringify(p));else{res.statusCode=404;res.end('{}');}}).listen(4017,'0.0.0.0');`,
  );
  const upstream = h.run(
    "node:24.22.2-bookworm-slim",
    {},
    ["-v", fixture + ":/fixture.cjs:ro"],
    "upstream",
    ["node", "/fixture.cjs"],
  );
  const env = {
    SITE_URL: "https://image-fixture.example.test",
    INTERNAL_API_URL: `http://${upstream}:4017`,
    REVALIDATION_SECRET: secret(),
  };
  const image = process.env.SITE_IMAGE ?? "naptime-site:verification";
  const app = h.run(image, env, ["-p", "127.0.0.1::3017"], "app");
  const url = h.url(app, 3017);
  await waitFor(
    async () => (await fetch(url + "/readyz")).ok,
    "site readiness",
  );
  console.log("Checking public routes");
  for (const path of [
    "/",
    "/robots.txt",
    "/sitemap.xml",
    "/products/smoke-print",
  ]) {
    const response = await fetch(url + path);
    assert(response.ok, "Site route failed: " + path);
    const body = await response.text();
    assert(
      !body.includes(env.REVALIDATION_SECRET),
      "Site leaked revalidation secret",
    );
    if (path === "/products/smoke-print") {
      assert(
        body.includes("Smoke fixture print") &&
          body.includes(
            "https://image-fixture.example.test/products/smoke-print",
          ),
        "SSR or runtime canonical failed",
      );
    }
  }
  console.log("Checking revalidation");
  assert(
    (await fetch(url + "/products/missing")).status === 404,
    "Missing product must return 404",
  );
  assert(
    (
      await fetch(url + "/internal/revalidate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ revision: 1 }),
      })
    ).status === 403,
    "Unauthorised revalidation accepted",
  );
  assert(
    (
      await fetch(url + "/internal/revalidate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + env.REVALIDATION_SECRET,
        },
        body: JSON.stringify({ revision: 1 }),
      })
    ).ok,
    "Authorised revalidation failed",
  );
  console.log("Checking logging and upstream failures");
  const before = docker(["logs", app]);
  await fetch(url + "/healthz");
  await fetch(url + "/products/missing");
  assert(
    docker(["logs", app]) === before,
    "Routine site responses should be quiet",
  );
  docker([
    "exec",
    upstream,
    "node",
    "-e",
    "fetch('http://localhost:4017/fixture-fail').then(r=>{if(!r.ok)process.exit(1)})",
  ]);
  assert(
    (
      await fetch(url + "/products/smoke-print", {
        headers: { "User-Agent": "Googlebot" },
      })
    ).status >= 500,
    "Upstream failure misreported as missing product",
  );
  const bad = h.run(
    image,
    { ...env, REVALIDATION_SECRET: "replace-with-placeholder" },
    [],
    "bad-config",
  );
  await waitFor(
    () => docker(["inspect", "-f", "{{.State.Status}}", bad]) === "exited",
    "site invalid-config rejection",
  );
  assert(
    docker(["inspect", "-f", "{{.State.ExitCode}}", bad]) !== "0",
    "Placeholder accepted",
  );
  assert(
    (await fetch(url + "/readyz")).status === 503,
    "Site readiness ignored upstream failure",
  );
  console.log(
    "Site image: SSR, runtime canonical, sitemap/robots, 404s, revalidation, configuration isolation and genuine upstream failure passed.",
  );
} finally {
  h.cleanup();
}
