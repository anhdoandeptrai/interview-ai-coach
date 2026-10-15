import assert from 'node:assert/strict';
import test from 'node:test';
import { PracticeMode } from '@prisma/client';
import { generateQuestions } from './provider.js';

test('local question provider adapts prompts to extracted CV context', async () => {
  const previous = process.env.AI_PROVIDER;
  process.env.AI_PROVIDER = 'local-v1';
  try {
    const result = await generateQuestions('Flutter React PostgreSQL Kubernetes Flutter', 5, PracticeMode.INTERVIEW);
    assert.equal(result.provider, 'local-v1');
    assert.equal(result.model, 'local-question-coach.v1');
    assert.equal(result.questions.length, 5);
    assert.match(result.questions[0].prompt, /flutter/i);
  } finally {
    if (previous === undefined) delete process.env.AI_PROVIDER;
    else process.env.AI_PROVIDER = previous;
  }
});

test('Vietnamese question generation preserves language in prompts and metadata', async () => {
  const previous = process.env.AI_PROVIDER;
  process.env.AI_PROVIDER = 'local-v1';
  try {
    const result = await generateQuestions('Flutter PostgreSQL', 3, PracticeMode.INTERVIEW, 'vi-VN');
    assert.equal(result.promptVersion, 'question-generation.v3.vi');
    assert.match(result.questions[0].prompt, /Dựa trên|Hãy/);
  } finally {
    if (previous === undefined) delete process.env.AI_PROVIDER;
    else process.env.AI_PROVIDER = previous;
  }
});

test('local presentation prompts stay Vietnamese, are distinct and cite only a relevant source page', async () => {
  const previous = process.env.AI_PROVIDER;
  process.env.AI_PROVIDER = 'local-v1';
  try {
    const result = await generateQuestions('Đề xuất giảm độ trễ bằng Redis caching và đo p95.', 10, PracticeMode.PRESENTATION, 'vi', {
      sourcePages: [{ page: 4, text: 'Đề xuất giảm độ trễ bằng Redis caching và theo dõi p95.' }, { page: 9, text: 'Kế hoạch tuyển dụng và vận hành.' }],
    });
    assert.equal(result.questions.length, 10);
    assert.equal(new Set(result.questions.map((question) => question.prompt)).size, 10);
    assert.ok(result.questions.every((question) => question.sourcePage === 4));
    assert.ok(result.questions.some((question) => /khán giả|người nghe/i.test(question.prompt)));
  } finally {
    if (previous === undefined) delete process.env.AI_PROVIDER;
    else process.env.AI_PROVIDER = previous;
  }
});

test('external question provider requires current consent and minimizes personal data', async () => {
  const previous = {
    AI_PROVIDER: process.env.AI_PROVIDER,
    AI_API_URL: process.env.AI_API_URL,
    AI_API_KEY: process.env.AI_API_KEY,
  };
  const originalFetch = globalThis.fetch;
  process.env.AI_PROVIDER = 'json-http';
  process.env.AI_API_URL = 'https://ai.example.test/questions';
  process.env.AI_API_KEY = 'test-key';
  let calls = 0;
  let postedBody = '';
  globalThis.fetch = (async (_url, init) => {
    calls += 1;
    postedBody = String(init?.body);
    return new Response(JSON.stringify({ result: { questions: [
      { prompt: 'Explain the Redis caching proposal.', category: 'content', difficulty: 'MEDIUM' },
    ] } }), { status: 200 });
  }) as typeof fetch;
  try {
    const optedOut = await generateQuestions('Candidate Name candidate@example.com used Redis.', 1, PracticeMode.INTERVIEW, 'en', {
      useGemini: false,
      knownNames: ['Candidate Name'],
    });
    assert.equal(optedOut.provider, 'local-v1');
    assert.equal(calls, 0);

    const consented = await generateQuestions('Candidate Name candidate@example.com used Redis.', 1, PracticeMode.INTERVIEW, 'en', {
      useGemini: true,
      knownNames: ['Candidate Name'],
    });
    assert.equal(consented.provider, 'json-http');
    assert.equal(calls, 1);
    assert.doesNotMatch(postedBody, /Candidate Name|candidate@example.com/);
  } finally {
    globalThis.fetch = originalFetch;
    if (previous.AI_PROVIDER === undefined) delete process.env.AI_PROVIDER; else process.env.AI_PROVIDER = previous.AI_PROVIDER;
    if (previous.AI_API_URL === undefined) delete process.env.AI_API_URL; else process.env.AI_API_URL = previous.AI_API_URL;
    if (previous.AI_API_KEY === undefined) delete process.env.AI_API_KEY; else process.env.AI_API_KEY = previous.AI_API_KEY;
  }
});

test('Gemini question generation is gated by learner consent and validates the structured question list', async () => {
  const previous = { AI_PROVIDER: process.env.AI_PROVIDER, GEMINI_API_KEY: process.env.GEMINI_API_KEY };
  const originalFetch = globalThis.fetch;
  process.env.AI_PROVIDER = 'gemini';
  process.env.GEMINI_API_KEY = 'test-only-secret';
  let prompt = '';
  globalThis.fetch = (async (_url, init) => {
    const body = JSON.parse(String(init?.body));
    prompt = body.contents[0].parts[0].text;
    return new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: JSON.stringify({ questions: [
        { prompt: 'Hãy mô tả một quyết định kỹ thuật.', category: 'architecture', difficulty: 'MEDIUM' },
        { prompt: 'Làm thế nào kiểm thử thay đổi?', category: 'testing', difficulty: 'EASY' },
      ] }) }] } }], usageMetadata: { promptTokenCount: 40, candidatesTokenCount: 22 },
    }), { status: 200 });
  }) as typeof fetch;
  try {
    const result = await generateQuestions('Candidate Name candidate@example.com used Flutter.', 2, PracticeMode.INTERVIEW, 'vi', { useGemini: true, knownNames: ['Candidate Name'] });
    assert.equal(result.provider, 'gemini');
    assert.equal(result.questions.length, 2);
    assert.doesNotMatch(prompt, /Candidate Name|candidate@example.com/);

    const local = await generateQuestions('Flutter and PostgreSQL', 2, PracticeMode.INTERVIEW, 'vi', { useGemini: false });
    assert.equal(local.provider, 'local-v1');
  } finally {
    globalThis.fetch = originalFetch;
    if (previous.AI_PROVIDER === undefined) delete process.env.AI_PROVIDER; else process.env.AI_PROVIDER = previous.AI_PROVIDER;
    if (previous.GEMINI_API_KEY === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = previous.GEMINI_API_KEY;
  }
});
