import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';

describe('Health', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
  });

  afterAll(async () => app.close());

  it('returns API and dependency readiness payloads', async () => {
    await request(app.getHttpServer()).get('/api/v1/health').expect(200).expect((response) => {
      expect(response.body.status).toBe('ok');
    });
    await request(app.getHttpServer()).get('/api/v1/health/ready').expect(200).expect((response) => {
      expect(response.body.status).toBe('ok');
      expect(response.body.checks).toEqual({ database: true, redis: true, storage: true });
    });
    await request(app.getHttpServer()).get('/api/v1/health/worker').expect(200).expect((response) => {
      expect(response.body.checks.worker).toBe(true);
    });
  });
});
