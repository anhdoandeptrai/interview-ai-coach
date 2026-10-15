import assert from 'node:assert/strict';
import test from 'node:test';
import { buildDeterministicEvaluation, buildMultimodalEvaluation, calculateWeightedScore, buildScoreBreakdown, facialExpressionVariation } from './score-engine.js';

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

test('multimodal Vietnamese scoring uses interview composition and accepts technical terms', () => {
  const result = buildMultimodalEvaluation([
    {
      prompt: 'Hãy mô tả một quyết định kỹ thuật.',
      response: 'Bối cảnh là API chậm. Tôi đã triển khai Redis caching để giảm latency 35%, sau đó theo dõi observability trong CI/CD.',
    },
  ], {
    featureSetVersion: 'realtime-coaching.v1',
    modelVersion: 'on-device-coaching.v1',
    durationMs: 120000,
    framesAnalyzed: 600,
    confidence: 0.9,
    voice: { speakingRateWpm: 135, pauseRatio: 0.2, fillerRate: 0.04 },
    nonVerbal: { eyeContactRatio: 0.8, headPoseStability: 0.85, expressionRange: 0.5 },
  }, 'INTERVIEW', 'vi');
  assert.equal(result.scoreVersion, 'multimodal.interview.vi.v2');
  assert.equal(result.scoreComposition?.contentWeight, 76);
  assert.equal(result.scoreComposition?.deliveryWeight, 24);
  assert.ok((result.scoreComposition?.deliveryScore ?? 0) > 0);
  assert.ok((result.scoreComposition?.deliveryScore ?? 101) <= 100);
  assert.equal(result.breakdown.reduce((total, item) => total + item.weight, 0), 100);
  assert.equal(result.scoreComposition?.status, 'READY');
});

test('low-confidence coaching keeps content score and marks delivery insufficient', () => {
  const result = buildMultimodalEvaluation([
    { prompt: 'Hãy mô tả một dự án.', response: 'Tôi triển khai Docker và đo lường kết quả.' },
  ], {
    featureSetVersion: 'realtime-coaching.v1',
    modelVersion: 'on-device-coaching.v1',
    durationMs: 90000,
    framesAnalyzed: 0,
    confidence: 0.1,
    voice: null,
    nonVerbal: null,
  }, 'PRESENTATION', 'vi');
  assert.equal(result.scoreComposition?.status, 'INSUFFICIENT_DATA');
  assert.equal(result.scoreComposition?.deliveryScore, null);
  assert.equal(result.scoreComposition?.contentWeight, 100);
  assert.equal(result.scoreComposition?.deliveryWeight, 0);
  assert.equal(result.scoreVersion, 'rubric.presentation.v1');
  assert.match(result.summary, /chưa đủ/i);
});

test('voice-only coaching contributes its intended share without camera confidence', () => {
  const result = buildMultimodalEvaluation([
    { prompt: 'Hãy nêu thông điệp chính.', response: 'Thông điệp chính là giảm độ trễ 30% theo số liệu p95.' },
  ], {
    featureSetVersion: 'realtime-coaching.v2', modelVersion: 'on-device', durationMs: 60000,
    framesAnalyzed: 0, confidence: 0,
    voice: { speakingRateWpm: 135, pauseRatio: 0.2, fillerRate: 0.05 }, nonVerbal: null,
  }, 'PRESENTATION', 'vi');
  assert.equal(result.scoreComposition?.status, 'READY');
  assert.equal(result.scoreComposition?.deliveryWeight, 5);
  assert.equal(result.scoreComposition?.contentWeight, 95);
  assert.equal(result.scoreComposition?.deliveryScore, 88);
  assert.equal(result.breakdown.reduce((total, item) => total + item.weight, 0), 100);
});

test('a single face signal does not receive the full delivery weight', () => {
  const result = buildMultimodalEvaluation([], {
    featureSetVersion: 'realtime-coaching.v2', modelVersion: 'on-device', durationMs: 60000,
    framesAnalyzed: 10, confidence: 0.5,
    voice: null, nonVerbal: { eyeContactRatio: 0.8 },
  }, 'INTERVIEW', 'vi');
  assert.equal(result.scoreComposition?.deliveryWeight, 8);
  assert.equal(result.scoreComposition?.contentWeight, 92);
  assert.equal(result.breakdown.find((item) => item.key === 'eye-contact')?.weight, 8);
});

test('presentation content rubric uses audience language and presentation flow criteria', () => {
  const result = buildDeterministicEvaluation([
    { prompt: 'Trình bày luận điểm.', response: 'Thông điệp chính dành cho khán giả là giảm 30% độ trễ. Đầu tiên đo p95, tiếp theo triển khai cache, cuối cùng so sánh số liệu.' },
  ], 'vi', 'PRESENTATION');
  assert.equal(result.scoreVersion, 'rubric.presentation.v1');
  assert.equal(result.breakdown.find((item) => item.key === 'specificity')?.label, 'Luận điểm và bằng chứng');
  assert.equal(result.breakdown.find((item) => item.key === 'structure')?.label, 'Mạch trình bày');
});

