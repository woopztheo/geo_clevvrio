import type { AIProvider, ProviderRunOptions, ProviderAnswer } from "./types";

// Anthropic adapter stub.
// Connect by setting ANTHROPIC_API_KEY and installing @anthropic-ai/sdk.
export class AnthropicProvider implements AIProvider {
  readonly key = "anthropic";
  readonly name = "Anthropic Claude";

  private readonly model: string;
  private readonly apiKey: string;

  constructor(model = "claude-sonnet-4-6") {
    this.model = model;
    this.apiKey = process.env.ANTHROPIC_API_KEY ?? "";
  }

  async run(options: ProviderRunOptions): Promise<ProviderAnswer> {
    if (!this.apiKey) {
      throw new Error("ANTHROPIC_API_KEY is not configured");
    }

    const startTime = Date.now();

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": this.apiKey,
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: options.model ?? this.model,
        max_tokens: 1024,
        system: options.systemPrompt ?? undefined,
        messages: [{ role: "user", content: options.prompt }],
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      throw new Error(`Anthropic API error ${response.status}: ${err}`);
    }

    const data = await response.json();
    const latencyMs = Date.now() - startTime;

    const usage = data.usage ?? { input_tokens: 0, output_tokens: 0 };
    const promptTokens = usage.input_tokens ?? 0;
    const completionTokens = usage.output_tokens ?? 0;

    // claude-sonnet-4-6 pricing: $3/1M input, $15/1M output
    const costUsd = (promptTokens / 1_000_000) * 3 + (completionTokens / 1_000_000) * 15;

    const rawText = data.content?.find((c: { type: string }) => c.type === "text")?.text ?? "";

    return {
      rawText,
      model: data.model ?? this.model,
      provider: this.key,
      tokenUsage: {
        prompt: promptTokens,
        completion: completionTokens,
        total: promptTokens + completionTokens,
      },
      costUsd,
      latencyMs,
    };
  }
}
