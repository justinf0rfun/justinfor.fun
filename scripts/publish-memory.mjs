import { spawnSync } from "node:child_process";
import { constants } from "node:fs";
import { access, mkdtemp, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";

const args = process.argv.slice(2);
if (args[0] === "--") args.shift();

const { values } = parseArgs({
  args,
  options: {
    bucket: { type: "string", default: process.env.MEMORY_R2_BUCKET ?? "justin-memory" },
    "source-dir": { type: "string", default: "public/memory" },
    "public-base-url": { type: "string" },
    "dry-run": { type: "boolean", default: false },
  },
});

let baseUrl = values["public-base-url"];
if (baseUrl !== undefined) {
  const url = URL.canParse(baseUrl) ? new URL(baseUrl) : null;
  if (!url || !["http:", "https:"].includes(url.protocol) || url.username || url.password || /[?#]/.test(url.href)) {
    throw new Error("Invalid public base URL: use an absolute HTTP(S) URL without credentials, a query, or a fragment.");
  }
  baseUrl = url.href.replace(/\/$/, "");
}

const manifestPath = resolve("src/data/memories.json");
const sourceDir = resolve(values["source-dir"]);
const originalManifest = await readFile(manifestPath, "utf8");
const photos = JSON.parse(originalManifest);
const ids = new Set();
const objectKeys = new Set();

for (const photo of photos) {
  if (!photo.id || ids.has(photo.id)) throw new Error(`Invalid or duplicate photo id: ${photo.id}`);
  if (!photo.objectKey || objectKeys.has(photo.objectKey)) {
    throw new Error(`Invalid or duplicate R2 object key: ${photo.objectKey}`);
  }
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(photo.month) ||
      !Number.isInteger(photo.width) || photo.width <= 0 ||
      !Number.isInteger(photo.height) || photo.height <= 0) {
    throw new Error(`Invalid metadata for photo: ${photo.id}`);
  }
  ids.add(photo.id);
  objectKeys.add(photo.objectKey);
}

const plan = new Map();
const sources = new Set();
for (const photo of photos) {
  const source = resolve(sourceDir, basename(photo.objectKey));
  const file = await stat(source).catch(error => {
    if (error.code !== "ENOENT") throw error;
    return null;
  });
  if (!file) {
    if (!URL.canParse(photo.src)) throw new Error(`Missing source file for photo: ${photo.id}`);
    continue;
  }
  if (!file.isFile()) throw new Error(`Source is not a regular file for photo: ${photo.id}`);
  if (sources.has(source)) throw new Error(`Duplicate source file for photo ${photo.id}: ${source}`);
  const segments = photo.objectKey.split("/");
  if (segments.some(segment => segment === "." || segment === "..")) {
    throw new Error(`R2 object key for photo ${photo.id} contains a dot path segment.`);
  }
  const encodedKey = segments.map(encodeURIComponent).join("/");
  await access(source, constants.R_OK);
  sources.add(source);
  plan.set(photo.id, {
    source,
    destination: `${values.bucket}/${encodedKey}`,
    publicUrl: baseUrl && `${baseUrl}/${encodedKey}`,
  });
}

const wrangler = resolve(
  "node_modules/.bin",
  process.platform === "win32" ? "wrangler.cmd" : "wrangler",
);
const temporary = baseUrl && !values["dry-run"] && plan.size
  ? await mkdtemp(join(dirname(manifestPath), ".memories-"))
  : null;
const replacement = temporary && join(temporary, "memories.json");
let failureStatus = 0;
try {
  if (replacement) {
    const published = photos.map(photo => {
      const upload = plan.get(photo.id);
      return upload ? { ...photo, src: upload.publicUrl } : photo;
    });
    const mode = (await stat(manifestPath)).mode;
    await writeFile(replacement, `${JSON.stringify(published, null, 2)}\n`, { mode });
  }

  for (const { source, destination } of plan.values()) {
    if (values["dry-run"]) {
      console.log(`${source} -> r2://${destination}`);
      continue;
    }

    const result = spawnSync(
      wrangler,
      [
        "r2",
        "object",
        "put",
        destination,
        "--file",
        source,
        "--content-type",
        "image/jpeg",
        "--cache-control",
        "public,max-age=31536000,immutable",
        "--remote",
      ],
      { stdio: "inherit" },
    );

    if (result.error) throw result.error;
    if (result.status !== 0) {
      failureStatus = result.status ?? 1;
      break;
    }
  }

  if (replacement && !failureStatus) {
    if (await readFile(manifestPath, "utf8") !== originalManifest) {
      throw new Error("Memory manifest changed during upload. Review the current manifest before publishing again.");
    }
    await rename(replacement, manifestPath);
  }
} finally {
  if (temporary) await rm(temporary, { recursive: true, force: true });
}

if (failureStatus) process.exit(failureStatus);

const skipped = photos.length - plan.size;
console.log(
  values["dry-run"]
    ? `Validated ${photos.length} photos: ${plan.size} pending, ${skipped} already published.`
    : `Published ${plan.size} photos to bucket ${values.bucket}; skipped ${skipped} existing photos.`,
);
