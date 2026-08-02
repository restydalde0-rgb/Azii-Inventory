import assert from "node:assert/strict";
import { access, readFile, stat } from "node:fs/promises";
import test from "node:test";

async function fetchApp(path = "/") {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}-${path}`);
  const { default: worker } = await import(workerUrl.href);
  return worker.fetch(
    new Request(`http://localhost${path}`, { headers: { accept: "text/html" } }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

test("server-renders the Pink Paws seller dashboard", async () => {
  const response = await fetchApp();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>Pink Paws Market \| Adopt Me Seller Hub<\/title>/i);
  assert.match(html, /Pink Paws Market/);
  assert.match(html, /your market is blooming/i);
  assert.match(html, /Sales \/ Trades/);
  assert.match(html, /Add your next listing/);
  assert.doesNotMatch(html, /Your site is taking shape|react-loading-skeleton|codex-preview/);
});

test("keeps a lightweight health endpoint", async () => {
  const response = await fetchApp("/api/health");
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: "ok", service: "pink-paws-market" });
});

test("includes Adopt Me categories, progressive pet fields, and responsive UI", async () => {
  const [component, types, css, layout, og] = await Promise.all([
    readFile(new URL("../app/components/PinkPawsApp.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/lib/types.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/globals.css", import.meta.url), "utf8"),
    readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
    stat(new URL("../public/og.png", import.meta.url)),
  ]);

  for (const category of ["Pets", "Eggs", "Vehicles", "Strollers", "Toys", "Pet Wear", "Gifts / Boxes", "Food / Potions", "Miscellaneous"]) {
    assert.match(types, new RegExp(category.replace("/", "\\/")));
  }
  for (const field of ["Full Grown", "No Potion", "Mega Neon", "Limited / event item", "Proof"]) {
    assert.match(component, new RegExp(field));
  }
  assert.doesNotMatch(component, /IMEI|battery health|Face ID|True Tone|serial number/i);
  assert.match(css, /mobile-bottom-nav/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /:focus-visible/);
  assert.match(layout, /openGraph/);
  assert.ok(og.size > 100_000);
  await assert.rejects(access(new URL("../app/_sites-preview/SkeletonPreview.tsx", import.meta.url)));
});

test("declares durable workspace and proof storage", async () => {
  const [hosting, schema, workspaceRoute, migration] = await Promise.all([
    readFile(new URL("../.openai/hosting.json", import.meta.url), "utf8"),
    readFile(new URL("../db/schema.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/workspace/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../drizzle/0000_spooky_rocket_raccoon.sql", import.meta.url), "utf8"),
  ]);
  assert.match(hosting, /"d1": "DB"/);
  assert.match(hosting, /"r2": "PROOFS"/);
  assert.match(schema, /workspaceState/);
  assert.match(workspaceRoute, /saveWorkspace/);
  assert.match(migration, /CREATE TABLE `workspace_state`/);
});