test('presentation rubric preserves English labels and feedback', () => {
  const result = buildDeterministicEvaluation([
    { prompt: 'State your main point.', response: 'The key message for the audience is a 30% latency reduction. First measure p95, next deploy the cache, finally compare the results.' },
  ], 'en', 'PRESENTATION');
  assert.equal(result.scoreVersion, 'rubric.presentation.v1');
  assert.equal(result.breakdown.find((item) => item.key === 'specificity')?.label, 'Claims and evidence');
  assert.equal(result.breakdown.find((item) => item.key === 'structure')?.label, 'Presentation flow');
  assert.match(result.summary, /You addressed every prompt/);
});

test('on-device expression distribution feeds the existing delivery expression-range formula', () => {
  const base = {
    featureSetVersion: 'realtime-coaching.v2',
    modelVersion: 'on-device-coaching.v2-fer7-fer2013-v1',
    durationMs: 120000,
    framesAnalyzed: 600,
    confidence: 0.9,
    voice: { speakingRateWpm: 135, pauseRatio: 0.2, fillerRate: 0.04 },
    nonVerbal: { eyeContactRatio: 0.8, headPoseStability: 0.85, expressionRange: 1 },
  };
  const stableNeutral = buildMultimodalEvaluation([], {
    ...base,
    facialExpressions: {
      distribution: { angry: 0, disgust: 0, fear: 0, happy: 0, sad: 0, surprise: 0, neutral: 1 },
      sampleCount: 25,
      meanConfidence: 0.8,
      modelVersion: 'fer-fer2013-quantized.v1',
    },
  }, 'INTERVIEW', 'vi');
  const varied = buildMultimodalEvaluation([], {
    ...base,
    facialExpressions: {
      distribution: { angry: 1 / 7, disgust: 1 / 7, fear: 1 / 7, happy: 1 / 7, sad: 1 / 7, surprise: 1 / 7, neutral: 1 / 7 },
      sampleCount: 25,
      meanConfidence: 0.8,
      modelVersion: 'fer-fer2013-quantized.v1',
    },
  }, 'INTERVIEW', 'vi');

  const stableDimension = stableNeutral.breakdown.find((item) => item.key === 'expression-range');
  const variedDimension = varied.breakdown.find((item) => item.key === 'expression-range');
  assert.equal(facialExpressionVariation(stableNeutralSummary()), 0);
  assert.equal(stableNeutral.scoreVersion, 'multimodal.interview.vi.v3');
  assert.equal(stableDimension?.score, 0);
  assert.equal(variedDimension?.score, 100);
  assert.equal(stableNeutral.scoreComposition?.contentScore, varied.scoreComposition?.contentScore);
  assert.ok((varied.scoreComposition?.deliveryScore ?? 0) > (stableNeutral.scoreComposition?.deliveryScore ?? 0));
  assert.match(stableDimension?.evidence ?? '', /không suy diễn cảm xúc bên trong/i);
});

test('expression score stays unavailable with too few or low-confidence samples', () => {
  const summary = stableNeutralSummary();
  assert.equal(facialExpressionVariation({ ...summary, facialExpressions: { ...summary.facialExpressions, sampleCount: 4 } }), null);
  assert.equal(facialExpressionVariation({ ...summary, facialExpressions: { ...summary.facialExpressions, meanConfidence: 0.54 } }), null);
});

test('realtime-coaching.v2 never falls back to the legacy scalar expression range', () => {
  const result = buildMultimodalEvaluation([], {
    ...stableNeutralSummary(),
    facialExpressions: { ...stableNeutralSummary().facialExpressions, sampleCount: 4 },
    nonVerbal: { eyeContactRatio: 0.8, headPoseStability: 0.85, expressionRange: 1 },
  }, 'INTERVIEW', 'vi');
  assert.equal(result.breakdown.some((item) => item.key === 'expression-range'), false);
  assert.equal(result.scoreComposition?.status, 'READY');
});

test('backend keeps coverage deterministic while accepting Gemini ratings for other content dimensions', () => {
  const result = buildMultimodalEvaluation([
    { prompt: 'Câu hỏi 1', response: 'Đã trả lời.' },
    { prompt: 'Câu hỏi 2', response: '' },
  ], { featureSetVersion: 'realtime-coaching.v2', modelVersion: 'none', durationMs: 0, framesAnalyzed: 0, confidence: 0 }, 'INTERVIEW', 'vi', {
    dimensions: {
      specificity: { score: 90, evidence: 'Có ví dụ cụ thể.' },
      structure: { score: 80, evidence: 'Có thứ tự rõ.' },
      clarity: { score: 70, evidence: 'Dễ theo dõi.' },
      concision: { score: 60, evidence: 'Có thể ngắn hơn.' },
    },
    summary: 'Nhận xét theo nội dung.',
  });
  assert.equal(result.breakdown.find((item) => item.key === 'coverage')?.score, 50);
  assert.equal(result.breakdown.find((item) => item.key === 'specificity')?.score, 90);
  assert.equal(result.score, 70);
});

function stableNeutralSummary() {
  return {
    featureSetVersion: 'realtime-coaching.v2',
    modelVersion: 'on-device-coaching.v2-fer7-fer2013-v1',
    durationMs: 120000,
    framesAnalyzed: 600,
    confidence: 0.9,
    facialExpressions: {
      distribution: { angry: 0, disgust: 0, fear: 0, happy: 0, sad: 0, surprise: 0, neutral: 1 },
      sampleCount: 25,
      meanConfidence: 0.8,
      modelVersion: 'fer-fer2013-quantized.v1',
    },
  };
}
