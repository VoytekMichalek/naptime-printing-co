import test from "node:test";
import assert from "node:assert/strict";
import {
  webhook,
  deploy,
  releaseIdentity,
  waitUntilLive,
} from "./deploy-dokploy.mjs";

const fake = "https://app.dokploy.com/api/deploy/fake-application-token";
const tag = "v0.0.2";
const commit = "c".repeat(40);
const expected = { tag, commit };
const ready = (id = commit, version = tag) =>
  Response.json(
    { status: "ready" },
    {
      headers: { "X-Release-Tag": version, "X-Build-Commit": id },
    },
  );
const pause = async () => {};

test("only a single Dokploy Cloud application URL can be targeted", () => {
  assert.equal(webhook(" " + fake + "\n"), fake);
  for (const bad of [
    undefined,
    "",
    fake + "?debug=true",
    fake + "\n" + fake,
    fake.replace("https:", "http:"),
    fake.replace("app.", "other."),
    fake.replace("app.", "user:password@app."),
  ])
    assert.throws(() => webhook(bad), /DOKPLOY_DEPLOY_WEBHOOK/);
});
test("promotion requires matching tag, version and full commit", () => {
  const data = { tag, commit, version: "0.0.2" };
  assert.deepEqual(releaseIdentity(data, tag, commit), expected);
  for (const patch of [
    { version: "0.0.1" },
    { tag: "v0.0.3" },
    { commit: "d".repeat(40) },
  ])
    assert.throws(() => releaseIdentity({ ...data, ...patch }, tag, commit));
});
test("only the production CRM image is deployed", async () => {
  await deploy(fake, expected, async (url, options) => {
    assert.equal(url, fake);
    assert.equal(options.redirect, "error");
    assert.equal(options.method, "POST");
    assert.equal(options.headers["X-GitHub-Event"], "registry_package");
    const body = JSON.parse(options.body);
    assert.equal(
      body.registry_package.package_version.package_url,
      "ghcr.io/voytekmichalek/naptime-printing-co-api:production",
    );
    assert.equal(
      body.registry_package.package_version.container_metadata.tag.name,
      "production",
    );
    assert.equal(body.head_commit.id, commit);
    return Response.json({ message: "Application deployed successfully" });
  });
});
test("rejections, redirects and transport errors never print secrets", async () => {
  for (const request of [
    async () => new Response(null, { status: 301 }),
    async () => Response.json({ message: fake }),
    async () => {
      throw new Error(fake);
    },
  ])
    await assert.rejects(
      deploy(fake, expected, request),
      (e) =>
        !String(e).includes("fake-application-token") &&
        String(e).includes("did not accept"),
    );
});
test("a stale release or a transient success cannot pass verification", async () => {
  const responses = [
    ready(),
    ready(),
    ready("b".repeat(40)),
    ready(commit, "v0.0.1"),
    new Response(null, { status: 503 }),
    ready(),
    ready(),
    ready(),
  ];
  await waitUntilLive(expected, {
    request: async () => responses.shift(),
    pause,
    attempts: 8,
  });
  assert.equal(responses.length, 0);
  await assert.rejects(
    waitUntilLive(expected, {
      request: async () => ready("bad"),
      pause,
      attempts: 3,
    }),
    /did not become ready/,
  );
});
test("only the original release can use the exact pre-header HTML", async () => {
  const request = async (url) =>
    url.endsWith("/readyz")
      ? Response.json({ status: "ready" })
      : new Response("image HTML");
  const options = { firstPage: "image HTML", request, pause, attempts: 3 };
  const original = {
    tag: "v0.0.1",
    commit: "a832f13fb6a5a0429121272a7f9929e88e3c84c1",
  };
  await waitUntilLive(original, options);
  await assert.rejects(
    waitUntilLive(original, { ...options, firstPage: "wrong HTML" }),
  );
  await assert.rejects(waitUntilLive(expected, options));
});
