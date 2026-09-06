type JsonObject = Record<string, unknown>;

function numberOrZero(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
}

export type HttpAiResponse = {
  result: JsonObject;
  model: string;
  inputTokens: number;
  outputTokens: number;
  estimatedCostMicros: number;
};

export type JsonAiConfig = {
  endpoint?: string;
  apiKey?: string;
  model?: string;
  timeoutMs?: number;
};

export async function callJsonAi(task: string, input: JsonObject, config: JsonAiConfig = {}): Promise<HttpAiResponse> {
  const endpoint = config.endpoint ?? process.env.AI_API_URL;
  const apiKey = config.apiKey ?? process.env.AI_API_KEY;
  if (!endpoint || !apiKey) throw new Error('AI_HTTP_PROVIDER_NOT_CONFIGURED');
  const timeoutMs = config.timeoutMs ?? Number(process.env.AI_TIMEOUT_MS ?? 30000);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), Number.isFinite(timeoutMs) ? timeoutMs : 30000);
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ task, model: config.model ?? process.env.AI_MODEL ?? 'interview-coach-v1', input }),
      signal: controller.signal,
    });
    const raw = await response.text();
    let payload: unknown;
    try {
      payload = raw ? JSON.parse(raw) : null;
    } catch {
      throw new Error('AI_HTTP_PROVIDER_INVALID_JSON');
    }
    if (!response.ok || !payload || typeof payload !== 'object') {
      const message = payload && typeof payload === 'object' && 'message' in payload && typeof payload.message === 'string' ? payload.message : `AI provider returned HTTP ${response.status}`;
      throw new Error(message.slice(0, 500));
    }
    const record = payload as JsonObject;
    const usage = record.usage && typeof record.usage === 'object' ? record.usage as JsonObject : {};
    const result = record.result && typeof record.result === 'object' ? record.result as JsonObject : record;
    return {
      result,
      model: typeof record.model === 'string' ? record.model : config.model ?? process.env.AI_MODEL ?? 'interview-coach-v1',
      inputTokens: numberOrZero(usage.inputTokens ?? usage.promptTokens),
      outputTokens: numberOrZero(usage.outputTokens ?? usage.completionTokens),
      estimatedCostMicros: numberOrZero(record.estimatedCostMicros),
    };
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') throw new Error('AI_HTTP_PROVIDER_TIMEOUT');
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
