import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { evaluateAnswers } from './evaluation-provider';

const originalFetch = globalThis.fetch;

function restoreEnvironment(values: Record<string, string | undefined>) {
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  globalThis.fetch = originalFetch;
}

test('evaluation defaults to reproducible rubric scoring', async () => {
  const previous = { SCORING_PROVIDER: process.env.SCORING_PROVIDER, AI_PROVIDER: process.env.AI_PROVIDER };
  delete process.env.SCORING_PROVIDER;
  delete process.env.AI_PROVIDER;
  try {
    const result = await evaluateAnswers([{ prompt: 'Tell me about a project.', response: 'I built and measured a release.' }]);
    assert.equal(result.provider, 'rubric.v1');
    assert.equal(result.model, 'rubric.v1');
    assert.equal(result.scoreVersion, 'rubric.v1');
  } finally {
    restoreEnvironment(previous);
  }
});

test('Gemini judges content dimensions but the worker calculates coverage and final weighted score', async () => {
  const previous = {
    AI_PROVIDER: process.env.AI_PROVIDER,
    SCORING_PROVIDER: process.env.SCORING_PROVIDER,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    GEMINI_MODEL: process.env.GEMINI_MODEL,
  };
  process.env.AI_PROVIDER = 'gemini';
  process.env.SCORING_PROVIDER = 'gemini';
  process.env.GEMINI_API_KEY = 'test-only-secret';
  process.env.GEMINI_MODEL = 'gemini-test-model';
  let sentPrompt = '';
  globalThis.fetch = (async (_input, init) => {
    const body = JSON.parse(String(init?.body));
    sentPrompt = body.contents[0].parts[0].text;
    return new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: JSON.stringify({
        dimensions: {
          specificity: { score: 80, evidence: 'Có ví dụ cụ thể.' },
          structure: { score: 70, evidence: 'Trình tự hợp lý.' },
          clarity: { score: 60, evidence: 'Một câu còn dài.' },
          concision: { score: 50, evidence: 'Có thể rút gọn.' },
        },
        summary: 'Phản hồi cụ thể.', strengths: ['Có ví dụ.'], improvements: ['Rút ngắn phần mở đầu.'],
      }) }] } }], usageMetadata: { promptTokenCount: 30, candidatesTokenCount: 16 },
    }), { status: 200 });
  }) as typeof fetch;
  try {
    const result = await evaluateAnswers([
      { prompt: 'Nêu tình huống.', response: 'Candidate Name candidate@example.com đã trình bày ví dụ.' },
      { prompt: 'Nêu kết quả.', response: '' },
    ], 'vi', 'INTERVIEW', {
      featureSetVersion: 'realtime-coaching.v2', modelVersion: 'local', durationMs: 1000, framesAnalyzed: 20, confidence: 0.9,
      facialExpressions: { distribution: { angry: 0, disgust: 0, fear: 0, happy: 1, sad: 0, surprise: 0, neutral: 0 }, sampleCount: 4, meanConfidence: 0.9, modelVersion: 'local-fer' },
    }, { useGemini: true, knownNames: ['Candidate Name'] });
    assert.equal(result.provider, 'gemini');
    assert.equal(result.breakdown.find((item) => item.key === 'coverage')?.score, 50);
    assert.equal(result.score, 63);
    assert.match(result.breakdown.find((item) => item.key === 'specificity')?.evidence ?? '', /ví dụ cụ thể/i);
    assert.doesNotMatch(sentPrompt, /Candidate Name|candidate@example.com|facialExpressions|expression-range/);
  } finally {
    restoreEnvironment(previous);
  }
});

test('Gemini opt-out selects local rubric without requiring an API key', async () => {
  const previous = { AI_PROVIDER: process.env.AI_PROVIDER, SCORING_PROVIDER: process.env.SCORING_PROVIDER, GEMINI_API_KEY: process.env.GEMINI_API_KEY };
  process.env.AI_PROVIDER = 'gemini';
  process.env.SCORING_PROVIDER = 'gemini';
  delete process.env.GEMINI_API_KEY;
  try {
    const result = await evaluateAnswers([{ prompt: 'Hãy mô tả dự án.', response: 'Tôi đã triển khai cache và đo lường kết quả.' }], 'vi', 'INTERVIEW', undefined, { useGemini: false });
    assert.equal(result.provider, 'rubric.v1');
  } finally {
    restoreEnvironment(previous);
  }
});

