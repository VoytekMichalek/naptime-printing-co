import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
export const requireApi = createRequire(
  new URL("../apps/api/package.json", import.meta.url),
);
export const docker = (args) => {
  if (args[0] === "logs") {
    const result = spawnSync("docker", args, { encoding: "utf8" });
    if (result.status !== 0) throw new Error("Unable to read container logs");
    return (result.stdout + result.stderr).trim();
  }
  return execFileSync("docker", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
};
export const secret = () => randomBytes(32).toString("hex");
export async function waitFor(fn, description) {
  const start = Date.now();
  while (Date.now() - start < 60000) {
    try {
      const result = await fn();
      if (result) return result;
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error("Timed out: " + description);
}
export function assert(value, message) {
  if (!value) throw new Error(message);
}
export function harness(label) {
  const prefix = "naptime-" + label + "-" + process.pid,
    folder = mkdtempSync(join(tmpdir(), prefix)),
    containers = [];
  docker(["network", "create", prefix]);
  return {
    prefix,
    folder,
    run(image, env = {}, extra = [], suffix = "app", command = []) {
      const name = prefix + "-" + suffix;
      const file = join(folder, suffix + ".env");
      writeFileSync(
        file,
        Object.entries(env)
          .map(([k, v]) => k + "=" + v)
          .join("\n"),
        { mode: 0o600 },
      );
      docker([
        "run",
        "-d",
        "--name",
        name,
        "--network",
        prefix,
        "--env-file",
        file,
        ...extra,
        image,
        ...command,
      ]);
      containers.push(name);
      return name;
    },
    url(name, port) {
      const binding = docker(["port", name, String(port)]);
      return "http://" + binding.split("\n")[0];
    },
    stop(name) {
      docker(["stop", name]);
    },
    cleanup() {
      for (const name of containers.reverse())
        try {
          docker(["rm", "-f", name]);
        } catch {}
      try {
        docker(["network", "rm", prefix]);
      } catch {}
      rmSync(folder, { recursive: true, force: true });
    },
  };
}
export async function infrastructure(h) {
  const password = secret(),
    s3key = secret();
  const db = h.run(
    "postgres:17.7",
    {
      POSTGRES_USER: "naptime",
      POSTGRES_PASSWORD: password,
      POSTGRES_DB: "naptime_image",
    },
    [],
    "db",
  );
  await waitFor(() => {
    docker(["exec", db, "pg_isready", "-U", "naptime"]);
    return true;
  }, "PostgreSQL");
  const storage = h.run(
    "naptime-minio:local",
    { MINIO_ROOT_USER: "smoke", MINIO_ROOT_PASSWORD: s3key },
    ["-p", "127.0.0.1::9000", "--entrypoint", "/usr/local/bin/minio"],
    "storage",
    ["server", "/data"],
  );
  const storageUrl = h.url(storage, 9000);
  await waitFor(
    async () => (await fetch(storageUrl + "/minio/health/live")).ok,
    "MinIO",
  );
  const { S3Client, CreateBucketCommand } = requireApi("@aws-sdk/client-s3");
  const client = new S3Client({
    endpoint: storageUrl,
    region: "us-east-1",
    forcePathStyle: true,
    credentials: { accessKeyId: "smoke", secretAccessKey: s3key },
  });
  await client.send(new CreateBucketCommand({ Bucket: "smoke-bucket" }));
  return { db, password, s3key, storage };
}
