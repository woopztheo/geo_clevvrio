export interface ProviderRunOptions {
  prompt: string;
  model?: string;
  languageCode?: string;
  locationContext?: string;
  persona?: string;
  systemPrompt?: string;
}

export interface ProviderAnswer {
  rawText: string;
  model: string;
  provider: string;
  tokenUsage: {
    prompt: number;
    completion: number;
    total: number;
  };
  costUsd: number;
  latencyMs: number;
}

export interface AIProvider {
  readonly key: string;
  readonly name: string;
  run(options: ProviderRunOptions): Promise<ProviderAnswer>;
}
