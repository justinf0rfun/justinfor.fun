import { useSections, type UseSection } from "./uses.ts";

export function createAgentTools(sections: readonly UseSection[]) {
  const existingTools = sections.flatMap(section => section.groups.flatMap(group => group.items));
  const fromUses = (name: string) => {
    const item = existingTools.find(item => item.name === name);
    if (!item) throw new Error(`Homepage agent tool is missing from Uses: ${name}`);
    return { title: item.name, src: item.logo, href: item.href };
  };

  return [
    fromUses("Tern"),
    { title: "Rex", src: "/uses/ai/rex.png", href: "https://www.superlogical.com/rex/docs/installation" },
    fromUses("Herdr"),
    { title: "omp", src: "/uses/ai/omp.svg", href: "https://omp.sh/" },
    { title: "Kero", src: "/uses/ai/kero.png", href: "https://kero.sh/" },
    fromUses("Otty"),
    fromUses("Orca"),
    fromUses("Grok Bot"),
    // The homepage intentionally uses Codex artwork for ChatGPT.
    { ...fromUses("ChatGPT"), src: "/uses/ai/codex.png" },
    // Reuse the artwork, but show and link the Claude chat product.
    { ...fromUses("Claude Code"), title: "Claude", href: "https://claude.ai/" },
    ...[
      { title: "Dots · Felipe", src: "/uses/ai/dots-felipe.webp" },
      { title: "Dots · Todd", src: "/uses/ai/dots-todd.webp" },
      { title: "Dots · Alfred", src: "/uses/ai/dots-alfred.webp" },
      { title: "Dots · Iggy", src: "/uses/ai/dots-iggy.webp" },
    ].map(item => ({ ...item, href: "https://chatgpt.com/features/dots/" })),
  ];
}

export const agentTools = createAgentTools(useSections);
