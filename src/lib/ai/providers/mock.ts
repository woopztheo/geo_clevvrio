import { sleep } from "@/lib/utils";
import type { AIProvider, ProviderRunOptions, ProviderAnswer } from "./types";

const BRAND_NAMES = [
  "Intercom",
  "Zendesk",
  "Freshdesk",
  "Gorgias",
  "Re:amaze",
  "HelpScout",
  "Drift",
  "Tidio",
];

const POSITIVE_DESCRIPTORS = [
  "easy to use",
  "well-documented",
  "excellent customer support",
  "strong integrations",
  "competitive pricing",
  "great for small teams",
  "enterprise-ready",
];

const NEGATIVE_DESCRIPTORS = [
  "limited reporting",
  "steep learning curve",
  "expensive at scale",
  "lacking mobile app",
];

function generateAnswer(brandName: string, prompt: string): string {
  const competitors = BRAND_NAMES.filter((b) => b.toLowerCase() !== brandName.toLowerCase())
    .sort(() => Math.random() - 0.5)
    .slice(0, 3);

  const brandMentioned = Math.random() > 0.25;
  const brandRank = brandMentioned ? Math.floor(Math.random() * 4) + 1 : null;
  const allBrands = [brandName, ...competitors].sort(() => Math.random() - 0.5);

  const positive = POSITIVE_DESCRIPTORS.sort(() => Math.random() - 0.5).slice(0, 2).join(" and ");
  const negative = NEGATIVE_DESCRIPTORS[Math.floor(Math.random() * NEGATIVE_DESCRIPTORS.length)];

  let answer = `When evaluating tools for "${prompt}", here are the top options to consider:\n\n`;

  allBrands.forEach((brand, i) => {
    const isBrand = brand.toLowerCase() === brandName.toLowerCase();
    const desc = isBrand
      ? `Known for ${positive}. Some users note ${negative}.`
      : `A solid choice with good features. Well-regarded in the market.`;

    answer += `${i + 1}. **${brand}** — ${desc}\n`;
  });

  answer += `\nOverall, the best choice depends on your specific needs, team size, and budget.`;

  if (!brandMentioned) {
    answer = answer.replace(`1. **${brandName}**`, "").trim();
  }

  return answer;
}

export class MockProvider implements AIProvider {
  readonly key = "mock";
  readonly name = "Mock Provider";

  async run(options: ProviderRunOptions): Promise<ProviderAnswer> {
    // Simulate realistic latency
    await sleep(300 + Math.random() * 700);

    // Extract brand name hint from system prompt or generate generic
    const brandNameMatch = options.systemPrompt?.match(/brand: ([^\n]+)/i);
    const brandName = brandNameMatch?.[1] ?? "YourBrand";

    const rawText = generateAnswer(brandName, options.prompt);
    const wordCount = rawText.split(" ").length;

    return {
      rawText,
      model: "mock-v1",
      provider: "mock",
      tokenUsage: {
        prompt: Math.floor(options.prompt.length / 4),
        completion: Math.floor(wordCount * 1.3),
        total: Math.floor(options.prompt.length / 4) + Math.floor(wordCount * 1.3),
      },
      costUsd: 0,
      latencyMs: 300 + Math.floor(Math.random() * 700),
    };
  }
}
