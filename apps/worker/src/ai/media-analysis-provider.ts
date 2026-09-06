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
  buffer?: Uint8Array;
  mediaUrl?: string;
};

export type MediaAnalysisResult = z.infer<typeof mediaAnalysisSchema> & {
  provider: string;
  modelVersion: string;
};

function hasAscii(buffer: Uint8Array | undefined, value: string, offset = 0) {
  if (!buffer || offset + value.length > buffer.length) return false;
  return [...value].every((character, index) => buffer[offset + index] === character.charCodeAt(0));
}

function localCaptureAnalysis(input: MediaAnalysisInput): MediaAnalysisResult {
  const minimumBytes = input.modality === 'VIDEO' ? 32 * 1024 : 8 * 1024;
  if (input.size < minimumBytes) {
    return {
      status: 'INSUFFICIENT_DATA',
      reason: 'CAPTURE_TOO_SMALL_TO_ANALYZE',
      featureSetVersion: 'capture-quality.v1',
      confidence: 0.05,
      voice: null,
      nonVerbal: null,
      provider: 'local-heuristic-v1',
      modelVersion: 'local-capture-quality.v1',
    };
  }

  const validContainer = input.modality === 'AUDIO'
    ? (input.mime.includes('wav') ? hasAscii(input.buffer, 'RIFF', 0) && hasAscii(input.buffer, 'WAVE', 8) : true)
    : (input.mime.includes('mp4') ? Boolean(input.buffer && [...Array(Math.max(0, Math.min(input.buffer.length, 256) - 3))].some((_, index) => hasAscii(input.buffer, 'ftyp', index))) : true);
  if (!validContainer) {
    return {
      status: 'INSUFFICIENT_DATA',
      reason: 'CAPTURE_CONTAINER_INVALID',
      featureSetVersion: 'capture-quality.v1',
      confidence: 0.15,
      voice: null,
      nonVerbal: null,
      provider: 'local-heuristic-v1',
      modelVersion: 'local-capture-quality.v1',
    };
  }

  // This zero-cost local analyzer validates the uploaded capture and exposes
  // conservative readiness. It deliberately does not invent emotion, gaze or
  // speech metrics; those remain available to a reviewed voice/vision model.
  return {
    status: 'READY',
    reason: 'CAPTURE_VALIDATED_AWAITING_VOICE_VISION_MODEL',
    featureSetVersion: 'capture-quality.v1',
    confidence: input.buffer ? 0.35 : 0.2,
    voice: null,
    nonVerbal: null,
    provider: 'local-heuristic-v1',
    modelVersion: 'local-capture-quality.v1',
  };
}

export async function analyzeMedia(input: MediaAnalysisInput): Promise<MediaAnalysisResult> {
  const provider = process.env.MEDIA_ANALYZER ?? 'stub-for-contract-tests';
  if (provider === 'json-http') {
    const remote = await callJsonAi('media-analysis', {
      modality: input.modality,
      mime: input.mime,
      size: input.size,
      objectKey: input.objectKey,
      consentVersion: input.consentVersion,
      ...(input.mediaUrl ? { mediaUrl: input.mediaUrl } : {}),
    }, { timeoutMs: Number(process.env.MEDIA_AI_TIMEOUT_MS ?? process.env.AI_TIMEOUT_MS ?? 120000) });
    const validated = mediaAnalysisSchema.parse(remote.result);
    return { ...validated, provider, modelVersion: remote.model };
  }
  if (provider === 'local-heuristic-v1') return localCaptureAnalysis(input);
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
