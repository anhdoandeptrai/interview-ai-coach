import { z } from 'zod';
import { readFile } from 'node:fs/promises';
import { callGeminiJson, minimizePersonalData } from '@interview/ai-provider';
import { callJsonAi } from './http-provider';
import { rubricScoringProvider } from './scoring-provider';
import { buildMultimodalEvaluation, normalizeScoreLanguage, SCORE_VERSION, type CoachingSummary, type ContentAssessment, type PracticeMode } from './score-engine';

const evaluationSchema = z.object({
  score: z.number().int().min(0).max(100),
  scoreVersion: z.string().min(1).max(64).default(SCORE_VERSION),
  breakdown: z.array(z.object({
    key: z.string().min(1).max(64),
    label: z.string().min(1).max(120),
    score: z.number().int().min(0).max(100),
    weight: z.number().int().min(0).max(100),
    evidence: z.string().min(1).max(300),
  })).max(16).default([]),
  summary: z.string().min(1).max(2000),
  strengths: z.array(z.string().min(1).max(300)).max(5),
  improvements: z.array(z.string().min(1).max(300)).max(5),
  confidence: z.number().min(0).max(1).optional(),
  scoreComposition: z.object({
    contentWeight: z.number().int().min(0).max(100),
    deliveryWeight: z.number().int().min(0).max(100),
    targetContentWeight: z.number().int().min(0).max(100).optional(),
    targetDeliveryWeight: z.number().int().min(0).max(100).optional(),
    contentScore: z.number().min(0).max(100),
    deliveryScore: z.number().min(0).max(100).nullable(),
    finalScore: z.number().min(0).max(100),
    status: z.enum(['READY', 'INSUFFICIENT_DATA']),
  }).optional(),
});

export type EvaluationInput = { prompt: string; response: string }[];
export type EvaluationResult = z.infer<typeof evaluationSchema> & { provider: string; model: string; promptVersion: string; inputTokens: number; outputTokens: number; estimatedCostMicros: number | null };

const contentAssessmentSchema = z.object({
  dimensions: z.object({
    specificity: z.object({ score: z.number().int().min(0).max(100), evidence: z.string().min(1).max(300) }),
    structure: z.object({ score: z.number().int().min(0).max(100), evidence: z.string().min(1).max(300) }),
    clarity: z.object({ score: z.number().int().min(0).max(100), evidence: z.string().min(1).max(300) }),
    concision: z.object({ score: z.number().int().min(0).max(100), evidence: z.string().min(1).max(300) }),
  }),
  summary: z.string().min(1).max(1000),
  strengths: z.array(z.string().min(1).max(300)).max(5),
  improvements: z.array(z.string().min(1).max(300)).max(5),
});

const geminiContentSchema = {
  type: 'OBJECT',
  properties: {
    dimensions: {
      type: 'OBJECT',
      properties: Object.fromEntries(['specificity', 'structure', 'clarity', 'concision'].map((key) => [key, {
        type: 'OBJECT', properties: { score: { type: 'INTEGER' }, evidence: { type: 'STRING' } }, required: ['score', 'evidence'],
      }])),
      required: ['specificity', 'structure', 'clarity', 'concision'],
    },
    summary: { type: 'STRING' },
    strengths: { type: 'ARRAY', items: { type: 'STRING' } },
    improvements: { type: 'ARRAY', items: { type: 'STRING' } },
  },
  required: ['dimensions', 'summary', 'strengths', 'improvements'],
};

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

