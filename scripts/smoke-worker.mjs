import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { setTimeout as delay } from "node:timers/promises";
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

      function unavailableCalendarCache(env, ctx, mode) {
        return { ...env, CONTRIBUTIONS: {
          async get(...args) {
            if (mode === "offline") throw new Error("Expected calendar cache read rejection");
            const snapshot = await env.CONTRIBUTIONS.get(...args);
            if (mode === "overlap") {
              ctx.waitUntil(new Promise(resolve => setTimeout(resolve, 0))
                .then(() => env.SMOKE_CALENDAR_READ.fetch("http://fixture.test/calendar-read")));
            }
            return snapshot;
          },
          async put() { throw new Error("Expected calendar cache write rejection"); },
        } };
      }

      export default {
        ...worker,
        fetch(request, env, ctx) {
          const calendar = request.headers.get("x-smoke-calendar-cache");
          if (calendar) return worker.fetch(request, unavailableCalendarCache(env, ctx, calendar), ctx);
          if (!request.headers.has("x-smoke-reject-feed")) return worker.fetch(request, env, ctx);
          return worker.fetch(request, env, {
            waitUntil: ctx.waitUntil.bind(ctx),
            get exports() { throw new Error("Expected feed rejection in the Worker smoke check"); }
          });
        },
        scheduled(controller, env, ctx) {
          const cacheFails = controller.scheduledTime === 1;
          return worker.scheduled(controller, cacheFails ? unavailableCalendarCache(env, ctx, "write") : env, ctx);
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
const calendarUser = "smoke-fixture";
const calendarFixture = {
  totalContributions: 3,
  weeks: [{ contributionDays: [{ color: "#40c463", contributionCount: 3, date: "2026-11-27", weekday: 5 }] }],
};
const githubResponse = (value = calendarFixture) => Response.json({
  data: { user: { contributionsCollection: { contributionCalendar: value } } },
});
const overlappingReads = Promise.withResolvers();
let coldReads = 0;
let githubCalls = 0;
let replyToGitHub = githubResponse;
const worker = new Miniflare({
  modules: true,
  script: bundle.outputFiles[0].text,
  compatibilityDate: config.compatibility_date,
  compatibilityFlags: config.compatibility_flags,
  kvNamespaces: ["CONTRIBUTIONS"],
  bindings: { GITHUB_TOKEN: "smoke-fixture-token", GITHUB_USERNAME: calendarUser },
  cf: false,
  serviceBindings: {
    ASSETS: () => new Response(html, {
      headers: { "Content-Type": "text/html", ETag: '"fixture"', "Last-Modified": "Sat, 28 Nov 2026 00:00:00 GMT" },
    }),
    SMOKE_CALENDAR_READ() {
      if (++coldReads === 2) overlappingReads.resolve();
      return new Response(null, { status: 204 });
    },
  },
  outboundService(request) {
    if (request.url === "https://api.github.com/graphql") {
      githubCalls += 1;
      return replyToGitHub();
    }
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

const calendar = mode => request("/api/contributions", {
  headers: mode ? { "x-smoke-calendar-cache": mode } : undefined,
  signal: AbortSignal.timeout(7000),
});
async function calendarData(response) {
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "public, max-age=3600, stale-while-revalidate=86400");
  const data = await response.json();
  assert.ok(Number.isFinite(Date.parse(data.updatedAt)));
  assert.deepEqual(data, { username: calendarUser, ...calendarFixture, updatedAt: data.updatedAt });
  return data;
}
async function assertUnavailableCalendar(response) {
  assert.equal(response.status, 503);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  assert.deepEqual(await response.json(), { error: "Contribution activity is temporarily unavailable" });
}
const waitFor = promise => Promise.race([promise, delay(6000, undefined, { ref: false }).then(() => {
  throw new Error("Timed out waiting for the calendar fixture");
})]);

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

  const upstreamStarted = Promise.withResolvers();
  const upstreamGate = Promise.withResolvers();
  replyToGitHub = async () => {
    upstreamStarted.resolve();
    await upstreamGate.promise;
    return githubResponse();
  };
  try {
    const first = calendar("overlap");
    await waitFor(upstreamStarted.promise);
    const second = calendar("overlap");
    await waitFor(overlappingReads.promise);
    upstreamGate.resolve();
    const responses = await Promise.all([first, second]);
    assert.deepEqual([...responses.map(({ status }) => status), githubCalls], [200, 200, 1],
      "Concurrent cold reads should share one refresh and survive a failed cache write");
    const snapshots = await Promise.all(responses.map(calendarData));
    assert.deepEqual(snapshots[0], snapshots[1]);
  } finally {
    upstreamGate.resolve();
    replyToGitHub = githubResponse;
  }

  const calendarKey = "github-contributions:v1";
  assert.equal(await kv.get(calendarKey), null);
  await calendarData(await calendar("offline"));
  assert.equal(githubCalls, 2);
  const stored = await calendarData(await calendar());
  assert.equal(githubCalls, 3, "The first available cache write should persist a new refresh");
  assert.deepEqual(await kv.get(calendarKey, "json"), stored);
  assert.deepEqual(await calendarData(await calendar()), stored);
  assert.equal(githubCalls, 3);

  const runtime = await worker.getWorker();
  const cron = config.triggers.crons[0];
  const failedCron = await runtime.scheduled({ cron, scheduledTime: new Date(1) });
  assert.notEqual(failedCron.outcome, "ok", "A failed calendar cache write reports a failed Cron invocation");
  const successfulCron = await runtime.scheduled({ cron });
  assert.equal(successfulCron.outcome, "ok");
  assert.equal(githubCalls, 5, "Scheduled refreshes contact the provider even with a warm cache");

  await kv.delete(calendarKey);
  const stalled = Promise.withResolvers();
  replyToGitHub = () => stalled.promise;
  try {
    await assertUnavailableCalendar(await calendar());
    assert.equal(await kv.get(calendarKey), null);
  } finally {
    stalled.resolve(githubResponse());
    replyToGitHub = githubResponse;
  }
  const recovered = await calendarData(await calendar());
  assert.equal(githubCalls, 7, "A timed-out shared refresh releases later callers for retry");

  await kv.put(calendarKey, JSON.stringify({ ...recovered, updatedAt: "invalid" }));
  const repaired = await calendarData(await calendar());
  assert.equal(githubCalls, 8, "An invalid stored calendar should recover as a cold read");
  assert.deepEqual(await kv.get(calendarKey, "json"), repaired);

  await kv.delete(calendarKey);
  const [sampleDay] = calendarFixture.weeks[0].contributionDays;
  replyToGitHub = () => githubResponse({
    ...calendarFixture, weeks: [{ contributionDays: [{ ...sampleDay, weekday: 8 }] }],
  });
  await assertUnavailableCalendar(await calendar());
  assert.equal(await kv.get(calendarKey), null);
  assert.deepEqual(denied, [source.url, source.url]);
  console.log("Worker smoke passed: RSS fallback, calendar validation, cache recovery, timeout, and Cron outcomes.");
} finally {
  await worker.dispose();
}
