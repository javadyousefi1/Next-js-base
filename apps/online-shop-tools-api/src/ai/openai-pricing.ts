import { ImageUsage } from "./openai-images.client";

/** USD per 1 million tokens. */
export interface ImageModelPrice {
  textInput: number;
  imageInput: number;
  cachedInput: number;
  imageOutput: number;
  textOutput: number;
}

/**
 * Standard (non-batch) prices. ⚠️ From secondary sources, December 2026 (see
 * docs/openai-image-api.fa.md §8); the text prices are unverified. Check the
 * pricing page before setting credit prices. Every ai_calls row keeps the tokens
 * and the price it was costed with, so a wrong price here can be corrected later.
 */
const GPT_IMAGE_2: ImageModelPrice = {
  textInput: 5,
  imageInput: 8,
  cachedInput: 2,
  imageOutput: 30,
  textOutput: 10,
};

export const IMAGE_MODEL_PRICES: Record<string, ImageModelPrice> = {
  "gpt-image-2": GPT_IMAGE_2,
  "gpt-image-2.6-flare": GPT_IMAGE_2,
  "gpt-image-2.6-sunburst": GPT_IMAGE_2,
};

/** The price a model is costed with: exact name first, then without a `-YYYY-MM-DD` snapshot. */
export function priceFor(model: string): ImageModelPrice | null {
  return (
    IMAGE_MODEL_PRICES[model] ??
    IMAGE_MODEL_PRICES[model.replace(/-\d{4}-\d{2}-\d{2}$/, "")] ??
    null
  );
}

/** Tokens split the way they are billed. Missing details count as image tokens (the larger share). */
export function billedTokens(usage: ImageUsage) {
  const input = usage.input_tokens_details ?? {};
  const output = usage.output_tokens_details ?? {};
  const cachedInput = input.cached_tokens ?? 0;
  const textInput = input.text_tokens ?? 0;
  const imageInput = Math.max(
    0,
    (input.image_tokens ?? usage.input_tokens - textInput) - cachedInput,
  );
  const textOutput = output.text_tokens ?? 0;
  const imageOutput = output.image_tokens ?? usage.output_tokens - textOutput;
  return { textInput, imageInput, cachedInput, imageOutput, textOutput };
}

/** Estimated cost in USD, rounded to 6 decimals, or null for a model without a known price. */
export function estimateCostUsd(model: string, usage: ImageUsage | undefined): number | null {
  const price = priceFor(model);
  if (!price || !usage) return null;
  const tokens = billedTokens(usage);
  const micros =
    tokens.textInput * price.textInput +
    tokens.imageInput * price.imageInput +
    tokens.cachedInput * price.cachedInput +
    tokens.imageOutput * price.imageOutput +
    tokens.textOutput * price.textOutput;
  return Math.round(micros) / 1_000_000;
}
