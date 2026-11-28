import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { engineeringSources } from "../src/lib/engineering-blogs.mjs";

const requireWrangler = createRequire(import.meta.resolve("wrangler/package.json"));
const { build } = requireWrangler("esbuild");
const { parse } = requireWrangler("jsonc-parser");
const { Miniflare, Response } = requireWrangler("miniflare");
const errors = [];
const config = parse(readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8"), errors);
assert.deepEqual(errors, [], "The Worker configuration must parse");

const entry = JSON.stringify(config.main);
const bundle = await build({
  stdin: {
    contents: `
      import worker from ${entry};
      export { EngineeringSourceReader } from ${entry};
      export default {
        ...worker,
        fetch(request, env, ctx) {
          if (!request.headers.has("x-smoke-reject-feed")) return worker.fetch(request, env, ctx);
          return worker.fetch(request, env, {
            waitUntil: ctx.waitUntil.bind(ctx),
            get exports() { throw new Error("Expected feed rejection in the Worker smoke check"); }
          });
        }
      };
    `,
    resolveDir: fileURLToPath(new URL("../", import.meta.url)),
  },
  bundle: true,
  write: false,
  platform: "node",
  format: "esm",
  external: ["cloudflare:*"],
  banner: { js: 'import { createRequire } from "node:module"; const require = createRequire("/worker.mjs");' },
});

const html = '<!doctype html><main>Portfolio</main><ol data-engineering-items><li>Radio unavailable</li></ol><footer>End</footer>';
const denied = [];
const worker = new Miniflare({
  modules: true,
  script: bundle.outputFiles[0].text,
  compatibilityDate: config.compatibility_date,
  compatibilityFlags: config.compatibility_flags,
  kvNamespaces: ["CONTRIBUTIONS"],
  serviceBindings: {
    ASSETS: () => new Response(html, {
      headers: { "Content-Type": "text/html", ETag: '"fixture"', "Last-Modified": "Sat, 28 Nov 2026 00:00:00 GMT" },
    }),
  },
  outboundService(request) {
    denied.push(request.url);
    return new Response(null, { status: 503 });
  },
  host: "127.0.0.1",
  port: 0,
});

const root = new URL("http://localhost/");
const request = (path, options) => worker.dispatchFetch(new URL(path, root), options);
async function homepage(options) {
  const response = await request("/", options);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "no-cache");
  assert.equal(response.headers.get("ETag"), null);
  assert.equal(response.headers.get("Last-Modified"), null);
  return response.text();
}
async function articles() {
  const response = await request("/api/engineering-blogs");
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "no-cache");
  return response.json();
}

try {
  const kv = await worker.getKVNamespace("CONTRIBUTIONS");
  const key = "engineering-blogs:v2";
  const source = engineeringSources.find(({ id }) => id === "cloudflare");
  const checkedAt = Date.now() - 1000;
  const article = {
    source: source.name, title: "Cached Worker article", link: "https://example.test/article",
    date: new Date(checkedAt - 3600000).toISOString(),
  };
  const retrySnapshot = Object.fromEntries(engineeringSources.map(({ id }) => [id, { fetchedAt: 0, checkedAt, articles: [] }]));

  await kv.put(key, JSON.stringify({
    ...retrySnapshot, [source.id]: { fetchedAt: checkedAt - 3600000, checkedAt, articles: [article] },
  }));
  assert.deepEqual(await articles(), { articles: [article] });
  const injected = await homepage();
  assert.match(injected, /data-engineering-article="cloudflare"[^>]*data-engineering-latest/);
  assert.match(injected, /Cached Worker article/);
  assert.match(injected, /<footer>End<\/footer>/);
  assert.doesNotMatch(injected, /Radio unavailable/);
  assert.deepEqual(denied, []);

  const malformed = JSON.stringify({ ...retrySnapshot, [source.id]: { fetchedAt: checkedAt, checkedAt } });
  await kv.put(key, malformed);
  assert.deepEqual(await articles(), { articles: [] });
  await kv.put(key, malformed);
  assert.equal(await homepage(), html);
  assert.deepEqual(denied, [source.url, source.url]);

  await kv.put(key, malformed);
  assert.equal(await homepage({ headers: { "x-smoke-reject-feed": "1" } }), html);
  assert.deepEqual(denied, [source.url, source.url]);
  console.log("Worker smoke passed: cached articles, failed source recovery, and complete homepage fallback.");
} finally {
  await worker.dispose();
}
