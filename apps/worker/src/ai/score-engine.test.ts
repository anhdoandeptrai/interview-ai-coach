import assert from 'node:assert/strict';
import test from 'node:test';
import { buildDeterministicEvaluation, calculateWeightedScore, buildScoreBreakdown } from './score-engine.js';

test('rubric v1 is transparent and weighted to 100', () => {
  const breakdown = buildScoreBreakdown([
    { prompt: 'Tell me about a project.', response: '' },
    { prompt: 'What was the result?', response: '' },
  ]);
  assert.equal(breakdown.reduce((total, item) => total + item.weight, 0), 100);
  assert.equal(calculateWeightedScore(breakdown), 0);
});

test('specific, structured evidence scores higher than an empty answer', () => {
  const result = buildDeterministicEvaluation([
    {
      prompt: 'Tell me about a project.',
      response: 'Situation: our API was slow. I designed and implemented a cache. The result was a 35% reduction in latency, measured over two weeks.',
    },
  ]);
  assert.equal(result.scoreVersion, 'rubric.v1');
  assert.ok(result.score > 50);
  assert.equal(result.breakdown.length, 5);
  assert.ok(result.strengths.length > 0);
});
