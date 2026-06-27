import type { AIProvider, ProviderRunOptions, ProviderAnswer } from "./types";

// OpenAI-compatible adapter stub.
// Connect by setting OPENAI_API_KEY in .env.local and installing openai package.
export class OpenAIProvider implements AIProvider {
  readonly key = "openai";
  readonly name = "OpenAI";

  private readonly model: string;
  private readonly apiKey: string;

  constructor(model = "gpt-4o") {
    this.model = model;
    this.apiKey = process.env.OPENAI_API_KEY ?? "";
  }

  async run(options: ProviderRunOptions): Promise<ProviderAnswer> {
    if (!this.apiKey) {
      throw new Error("OPENAI_API_KEY is not configured");
    }

    const startTime = Date.now();

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: options.model ?? this.model,
        messages: [
          ...(options.systemPrompt
            ? [{ role: "system", content: options.systemPrompt }]
            : []),
          { role: "user", content: options.prompt },
        ],
        temperature: 1,
        max_tokens: 1000,
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      throw new Error(`OpenAI API error ${response.status}: ${err}`);
    }

    const data = await response.json();
    const latencyMs = Date.now() - startTime;

    const usage = data.usage ?? { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 };
    const promptTokens = usage.prompt_tokens ?? 0;
    const completionTokens = usage.completion_tokens ?? 0;

    // gpt-4o pricing: $5/1M input, $15/1M output (approximate)
    const costUsd = (promptTokens / 1_000_000) * 5 + (completionTokens / 1_000_000) * 15;

    return {
      rawText: data.choices[0]?.message?.content ?? "",
      model: data.model ?? this.model,
      provider: this.key,
      tokenUsage: {
        prompt: promptTokens,
        completion: completionTokens,
        total: usage.total_tokens ?? 0,
      },
      costUsd,
      latencyMs,
    };
  }
}
