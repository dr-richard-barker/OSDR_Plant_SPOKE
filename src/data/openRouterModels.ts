export const OPENROUTER_MODELS = [
  {
    id: 'meta-llama/llama-3.3-70b-instruct',
    label: 'Llama 3.3 70B',
    detail: 'Meta · General reasoning',
  },
  {
    id: 'deepseek/deepseek-r1',
    label: 'DeepSeek R1',
    detail: 'DeepSeek · Reasoning',
  },
  {
    id: 'qwen/qwen-2.5-72b-instruct',
    label: 'Qwen 2.5 72B',
    detail: 'Qwen · General purpose',
  },
  {
    id: 'mistralai/mistral-small-3.1-24b-instruct',
    label: 'Mistral Small 3.1',
    detail: 'Mistral · Efficient instruction following',
  },
  {
    id: 'google/gemma-3-27b-it',
    label: 'Gemma 3 27B',
    detail: 'Google · Multimodal open weights',
  },
] as const;

export type OpenRouterModelId = (typeof OPENROUTER_MODELS)[number]['id'];

export const DEFAULT_OPENROUTER_MODEL = OPENROUTER_MODELS[0];
