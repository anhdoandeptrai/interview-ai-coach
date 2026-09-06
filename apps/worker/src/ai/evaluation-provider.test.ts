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
    const result = await evaluateAnswers([{ prompt: 'Describe a decision.', response: 'I designed and measured a solution.' }]);
    assert.equal(result.provider, 'learned-json-http');
    assert.equal(result.model, 'learned-v1');
    assert.equal(result.score, 84);
    assert.equal(result.scoreVersion, 'learned.v1');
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
