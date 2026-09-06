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

test('Vietnamese evaluation localizes rubric labels and feedback', () => {
  const result = buildDeterministicEvaluation([
    { prompt: 'Hãy kể về một dự án.', response: 'Bối cảnh là API chậm. Tôi đã triển khai cache và giảm 35% độ trễ.' },
  ], 'vi');
  assert.equal(result.breakdown[0].label, 'Mức độ trả lời');
  assert.match(result.summary, /Bạn đã trả lời|Hãy trả lời/);
  assert.ok(result.improvements.every((item) => !item.includes('Improve')));
});
