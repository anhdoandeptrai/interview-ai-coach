export type GeminiUsage = {
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
  model: string;
};

export type GeminiJsonResult<T> = GeminiUsage & { value: T };
export type GeminiChatTurn = { user: string; assistant: string };
export type GeminiSchema = Record<string, unknown>;

type FetchLike = typeof fetch;

function normalizeJsonSchema(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(normalizeJsonSchema);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([key, item]) => [
    key,
    key === 'type' && typeof item === 'string' ? item.toLowerCase() : normalizeJsonSchema(item),
  ]));
}

function geminiConfig() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw new Error('GEMINI_API_KEY_NOT_CONFIGURED');
  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-3.8-flash';
  const timeoutMs = Math.max(1000, Number(process.env.GEMINI_TIMEOUT_MS ?? 30000));
  return { apiKey, model, timeoutMs };
}

async function requestJson(url: string, apiKey: string, timeoutMs: number, body: unknown, fetcher: FetchLike) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetcher(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`GEMINI_HTTP_${response.status}`);
    return await response.json() as Record<string, unknown>;
  } catch (error) {
    if (controller.signal.aborted) throw new Error('GEMINI_TIMEOUT');
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

function tokenCount(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.trunc(value) : 0;
}

export async function callGeminiJson<T>(input: {
  prompt: string;
  schema: GeminiSchema;
  parse: (value: unknown) => T;
  fetcher?: FetchLike;
}): Promise<GeminiJsonResult<T>> {
  const { apiKey, model, timeoutMs } = geminiConfig();
  const startedAt = Date.now();
  const response = await requestJson(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    apiKey,
    timeoutMs,
    {
      contents: [{ role: 'user', parts: [{ text: input.prompt }] }],
      generationConfig: {
        responseFormat: {
          text: {
            mimeType: 'application/json',
            schema: normalizeJsonSchema(input.schema),
          },
        },
        temperature: 0.2,
      },
    },
    input.fetcher ?? fetch,
  );
  const candidates = Array.isArray(response.candidates) ? response.candidates : [];
  const firstCandidate = candidates[0] && typeof candidates[0] === 'object' ? candidates[0] as Record<string, unknown> : {};
  const content = firstCandidate.content && typeof firstCandidate.content === 'object' ? firstCandidate.content as Record<string, unknown> : {};
  const parts = Array.isArray(content.parts) ? content.parts : [];
  const text = parts.map((part) => part && typeof part === 'object' && typeof (part as Record<string, unknown>).text === 'string'
    ? (part as Record<string, unknown>).text as string
    : '').join('').trim();
  if (!text) throw new Error('GEMINI_EMPTY_OUTPUT');
  let decoded: unknown;
  try {
    decoded = JSON.parse(text);
  } catch {
    throw new Error('GEMINI_INVALID_JSON');
  }
  const usage = response.usageMetadata && typeof response.usageMetadata === 'object'
    ? response.usageMetadata as Record<string, unknown>
    : {};
  return {
    value: input.parse(decoded),
    model,
    inputTokens: tokenCount(usage.promptTokenCount),
    outputTokens: tokenCount(usage.candidatesTokenCount),
    latencyMs: Date.now() - startedAt,
  };
}

function interactionText(steps: unknown) {
  if (!Array.isArray(steps)) return '';
  return steps.flatMap((step) => {
    if (!step || typeof step !== 'object') return [];
    const value = step as Record<string, unknown>;
    if (value.type !== 'model_output' || !Array.isArray(value.content)) return [];
    return value.content.flatMap((content) => content && typeof content === 'object' && typeof (content as Record<string, unknown>).text === 'string'
      ? [(content as Record<string, unknown>).text as string]
      : []);
  }).join('').trim();
}

export async function callGeminiConversation(input: {
  instructions: string;
  history: GeminiChatTurn[];
  userMessage: string;
  fetcher?: FetchLike;
}): Promise<{ text: string } & GeminiUsage> {
  const { apiKey, model, timeoutMs } = geminiConfig();
  const conversation = [
    ...input.history.flatMap((turn, index) => [
      `Người học (lượt ${index + 1}): ${turn.user}`,
      `Huấn luyện viên (lượt ${index + 1}): ${turn.assistant}`,
    ]),
    `Người học (lượt ${input.history.length + 1}): ${input.userMessage}`,
  ].join('\n\n');
  const startedAt = Date.now();
  const response = await requestJson(
    'https://generativelanguage.googleapis.com/v1beta/interactions',
    apiKey,
    timeoutMs,
    {
      model,
      store: false,
      system_instruction: input.instructions,
      input: conversation,
      generation_config: { max_output_tokens: 900, thinking_level: 'low' },
    },
    input.fetcher ?? fetch,
  );
  const text = interactionText(response.steps) || (typeof response.output_text === 'string' ? response.output_text.trim() : '');
  if (!text) throw new Error('GEMINI_EMPTY_OUTPUT');
  const usage = response.usage && typeof response.usage === 'object' ? response.usage as Record<string, unknown> : {};
  return {
    text,
    model,
    inputTokens: tokenCount(usage.total_input_tokens),
    outputTokens: tokenCount(usage.total_output_tokens),
    latencyMs: Date.now() - startedAt,
  };
}

/** Remove obvious direct identifiers before any user-approved text leaves our backend. */
export function minimizePersonalData(text: string, knownNames: string[] = []) {
  let value = text
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
    .replace(/(?:\+?\d[\d .()\-]{7,}\d)/g, '[phone]')
    .replace(/https?:\/\/\S+/gi, '[link]');
  for (const name of knownNames.map((item) => item.trim()).filter((item) => item.length >= 3)) {
    value = value.replace(new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '[name]');
  }
  return value.slice(0, 24000);
}
