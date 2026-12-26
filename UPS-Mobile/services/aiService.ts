import axios from 'axios';

export type AIProvider =
  | 'groq'
  | 'gemini'
  | 'claude'
  | 'openai'
  | 'xai'
  | 'deepseek'
  | 'openrouter'
  | 'ollama'
  | 'ollama_cloud'
  | 'lmstudio';

export interface ProviderConfig {
  apiKey: string;
  model: string;
  endpoint?: string;
}

export type ProviderConfigMap = Record<AIProvider, ProviderConfig>;

export interface AIProviderMeta {
  id: AIProvider;
  name: string;
  /** Used when no model is entered. Never shown. */
  defaultModel: string;
  requiresKey: boolean;
  keyPlaceholder?: string;
  keyUrl?: string;
  defaultEndpoint?: string;
}

export const isLocalProvider = (id: AIProvider): boolean =>
  id === 'ollama' || id === 'lmstudio';

export const AI_PROVIDERS: AIProviderMeta[] = [
  {
    id: 'ollama',
    name: 'Ollama Local',
    defaultModel: 'llama3',
    requiresKey: false,
    defaultEndpoint: 'http://localhost:11434',
  },
  {
    id: 'lmstudio',
    name: 'LM Studio',
    defaultModel: 'local-model',
    requiresKey: false,
    defaultEndpoint: 'http://localhost:1234',
  },
  {
    id: 'groq',
    name: 'Groq',
    defaultModel: 'llama-3.3-70b-versatile',
    requiresKey: true,
    keyPlaceholder: 'gsk_...',
    keyUrl: 'https://console.groq.com/keys',
  },
  {
    id: 'gemini',
    name: 'Gemini',
    defaultModel: 'gemini-2.5-flash',
    requiresKey: true,
    keyPlaceholder: 'AIzaSy...',
    keyUrl: 'https://aistudio.google.com/app/apikey',
  },
  {
    id: 'claude',
    name: 'Claude',
    defaultModel: 'claude-sonnet-4-20250514',
    requiresKey: true,
    keyPlaceholder: 'sk-ant-...',
    keyUrl: 'https://console.anthropic.com/settings/keys',
  },
  {
    id: 'openai',
    name: 'OpenAI',
    defaultModel: 'gpt-4o-mini',
    requiresKey: true,
    keyPlaceholder: 'sk-...',
    keyUrl: 'https://platform.openai.com/api-keys',
  },
  {
    id: 'xai',
    name: 'xAI / Grok',
    defaultModel: 'grok-3-mini',
    requiresKey: true,
    keyPlaceholder: 'xai-...',
    keyUrl: 'https://console.x.ai',
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    defaultModel: 'deepseek-chat',
    requiresKey: true,
    keyPlaceholder: 'sk-...',
    keyUrl: 'https://platform.deepseek.com/api_keys',
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    defaultModel: 'openai/gpt-4o-mini',
    requiresKey: true,
    keyPlaceholder: 'sk-or-...',
    keyUrl: 'https://openrouter.ai/keys',
  },
  {
    id: 'ollama_cloud',
    name: 'Ollama Cloud',
    defaultModel: 'gemma4:31b',
    requiresKey: true,
    keyPlaceholder: 'Ollama Cloud API Key...',
    keyUrl: 'https://ollama.com/settings/keys',
    defaultEndpoint: 'https://ollama.com/api',
  },
];

/** An empty model means that the default one of the provider is used. */
export const DEFAULT_PROVIDER_CONFIGS: ProviderConfigMap = {
  groq: { apiKey: '', model: '' },
  gemini: { apiKey: '', model: '' },
  claude: { apiKey: '', model: '' },
  openai: { apiKey: '', model: '' },
  xai: { apiKey: '', model: '' },
  deepseek: { apiKey: '', model: '' },
  openrouter: { apiKey: '', model: '' },
  ollama: { apiKey: '', model: '', endpoint: 'http://localhost:11434' },
  ollama_cloud: { apiKey: '', model: '', endpoint: 'https://ollama.com/api' },
  lmstudio: { apiKey: '', model: '', endpoint: 'http://localhost:1234' },
};

export interface ChatMessageParam {
  role: 'system' | 'assistant' | 'user';
  content: string;
}

const OPENAI_COMPAT_ENDPOINTS: Partial<Record<AIProvider, string>> = {
  groq: 'https://api.groq.com/openai/v1/chat/completions',
  openai: 'https://api.openai.com/v1/chat/completions',
  xai: 'https://api.x.ai/v1/chat/completions',
  deepseek: 'https://api.deepseek.com/chat/completions',
  openrouter: 'https://openrouter.ai/api/v1/chat/completions',
};

