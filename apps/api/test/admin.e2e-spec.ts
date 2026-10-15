import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';

describe('University admin workspace', () => {
  let app: INestApplication;
  let token = '';

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
    token = (await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'devadmin@gmail.com', password: '123456' })
      .expect(201)).body.accessToken;
  });

  afterAll(async () => app.close());

  it('serves real analytics, learner export and catalog import', async () => {
    const overview = await request(app.getHttpServer())
      .get('/api/v1/admin/analytics/overview')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(overview.body).toEqual(expect.objectContaining({
      activeLearners: expect.any(Number),
      completedSessions: expect.any(Number),
      coachingSessions: expect.any(Number),
      coachingReady: expect.any(Number),
    }));

    const activity = await request(app.getHttpServer())
      .get('/api/v1/admin/analytics/activity?days=7')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(activity.body).toHaveLength(7);
    expect(activity.body[0]).toEqual(expect.objectContaining({
      date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      completedSessions: expect.any(Number),
      evaluationsSucceeded: expect.any(Number),
    }));

    const overviewExport = await request(app.getHttpServer())
      .get('/api/v1/admin/analytics/overview/export?days=7')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(overviewExport.headers['content-type']).toContain('text/csv');
    expect(overviewExport.text).toContain('date,completedSessions,evaluationsSucceeded,averageScore');

    const learners = await request(app.getHttpServer())
      .get('/api/v1/admin/analytics/learners?limit=10')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(Array.isArray(learners.body)).toBe(true);
    if (learners.body.length) {
      expect(learners.body[0]).toEqual(expect.objectContaining({
        id: expect.any(String),
        sessions: expect.any(Number),
        coachingStatus: expect.stringMatching(/^(PENDING|READY|INSUFFICIENT_DATA|FAILED)$/),
      }));
    }

    const learnerExport = await request(app.getHttpServer())
      .get('/api/v1/admin/analytics/learners/export?limit=10')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(learnerExport.headers['content-type']).toContain('text/csv');
    expect(learnerExport.text).toContain('displayName,email');

    const imported = await request(app.getHttpServer())
      .post('/api/v1/admin/i18n/catalogs/import')
      .set('Authorization', `Bearer ${token}`)
      .send({
        locale: 'qa',
        name: 'QA E2E',
        entries: { 'admin-e2e-ready': 'Đã sẵn sàng' },
        sourceFile: 'admin-e2e.xlsx',
      })
      .expect(201);
    expect(imported.body.entries['admin-e2e-ready']).toBe('Đã sẵn sàng');

    await request(app.getHttpServer())
      .get('/api/v1/admin/i18n/catalogs/qa')
      .set('Authorization', `Bearer ${token}`)
      .expect(200)
      .expect((response) => expect(response.body.entries['admin-e2e-ready']).toBe('Đã sẵn sàng'));

    await request(app.getHttpServer())
      .post('/api/v1/admin/i18n/catalogs/import')
      .set('Authorization', `Bearer ${token}`)
      .send({ locale: 'qa', name: 'Invalid', entries: { 'Not kebab case': 'x' } })
      .expect(400);
  });
});
