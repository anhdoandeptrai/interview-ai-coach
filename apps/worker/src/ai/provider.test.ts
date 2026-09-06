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
    assert.equal(result.promptVersion, 'question-generation.v2.vi');
    assert.match(result.questions[0].prompt, /Dựa trên|Hãy/);
  } finally {
    if (previous === undefined) delete process.env.AI_PROVIDER;
    else process.env.AI_PROVIDER = previous;
  }
});
