import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';

describe('Auth', () => {
  let app: INestApplication;
  const email = `e2e-${Date.now()}@example.local`;
  const password = 'e2e-password-123';
  let accessToken = '';
  let refreshToken = '';

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });

  afterAll(async () => app.close());

  it('registers, logs in, reads profile, rotates and revokes refresh token', async () => {
    await request(app.getHttpServer()).post('/api/v1/auth/register').send({ email, password, displayName: 'E2E Learner' }).expect(201);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password }).expect(201);
    accessToken = login.body.accessToken;
    refreshToken = login.body.refreshToken;
    expect(accessToken).toEqual(expect.any(String));
    expect(refreshToken).toEqual(expect.any(String));

    await request(app.getHttpServer()).get('/api/v1/me').set('Authorization', `Bearer ${accessToken}`).expect(200).expect((response) => {
      expect(response.body.email).toBe(email);
      expect(response.body.roles).toContain('LEARNER');
    });

    await request(app.getHttpServer()).patch('/api/v1/me').set('Authorization', `Bearer ${accessToken}`).send({ bio: 'E2E profile' }).expect(200).expect((response) => {
      expect(response.body.bio).toBe('E2E profile');
    });
    await request(app.getHttpServer()).get('/api/v1/me/settings').set('Authorization', `Bearer ${accessToken}`).expect(200).expect((response) => {
      expect(response.body.theme).toBe('system');
    });
    await request(app.getHttpServer()).patch('/api/v1/me/settings').set('Authorization', `Bearer ${accessToken}`).send({ theme: 'dark', defaultDurationSeconds: 1200 }).expect(200).expect((response) => {
      expect(response.body.theme).toBe('dark');
      expect(response.body.defaultDurationSeconds).toBe(1200);
    });

    const rotated = await request(app.getHttpServer()).post('/api/v1/auth/refresh').send({ refreshToken }).expect(201);
    expect(rotated.body.refreshToken).not.toBe(refreshToken);
    await request(app.getHttpServer()).post('/api/v1/auth/refresh').send({ refreshToken }).expect(401);

    await request(app.getHttpServer()).post('/api/v1/auth/logout').send({ refreshToken: rotated.body.refreshToken }).expect(201);
    await request(app.getHttpServer()).post('/api/v1/auth/refresh').send({ refreshToken: rotated.body.refreshToken }).expect(401);
  });
});
