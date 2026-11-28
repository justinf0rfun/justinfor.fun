import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
// Astro's CLI exits successfully when the checker is missing, so require it first.
import "@astrojs/check";

const directory = new URL("./", import.meta.url);
const root = fileURLToPath(new URL("../", directory));
const scriptPath = file => fileURLToPath(new URL(file, directory));
const cacheCheck = "check-vite-cache.mjs";
const astroPackage = new URL(import.meta.resolve("astro/package.json"));
const astro = fileURLToPath(new URL(JSON.parse(readFileSync(astroPackage, "utf8")).bin.astro, astroPackage));
const checks = readdirSync(directory)
  .filter(file => /^check-.*\.mjs$/.test(file) && file !== cacheCheck)
  .sort()
  .map(scriptPath);

for (const args of [
  [scriptPath(cacheCheck), "--build"],
  [astro, "check", "--noSync", "--minimumSeverity", "error", "--minimumFailingSeverity", "error"],
  ["--test", ...checks],
]) {
  const result = spawnSync(process.execPath, args, { cwd: root, stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
