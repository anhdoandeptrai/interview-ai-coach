import assert from 'node:assert/strict';
import test from 'node:test';
import { analyzeMedia } from './media-analysis-provider.js';

test('media analyzer fails closed when a learned model is not configured', async () => {
  const previous = process.env.MEDIA_ANALYZER;
  delete process.env.MEDIA_ANALYZER;
  const result = await analyzeMedia({ modality: 'VIDEO', mime: 'video/mp4', size: 100, objectKey: 'users/test/video', consentVersion: 'media-consent.v1' });
  assert.equal(result.status, 'INSUFFICIENT_DATA');
  assert.equal(result.confidence, 0);
  if (previous === undefined) delete process.env.MEDIA_ANALYZER;
  else process.env.MEDIA_ANALYZER = previous;
});
