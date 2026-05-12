import { ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    process.env.JWT_SECRET = 'e2e-jwt-secret';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  it('/ (GET)', () => {
    return request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Hello World!');
  });

  it('POST /auth/login returns JWT for valid credentials', async () => {
    const res = await request(app.getHttpServer()).post('/auth/login').send({
      email: 'admin@example.com',
      password: 'password',
    });
    expect(res.status).toBe(201);
    expect(res.body?.access_token).toEqual(expect.any(String));
    expect(res.body?.token_type).toBe('Bearer');
  });

  it('POST /auth/login rejects bad password', () => {
    return request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'admin@example.com', password: 'wrong-password' })
      .expect(401);
  });

  it('GET /rooms/floors requires authentication', () => {
    return request(app.getHttpServer()).get('/rooms/floors').expect(401);
  });

  afterEach(async () => {
    await app.close();
  });
});
