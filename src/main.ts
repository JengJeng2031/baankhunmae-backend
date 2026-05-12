import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    /** ไม่บันทึก body ของคำขอ — ใช้เฉพาะข้อความระดับบริการ/ข้อผิดพลาด */
    logger: ['error', 'warn', 'log'],
  });
  Logger.log(
    'ไฟล์แนบให้บริการผ่าน GET /__internal/files/stream (ต้องมี JWT) — ฝั่งเว็บใช้ /api/files/...',
    'Bootstrap',
  );
  const defaultOrigins = ['http://localhost:3000', 'http://localhost:3001'];
  const corsOrigins = new Set(defaultOrigins);
  for (const raw of [
    process.env.CORS_ORIGIN,
    process.env.FRONTEND_URL,
  ]) {
    if (!raw?.trim()) continue;
    for (const part of raw.split(',')) {
      const u = part.trim();
      if (u.length) corsOrigins.add(u.replace(/\/+$/, ''));
    }
  }
  const railwayPublic = process.env.RAILWAY_PUBLIC_DOMAIN?.trim();
  if (railwayPublic) {
    const host = railwayPublic.replace(/^https?:\/\//, '').split('/')[0];
    if (host) corsOrigins.add(`https://${host}`);
  }
  const corsList = [...corsOrigins];
  const allowVercelPreview = process.env.CORS_ALLOW_VERCEL === '1';
  const vercelPreview = /^https:\/\/[^\s/]+\.vercel\.app$/i;

  app.enableCors({
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization'],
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