test('learned-json-http scoring uses its dedicated endpoint and validated contract', async () => {
  const previous = {
    SCORING_PROVIDER: process.env.SCORING_PROVIDER,
    SCORING_API_URL: process.env.SCORING_API_URL,
    SCORING_API_KEY: process.env.SCORING_API_KEY,
    SCORING_MODEL: process.env.SCORING_MODEL,
  };
  process.env.SCORING_PROVIDER = 'learned-json-http';
  process.env.SCORING_API_URL = 'http://learned-model.test/score';
  process.env.SCORING_API_KEY = 'test-key';
  process.env.SCORING_MODEL = 'learned-v1';
  globalThis.fetch = (async (input, init) => {
    assert.equal(String(input), 'http://learned-model.test/score');
    assert.equal((init?.headers as Record<string, string>).authorization, 'Bearer test-key');
    const body = JSON.parse(String(init?.body));
    assert.equal(body.task, 'answer-evaluation');
    return { ok: true, text: async () => JSON.stringify({ model: 'learned-v1', result: { score: 84, scoreVersion: 'learned.v1', breakdown: [{ key: 'content', label: 'Content', score: 84, weight: 100, evidence: 'Specific evidence.' }], summary: 'Strong answer.', strengths: ['Evidence'], improvements: ['Structure'] }, usage: { inputTokens: 10, outputTokens: 12 }, estimatedCostMicros: 3 }) } as Response;
  }) as typeof fetch;
  try {
    const result = await evaluateAnswers([{ prompt: 'Describe a decision.', response: 'I designed and measured a solution.' }], 'en', 'INTERVIEW', undefined, { useGemini: true });
    assert.equal(result.provider, 'learned-json-http');
    assert.equal(result.model, 'learned-v1');
    assert.equal(result.score, 84);
    assert.equal(result.scoreVersion, 'learned.v1');
  } finally {
    restoreEnvironment(previous);
  }
});

test('configured external scoring provider falls back to local rubric without consent', async () => {
  const previous = { SCORING_PROVIDER: process.env.SCORING_PROVIDER };
  const originalFetch = globalThis.fetch;
  process.env.SCORING_PROVIDER = 'learned-json-http';
  let calls = 0;
  globalThis.fetch = (async () => {
    calls += 1;
    throw new Error('should not call an external provider without consent');
  }) as typeof fetch;
  try {
    const result = await evaluateAnswers([
      { prompt: 'Mô tả một quyết định.', response: 'Tôi đo p95 và giảm độ trễ 30%.' },
    ], 'vi', 'INTERVIEW', undefined, { useGemini: false });
    assert.equal(result.provider, 'rubric.v1');
    assert.equal(calls, 0);
  } finally {
    restoreEnvironment(previous);
  }
});

test('learned-file scoring consumes the offline candidate model artifact', async () => {
  const previous = { SCORING_PROVIDER: process.env.SCORING_PROVIDER, SCORING_MODEL_PATH: process.env.SCORING_MODEL_PATH };
  const directory = await mkdtemp(join(tmpdir(), 'interview-ai-'));
  const modelPath = join(directory, 'model.json');
  await writeFile(modelPath, JSON.stringify({ modelVersion: 'learned-content.linear.v0', weights: { intercept: 40, responseLength: 10, evidence: 25, structure: 10, specificity: 5 } }));
  process.env.SCORING_PROVIDER = 'learned-file';
  process.env.SCORING_MODEL_PATH = modelPath;
  try {
    const result = await evaluateAnswers([{ prompt: 'Describe a decision.', response: 'I designed and measured a solution with 20 percent improvement.' }]);
    assert.equal(result.provider, 'learned-file');
    assert.equal(result.model, 'learned-content.linear.v0');
    assert.equal(result.scoreVersion, 'learned-content.linear.v0');
    assert.equal(result.breakdown[0].key, 'learned-content');
  } finally {
    restoreEnvironment(previous);
  }
});
