import assert from 'node:assert/strict';
import test from 'node:test';
import { rubricScoringProvider } from './scoring-provider.js';

test('learned scoring can replace the rubric behind a stable provider seam', () => {
  const result = rubricScoringProvider.score([{ prompt: 'Tell me about your work.', response: 'I led a project and measured a 20% improvement.' }]);
  assert.equal(rubricScoringProvider.name, 'rubric');
  assert.equal(result.scoreVersion, rubricScoringProvider.version);
  assert.ok(result.breakdown.every((dimension) => dimension.evidence.length > 0));
});
