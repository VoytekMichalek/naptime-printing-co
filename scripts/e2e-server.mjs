import { readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import http from "node:http";
const fixture = JSON.parse(readFileSync(".local/test-env.json", "utf8"));
if (!fixture.DATABASE_URL.endsWith("/naptime_test"))
  throw new Error("Refusing a non-test database");
const crm = process.argv.includes("--crm");
if (crm) Object.assign(fixture, { PORT: "3019", STOREFRONT_ENABLED: "false" });
const api = spawn("node", ["apps/api/dist/server.js"], {
  stdio: "inherit",
  env: { ...process.env, ...fixture },
});
const siteEnv = {
  PATH: process.env.PATH,
  HOME: process.env.HOME,
  NODE_ENV: "production",
  PORT: "3020",
  HOSTNAME: "127.0.0.1",
  SITE_URL: fixture.SITE_URL,
  INTERNAL_API_URL: fixture.INTERNAL_API_URL,
  REVALIDATION_SECRET: fixture.REVALIDATION_SECRET,
};
const site = crm
  ? null
  : spawn("node", ["apps/site/.next/standalone/apps/site/server.js"], {
      stdio: "inherit",
      env: siteEnv,
    });
const proxy = crm
  ? null
  : http
      .createServer((req, res) => {
        const admin = /^\/(api|admin)(?:\/|$)/.test(req.url ?? "");
        const upstream = http.request(
          {
            host: "127.0.0.1",
            port: admin ? 4019 : 3020,
            path: req.url,
            method: req.method,
            headers: req.headers,
          },
          (answer) => {
            res.writeHead(answer.statusCode ?? 502, answer.headers);
            answer.pipe(res);
          },
        );
        upstream.on("error", () => {
          res.writeHead(503);
          res.end("Starting");
        });
        req.pipe(upstream);
      })
      .listen(3019, "127.0.0.1");
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  api.kill();
  site?.kill();
  proxy?.close();
  setTimeout(() => process.exit(code), 500).unref();
}
api.on("exit", (c) => stop(c ?? 1));
site?.on("exit", (c) => stop(c ?? 1));
process.on("SIGINT", () => stop());
process.on("SIGTERM", () => stop());
