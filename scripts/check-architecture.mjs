import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const requireFromAstro = createRequire(import.meta.resolve("astro/config"));
const { parse: parseAstro } = requireFromAstro("@astrojs/compiler-rs");
const { parseAst } = await import(pathToFileURL(requireFromAstro.resolve("vite")).href);
const project = fileURLToPath(new URL("../", import.meta.url));
const extensions = [".astro", ".ts", ".tsx", ".js", ".mjs", ".css", ".json"];
const files = readdirSync(join(project, "src"), { recursive: true, withFileTypes: true })
  .filter(entry => entry.isFile())
  .map(entry => join(entry.parentPath, entry.name))
  .sort();
const known = new Set(files);
const graph = new Map();
const browserGraph = new Map();
const astroBuildModules = new Set();
const workerModules = new Set();
const astroBuildImports = new Set(["astro:content", "astro:loaders"]);
const name = file => relative(project, file).split(sep).join("/");

function collectImports(node, imports, browser) {
  if (!node || typeof node !== "object") return;
  switch (node.type) {
    case "ImportDeclaration":
    case "ExportNamedDeclaration":
    case "ExportAllDeclaration":
    case "ImportExpression":
    case "TSImportType":
      if (typeof node.source?.value === "string") imports.add(node.source.value);
      break;
    case "AstroScript":
      if (browser) collectImports(node.program, browser.imports);
      break;
    case "JSXOpeningElement":
      if (node.name?.name === "script") {
        const src = node.attributes.find(attribute => attribute.name?.name === "src")?.value?.value;
        if (typeof src === "string") {
          imports.add(src);
          browser?.imports.add(src);
        }
      } else if (browser && node.attributes.some(attribute => attribute.name?.name?.startsWith("client:"))) {
        let binding = node.name;
        while (binding.type === "JSXMemberExpression") binding = binding.object;
        browser.islands.add(binding.name);
      }
      break;
  }
  for (const child of Object.values(node)) {
    if (Array.isArray(child)) child.forEach(child => collectImports(child, imports, browser));
    else collectImports(child, imports, browser);
  }
}

for (const file of files) {
  const ext = extname(file);
  const imports = new Set();
  const browser = ext === ".astro" ? { imports: new Set(), islands: new Set() } : undefined;
  if (extensions.includes(ext) && ext !== ".json") {
    const source = readFileSync(file, "utf8");
    if (ext === ".css") {
      for (const [, specifier] of source.matchAll(/@import\s+(?:url\(\s*)?["']([^"']+)["']/g)) imports.add(specifier);
    } else {
      const lang = file.endsWith(".d.ts") ? "dts" : ext.slice(1).replace("mjs", "js");
      const ast = browser
        ? parseAstro(source).ast
        : parseAst(source, { lang }, file);
      collectImports(ast, imports, browser);
      if (browser) {
        for (const declaration of ast.frontmatter?.program.body ?? []) {
          if (declaration.type === "ImportDeclaration" && declaration.specifiers.some(({ local }) => browser.islands.has(local.name))) {
            browser.imports.add(declaration.source.value);
          }
        }
      }
    }
  }
  const targets = [];
  const browserTargets = [];
  for (const specifier of imports) {
    const path = specifier.split(/[?#]/, 1)[0];
    if (astroBuildImports.has(path)) {
      astroBuildModules.add(file);
      assert.ok(!browser?.imports.has(specifier), `Browser dependency reaches an Astro build module: ${name(file)} → ${path}`);
    }
    if (path === "cloudflare:workers") workerModules.add(file);
    let target;
    if (path.startsWith("/src/")) target = resolve(project, "." + path);
    else if (/^\.\.?\//.test(path)) target = resolve(dirname(file), path);
    else continue;
    const candidates = [target, ...extensions.map(ext => target + ext), ...extensions.map(ext => join(target, "index" + ext))];
    const resolved = candidates.find(candidate => known.has(candidate));
    assert.ok(resolved, `${name(file)} has an unrecognized local dependency ${specifier}`);
    targets.push(resolved);
    if (browser?.imports.has(specifier)) browserTargets.push(resolved);
  }
  graph.set(file, targets);
  if (browserTargets.length) browserGraph.set(file, browserTargets);
}

const visited = new Set();
const visiting = new Set();
function checkCycles(file) {
  if (visited.has(file)) return;
  assert.ok(!visiting.has(file), `Dependency cycle: ${[...visiting, file].map(name).join(" → ")}`);
  visiting.add(file);
  graph.get(file).forEach(checkCycles);
  visiting.delete(file);
  visited.add(file);
}

const isSite = file => /^src\/(?:components|layouts|pages|scripts|styles)\//.test(name(file));
const isWorker = file => workerModules.has(file) || /^src\/(?:worker|engineering-feed|github-contributions)\.js$/.test(name(file));
const isAstroBuild = file => astroBuildModules.has(file);
const isSiteOrBuild = file => isSite(file) || isAstroBuild(file);

function checkBoundary(entry, forbidden, message, browserTargets) {
  const seen = new Set();
  function follow(file, chain) {
    if (seen.has(file)) return;
    seen.add(file);
    const path = [...chain, name(file)];
    assert.ok(!forbidden(file), `${message}: ${path.join(" → ")}`);
    graph.get(file).forEach(target => follow(target, path));
  }
  if (browserTargets) browserTargets.forEach(target => follow(target, [name(entry)]));
  else follow(entry, []);
}

for (const file of graph.keys()) {
  checkCycles(file);
  if (name(file).startsWith("src/data/")) {
    checkBoundary(file, target => isSiteOrBuild(target) || isWorker(target), "Catalog dependency reaches a presentation or runtime entry point");
  }
  if (isSite(file) || isAstroBuild(file)) checkBoundary(file, isWorker, "Site dependency reaches a Worker-only module");
  if (isWorker(file)) checkBoundary(file, isSiteOrBuild, "Worker dependency reaches a site or Astro build module");
  if (browserGraph.has(file) || name(file).startsWith("src/scripts/")) {
    checkBoundary(file, isAstroBuild, "Browser dependency reaches an Astro build module", browserGraph.get(file));
  }
}

if (process.argv.includes("--graph")) {
  console.log(JSON.stringify(Object.fromEntries([...graph].map(([file, targets]) => [name(file), targets.map(name).sort()])), null, 2));
} else {
  console.log(`Architecture check passed for ${graph.size} source files.`);
}
