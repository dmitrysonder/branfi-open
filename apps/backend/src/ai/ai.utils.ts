// @ts-ignore - tiktoken type declarations might not be picked up by the compiler
import { encoding_for_model } from 'tiktoken';
import { EModelNames, MODEL_CONTEXT_LIMITS } from './ai.types';

/**
 * Count tokens in an array of chat messages using tiktoken. If tiktoken does
 * not support the model or the encoding fails, fall back to a rough estimate
 * of 4 characters per token.
 */
export function countTokens(
  messages: Array<{ content: string }>,
  model: EModelNames | string,
): number {
  let encoder: any;
  try {
    encoder = encoding_for_model(model as any);
  } catch {
    encoder = undefined;
  }

  let tokens = 0;

  for (const msg of messages) {
    if (!msg?.content) continue;
    if (encoder) {
      tokens += encoder.encode(msg.content).length;
    } else {
      // Fallback heuristic: ~4 characters per token
      tokens += Math.ceil(msg.content.length / 4);
    }
  }

  // Add a small constant overhead for role/name tokens per message
  tokens += messages.length * 4;

  if (encoder) {
    encoder.free();
  }

  return tokens;
}

/**
 * Count tokens in a string of text using tiktoken.
 */
export function countTextTokens(text: string, model: EModelNames | string): number {
  let encoder: any;
  try {
    encoder = encoding_for_model(model as any);
  } catch {
    encoder = undefined;
  }

  let tokens = 0;

  if (encoder) {
    tokens = encoder.encode(text).length;
    encoder.free();
  } else {
    // Fallback heuristic: ~4 characters per token
    tokens = Math.ceil(text.length / 4);
  }

  return tokens;
}

/**
 * Trim messages from the start (oldest first) until the total token count fits
 * inside `maxTokens - margin`.
 *
 * The system prompt (first message with role 'system') is always preserved.
 */
export function trimMessagesToFit(
  messages: any[],
  model: EModelNames,
  margin = 512,
): any[] {
  const cloned = [...messages];
  const maxTokens = MODEL_CONTEXT_LIMITS[model];
  let tokens = countTokens(cloned, model);
  const allowed = maxTokens - margin;

  // Remove oldest user/assistant messages (but keep system prompt)
  while (tokens > allowed && cloned.length > 1) {
    // Remove the second message (index 1). Index 0 is usually the system prompt.
    cloned.splice(1, 1);
    tokens = countTokens(cloned, model);
  }

  return cloned;
}

/**
 * Universal smart chunking based on context window constraints.
 * Dynamically determines chunk size to fit within model's context limits.
 * Works with any serializable objects.
 */
export function smartChunkData<T>({
  items,
  model,
  systemPrompt,
  userPrompt,
  outputMargin = 4000, // Reserve tokens for model output
  jsonOverheadPerItem = 50, // Estimated JSON structure overhead per item
}: {
  items: T[];
  model: EModelNames;
  systemPrompt: string;
  userPrompt: string;
  outputMargin?: number;
  jsonOverheadPerItem?: number;
}): T[][] {
  if (items.length === 0) return [];

  // Get context limit for the model
  const maxTokens = MODEL_CONTEXT_LIMITS[model];

  // Calculate fixed overhead tokens
  const systemPromptTokens = countTextTokens(systemPrompt, model);
  const userPromptTokens = countTextTokens(userPrompt, model);

  // Available tokens for item content
  const availableTokens = maxTokens - systemPromptTokens - userPromptTokens - outputMargin;

  if (availableTokens <= 0) {
    throw new Error(
      'Not enough tokens available for items after accounting for prompts and output',
    );
  }

  const chunks: T[][] = [];
  let currentChunk: T[] = [];
  let currentChunkTokens = 0;

  for (const item of items) {
    // Calculate tokens for this item
    const itemJson = JSON.stringify(item);
    const itemTokens = countTextTokens(itemJson, model) + jsonOverheadPerItem;

    // If adding this item would exceed the limit, start a new chunk
    if (currentChunkTokens + itemTokens > availableTokens && currentChunk.length > 0) {
      chunks.push(currentChunk);
      currentChunk = [];
      currentChunkTokens = 0;
    }

    // Add item to current chunk
    currentChunk.push(item);
    currentChunkTokens += itemTokens;
  }

  // Add the last chunk if it has items
  if (currentChunk.length > 0) {
    chunks.push(currentChunk);
  }

  return chunks;
}
