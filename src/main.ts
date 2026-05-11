import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'path';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  /** Renter + vehicle uploads on disk (`uploads/...` relative to cwd) */
  app.useStaticAssets(join(process.cwd(), 'uploads'), { prefix: '/_files/' });
  const defaultOrigins = ['http://localhost:3000', 'http://localhost:3001'];
  const corsList =
    process.env.CORS_ORIGIN?.split(',')
      .map((s) => s.trim())
      .filter(Boolean) ?? defaultOrigins;
  const allowVercelPreview = process.env.CORS_ALLOW_VERCEL === '1';
  const vercelPreview = /^https:\/\/[^\s/]+\.vercel\.app$/i;

  app.enableCors({
    credentials: true,
    origin(origin, cb) {
      if (!origin) return cb(null, true);
      if (corsList.includes(origin)) return cb(null, true);
      if (allowVercelPreview && vercelPreview.test(origin)) return cb(null, true);
      return cb(null, false);
    },
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );
  await app.listen(process.env.PORT ?? 3001);
}
bootstrap();
