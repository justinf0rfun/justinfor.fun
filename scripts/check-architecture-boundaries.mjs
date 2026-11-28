import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFile, mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const checker = new URL("./check-architecture.mjs", import.meta.url);
const nodeModules = fileURLToPath(new URL("../node_modules", import.meta.url));
const page = (script = 'import "../scripts/radio.js";', hydrate = true) => `---
import { RadioCard as RadioIsland } from "../components/RadioCard.tsx";
import { getPublished } from "../lib/published-query.js";
const articles = await getPublished();
---
<p>{articles.length}</p>
<RadioIsland${hydrate ? " client:load" : ""} />
<script>${script}</script>`;

const base = {
  "src/pages/index.astro": page(),
  "src/components/RadioCard.tsx": 'export function RadioCard() { return <p>Radio</p>; }',
  "src/lib/published-query.js": 'import { getCollection } from "astro:content"; export const getPublished = () => getCollection("writing");',
  "src/lib/feed-contract.js": 'export const station = "public";',
  "src/scripts/radio.js": 'import { station } from "../lib/feed-contract.js"; document.title = station;',
  "src/engineering-feed.js": 'export const readFeed = () => [];',
  "src/worker.js": 'import { station } from "./lib/feed-contract.js"; import "./engineering-feed.js"; export default { station };',
};

async function runFixture(t, changes = {}) {
  const fixture = await mkdtemp(join(tmpdir(), "architecture-boundaries-"));
  t.after(() => rm(fixture, { recursive: true, force: true }));
  const script = join(fixture, "scripts/check-architecture.mjs");
  await mkdir(dirname(script));
  await copyFile(checker, script);
  await symlink(nodeModules, join(fixture, "node_modules"), process.platform === "win32" ? "junction" : "dir");
  await Promise.all(Object.entries({ ...base, ...changes }).map(async ([file, source]) => {
    const path = join(fixture, file);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, source);
  }));
  const result = spawnSync(process.execPath, [script], { cwd: fixture, encoding: "utf8", timeout: 30000 });
  assert.ifError(result.error);
  return { status: result.status, output: result.stdout + result.stderr };
}

test("Astro frontmatter can query content and the browser and Worker can share a neutral module", async t => {
  const { status, output } = await runFixture(t);
  assert.equal(status, 0, output);
});

const islandQuery = {
  "src/components/RadioCard.tsx": `import { getPublished } from "../lib/browser-query.js";
export function RadioCard() { return <p title={getPublished.name}>Radio</p>; }`,
  "src/lib/browser-query.js": 'export { getPublished } from "./published-query.js";',
};

test("an SSR-only React component can use an Astro build query", async t => {
  const { status, output } = await runFixture(t, { ...islandQuery, "src/pages/index.astro": page(undefined, false) });
  assert.equal(status, 0, output);
});

const crossings = [
  ["a site controller cannot reach an RSS loader through a neutral module", {
    "src/scripts/radio.js": 'import "../lib/feed-helper.js";',
    "src/lib/feed-helper.js": 'export { readFeed } from "../engineering-feed.js";',
  }, "Site dependency reaches a Worker-only module", ["src/scripts/radio.js", "src/lib/feed-helper.js", "src/engineering-feed.js"]],
  ["the Worker cannot reach a browser controller through a neutral module", {
    "src/worker.js": 'import "./lib/display-helper.js";',
    "src/lib/display-helper.js": 'import "../scripts/radio.js";',
  }, "Worker dependency reaches a site or Astro build module", ["src/worker.js", "src/lib/display-helper.js", "src/scripts/radio.js"]],
  ["an Astro browser script cannot import its own frontmatter's build query", {
    "src/pages/index.astro": page('import { getPublished } from "../lib/published-query.js"; void getPublished;'),
  }, "Browser dependency reaches an Astro build module", ["src/pages/index.astro", "src/lib/published-query.js"]],
  ["an Astro browser script cannot import Astro content directly", {
    "src/pages/index.astro": page('import { getCollection } from "astro:content"; void getCollection;'),
  }, "Browser dependency reaches an Astro build module", ["src/pages/index.astro", "astro:content"]],
  ["a React island cannot reach an Astro provider through a neutral module", islandQuery,
    "Browser dependency reaches an Astro build module", ["src/components/RadioCard.tsx", "src/lib/browser-query.js", "src/lib/published-query.js"]],
];

for (const [name, changes, diagnostic, chain] of crossings) {
  test(name, async t => {
    const { status, output } = await runFixture(t, changes);
    assert.equal(status, 1, output);
    const trace = output.split("\n").find(line => line.includes(diagnostic));
    assert.ok(trace, output);
    let offset = 0;
    for (const file of chain) {
      const index = trace.indexOf(file, offset);
      assert.ok(index >= 0, trace);
      offset = index + file.length;
    }
  });
}
