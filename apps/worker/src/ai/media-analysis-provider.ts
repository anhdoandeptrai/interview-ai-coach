import { z } from 'zod';
import { callJsonAi } from './http-provider';

const mediaAnalysisSchema = z.object({
  status: z.enum(['READY', 'INSUFFICIENT_DATA']),
  reason: z.string().min(1).max(300),
  featureSetVersion: z.string().min(1).max(64),
  confidence: z.number().min(0).max(1),
  voice: z.object({
    speakingRateWpm: z.number().min(0).nullable(),
    pauseRatio: z.number().min(0).max(1).nullable(),
    fillerRate: z.number().min(0).max(1).nullable(),
  }).nullable(),
  nonVerbal: z.object({
    eyeContactRatio: z.number().min(0).max(1).nullable(),
    headPoseStability: z.number().min(0).max(1).nullable(),
    expressionRange: z.number().min(0).max(1).nullable(),
  }).nullable(),
});

export type MediaAnalysisInput = {
  modality: 'AUDIO' | 'VIDEO';
  mime: string;
  size: number;
  objectKey: string;
  consentVersion: string;
};

export type MediaAnalysisResult = z.infer<typeof mediaAnalysisSchema> & {
  provider: string;
  modelVersion: string;
};

export async function analyzeMedia(input: MediaAnalysisInput): Promise<MediaAnalysisResult> {
  const provider = process.env.MEDIA_ANALYZER ?? 'stub-for-contract-tests';
  if (provider === 'json-http') {
    const remote = await callJsonAi('media-analysis', {
      modality: input.modality,
      mime: input.mime,
      size: input.size,
      objectKey: input.objectKey,
      consentVersion: input.consentVersion,
    });
    const validated = mediaAnalysisSchema.parse(remote.result);
    return { ...validated, provider, modelVersion: remote.model };
  }
  if (provider !== 'stub-for-contract-tests') throw new Error(`MEDIA_ANALYZER_NOT_CONFIGURED:${provider}`);
  const validated = mediaAnalysisSchema.parse({
    status: 'INSUFFICIENT_DATA',
    reason: 'MODEL_NOT_CONFIGURED',
    featureSetVersion: 'features.pending.v1',
    confidence: 0,
    voice: null,
    nonVerbal: null,
    provider,
  });
  return { ...validated, provider, modelVersion: 'pending-media-model.v0' };
}
