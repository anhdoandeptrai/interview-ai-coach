import { z } from 'zod';
import { readFile } from 'node:fs/promises';
import { callJsonAi } from './http-provider';
import { rubricScoringProvider } from './scoring-provider';
import { normalizeScoreLanguage, SCORE_VERSION } from './score-engine';

const evaluationSchema = z.object({
  score: z.number().int().min(0).max(100),
  scoreVersion: z.string().min(1).max(64).default(SCORE_VERSION),
  breakdown: z.array(z.object({
    key: z.string().min(1).max(64),
    label: z.string().min(1).max(120),
    score: z.number().int().min(0).max(100),
    weight: z.number().int().min(0).max(100),
    evidence: z.string().min(1).max(300),
  })).max(8).default([]),
  summary: z.string().min(1).max(2000),
  strengths: z.array(z.string().min(1).max(300)).max(5),
  improvements: z.array(z.string().min(1).max(300)).max(5),
});

export type EvaluationInput = { prompt: string; response: string }[];
export type EvaluationResult = z.infer<typeof evaluationSchema> & { provider: string; model: string; promptVersion: string; inputTokens: number; outputTokens: number; estimatedCostMicros: number };

const learnedModelSchema = z.object({
  modelVersion: z.string().min(1),
  weights: z.object({ intercept: z.number(), responseLength: z.number(), evidence: z.number(), structure: z.number(), specificity: z.number() }),
});

function learnedFeatures(text: string) {
  const normalized = text.replace(/\s+/g, ' ').trim();
  const sentences = normalized.split(/[.!?]+/).map((part) => part.trim()).filter(Boolean);
  return {
    responseLength: Math.min(normalized.length / 1600, 1),
    evidence: /(built|created|designed|led|implemented|improved|measured|delivered|xây dựng|thiết kế|triển khai|đo lường)/i.test(normalized) ? 1 : 0,
    structure: Math.min(sentences.length / 5, 1),
    specificity: Math.min((normalized.match(/\b\d+(?:\.\d+)?\b/g) ?? []).length / 3, 1),
  };
}

async function evaluateWithLearnedFile(answers: EvaluationInput, language = 'en'): Promise<EvaluationResult> {
  const modelPath = process.env.SCORING_MODEL_PATH;
  if (!modelPath) throw new Error('SCORING_MODEL_PATH_NOT_CONFIGURED');
  const model = learnedModelSchema.parse(JSON.parse(await readFile(modelPath, 'utf8')));
  const predictions = answers.map((answer) => {
    const features = learnedFeatures(answer.response);
    return Math.max(0, Math.min(100, model.weights.intercept + model.weights.responseLength * features.responseLength + model.weights.evidence * features.evidence + model.weights.structure * features.structure + model.weights.specificity * features.specificity));
  });
  const score = Math.round((predictions.reduce((sum, value) => sum + value, 0) / Math.max(predictions.length, 1)) * 100) / 100;
  const isVietnamese = normalizeScoreLanguage(language) === 'vi';
  const validated = evaluationSchema.parse({
    score: Math.round(score),
    scoreVersion: model.modelVersion,
    breakdown: [{ key: 'learned-content', label: isVietnamese ? 'Mô hình nội dung đã học' : 'Learned content model', score: Math.round(score), weight: 100, evidence: isVietnamese ? `Dự đoán bởi ${model.modelVersion}; cần đối chiếu với rubric.v1 trước khi chứng nhận.` : `Predicted by ${model.modelVersion}; validate against rubric.v1 before certification.` }],
    summary: isVietnamese ? `Mô hình ${model.modelVersion} tạo điểm nội dung ${Math.round(score)}/100.` : `Candidate model ${model.modelVersion} produced a content score of ${Math.round(score)}/100.`,
    strengths: score >= 70 ? [isVietnamese ? 'Mô hình đã nhận diện được các tín hiệu hữu ích trong câu trả lời.' : 'The learned content model detected useful answer signals.'] : [],
    improvements: score < 70 ? [isVietnamese ? 'Bổ sung bằng chứng cụ thể, cấu trúc và kết quả có thể đo lường.' : 'Add specific evidence, structure and measurable outcomes.'] : [],
  });
  const inputTokens = Math.ceil(answers.reduce((total, answer) => total + answer.prompt.length + answer.response.length, 0) / 4);
  return { ...validated, provider: 'learned-file', model: model.modelVersion, promptVersion: `answer-evaluation.v1.${normalizeScoreLanguage(language)}`, inputTokens, outputTokens: Math.ceil(JSON.stringify(validated).length / 4), estimatedCostMicros: 0 };
}

export async function evaluateAnswers(answers: EvaluationInput, language = 'en'): Promise<EvaluationResult> {
  const provider = process.env.SCORING_PROVIDER ?? (process.env.AI_PROVIDER === 'json-http' ? 'json-http' : 'rubric.v1');
  if (provider === 'learned-file') return evaluateWithLearnedFile(answers, language);
  if (provider === 'json-http' || provider === 'learned-json-http') {
    const remote = await callJsonAi('answer-evaluation', { language: normalizeScoreLanguage(language), answers: answers.map((answer) => ({ prompt: answer.prompt.slice(0, 2000), response: answer.response.slice(0, 6000) })) }, provider === 'learned-json-http'
      ? { endpoint: process.env.SCORING_API_URL, apiKey: process.env.SCORING_API_KEY, model: process.env.SCORING_MODEL ?? 'interview-coach-learned-v1' }
      : undefined);
    const validated = evaluationSchema.parse(remote.result);
    return { ...validated, provider, model: remote.model, promptVersion: `answer-evaluation.v1.${normalizeScoreLanguage(language)}`, inputTokens: remote.inputTokens, outputTokens: remote.outputTokens, estimatedCostMicros: remote.estimatedCostMicros };
  }
  if (provider !== 'rubric.v1' && provider !== 'stub-for-contract-tests') throw new Error(`SCORING_PROVIDER_NOT_CONFIGURED:${provider}`);
  const validated = evaluationSchema.parse(rubricScoringProvider.score(answers, language));
  const inputTokens = Math.ceil(answers.reduce((total, answer) => total + answer.prompt.length + answer.response.length, 0) / 4);
  return { ...validated, provider: 'rubric.v1', model: 'rubric.v1', promptVersion: `answer-evaluation.v1.${normalizeScoreLanguage(language)}`, inputTokens, outputTokens: Math.ceil(JSON.stringify(validated).length / 4), estimatedCostMicros: 0 };
}
