import { MockProvider } from "./mock";
import { OpenAIProvider } from "./openai";
import { AnthropicProvider } from "./anthropic";
import type { AIProvider } from "./types";

export type ProviderKey = "mock" | "openai" | "anthropic" | "gemini" | "perplexity";

const providerRegistry: Map<ProviderKey, AIProvider> = new Map<ProviderKey, AIProvider>([
  ["mock", new MockProvider()],
  ["openai", new OpenAIProvider()],
  ["anthropic", new AnthropicProvider()],
]);

export function getProvider(key: ProviderKey): AIProvider {
  const provider = providerRegistry.get(key);
  if (!provider) {
    throw new Error(`Unknown AI provider: ${key}. Available: ${Array.from(providerRegistry.keys()).join(", ")}`);
  }
  return provider;
}

export function getAvailableProviders(): ProviderKey[] {
  return Array.from(providerRegistry.keys());
}

export type { AIProvider, ProviderRunOptions, ProviderAnswer } from "./types";
