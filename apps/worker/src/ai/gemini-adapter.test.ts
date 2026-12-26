import assert from 'node:assert/strict';
import test from 'node:test';
import { callGeminiConversation, callGeminiJson, minimizePersonalData } from '@interview/ai-provider';

test('Gemini structured output uses the server-only key and validates parsed JSON', async () => {
  const previousKey = process.env.GEMINI_API_KEY;
  const previousModel = process.env.GEMINI_MODEL;
  process.env.GEMINI_API_KEY = 'test-only-secret';
  process.env.GEMINI_MODEL = 'gemini-test-model';
  let calledUrl = '';
  let sentBody: Record<string, unknown> = {};
  let sentHeaders: HeadersInit | undefined;
  try {
    const result = await callGeminiJson({
      prompt: 'Return a rating.',
      schema: { type: 'OBJECT', properties: { rating: { type: 'INTEGER' } }, required: ['rating'] },
      parse: (value) => {
        if (!value || typeof value !== 'object' || typeof (value as { rating?: unknown }).rating !== 'number') throw new Error('INVALID_SCHEMA');
        return value as { rating: number };
      },
      fetcher: async (url, init) => {
        calledUrl = String(url);
        sentBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
        sentHeaders = init?.headers;
        return new Response(JSON.stringify({
          candidates: [{ content: { parts: [{ text: '{"rating":82}' }] } }],
          usageMetadata: { promptTokenCount: 11, candidatesTokenCount: 3 },
        }), { status: 200, headers: { 'content-type': 'application/json' } });
      },
    });
    assert.match(calledUrl, /models\/gemini-test-model:generateContent/);
    assert.equal(new Headers(sentHeaders).get('x-goog-api-key'), 'test-only-secret');
    const generationConfig = sentBody.generationConfig as Record<string, unknown>;
    assert.equal(generationConfig.responseMimeType, 'application/json');
    assert.deepEqual(generationConfig.responseSchema, {
      type: 'object',
      properties: { rating: { type: 'integer' } },
      required: ['rating'],
    });
    assert.deepEqual(result.value, { rating: 82 });
    assert.equal(result.inputTokens, 11);
    assert.equal(result.outputTokens, 3);
  } finally {
    if (previousKey === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = previousKey;
    if (previousModel === undefined) delete process.env.GEMINI_MODEL; else process.env.GEMINI_MODEL = previousModel;
  }
});

test('invalid structured JSON is rejected instead of being persisted', async () => {
  const previousKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'test-only-secret';
  try {
    await assert.rejects(callGeminiJson({
      prompt: 'Return JSON.', schema: { type: 'OBJECT' }, parse: (value) => value,
      fetcher: async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'not-json' }] } }] }), { status: 200 }),
    }), /GEMINI_INVALID_JSON/);
  } finally {
    if (previousKey === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = previousKey;
  }
});

test('post-practice Interactions are stateless and app-managed transcript stays text-only', async () => {
  const previousKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'test-only-secret';
  let sentBody: Record<string, unknown> = {};
  try {
    const result = await callGeminiConversation({
      instructions: 'Coach from text only.',
      history: [{ user: 'Improve?', assistant: 'Add evidence.' }],
      userMessage: 'How?',
      fetcher: async (_url, init) => {
        sentBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
        return new Response(JSON.stringify({
          steps: [{ type: 'model_output', content: [{ type: 'text', text: 'Add one measurable result.' }] }],
          usage: { total_input_tokens: 20, total_output_tokens: 8 },
        }), { status: 200 });
      },
    });
    assert.equal(sentBody.store, false);
    assert.equal(sentBody.system_instruction, 'Coach from text only.');
    assert.match(String(sentBody.input), /Improve\?[\s\S]*Add evidence\.[\s\S]*How\?/);
    assert.equal(sentBody.generation_config && typeof sentBody.generation_config === 'object', true);
    assert.equal(result.text, 'Add one measurable result.');
    assert.equal(result.inputTokens, 20);
  } finally {
    if (previousKey === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = previousKey;
  }
});

test('direct identifiers are redacted before user-approved text is sent', () => {
  const output = minimizePersonalData('Nguyen Van A, nguyen@example.com, +84 912 345 678', ['Nguyen Van A']);
  assert.doesNotMatch(output, /nguyen@example.com|\+84 912 345 678|Nguyen Van A/i);
  assert.match(output, /\[email\]/);
  assert.match(output, /\[phone\]/);
  assert.match(output, /\[name\]/);
});
