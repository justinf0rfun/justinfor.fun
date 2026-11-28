import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const astroPackage = new URL(import.meta.resolve("astro/package.json"));
const astro = fileURLToPath(new URL(JSON.parse(readFileSync(astroPackage, "utf8")).bin.astro, astroPackage));

test("Astro checking rejects frontmatter, browser scripts, template props and TypeScript errors", async t => {
  const fixture = await mkdtemp(join(tmpdir(), "astro-types-"));
  t.after(() => rm(fixture, { recursive: true, force: true }));
  await symlink(join(root, "node_modules"), join(fixture, "node_modules"), process.platform === "win32" ? "junction" : "dir");
  await writeFile(join(fixture, "tsconfig.json"), JSON.stringify({
    extends: join(root, "tsconfig.json"), include: ["*.astro", "*.ts"], exclude: [],
  }));
  await writeFile(join(fixture, "NumberSlot.astro"), "---\ninterface Props { count: number }\n---\n<p>{Astro.props.count}</p>\n");
  const cases = {
    "Frontmatter.astro": value => `---\nconst count: number = ${value};\n---\n<p>{count}</p>\n`,
    "Browser.astro": value => `<p>Browser fixture</p>\n<script>const count: number = ${value}; console.log(count);</script>\n`,
    "Props.astro": value => `---\nimport NumberSlot from "./NumberSlot.astro";\n---\n<NumberSlot count={${value}} />\n`,
    "ordinary.ts": value => `export const count: number = ${value};\n`,
  };
  for (const invalid of [true, false]) {
    await Promise.all(Object.entries(cases).map(([file, source]) => writeFile(join(fixture, file), source(invalid ? '"wrong"' : "1"))));
    const result = spawnSync(process.execPath, [
      astro, "check", "--noSync", "--root", fixture, "--minimumSeverity", "error", "--minimumFailingSeverity", "error",
    ], { cwd: fixture, encoding: "utf8", timeout: 60000, env: { ...process.env, CI: "true", ASTRO_TELEMETRY_DISABLED: "1" } });
    assert.ifError(result.error);
    assert.equal(result.status, invalid ? 1 : 0, result.stdout + result.stderr);
    if (invalid) {
      for (const file of Object.keys(cases)) assert.ok(result.stdout.includes(file), file);
      assert.equal((result.stdout.match(/ts\(2322\)/g) ?? []).length, 4, result.stdout);
    }
  }
});
