import assert from "node:assert/strict";
import test from "node:test";
import { loadEngineeringArticles, readEngineeringSource } from "../src/engineering-feed.js";
import { engineeringSources, renderEngineeringArticles } from "../src/lib/engineering-blogs.mjs";

const now = Date.parse("2026-11-26T00:00:00Z");
const hour = 60 * 60 * 1000;
const response = (xml) => async () => new Response(xml);
const source = engineeringSources[3];

test("RSS normalization filters unsafe links and dates, then sorts valid results", async () => {
  const xml = `<?xml version="1.0"?><rss version="2.0"><channel><title>Example</title>
    <item><title>Older</title><link>/older</link><pubDate>Tue, 17 Nov 2026 20:01:00 GMT</pubDate></item>
    <item><title>Newest &amp; valid</title><link>/newest#intro</link><pubDate>Wed, 25 Nov 2026 08:00:00 GMT</pubDate><description>Short summary</description></item>
    <item><title>Protocol</title><link>javascript:alert(1)</link><pubDate>Wed, 25 Nov 2026 13:00:00 GMT</pubDate></item>
    <item><title>Undated</title><link>/undated</link></item>
    <item><title>Middle</title><link>/middle</link><pubDate>Wed, 18 Nov 2026 05:00:00 GMT</pubDate></item>
    </channel></rss>`;
  const entries = await readEngineeringSource(source, response(xml), now);
  assert.deepEqual(entries.map(({ title }) => title), ["Newest & valid", "Middle", "Older"]);
  assert.deepEqual(entries[0], {
    source: source.name, title: "Newest & valid", link: "https://blog.cloudflare.com/newest",
    date: "2026-11-25T08:00:00.000Z", summary: "Short summary",
  });
});

test("a feed keeps the newest version of a normalized link even when the older entry comes first", async () => {
  const xml = `<?xml version="1.0"?><rss version="2.0"><channel><title>Example</title>
    <item><title>Older version</title><link>/post#old</link><pubDate>Tue, 17 Nov 2026 20:01:00 GMT</pubDate></item>
    <item><title>Separate post</title><link>/another</link><pubDate>Wed, 18 Nov 2026 20:01:00 GMT</pubDate></item>
    <item><title>Newer version</title><link>/post#new</link><pubDate>Wed, 25 Nov 2026 08:00:00 GMT</pubDate></item>
    </channel></rss>`;
  const entries = await readEngineeringSource(source, response(xml), now);
  assert.deepEqual(entries.map(({ title, link }) => [title, link]), [
    ["Newer version", "https://blog.cloudflare.com/post"],
    ["Separate post", "https://blog.cloudflare.com/another"],
  ]);
});

test("a large Atom feed keeps recent entries and their published dates", async () => {
  const entries = Array.from({ length: 10 }, (_, i) => `<entry><title>Post ${i}</title><id>post${i}</id><link href="https://example.org/${i}" />
    <published>2026-11-${25 - i}T09:00:00Z</published><updated>2026-11-25T12:00:00Z</updated>
    <content type="html"><![CDATA[<!-- </entry> -->${"For example ".repeat(200)}]]></content></entry>`);
  const feed = `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"><title>Atom</title>${entries.join("")}</feed>`;
  const data = await readEngineeringSource(source, response(feed), now);
  assert.deepEqual(data.map(({ title, date }) => [title, date]), [
    ["Post 0", "2026-11-25T09:00:00.000Z"], ["Post 1", "2026-11-24T09:00:00.000Z"],
    ["Post 2", "2026-11-23T09:00:00.000Z"], ["Post 3", "2026-11-22T09:00:00.000Z"],
    ["Post 4", "2026-11-21T09:00:00.000Z"],
  ]);
});

test("long feeds can finish before the archive body is downloaded", { timeout: 1000 }, async () => {
  let cancelled = false;
  const items = Array.from({ length: 8 }, (_, i) => `<item><title>Post ${i}</title><link>https://example.org/${i}</link>
    <pubDate>${new Date(now - (i + 1) * 3600000).toUTCString()}</pubDate>
    <description><![CDATA[${"Article text ".repeat(300)}]]></description></item>`);
  const stream = new ReadableStream({
    start(controller) { controller.enqueue(new TextEncoder().encode(`<rss version="2.0"><channel>${items.join("")}`)); },
    cancel() { cancelled = true; },
  });
  const data = await readEngineeringSource(source, async () => new Response(stream), now);
  assert.ok(cancelled);
  assert.deepEqual(data.map(({ title }) => title), ["Post 0", "Post 1", "Post 2", "Post 3", "Post 4"]);
});