/** Sends a chat completion request to the configured AI provider. */
export async function sendAIChatCompletion(
  provider: AIProvider,
  config: ProviderConfig,
  messages: ChatMessageParam[],
  options?: { temperature?: number; maxTokens?: number; timeout?: number }
): Promise<string> {
  const meta = AI_PROVIDERS.find((p) => p.id === provider);
  const model = config.model?.trim() || meta?.defaultModel || 'gpt-4o-mini';
  const apiKey = config.apiKey?.trim() || '';
  const temperature = options?.temperature ?? 0.7;
  const maxTokens = options?.maxTokens ?? 1024;
  const timeout = options?.timeout ?? 15000;

  if (meta?.requiresKey && !apiKey) {
    throw new Error(`${meta.name} API Key is missing`);
  }

  if (provider === 'gemini') {
    const systemMsg = messages.find((m) => m.role === 'system')?.content;
    const contents = messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      }));

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const res = await axios.post(
      url,
      {
        ...(systemMsg ? { systemInstruction: { parts: [{ text: systemMsg }] } } : {}),
        contents,
        generationConfig: { temperature, maxOutputTokens: maxTokens },
      },
      { headers: { 'Content-Type': 'application/json' }, timeout }
    );
    const text = res.data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error('Empty response from Gemini');
    return text;
  }

  if (provider === 'claude') {
    const systemMsg = messages.find((m) => m.role === 'system')?.content;
    const claudeMessages = messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({ role: m.role, content: m.content }));

    const res = await axios.post(
      'https://api.anthropic.com/v1/messages',
      {
        model,
        max_tokens: maxTokens,
        temperature,
        ...(systemMsg ? { system: systemMsg } : {}),
        messages: claudeMessages,
      },
      {
        headers: {
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
          'Content-Type': 'application/json',
        },
        timeout,
      }
    );
    const text = res.data?.content?.[0]?.text;
    if (!text) throw new Error('Empty response from Claude');
    return text;
  }

  if (provider === 'ollama_cloud') {
    const base = (config.endpoint || meta?.defaultEndpoint || 'https://ollama.com/api').replace(/\/+$/, '');
    const res = await axios.post(
      `${base}/chat`,
      {
        model,
        messages,
        stream: false,
      },
      {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        timeout,
      }
    );
    const text =
      res.data?.message?.content ??
      res.data?.choices?.[0]?.message?.content ??
      res.data?.response;
    if (!text) throw new Error('Empty response from Ollama Cloud');
    return text;
  }

  // OpenAI-compatible providers (Groq, OpenAI, xAI, DeepSeek, OpenRouter, Ollama, LM Studio)
  let url = OPENAI_COMPAT_ENDPOINTS[provider];
  if (!url) {
    const base = (config.endpoint || meta?.defaultEndpoint || 'http://localhost:11434').replace(/\/+$/, '');
    url = `${base}/v1/chat/completions`;
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  const res = await axios.post<{ choices: Array<{ message: { content: string } }> }>(
    url,
    {
      model,
      messages,
      temperature,
      max_tokens: maxTokens,
    },
    { headers, timeout }
  );

  const text = res.data?.choices?.[0]?.message?.content;
  if (!text) throw new Error(`Empty response from ${meta?.name || provider}`);
  return text;
}

/** Converts LaTeX math fragments ($...$, \approx, \frac, etc.) into clean Unicode for mobile Markdown. */
export function formatAIOutputForMarkdown(text: string): string {
  if (!text) return '';

  const replaceLatexCommands = (s: string) =>
    s
      .replace(/\\frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, '$1 / $2')
      .replace(/\\(?:text|mathrm|mathbf|mathit|operatorname)\s*\{([^{}]*)\}/g, '$1')
      .replace(/\\approx/g, '≈')
      .replace(/\\simeq|\\cong/g, '≈')
      .replace(/\\times/g, '×')
      .replace(/\\div/g, '÷')
      .replace(/\\cdot/g, '·')
      .replace(/\\pm/g, '±')
      .replace(/\\leq|\\le\b/g, '≤')
      .replace(/\\geq|\\ge\b/g, '≥')
      .replace(/\\neq|\\ne\b/g, '≠')
      .replace(/\\rightarrow|\\to\b/g, '→')
      .replace(/\\leftarrow/g, '←')
      .replace(/\\circ|\\degree/g, '°')
      .replace(/\\Omega/g, 'Ω')
      .replace(/\\mu/g, 'μ')
      .replace(/\\Delta/g, 'Δ')
      .replace(/\\,/g, ' ')
      .replace(/\\%/g, '%')
      .replace(/\\([a-zA-Z]+)/g, '$1');

  let cleaned = text.replace(/\$\$([\s\S]*?)\$\$/g, (_, inner) =>
    replaceLatexCommands(inner).trim()
  );

  cleaned = cleaned.replace(/\$([^\$\n]+?)\$/g, (full, inner) => {
    // Preserve currency values like "$100" when there is only one $ on the line,
    // which regex already avoids, and keep "$100 and $200" intact if inner looks like money+text.
    if (/^\d+(?:[.,]\d+)?\s+[a-zA-Z]/.test(inner)) return full;
    return replaceLatexCommands(inner).trim();
  });

  // Also clean any stray LaTeX commands outside $ delimiters
  cleaned = replaceLatexCommands(cleaned);
  return cleaned;
}

/** Earlier versions saved the default model as if it had been entered. */
export const withoutDefaultModels = (configs: ProviderConfigMap): ProviderConfigMap =>
  Object.fromEntries(Object.entries(configs).map(([id, config]) => [
    id,
    config.model?.trim() === AI_PROVIDERS.find((p) => p.id === id)?.defaultModel ? { ...config, model: '' } : config,
  ])) as ProviderConfigMap;

/** Performs a lightweight connectivity check against the selected provider. */
export async function testAIConnection(
  provider: AIProvider,
  config: ProviderConfig
): Promise<string> {
  return sendAIChatCompletion(
    provider,
    config,
    [{ role: 'user', content: 'Reply with OK' }],
    { temperature: 0, maxTokens: 8, timeout: 10000 }
  );
}
