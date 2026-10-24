import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { createHash } from 'node:crypto';
import request from 'supertest';
import { AppModule } from '../src/app.module';

jest.setTimeout(120_000);

function createPdfFixture() {
  const stream = 'BT /F1 18 Tf 72 720 Td (Redis caching CI/CD observability) Tj ET';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xrefOffset = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.slice(1).map((offset) => `${String(offset).padStart(10, '0')} 00000 n `).join('\n');
  pdf += `\ntrailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf);
}

const wait = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds));

async function waitFor<T>(read: () => Promise<T>, ready: (value: T) => boolean, label: string) {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const value = await read();
    if (ready(value)) return value;
    await wait(500);
  }
  throw new Error(`${label} did not become ready within 30 seconds`);
}

describe('Practice session', () => {
  let app: INestApplication;
  const email = `practice-${Date.now()}@example.local`;
  const otherEmail = `practice-other-${Date.now()}@example.local`;
  const password = 'practice-password-123';
  let accessToken = '';
  let otherAccessToken = '';
  let sessionId = '';
  let questionId = '';
  const runId = Date.now();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });

  afterAll(async () => app.close());

  it('creates a question set, autosaves idempotently and completes a session', async () => {
    await request(app.getHttpServer()).post('/api/v1/auth/register').send({ email, password, displayName: 'Practice Learner' }).expect(201);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password }).expect(201);
    accessToken = login.body.accessToken;
    await request(app.getHttpServer()).post('/api/v1/auth/register').send({ email: otherEmail, password, displayName: 'Other Learner' }).expect(201);
    const otherLogin = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email: otherEmail, password }).expect(201);
    otherAccessToken = otherLogin.body.accessToken;
    const settings = await request(app.getHttpServer()).patch('/api/v1/me/settings').set('Authorization', `Bearer ${accessToken}`).send({ geminiTextConsent: true, facialScoringConsent: true }).expect(200);
    expect(settings.body.geminiTextConsent).toBe(true);
    expect(settings.body.geminiTextConsentVersion).toBe('external-text-ai.v1');
    expect(settings.body.geminiTextConsentedAt).toBeTruthy();
    expect(settings.body.facialScoringConsent).toBe(true);
    expect(settings.body.facialScoringConsentVersion).toBe('facial-scoring-consent.v2');
    await request(app.getHttpServer()).get('/api/v1/leaderboard').expect(200).expect((response) => {
      expect(Array.isArray(response.body)).toBe(true);
    });

    const pdf = createPdfFixture();
    const upload = await request(app.getHttpServer()).post('/api/v1/documents/upload-url').set('Authorization', `Bearer ${accessToken}`).send({ kind: 'PRESENTATION', filename: 'presentation.pdf', mime: 'application/pdf', size: pdf.length }).expect(201);
    const uploaded = await fetch(upload.body.uploadUrl, { method: 'PUT', headers: { 'Content-Type': 'application/pdf' }, body: pdf });
    expect(uploaded.ok).toBe(true);
    const sha256 = createHash('sha256').update(pdf).digest('hex');
    await request(app.getHttpServer()).post(`/api/v1/documents/${upload.body.documentId}/complete`).set('Authorization', `Bearer ${accessToken}`).send({ sha256 }).expect(201);
    const readyDocument = await waitFor(
      async () => (await request(app.getHttpServer()).get(`/api/v1/documents/${upload.body.documentId}`).set('Authorization', `Bearer ${accessToken}`).expect(200)).body,
      (value) => value.extractionStatus === 'READY',
      'document extraction',
    );
    expect(readyDocument.extractedPages?.length).toBeGreaterThan(0);
    expect(readyDocument.kind).toBe('PRESENTATION');
    await request(app.getHttpServer()).get('/api/v1/documents')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200)
      .expect((response) => {
        expect(response.body).toEqual(expect.arrayContaining([
          expect.objectContaining({ id: upload.body.documentId, kind: 'PRESENTATION' }),
        ]));
      });
    await request(app.getHttpServer()).post('/api/v1/question-sets/generate')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ documentId: upload.body.documentId, title: 'Wrong source kind', mode: 'INTERVIEW' })
      .expect(400)
      .expect((response) => {
        expect(response.body.code).toBe('PRACTICE_DOCUMENT_KIND_MISMATCH');
      });

    const generated = await request(app.getHttpServer()).post('/api/v1/question-sets/generate').set('Authorization', `Bearer ${accessToken}`).send({ documentId: upload.body.documentId, title: 'Presentation realtime E2E', questionCount: 3, mode: 'PRESENTATION', language: 'vi' }).expect(201);
    const generatedReady = await waitFor(
      async () => (await request(app.getHttpServer()).get(`/api/v1/question-sets/${generated.body.id}`).set('Authorization', `Bearer ${accessToken}`).expect(200)).body,
      (value) => value.status === 'READY',
      'question generation',
    );
    expect(generatedReady.language).toBe('vi');
    expect(generatedReady.questions[0].sourcePage).toBe(1);
    await request(app.getHttpServer()).post(`/api/v1/question-sets/${generated.body.id}/publish`).set('Authorization', `Bearer ${accessToken}`).expect(201);

    const englishSet = await request(app.getHttpServer()).post('/api/v1/question-sets').set('Authorization', `Bearer ${accessToken}`).send({
      title: 'English presentation practice',
      mode: 'PRESENTATION',
      language: 'en',
      questions: [{ prompt: 'How would you explain the main finding?', category: 'claims and evidence' }],
    }).expect(201);
    expect(englishSet.body.language).toBe('en');
    await request(app.getHttpServer()).post(`/api/v1/question-sets/${englishSet.body.id}/publish`).set('Authorization', `Bearer ${accessToken}`).expect(201);
    await request(app.getHttpServer()).post('/api/v1/practice/sessions').set('Authorization', `Bearer ${accessToken}`).send({ questionSetId: englishSet.body.id }).expect(201).expect((response) => {
      expect(response.body.questionSet.language).toBe('en');
    });

    const questionSet = await request(app.getHttpServer()).post('/api/v1/question-sets').set('Authorization', `Bearer ${accessToken}`).send({
      title: 'Backend interview fundamentals',
      questions: [{ prompt: 'How do you design a resilient API?', category: 'architecture', difficulty: 'MEDIUM' }, { prompt: 'How do you test a queue worker?', category: 'testing', difficulty: 'EASY' }],
    }).expect(201);
    expect(questionSet.body.status).toBe('DRAFT');
    questionId = questionSet.body.questions[0].id;

    await request(app.getHttpServer()).post(`/api/v1/question-sets/${questionSet.body.id}/publish`).set('Authorization', `Bearer ${accessToken}`).expect(201);
    const session = await request(app.getHttpServer()).post('/api/v1/practice/sessions').set('Authorization', `Bearer ${accessToken}`).send({ questionSetId: questionSet.body.id }).expect(201);
    sessionId = session.body.id;
    expect(session.body.status).toBe('IN_PROGRESS');

    await request(app.getHttpServer()).post(`/api/v1/practice/sessions/${sessionId}/coaching-summary`).set('Authorization', `Bearer ${accessToken}`).send({
      idempotencyKey: `${runId}-practice-coaching-summary`,
      featureSetVersion: 'realtime-coaching.v2',
      modelVersion: 'on-device-coaching.v2-fer7-fer2013-v1',
      durationMs: 120000,
      framesAnalyzed: 600,
      confidence: 0.82,
      voice: { speakingRateWpm: 132, pauseRatio: 0.18, fillerRate: 0.06 },
      nonVerbal: { eyeContactRatio: 0.71, headPoseStability: 0.84, expressionRange: 0.52 },
      facialExpressions: {
        distribution: { angry: 0.05, disgust: 0, fear: 0.05, happy: 0.35, sad: 0.05, surprise: 0.1, neutral: 0.4 },
        sampleCount: 42,
        meanConfidence: 0.78,
        modelVersion: 'fer-fer2013-quantized.v1',
      },
    }).expect(201).expect((response) => {
      expect(response.body.coachingStatus).toBe('READY');
      expect(response.body.coachingSummary.facialExpressions.sampleCount).toBe(42);
    });
    await request(app.getHttpServer()).post(`/api/v1/practice/sessions/${sessionId}/coaching-summary`).set('Authorization', `Bearer ${accessToken}`).send({
      idempotencyKey: `${runId}-practice-coaching-summary`,
      featureSetVersion: 'realtime-coaching.v2',
      modelVersion: 'on-device-coaching.v2-fer7-fer2013-v1',
      durationMs: 120000,
      framesAnalyzed: 600,
      confidence: 0.82,
      voice: { speakingRateWpm: 132, pauseRatio: 0.18, fillerRate: 0.06 },
      nonVerbal: { eyeContactRatio: 0.71, headPoseStability: 0.84, expressionRange: 0.52 },
      facialExpressions: {
        distribution: { angry: 0.05, disgust: 0, fear: 0.05, happy: 0.35, sad: 0.05, surprise: 0.1, neutral: 0.4 },
        sampleCount: 42,
        meanConfidence: 0.78,
        modelVersion: 'fer-fer2013-quantized.v1',
      },
    }).expect(201).expect((response) => {
      expect(response.body.id).toBe(sessionId);
      expect(response.body.coachingSummary.facialExpressions.distribution.happy).toBe(0.35);
    });

    const mutation = { idempotencyKey: `${runId}-practice-answer-001`, revision: 0, response: 'I use clear boundaries, timeouts, retries and observable failure states.' };
    const saved = await request(app.getHttpServer()).put(`/api/v1/practice/sessions/${sessionId}/answers/${questionId}`).set('Authorization', `Bearer ${accessToken}`).send(mutation).expect(200);
    expect(saved.body.answer.revision).toBe(1);
    const duplicate = await request(app.getHttpServer()).put(`/api/v1/practice/sessions/${sessionId}/answers/${questionId}`).set('Authorization', `Bearer ${accessToken}`).send(mutation).expect(200);
    expect(duplicate.body).toEqual(saved.body);

    await request(app.getHttpServer()).put(`/api/v1/practice/sessions/${sessionId}/answers/${questionId}`).set('Authorization', `Bearer ${accessToken}`).send({ ...mutation, idempotencyKey: `${runId}-practice-answer-002`, response: 'stale', revision: 0 }).expect(409);
    const completed = await request(app.getHttpServer()).post(`/api/v1/practice/sessions/${sessionId}/complete`).set('Authorization', `Bearer ${accessToken}`).expect(201);
    expect(completed.body.status).toBe('COMPLETED');
    await request(app.getHttpServer()).get(`/api/v1/practice/sessions/${sessionId}/chat/messages`).set('Authorization', `Bearer ${accessToken}`).expect(409).expect((response) => {
      expect(response.body.code).toBe('PRACTICE_EVALUATION_NOT_READY');
    });
    const evaluation = await request(app.getHttpServer()).post(`/api/v1/practice/sessions/${sessionId}/evaluate`).set('Authorization', `Bearer ${accessToken}`).expect(201);
    expect(evaluation.body.evaluation.status).toBe('QUEUED');
    await request(app.getHttpServer()).post(`/api/v1/practice/sessions/${sessionId}/evaluate`).set('Authorization', `Bearer ${accessToken}`).expect(201).expect((response) => {
      expect(response.body.evaluation.id).toBe(evaluation.body.evaluation.id);
    });
    await request(app.getHttpServer()).get(`/api/v1/practice/sessions/${sessionId}/coaching`).set('Authorization', `Bearer ${accessToken}`).expect(200).expect((response) => {
      expect(['PENDING', 'READY']).toContain(response.body.status);
      expect(response.body.modalities.voice).toBe('READY');
      expect(response.body.modalities.nonVerbal).toBe('READY');
      expect(response.body.mediaInsights).toHaveProperty('voice');
      expect(response.body.mediaInsights).toHaveProperty('nonVerbal');
      expect(response.body.mediaInsights.voice.status).toBe('READY');
      expect(response.body.facialExpressions).toMatchObject({ sampleCount: 42, meanConfidence: 0.78, modelVersion: 'fer-fer2013-quantized.v1' });
      expect(response.body.facialExpressions.distribution.happy).toBe(0.35);
    });
    await request(app.getHttpServer()).get(`/api/v1/practice/sessions/${sessionId}/media`).set('Authorization', `Bearer ${accessToken}`).expect(200).expect((response) => {
      expect(response.body).toEqual([]);
    });
    await request(app.getHttpServer()).get(`/api/v1/practice/sessions/${sessionId}/coaching`).set('Authorization', `Bearer ${otherAccessToken}`).expect(404);
    await request(app.getHttpServer()).get(`/api/v1/practice/sessions/${sessionId}`).set('Authorization', `Bearer ${otherAccessToken}`).expect(404);
    await request(app.getHttpServer()).put(`/api/v1/practice/sessions/${sessionId}/answers/${questionId}`).set('Authorization', `Bearer ${accessToken}`).send({ ...mutation, idempotencyKey: `${runId}-practice-answer-003`, revision: 1 }).expect(409);

    const resumable = await request(app.getHttpServer()).post('/api/v1/practice/sessions').set('Authorization', `Bearer ${accessToken}`).send({ questionSetId: questionSet.body.id }).expect(201);
    await request(app.getHttpServer()).post(`/api/v1/practice/sessions/${resumable.body.id}/complete`).set('Authorization', `Bearer ${accessToken}`).expect(409).expect((response) => {
      expect(response.body.code).toBe('COACHING_SUMMARY_REQUIRED');
    });
    await request(app.getHttpServer()).post(`/api/v1/practice/sessions/${resumable.body.id}/coaching-summary`).set('Authorization', `Bearer ${accessToken}`).send({
      idempotencyKey: `${runId}-invalid-expression-summary`,
      featureSetVersion: 'realtime-coaching.v2',
      modelVersion: 'on-device-coaching.v2-fer7-fer2013-v1',
      durationMs: 1000,
      framesAnalyzed: 5,
      confidence: 0.8,
      facialExpressions: {
        distribution: { angry: 0.1, disgust: 0.1, fear: 0.1, happy: 0.1, sad: 0.1, surprise: 0.1, neutral: 0.1 },
        sampleCount: 5,
        meanConfidence: 0.8,
        modelVersion: 'fer-fer2013-quantized.v1',
      },
    }).expect(400);
    const sessions = await request(app.getHttpServer()).get('/api/v1/practice/sessions').set('Authorization', `Bearer ${accessToken}`).expect(200);
    expect(sessions.body.some((item: { id: string; status: string }) => item.id === resumable.body.id && item.status === 'IN_PROGRESS')).toBe(true);
    const cancelled = await request(app.getHttpServer()).post(`/api/v1/practice/sessions/${resumable.body.id}/cancel`).set('Authorization', `Bearer ${accessToken}`).expect(201);
    expect(cancelled.body.status).toBe('CANCELLED');

    const evaluated = await waitFor(
      async () => (await request(app.getHttpServer()).get(`/api/v1/practice/sessions/${sessionId}`).set('Authorization', `Bearer ${accessToken}`).expect(200)).body,
      (value) => value.evaluation?.status === 'SUCCEEDED',
      'session evaluation',
    );
    expect(evaluated.evaluation.feedback.scoreVersion).toBe('multimodal.interview.vi.v3');
    expect(evaluated.evaluation.feedback.summary).toMatch(/[à-ỹ]/i);
    expect(evaluated.evaluation.feedback.confidence).toBeCloseTo(0.82);
    expect(evaluated.evaluation.feedback.scoreComposition).toMatchObject({ contentWeight: 76, deliveryWeight: 24, status: 'READY' });
    expect(evaluated.evaluation.feedback.breakdown.find((item: { key: string }) => item.key === 'expression-range')?.score).toBeGreaterThan(0);
    expect(evaluated.evaluation.feedback).not.toHaveProperty('facialExpressions');

    const presentationSession = await request(app.getHttpServer()).post('/api/v1/practice/sessions').set('Authorization', `Bearer ${accessToken}`).send({ questionSetId: generated.body.id }).expect(201);
    const presentationQuestionId = generatedReady.questions[0].id;
    await request(app.getHttpServer()).post(`/api/v1/practice/sessions/${presentationSession.body.id}/coaching-summary`).set('Authorization', `Bearer ${accessToken}`).send({
      idempotencyKey: `${runId}-presentation-coaching-summary`,
      featureSetVersion: 'realtime-coaching.v1',
      modelVersion: 'on-device-coaching.v1',
      durationMs: 90000,
      framesAnalyzed: 450,
      confidence: 0.78,
      voice: { speakingRateWpm: 124, pauseRatio: 0.2, fillerRate: 0.04 },
      nonVerbal: { eyeContactRatio: 0.76, headPoseStability: 0.88, expressionRange: 0.58 },
    }).expect(201);
    await request(app.getHttpServer()).put(`/api/v1/practice/sessions/${presentationSession.body.id}/answers/${presentationQuestionId}`).set('Authorization', `Bearer ${accessToken}`).send({
      idempotencyKey: `${runId}-presentation-answer-001`,
      revision: 0,
      response: 'Tôi mở đầu bằng mục tiêu, trình bày ba ý chính với ví dụ thực tế, sau đó kết luận và mời câu hỏi.',
    }).expect(200);
    await request(app.getHttpServer()).post(`/api/v1/practice/sessions/${presentationSession.body.id}/complete`).set('Authorization', `Bearer ${accessToken}`).expect(201);
    await request(app.getHttpServer()).post(`/api/v1/practice/sessions/${presentationSession.body.id}/evaluate`).set('Authorization', `Bearer ${accessToken}`).expect(201);
    await request(app.getHttpServer()).get(`/api/v1/practice/sessions/${presentationSession.body.id}/media`).set('Authorization', `Bearer ${accessToken}`).expect(200).expect((response) => {
      expect(response.body).toEqual([]);
    });
    const evaluatedPresentation = await waitFor(
      async () => (await request(app.getHttpServer()).get(`/api/v1/practice/sessions/${presentationSession.body.id}`).set('Authorization', `Bearer ${accessToken}`).expect(200)).body,
      (value) => value.evaluation?.status === 'SUCCEEDED',
      'presentation session evaluation',
    );
    expect(evaluatedPresentation.evaluation.feedback.scoreVersion).toBe('multimodal.presentation.vi.v2');
    expect(evaluatedPresentation.evaluation.feedback.summary).toMatch(/[à-ỹ]/i);
    expect(evaluatedPresentation.evaluation.feedback.scoreComposition).toMatchObject({ contentWeight: 68, deliveryWeight: 32, status: 'READY' });

    const chatKey = `00000000-0000-4000-8000-${(runId % 0xffffffffffff).toString(16).padStart(12, '0')}`;
    const sent = await request(app.getHttpServer()).post(`/api/v1/practice/sessions/${sessionId}/chat/messages`).set('Authorization', `Bearer ${accessToken}`).send({ message: 'Tôi nên cải thiện điều gì trước?', idempotencyKey: chatKey }).expect(201);
    expect(sent.body.status).toBe('SUCCEEDED');
    expect(sent.body.messages).toHaveLength(2);
    expect(sent.body.messages[0].role).toBe('user');
    expect(sent.body.messages[1].role).toBe('assistant');
    const replay = await request(app.getHttpServer()).post(`/api/v1/practice/sessions/${sessionId}/chat/messages`).set('Authorization', `Bearer ${accessToken}`).send({ message: 'Tôi nên cải thiện điều gì trước?', idempotencyKey: chatKey }).expect(201);
    expect(replay.body.id).toBe(sent.body.id);
    await request(app.getHttpServer()).post(`/api/v1/practice/sessions/${sessionId}/chat/messages`).set('Authorization', `Bearer ${accessToken}`).send({ message: 'Nội dung khác', idempotencyKey: chatKey }).expect(409);
    await request(app.getHttpServer()).get(`/api/v1/practice/sessions/${sessionId}/chat/messages`).set('Authorization', `Bearer ${accessToken}`).expect(200).expect((response) => expect(response.body.messages).toHaveLength(2));
    await request(app.getHttpServer()).get(`/api/v1/practice/sessions/${sessionId}/chat/messages`).set('Authorization', `Bearer ${otherAccessToken}`).expect(404);
    await request(app.getHttpServer()).delete(`/api/v1/practice/sessions/${sessionId}/chat`).set('Authorization', `Bearer ${accessToken}`).expect(200);
    await request(app.getHttpServer()).get(`/api/v1/practice/sessions/${sessionId}/chat/messages`).set('Authorization', `Bearer ${accessToken}`).expect(200).expect((response) => expect(response.body.messages).toEqual([]));
  });
});
