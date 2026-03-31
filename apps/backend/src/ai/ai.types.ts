export enum EModelNames {
  gpt_4o_mini = 'gpt-4o-mini',
  gpt_4o = 'gpt-4o',
  gpt_4o_search_preview = 'gpt-4o-search-preview',
  gpt_4o_mini_search_preview = 'gpt-4o-mini-search-preview',
  mistral = 'mistral',
  gpt_4_1_nano = 'gpt-4.1-nano-2025-04-14',
  deepseek_open_router = 'deepseek/deepseek-r1-distill-llama-70b:free',
  deepseek_groq = 'deepseek-r1-distill-llama-70b',
  sonar = 'sonar',
}

export const isFreeModel = (model: EModelNames) => {
  return [EModelNames.mistral].includes(model);
};

export type TModelPricing = {
  /** Cost per ONE MILLION input tokens in USD */
  input: number;
  /** Cost per ONE MILLION output tokens in USD */
  output: number;
};

/**
 * Pricing table for the models we use.
 * Source: https://platform.openai.com/docs/pricing (June 2025)
 */
export const MODEL_PRICING: Partial<Record<EModelNames, TModelPricing>> = {
  [EModelNames.gpt_4o_mini]: { input: 0.15, output: 0.6 },
  [EModelNames.gpt_4o]: { input: 2.5, output: 10 },
  [EModelNames.gpt_4o_search_preview]: { input: 2.5, output: 10 },
  [EModelNames.gpt_4o_mini_search_preview]: { input: 0.15, output: 0.6 },
  [EModelNames.gpt_4_1_nano]: { input: 0.1, output: 0.4 },
  [EModelNames.sonar]: { input: 1, output: 1 },
};

/**
 * Context window limits for different models (in tokens)
 */
export const MODEL_CONTEXT_LIMITS: Record<EModelNames, number> = {
  [EModelNames.gpt_4o_mini]: 128000,
  [EModelNames.gpt_4o]: 128000,
  [EModelNames.gpt_4o_search_preview]: 128000,
  [EModelNames.gpt_4o_mini_search_preview]: 128000,
  [EModelNames.mistral]: 128000,
  [EModelNames.gpt_4_1_nano]: 1000000,
  [EModelNames.deepseek_open_router]: 8000,
  [EModelNames.deepseek_groq]: 6000,
  [EModelNames.sonar]: 128000,
};

export enum EAiRequestType {
  digest = 'digest',
  reddit_digest = 'reddit_digest',
  reddit_sources = 'reddit_sources',
  rsshub_sources = 'rsshub_sources',
  chat = 'chat',
  custom_news = 'custom_news',
  first_sources = 'first_sources',
  sources = 'sources',
  topic_name = 'topic_name',
  main_recognition = 'main_recognition',
  language_detection = 'language_detection',
  url_detector = 'url_detector',
}
