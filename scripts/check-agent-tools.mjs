import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import test from "node:test";
import { agentTools, createAgentTools } from "../src/data/agent-tools.ts";
import { devinBots } from "../src/data/devin-bots.ts";
import { useSections } from "../src/data/uses.ts";

test("homepage shared tools follow Uses metadata while retaining explicit product overrides", () => {
  const sections = structuredClone(useSections);
  const items = sections.flatMap(section => section.groups.flatMap(group => group.items));
  const names = ["Tern", "Herdr", "Otty", "Orca", "Grok Bot", "ChatGPT", "Claude Code"];
  for (const [index, name] of names.entries()) {
    const item = items.find(item => item.name === name);
    item.logo = `/uses/fixture-${index}.svg`;
    item.href = `https://example.test/tool-${index}`;
  }
  const projected = createAgentTools(sections);
  for (const name of names.slice(0, 5)) {
    const item = items.find(item => item.name === name);
    assert.deepEqual(projected.find(tool => tool.title === name), { title: name, src: item.logo, href: item.href });
  }
  assert.deepEqual(projected.find(tool => tool.title === "ChatGPT"), {
    title: "ChatGPT", src: "/uses/ai/codex.png", href: items.find(item => item.name === "ChatGPT").href,
  });
  assert.deepEqual(projected.find(tool => tool.title === "Claude"), {
    title: "Claude", src: items.find(item => item.name === "Claude Code").logo, href: "https://claude.ai/",
  });
  for (const tool of agentTools.filter(tool => !names.includes(tool.title) && tool.title !== "Claude")) {
    assert.deepEqual(projected.find(item => item.title === tool.title), tool, "Homepage-only records stay independent of Uses");
  }
});

test("adding an unrelated Uses item does not change the curated homepage selection", () => {
  const sections = structuredClone(useSections);
  sections[0].groups[0].items.push({ name: "Fixture", logo: "/uses/fixture.svg", href: "https://example.test/", slogan: "Fixture" });
  assert.deepEqual(createAgentTools(sections), agentTools);
});

test("removing a referenced Uses tool fails before rendering a broken homepage icon", () => {
  const sections = useSections.map(section => ({
    ...section,
    groups: section.groups.map(group => ({ ...group, items: group.items.filter(item => item.name !== "Tern") })),
  }));
  assert.throws(() => createAgentTools(sections), /Homepage agent tool is missing from Uses: Tern/);
});

// Run after building: checks the actual prerendered island and shipped assets.
const html = readFileSync(new URL("../dist/index.html", import.meta.url), "utf8");
const strip = html.match(/<astro-island\b[^>]*component-url="[^"]*AgentTools[^>]*>[\s\S]*?<\/astro-island>/)?.[0];
assert.ok(strip, "Homepage must render the AgentTools island");
const expected = [...agentTools, ...devinBots.slice(0, 6)].map(({ title, href, src }) => ({ title, href, src }));
const links = [...strip.matchAll(/<a\b[^>]*data-tw-item="[^>]*>[\s\S]*?<\/a>/g)].map(([tag]) => ({
  title: tag.match(/data-tw-title="([^"]+)"/)?.[1],
  href: tag.match(/href="([^"]+)"/)?.[1],
  src: tag.match(/<img\b[^>]*src="([^"]+)"/)?.[1],
}));
assert.equal(links.length, (strip.match(/data-tw-item="/g) ?? []).length, "Every icon must be a navigable link");
assert.equal(new Set(links.map(tool => tool.title)).size, links.length, "Strip titles must be unique");
assert.deepEqual(links, expected, "Prerender the catalog order, links and assets followed by six initial Devin bots");
const chatgpt = strip.match(/<a\b[^>]*data-tw-title="ChatGPT"[^>]*>[\s\S]*?<\/a>/)?.[0];
assert.ok(chatgpt?.includes('src="/uses/ai/codex.png"'), "ChatGPT must use the Codex icon");
assert.ok(!strip.includes("agent-tools-pause"), "Do not render the removed pause control");
for (const [, src] of strip.matchAll(/<img\b[^>]*src="([^"]+)"/g)) {
  assert.ok(src.startsWith("/uses/"), "Use local official assets, not remote demo images");
  assert.ok(existsSync(new URL(`../public${src}`, import.meta.url)), `Missing asset: ${src}`);
}
assert.ok(html.indexOf('data-signature') < html.indexOf(strip), "Icons must follow the signature");
assert.ok(html.indexOf(strip) < html.indexOf('data-contributions'), "Icons must precede Contributions");
const thoughts = readFileSync(new URL("../dist/thoughts/index.html", import.meta.url), "utf8");
assert.ok(!thoughts.includes('data-tw-item'), "Thoughts must not include the homepage animation");
const source = readFileSync(new URL("../src/components/AgentTools.tsx", import.meta.url), "utf8");
assert.match(source, /entrance="rain"/, "Keep the requested staggered falling entrance");
console.log("Agent tools: tool links, six initial Devin bots, local assets and correct homepage placement.");
