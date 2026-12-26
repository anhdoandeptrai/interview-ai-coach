import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  const config = app.get(ConfigService);

  app.enableShutdownHooks();
  app.getHttpAdapter().getInstance().set('trust proxy', 1);

  app.setGlobalPrefix('api/v1');
  const configuredOrigins = config.get<string[]>('corsOrigins', []);
  const allowedOrigins = configuredOrigins.length > 0 ? configuredOrigins : [
    config.get<string>('ADMIN_WEB_URL', 'http://localhost:5173'),
    config.get<string>('RECRUITER_WEB_URL', 'http://localhost:5174'),
  ];
  app.enableCors({ origin: allowedOrigins, credentials: true });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true, forbidUnknownValues: true }));

  if (config.get<string>('NODE_ENV') !== 'production' || config.get<string>('ENABLE_SWAGGER') === 'true') {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Interview AI Coach API')
      .setDescription('Contract-first API for learner practice and admin operations.')
      .setVersion('0.1.0')
      .addBearerAuth()
      .build();
    SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, swaggerConfig));
  }

  const port = Number(config.get<string>('API_PORT') ?? config.get<string>('PORT') ?? '3000');
  const host = config.get<string>('API_HOST', '0.0.0.0');
  await app.listen(port, host);
}

void bootstrap();