export async function evaluateAnswers(answers: EvaluationInput, language = 'en', mode: PracticeMode = 'INTERVIEW', coachingSummary?: CoachingSummary, options: { useGemini?: boolean; knownNames?: string[] } = {}): Promise<EvaluationResult> {
  const normalizedLanguage = normalizeScoreLanguage(language);
  const configuredProvider = process.env.SCORING_PROVIDER ?? (process.env.AI_PROVIDER === 'gemini' ? 'gemini' : process.env.AI_PROVIDER === 'json-http' ? 'json-http' : 'rubric.v1');
  if (configuredProvider === 'gemini' && options.useGemini) {
    const safeAnswers = answers.map((answer) => ({
      prompt: minimizePersonalData(answer.prompt.slice(0, 2000), options.knownNames),
      response: minimizePersonalData(answer.response.slice(0, 6000), options.knownNames),
    }));
    const remote = await callGeminiJson({
      schema: geminiContentSchema,
      parse: (value) => contentAssessmentSchema.parse(value),
      prompt: [
        normalizedLanguage === 'vi'
          ? `Đánh giá nội dung câu trả lời luyện ${mode === 'PRESENTATION' ? 'thuyết trình' : 'phỏng vấn'} bằng tiếng Việt, công bằng và dựa trên bằng chứng trong văn bản.`
          : `Assess this ${mode === 'PRESENTATION' ? 'presentation' : 'interview'} practice in English, fairly and only from textual evidence.`,
        mode === 'PRESENTATION'
          ? normalizedLanguage === 'vi'
            ? 'Ưu tiên luận điểm, bằng chứng, mạch trình bày, chuyển ý, độ dễ hiểu với khán giả và thông điệp kết thúc.'
            : 'Prioritize claims, evidence, presentation flow, transitions, audience clarity and the closing takeaway.'
          : normalizedLanguage === 'vi'
            ? 'Ưu tiên tính cụ thể, bằng chứng, cấu trúc tình huống-hành động-kết quả, độ rõ và tính cô đọng.'
            : 'Prioritize specific evidence, situation-action-result structure, clarity and concision.',
        normalizedLanguage === 'vi'
          ? 'Chỉ chấm specificity, structure, clarity, concision từ 0 đến 100. Không chấm mức độ đã trả lời; coverage do hệ thống tính. Không đưa ra suy đoán về cảm xúc, tính cách, giọng nói hay khuôn mặt.'
          : 'Score only specificity, structure, clarity and concision from 0 to 100. Do not score coverage; the system calculates it. Do not infer emotion, personality, voice or facial traits.',
        normalizedLanguage === 'vi'
          ? 'Evidence phải là nhận xét ngắn gọn được hỗ trợ bởi câu trả lời; không bịa chi tiết. Trả về đúng schema JSON.'
          : 'Evidence must be a concise observation supported by the answer. Do not invent facts. Return the exact JSON schema.',
        `Chế độ: ${mode}. Câu hỏi và câu trả lời:\n${JSON.stringify(safeAnswers)}`,
      ].join('\n\n'),
    });
    const assessment = remote.value as ContentAssessment;
    const emptySummary: CoachingSummary = coachingSummary ?? {
      featureSetVersion: 'realtime-coaching.v2', modelVersion: 'none', durationMs: 0, framesAnalyzed: 0, confidence: 0,
    };
    const scored = evaluationSchema.parse(buildMultimodalEvaluation(answers, emptySummary, mode, normalizedLanguage, assessment));
    return {
      ...scored,
      scoreVersion: `gemini.multimodal.${mode.toLowerCase()}.${normalizedLanguage}.v2`,
      provider: 'gemini',
      model: remote.model,
      promptVersion: `answer-content.${mode.toLowerCase()}.${normalizedLanguage}.v2`,
      inputTokens: remote.inputTokens,
      outputTokens: remote.outputTokens,
      estimatedCostMicros: null,
    };
  }
  const requiresExternalConsent = ['gemini', 'json-http', 'learned-json-http'].includes(configuredProvider);
  const provider = requiresExternalConsent && !options.useGemini
    ? 'rubric.v1'
    : configuredProvider === 'gemini' ? 'rubric.v1' : configuredProvider;
  if (provider === 'learned-file') return evaluateWithLearnedFile(answers, language);
  if (provider === 'json-http' || provider === 'learned-json-http') {
    const remoteCoachingSummary = coachingSummary
      ? { ...coachingSummary, facialExpressions: undefined }
      : undefined;
    const safeAnswers = answers.map((answer) => ({
      prompt: minimizePersonalData(answer.prompt.slice(0, 2000), options.knownNames),
      response: minimizePersonalData(answer.response.slice(0, 6000), options.knownNames),
    }));
    const remote = await callJsonAi('answer-evaluation', { language: normalizedLanguage, mode, scoringPolicy: normalizedLanguage === 'vi' ? 'vi-mixed-technical.v1' : 'en-interview-presentation.v1', answers: safeAnswers, ...(coachingSummary ? { coachingSummary: remoteCoachingSummary } : {}) }, provider === 'learned-json-http'
      ? { endpoint: process.env.SCORING_API_URL, apiKey: process.env.SCORING_API_KEY, model: process.env.SCORING_MODEL ?? 'interview-coach-learned-v1' }
      : undefined);
    const validated = evaluationSchema.parse(remote.result);
    return { ...validated, provider, model: remote.model, promptVersion: `multimodal.${mode.toLowerCase()}.${normalizedLanguage}.v2`, inputTokens: remote.inputTokens, outputTokens: remote.outputTokens, estimatedCostMicros: remote.estimatedCostMicros };
  }
  if (provider !== 'rubric.v1' && provider !== 'stub-for-contract-tests') throw new Error(`SCORING_PROVIDER_NOT_CONFIGURED:${provider}`);
  const validated = evaluationSchema.parse(rubricScoringProvider.score(answers, normalizedLanguage, mode, coachingSummary));
  const inputTokens = Math.ceil(answers.reduce((total, answer) => total + answer.prompt.length + answer.response.length, 0) / 4);
  return { ...validated, provider: coachingSummary ? 'multimodal.rubric.v1' : 'rubric.v1', model: coachingSummary ? 'multimodal.rubric.v1' : 'rubric.v1', promptVersion: coachingSummary ? `multimodal.${mode.toLowerCase()}.${normalizedLanguage}.v2` : `answer-evaluation.v1.${normalizedLanguage}`, inputTokens, outputTokens: Math.ceil(JSON.stringify(validated).length / 4), estimatedCostMicros: 0 };
}
