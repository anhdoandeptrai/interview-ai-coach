import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';

describe('Practice session', () => {
  let app: INestApplication;
  const email = `practice-${Date.now()}@example.local`;
  const password = 'practice-password-123';
  let accessToken = '';
  let sessionId = '';
  let questionId = '';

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
    await request(app.getHttpServer()).get('/api/v1/leaderboard').expect(200).expect((response) => {
      expect(Array.isArray(response.body)).toBe(true);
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

    const media = await request(app.getHttpServer()).post(`/api/v1/practice/sessions/${sessionId}/media`).set('Authorization', `Bearer ${accessToken}`).send({ modality: 'AUDIO', mime: 'audio/webm', size: 2048, consentVersion: 'media-consent.v1', retainRawMedia: false }).expect(201);
    expect(media.body.status).toBe('UPLOADING');
    await request(app.getHttpServer()).post(`/api/v1/practice/sessions/${sessionId}/media/${media.body.captureId}/complete`).set('Authorization', `Bearer ${accessToken}`).send({ sha256: 'a'.repeat(64) }).expect(201).expect((response) => {
      expect(response.body.status).toBe('ANALYZING');
    });
    await request(app.getHttpServer()).get(`/api/v1/practice/sessions/${sessionId}/media`).set('Authorization', `Bearer ${accessToken}`).expect(200).expect((response) => {
      expect(response.body[0].consentVersion).toBe('media-consent.v1');
      expect(response.body[0].retainRawMedia).toBe(false);
    });

    const mutation = { idempotencyKey: 'practice-answer-mutation-001', revision: 0, response: 'I use clear boundaries, timeouts, retries and observable failure states.' };
    const saved = await request(app.getHttpServer()).put(`/api/v1/practice/sessions/${sessionId}/answers/${questionId}`).set('Authorization', `Bearer ${accessToken}`).send(mutation).expect(200);
    expect(saved.body.answer.revision).toBe(1);
    const duplicate = await request(app.getHttpServer()).put(`/api/v1/practice/sessions/${sessionId}/answers/${questionId}`).set('Authorization', `Bearer ${accessToken}`).send(mutation).expect(200);
    expect(duplicate.body).toEqual(saved.body);

    await request(app.getHttpServer()).put(`/api/v1/practice/sessions/${sessionId}/answers/${questionId}`).set('Authorization', `Bearer ${accessToken}`).send({ ...mutation, idempotencyKey: 'practice-answer-mutation-002', response: 'stale', revision: 0 }).expect(409);
    const completed = await request(app.getHttpServer()).post(`/api/v1/practice/sessions/${sessionId}/complete`).set('Authorization', `Bearer ${accessToken}`).expect(201);
    expect(completed.body.status).toBe('COMPLETED');
    const evaluation = await request(app.getHttpServer()).post(`/api/v1/practice/sessions/${sessionId}/evaluate`).set('Authorization', `Bearer ${accessToken}`).expect(201);
    expect(evaluation.body.evaluation.status).toBe('QUEUED');
    await request(app.getHttpServer()).get(`/api/v1/practice/sessions/${sessionId}/coaching`).set('Authorization', `Bearer ${accessToken}`).expect(200).expect((response) => {
      expect(response.body.status).toBe('PENDING');
      expect(['PENDING', 'INSUFFICIENT_DATA']).toContain(response.body.modalities.voice);
      expect(response.body.modalities.nonVerbal).toBe('INSUFFICIENT_DATA');
      expect(response.body.mediaInsights).toHaveProperty('voice');
      expect(response.body.mediaInsights).toHaveProperty('nonVerbal', null);
      if (response.body.mediaInsights.voice) expect(response.body.mediaInsights.voice.status).toBe('INSUFFICIENT_DATA');
    });
    await request(app.getHttpServer()).put(`/api/v1/practice/sessions/${sessionId}/answers/${questionId}`).set('Authorization', `Bearer ${accessToken}`).send({ ...mutation, idempotencyKey: 'practice-answer-mutation-003', revision: 1 }).expect(409);
  });
});
