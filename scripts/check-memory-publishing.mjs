import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { link, mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";

const publisher = fileURLToPath(new URL("./publish-memory.mjs", import.meta.url));
const denyStaging = `data:text/javascript,${encodeURIComponent(`
import fs from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
fs.mkdtemp = async () => { throw Object.assign(new Error("Manifest staging is unwritable"), { code: "EACCES" }); };
syncBuiltinESMExports();
`)}`;
const photo = (id, src = `/memory/${id}.jpg`) => ({
  id, month: "2026-08", src, objectKey: `memory/2026/08/${id}.jpg`, width: 800, height: 600,
});

async function fixture(t, photos, files) {
  const root = await mkdtemp(join(tmpdir(), "memory-publishing-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const manifest = join(root, "src/data/memories.json");
  const source = join(root, "exports");
  const shim = join(root, "node_modules/.bin");
  await Promise.all([dirname(manifest), source, shim].map(path => mkdir(path, { recursive: true })));
  const original = `${JSON.stringify(photos, null, 2)}\n`;
  await writeFile(manifest, original);
  for (const id of files) await writeFile(join(source, `${id}.jpg`), "fixture image");
  const wrangler = join(shim, "wrangler");
  await writeFile(wrangler, `#!/usr/bin/env node
const { appendFileSync, readFileSync, readdirSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const args = process.argv.slice(2);
appendFileSync("uploads.jsonl", JSON.stringify(args) + "\\n");
const staged = readdirSync("src/data").find(name => name.startsWith(".memories-"));
appendFileSync("staging.jsonl", JSON.stringify(staged ? JSON.parse(readFileSync(join("src/data", staged, "memories.json"), "utf8")) : null) + "\\n");
if (process.env.MEMORY_FIXTURE_EDIT) writeFileSync("src/data/memories.json", process.env.MEMORY_FIXTURE_EDIT);
if (args[3] === process.env.MEMORY_FIXTURE_FAILURE) process.exit(19);
`, { mode: 0o700 });

  async function entries(filename) {
    const contents = await readFile(join(root, filename), "utf8").catch(error => {
      if (error.code !== "ENOENT") throw error;
      return "";
    });
    return contents.split("\n").filter(Boolean).map(line => JSON.parse(line));
  }

  return {
    root,
    manifest,
    wrangler,
    original,
    run(args = [], { failedDestination = "", manifestEdit = "", stagingFails = false } = {}) {
      const preload = stagingFails ? ["--import", denyStaging] : [];
      const result = spawnSync(process.execPath, [...preload, publisher, "--", "--source-dir", source, ...args], {
        cwd: root,
        encoding: "utf8",
        env: {
          ...process.env, MEMORY_R2_BUCKET: "fixture-memory", MEMORY_FIXTURE_FAILURE: failedDestination,
          MEMORY_FIXTURE_EDIT: manifestEdit,
        },
      });
      assert.ifError(result.error);
      return result;
    },
    calls: () => entries("uploads.jsonl"),
    staged: () => entries("staging.jsonl"),
  };
}

describe("Memory publishing CLI", { skip: process.platform === "win32" && "The fixture uses a POSIX Wrangler shim" }, () => {
  for (const [name, invalid] of [
    ["month zero", { month: "2026-00" }],
    ["month beyond December", { month: "2026-13" }],
    ["missing width", { width: undefined }],
    ["text width", { width: "wide" }],
    ["numeric text height", { height: "600" }],
    ["fractional width", { width: 800.5 }],
    ["zero height", { height: 0 }],
    ["negative width", { width: -1 }],
  ]) {
    test(`invalid ${name} prevents the entire batch from publishing`, async t => {
      const lab = await fixture(t, [photo("first"), { ...photo("invalid"), ...invalid }], ["first", "invalid"]);
      for (const args of [["--dry-run"], []]) {
        const result = lab.run(args);
        assert.equal(result.status, 1, result.stderr);
        assert.match(result.stderr, /Invalid metadata for photo: invalid/);
        assert.doesNotMatch(result.stdout, /r2:\/\//);
        assert.deepEqual(await lab.calls(), []);
        assert.equal(await readFile(lab.manifest, "utf8"), lab.original);
      }
    });
  }

  for (const base of [
    "", "not-a-url", "/relative", "file:///tmp/photos", "ftp://media.example.test",
    "https://fixture:token@media.example.test/", "https://media.example.test/prefix?version=1",
    "https://media.example.test/#photos", "https://media.example.test/?", "https://media.example.test/#",
  ]) {
    test(`invalid public base ${JSON.stringify(base)} prevents uploads and manifest staging`, async t => {
      const lab = await fixture(t, [photo("local")], ["local"]);
      for (const args of [["--dry-run"], []]) {
        const result = lab.run(["--public-base-url", base, ...args]);
        assert.equal(result.status, 1, result.stderr);
        assert.match(result.stderr, /Invalid public base URL/);
        assert.doesNotMatch(result.stdout, /r2:\/\//);
        assert.deepEqual(await lab.calls(), []);
        assert.equal(await readFile(lab.manifest, "utf8"), lab.original);
        assert.deepEqual(await readdir(dirname(lab.manifest)), ["memories.json"]);
      }
    });
  }

  test("an HTTP local base preserves its port and path prefix", async t => {
    const lab = await fixture(t, [{ ...photo("local"), month: "2026-12", objectKey: "memory/2026/12/local.jpg" }], ["local"]);
    const options = ["--public-base-url", "http://127.0.0.1:8787/previews/"];
    const planned = lab.run([...options, "--dry-run"]);
    assert.equal(planned.status, 0, planned.stderr);
    assert.deepEqual(await lab.calls(), []);
    const result = lab.run(options);
    assert.equal(result.status, 0, result.stderr);
    assert.equal((await lab.calls()).length, 1);
    const published = JSON.parse(await readFile(lab.manifest, "utf8"));
    assert.equal(published[0].src, "http://127.0.0.1:8787/previews/memory/2026/12/local.jpg");
  });

  test("the upload and public URL use the same encoded path while preserving logical object keys", async t => {
    const cases = [
      ["quiet", "memory/2026/08/quiet.jpg", "memory/2026/08/quiet.jpg"],
      ["street view", "memory/2026/08/street view.jpg", "memory/2026/08/street%20view.jpg"],
      ["street #2", "memory/2026/08/street #2.jpg", "memory/2026/08/street%20%232.jpg"],
      ["100%20", "memory/2026/08/100%20.jpg", "memory/2026/08/100%2520.jpg"],
      ["咖啡馆", "memory/2026/08/layer/咖啡馆.jpg", "memory/2026/08/layer/%E5%92%96%E5%95%A1%E9%A6%86.jpg"],
    ];
    const photos = cases.map(([, objectKey], index) => ({ ...photo(`item-${index}`), objectKey }));
    const lab = await fixture(t, photos, cases.map(([filename]) => filename));
    const destinations = cases.map(([, , encoded]) => `fixture-memory/${encoded}`);
    const baseUrl = "https://media.example.test/previews";
    const options = ["--public-base-url", `${baseUrl}/`];
    const planned = lab.run([...options, "--dry-run"]);
    assert.equal(planned.status, 0, planned.stderr);
    for (const destination of destinations) assert.ok(planned.stdout.includes(`r2://${destination}`));
    assert.deepEqual(await lab.calls(), []);

    const result = lab.run(options);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual((await lab.calls()).map(call => call[3]), destinations);
    assert.deepEqual(JSON.parse(await readFile(lab.manifest, "utf8")), photos.map((record, index) => ({
      ...record, src: `${baseUrl}/${cases[index][2]}`,
    })));
  });

  test("dot path segments fail preflight before any upload", async t => {
    for (const segment of [".", ".."]) {
      await t.test(segment, async subtest => {
        const invalid = { ...photo("invalid"), objectKey: `memory/2026/08/${segment}/invalid.jpg` };
        const lab = await fixture(subtest, [photo("first"), invalid], ["first", "invalid"]);
        for (const args of [[], ["--dry-run"]]) {
          const result = lab.run(args);
          assert.equal(result.status, 1, result.stderr);
          assert.match(result.stderr, /R2 object key for photo invalid contains a dot path segment/);
          assert.doesNotMatch(result.stdout, /r2:\/\//);
          assert.deepEqual(await lab.calls(), []);
          assert.equal(await readFile(lab.manifest, "utf8"), lab.original);
        }
      });
    }
  });

  test("a missing later file prevents any upload or dry-run plan output", async t => {
    const lab = await fixture(t, [photo("first"), photo("missing")], ["first"]);
    for (const args of [[], ["--dry-run"]]) {
      const result = lab.run(args);
      assert.equal(result.status, 1);
      assert.match(result.stderr, /Missing source file for photo: missing/);
      assert.doesNotMatch(result.stdout, /r2:\/\//);
      assert.deepEqual(await lab.calls(), []);
      assert.equal(await readFile(lab.manifest, "utf8"), lab.original);
    }
  });

  test("a directory at a later source path prevents any upload", async t => {
    const lab = await fixture(t, [photo("first"), photo("directory")], ["first"]);
    await mkdir(join(lab.root, "exports/directory.jpg"));
    const result = lab.run();
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Source is not a regular file for photo: directory/);
    assert.deepEqual(await lab.calls(), []);
  });

  test("one local export path cannot be uploaded to two object keys", async t => {
    const archived = { ...photo("archive", "https://old.example.test/archive.jpg"), objectKey: "memory/2025/08/shared.jpg" };
    const lab = await fixture(t, [photo("shared"), archived], ["shared"]);
    for (const args of [[], ["--dry-run"]]) {
      const result = lab.run(args);
      assert.equal(result.status, 1);
      assert.match(result.stderr, /Duplicate source file.*shared\.jpg/);
      assert.doesNotMatch(result.stdout, /r2:\/\//);
      assert.deepEqual(await lab.calls(), []);
    }
  });

  test("an unwritable staging directory blocks uploads while dry-run remains read-only", async t => {
    const lab = await fixture(t, [photo("local")], ["local"]);
    const options = ["--public-base-url", "https://media.example.test"];
    const planned = lab.run([...options, "--dry-run"], { stagingFails: true });
    assert.equal(planned.status, 0, planned.stderr);
    assert.match(planned.stdout, /1 pending/);

    const result = lab.run(options, { stagingFails: true });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /EACCES/);
    assert.deepEqual(await lab.calls(), []);
    assert.equal(await readFile(lab.manifest, "utf8"), lab.original);
  });

  test("a failed later upload preserves the input manifest and propagates Wrangler's status", async t => {
    const lab = await fixture(t, [photo("first"), photo("fails"), photo("last")], ["first", "fails", "last"]);
    const destinations = ["fixture-memory/memory/2026/08/first.jpg", "fixture-memory/memory/2026/08/fails.jpg"];
    const result = lab.run(["--public-base-url", "https://media.example.test"], { failedDestination: destinations[1] });
    assert.equal(result.status, 19);
    assert.deepEqual((await lab.calls()).map(call => call[3]), destinations);
    const staged = await lab.staged();
    assert.equal(staged.length, destinations.length);
    assert.ok(staged.every(records => records?.[0].src === "https://media.example.test/memory/2026/08/first.jpg"));
    assert.equal(await readFile(lab.manifest, "utf8"), lab.original);
    assert.deepEqual(await readdir(dirname(lab.manifest)), ["memories.json"]);
  });

  test("a Wrangler launch failure clears the staged manifest", async t => {
    const lab = await fixture(t, [photo("local")], ["local"]);
    await rm(lab.wrangler);
    const result = lab.run(["--public-base-url", "https://media.example.test"]);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /ENOENT/);
    assert.equal(await readFile(lab.manifest, "utf8"), lab.original);
    assert.deepEqual(await readdir(dirname(lab.manifest)), ["memories.json"]);
  });

  test("an intervening manifest edit remains intact after uploads finish", async t => {
    const local = photo("local");
    const lab = await fixture(t, [local], ["local"]);
    const manifestEdit = `${JSON.stringify([{ ...local, alt: "Updated in another editor" }], null, 2)}\n`;
    const result = lab.run(["--public-base-url", "https://media.example.test"], { manifestEdit });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Memory manifest changed/);
    assert.equal((await lab.calls()).length, 1);
    assert.equal(await readFile(lab.manifest, "utf8"), manifestEdit);
    assert.deepEqual(await readdir(dirname(lab.manifest)), ["memories.json"]);
  });

  test("a successful upload replaces the manifest atomically and leaves skipped public URLs unchanged", async t => {
    const local = photo("local");
    const published = photo("archive", "https://old.example.test/legacy/archive.jpg");
    const lab = await fixture(t, [local, published], ["local"]);
    const snapshot = join(lab.root, "original-manifest.json");
    await link(lab.manifest, snapshot);
    const options = ["--bucket", "other-memory", "--public-base-url", "https://media.example.test/prefix/"];
    const planned = lab.run([...options, "--dry-run"]);
    assert.equal(planned.status, 0, planned.stderr);
    assert.match(planned.stdout, /r2:\/\/other-memory\/memory\/2026\/08\/local\.jpg/);
    assert.match(planned.stdout, /1 pending, 1 already published/);
    assert.deepEqual(await lab.calls(), []);
    assert.equal(await readFile(lab.manifest, "utf8"), lab.original);

    const result = lab.run(options);
    assert.equal(result.status, 0, result.stderr);
    const [upload, ...unexpected] = await lab.calls();
    assert.equal(unexpected.length, 0);
    assert.deepEqual(upload, [
      "r2", "object", "put", "other-memory/memory/2026/08/local.jpg", "--file", join(lab.root, "exports/local.jpg"),
      "--content-type", "image/jpeg", "--cache-control", "public,max-age=31536000,immutable", "--remote",
    ]);
    assert.deepEqual(JSON.parse(await readFile(lab.manifest, "utf8")), [
      { ...local, src: "https://media.example.test/prefix/memory/2026/08/local.jpg" }, published,
    ]);
    assert.equal(await readFile(snapshot, "utf8"), lab.original, "the original inode remains intact");
    assert.deepEqual(await readdir(dirname(lab.manifest)), ["memories.json"]);
  });

  test("skipped published records can share a basename without touching the manifest", async t => {
    const first = photo("archive", "https://old.example.test/legacy/archive.jpg");
    const second = { ...photo("older", "https://old.example.test/older/archive.jpg"), objectKey: "memory/2025/08/archive.jpg" };
    const lab = await fixture(t, [first, second], []);
    const before = await stat(lab.manifest);
    const result = lab.run(["--public-base-url", "https://media.example.test"]);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Published 0 photos.*skipped 2 existing photos/);
    assert.deepEqual(await lab.calls(), []);
    assert.equal(await readFile(lab.manifest, "utf8"), lab.original);
    assert.equal((await stat(lab.manifest)).ino, before.ino);
  });
});
