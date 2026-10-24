import { id, nowIso, type Bindings } from './shared';

export const CONSENT_VERSIONS = {
  research: 'research.v1',
  externalText: 'external-text-ai.v1',
  facialScoring: 'facial-scoring-consent.v2',
} as const;

export type AiTask = 'generate_questions' | 'evaluate_practice' | 'practice_chat' | 'match_cv' | 'analyze_media';

export function redactExternalText(value: string, identifiers: string[] = []): string {
  let redacted = value
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/giu, '[email]')
    .replace(/\b(?:https?:\/\/|www\.)\S+/giu, '[link]')
    .replace(/(?<!\w)\+?\d[\d .()/-]{6,}\d(?!\w)/gu, '[phone]');
  for (const identifier of [...new Set(identifiers.map((item) => item.trim()).filter((item) => item.length >= 2))]) {
    const escaped = identifier.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
    redacted = redacted.replace(new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'giu'), '[name]');
  }
  return redacted;
}

type AiRun = {
  ownerId: string | null;
  task: AiTask;
  provider: string;
  model: string;
  promptVersion: string;
  status: 'SUCCEEDED' | 'FAILED';
  latencyMs: number;
  inputTokens?: number | null;
  outputTokens?: number | null;
  costMicros?: number | null;
  errorCode?: string | null;
};

export async function recordAiRun(db: D1Database, run: AiRun): Promise<void> {
  try {
    await db.prepare(`INSERT INTO ai_runs
      (id, owner_id, task, provider, model, prompt_version, status, input_tokens, output_tokens, latency_ms, cost_micros, error_code, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(id(), run.ownerId, run.task, run.provider, run.model, run.promptVersion, run.status,
        run.inputTokens ?? null, run.outputTokens ?? null, Math.max(0, Math.round(run.latencyMs)),
        run.costMicros ?? (run.provider.startsWith('local-') ? 0 : null), run.errorCode ?? null, nowIso()).run();
  } catch (error) {
    // Telemetry must not prevent the learner's practice flow from completing.
    console.error('Unable to store AI telemetry', run.task, error);
  }
}

export async function hasCurrentExternalTextConsent(db: D1Database, ownerId: string): Promise<boolean> {
  const settings = await db.prepare(`SELECT gemini_text_consent, gemini_text_consent_version
      FROM user_settings WHERE user_id = ?`).bind(ownerId)
    .first<{ gemini_text_consent: number | null; gemini_text_consent_version: string | null }>();
  return settings?.gemini_text_consent === 1 && settings.gemini_text_consent_version === CONSENT_VERSIONS.externalText;
}

export async function hasCurrentFacialConsent(db: D1Database, ownerId: string): Promise<boolean> {
  const settings = await db.prepare(`SELECT facial_scoring_consent, facial_scoring_consent_version
      FROM user_settings WHERE user_id = ?`).bind(ownerId)
    .first<{ facial_scoring_consent: number | null; facial_scoring_consent_version: string | null }>();
  return settings?.facial_scoring_consent === 1 && settings.facial_scoring_consent_version === CONSENT_VERSIONS.facialScoring;
}

/** Calls Gemini only from the Worker, never from a client. Prompts and responses are not persisted. */
export async function generateJsonWithGemini<T>(args: {
  env: Bindings;
  ownerId: string;
  task: AiTask;
  promptVersion: string;
  prompt: string;
  schema: Record<string, unknown>;
}): Promise<{ value: T; model: string }> {
  const { env, ownerId, task, promptVersion, prompt, schema } = args;
  const model = env.GEMINI_MODEL?.trim();
  if (!env.GEMINI_API_KEY || !model) throw new Error('AI_PROVIDER_NOT_CONFIGURED');
  const startedAt = Date.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);
  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json', responseSchema: schema, maxOutputTokens: 1800 },
      }),
    });
    if (!response.ok) throw new Error(`AI_PROVIDER_HTTP_${response.status}`);
    const payload = await response.json() as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
    };
    const text = payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? '').join('').trim();
    if (!text) throw new Error('AI_PROVIDER_EMPTY_RESPONSE');
    const value = JSON.parse(text) as T;
    await recordAiRun(env.DB, {
      ownerId, task, provider: 'gemini', model, promptVersion, status: 'SUCCEEDED',
      latencyMs: Date.now() - startedAt,
      inputTokens: payload.usageMetadata?.promptTokenCount ?? null,
      outputTokens: payload.usageMetadata?.candidatesTokenCount ?? null,
      // Gemini usage is recorded; monetary pricing is intentionally left unknown until configured.
      costMicros: null,
    });
    return { value, model };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'AI_PROVIDER_ERROR';
    await recordAiRun(env.DB, {
      ownerId, task, provider: 'gemini', model, promptVersion, status: 'FAILED', latencyMs: Date.now() - startedAt,
      errorCode: message.startsWith('AI_PROVIDER_HTTP_') ? message : message === 'AI_PROVIDER_NOT_CONFIGURED' ? message : 'AI_PROVIDER_ERROR',
    });
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