test("the RSS window must finish within the byte limit regardless of chunking", { timeout: 1000 }, async () => {
  const limit = 2 * 1024 * 1024;
  const encoder = new TextEncoder();
  const header = '<rss version="2.0"><channel><title>Example</title>';
  const items = Array.from({ length: 8 }, (_, i) => `<item><title>Post ${i}</title><link>https://example.org/${i}</link>
    <pubDate>${new Date(now - (i + 1) * hour).toUTCString()}</pubDate></item>`).join("");
  const comment = length => `<!--${"x".repeat(length)}-->`;
  const prefix = header + items + comment(16_384);
  const payload = encoder.encode(prefix + comment(limit) + "</channel></rss>");
  const read = async chunks => {
    const stream = new ReadableStream({
      start(controller) { chunks.forEach(chunk => controller.enqueue(chunk)); },
    });
    const articles = await readEngineeringSource(source, async () => new Response(stream), now);
    return articles.map(({ title }) => title);
  };
  const expected = ["Post 0", "Post 1", "Post 2", "Post 3", "Post 4"];
  const split = encoder.encode(prefix).length;
  assert.deepEqual(await read([payload.subarray(0, split), payload.subarray(split)]), expected);
  assert.deepEqual(await read([payload]), expected);

  const padding = limit - encoder.encode(header + comment(0) + items).length;
  const within = encoder.encode(header + comment(padding) + items);
  const nearLimit = within.length - 12;
  assert.deepEqual(await read([within.subarray(0, nearLimit), within.subarray(nearLimit)]), expected);
  const beyond = encoder.encode(header + comment(padding + 1) + items);
  await assert.rejects(read([beyond]), /RSS is too large/);
});

test("duplicate links use the newest article and expired or removed sources are omitted", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now });
  const article = { source: source.name, title: "New", link: "https://blog.cloudflare.com/newest", date: "2026-11-25T08:00:00.000Z" };
  const failed = { fetchedAt: 0, checkedAt: now, articles: [] };
  const snapshot = {
    ...Object.fromEntries(engineeringSources.map(({ id }) => [id, failed])),
    cloudflare: { fetchedAt: now, checkedAt: now, articles: [article] },
    github: { fetchedAt: now, checkedAt: now, articles: [{ ...article, source: "GitHub Blog", title: "Duplicate", date: "2026-11-23T08:00:00.000Z" }] },
    meta: { fetchedAt: now - 6 * hour, checkedAt: now, articles: [{ ...article, source: "Meta Engineering", link: "https://engineering.fb.com/expired" }] },
    linkedin: { fetchedAt: now, checkedAt: now, articles: [{ ...article, source: "LinkedIn Engineering", link: "https://www.linkedin.com/blog/engineering/example" }] },
  };
  assert.deepEqual(await loadEngineeringArticles({ get: async () => snapshot }, {}), [article]);
});

test("a failing source can keep its last successful results without refetching fresh sources", async (t) => {
  const now = Date.now();
  const article = { source: source.name, title: "Previously fetched", link: "https://blog.cloudflare.com/article", date: new Date(now - 1000).toISOString() };
  const snapshot = Object.fromEntries(engineeringSources.map(({ id }) => [id, { fetchedAt: 0, checkedAt: now, articles: [] }]));
  const lastGood = now - 4 * hour;
  snapshot.cloudflare = { fetchedAt: lastGood, checkedAt: lastGood, articles: [article] };
  snapshot.linkedin = { fetchedAt: now, checkedAt: now, articles: [{ ...article, source: "LinkedIn Engineering" }] };
  const fetch = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 503 }));
  t.mock.method(console, "warn", () => {});
  let stored, pending;
  const cache = { get: async () => snapshot, put: async (_key, value) => { stored = JSON.parse(value); } };
  const items = await loadEngineeringArticles(cache, { waitUntil(promise) { pending = promise; } });
  assert.deepEqual(items, [article]);
  await pending;
  assert.equal(fetch.mock.callCount(), 1);
  assert.deepEqual(stored.cloudflare.articles, [article]);
  assert.equal(stored.cloudflare.fetchedAt, lastGood);
  assert.equal(stored.linkedin, undefined);
});

test("cached data is validated per source while valid articles remain available", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now });
  const article = { source: source.name, title: "Cached", link: "https://blog.cloudflare.com/cached", date: new Date(now - 1000).toISOString() };
  const failed = { fetchedAt: 0, checkedAt: now, articles: [] };
  const fresh = { fetchedAt: now, checkedAt: now };
  let snapshot = {
    ...Object.fromEntries(engineeringSources.map(({ id }) => [id, failed])),
    uber: { ...fresh, articles: "not an array" },
    shopify: { ...fresh, articles: [{ ...article, source: "Shopify Engineering", link: "javascript:alert(1)" }] },
    netflix: { ...fresh, checkedAt: "invalid", articles: [] },
    cloudflare: { ...fresh, articles: [article, null, { ...article, source: "Wrong station" }, { ...article, date: undefined }] },
  };
  const cache = {
    async get() { return snapshot; },
    async put(key, value, options) {
      assert.equal(key, "engineering-blogs:v2");
      assert.deepEqual(options, { expirationTtl: 6 * hour / 1000 });
      snapshot = JSON.parse(value);
    },
  };
  const readers = [];
  let pending;
  const context = {
    exports: { EngineeringSourceReader: {
      async read(id) {
        readers.push(id);
        if (id === "netflix") throw new Error("Unavailable");
        const feed = engineeringSources.find((feed) => feed.id === id);
        return [{ ...article, source: feed.name, title: "Refreshed", link: new URL("/new", feed.url).href }];
      },
    } },
    waitUntil(promise) { pending = promise; },
  };
  t.mock.method(console, "warn", () => {});
  assert.deepEqual(await loadEngineeringArticles(cache, context), [article]);
  await pending;
  assert.deepEqual(readers, ["uber", "shopify", "netflix"]);
  assert.deepEqual(snapshot.cloudflare.articles, [article]);
  assert.deepEqual(snapshot.netflix, failed);
  assert.equal((await loadEngineeringArticles(cache, context)).length, 3);
  assert.equal(readers.length, 3);

  t.mock.timers.tick(hour / 4);
  await loadEngineeringArticles(cache, context);
  await pending;
  assert.deepEqual(readers.slice(3), ["netflix", "openai", "stripe", "github", "meta", "airbnb"]);
});

test("cold reads wait for refresh; a KV write failure still returns the articles", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now });
  t.mock.method(console, "warn", () => {});
  const article = { source: source.name, title: "First post", link: "https://blog.cloudflare.com/first", date: new Date(now - 1000).toISOString() };
  const cache = {
    async get() { throw new Error("KV read unavailable"); },
    async put() { throw new Error("KV write unavailable"); },
  };
  const reader = {
    async read(id) {
      if (id === source.id) return [article];
      throw new Error("Upstream unavailable");
    },
  };
  assert.deepEqual(await loadEngineeringArticles(cache, { exports: { EngineeringSourceReader: reader } }), [article]);
});

test("rendered article titles and links are safely escaped", () => {
  const article = { source: source.name, title: '<img src="x" onerror="alert(1)">', link: 'https://example.org/?x="&y=2', date: "2026-11-24T00:00:00.000Z" };
  const output = renderEngineeringArticles([article]);
  assert.doesNotMatch(output, /<img /);
  assert.match(output, /&lt;img/);
  assert.match(output, /href="https:\/\/example.org\/\?x=&quot;&amp;y=2"/);
  assert.equal(renderEngineeringArticles([{ ...article, link: "javascript:alert(1)" }]), "");
});

test("the radio guide lists the latest from each channel first, then older articles in feed order", () => {
  const article = { source: source.name, title: "Latest from Cloudflare", link: "https://blog.cloudflare.com/newest", date: "2026-11-25T08:00:00.000Z" };
  const output = renderEngineeringArticles([
    { ...article, source: "GitHub Blog", title: "Latest from GitHub", link: "https://github.blog/latest", date: "2026-11-26T08:00:00.000Z" },
    article,
    { ...article, source: "GitHub Blog", title: "Older from GitHub", link: "https://github.blog/older", date: "2026-11-24T08:00:00.000Z" },
    { ...article, title: "Older from Cloudflare", link: "https://blog.cloudflare.com/older", date: "2026-11-23T08:00:00.000Z" },
  ]);
  assert.deepEqual([...output.matchAll(/data-engineering-article="([a-z]+)" ([a-z-]+)>/g)].map((match) => match.slice(1)), [
    ["cloudflare", "data-engineering-latest"], ["github", "data-engineering-latest"], ["github", "hidden"], ["cloudflare", "hidden"],
  ]);
  assert.match(output, /data-engineering-tune="cloudflare" aria-label="Tune to channel 04, Cloudflare Blog"[^>]*>04<\/button>/);
  assert.match(output, /data-engineering-tune="github" aria-label="Tune to channel 07, GitHub Blog"[^>]*>07<\/button>/);
});
