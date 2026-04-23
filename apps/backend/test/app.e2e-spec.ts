import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';

describe('App E2E', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  describe('Health', () => {
    it('/api/v1/health (GET)', () => {
      return request(app.getHttpServer())
        .get('/api/v1/health')
        .expect(200)
        .expect((res) => {
          expect(res.body.status).toBe('ok');
          expect(res.body.service).toBe('authentisign-api');
        });
    });
  });

  describe('Auth', () => {
    it('/api/v1/auth/register (POST) - validation', () => {
      return request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email: 'invalid' })
        .expect(400);
    });

    it('/api/v1/auth/login (POST) - invalid credentials', () => {
      return request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'none@example.com', password: 'wrongpass' })
        .expect(401);
    });
  });

  describe('Protected Routes', () => {
    it('should reject unauthenticated requests to templates', () => {
      return request(app.getHttpServer()).get('/api/v1/templates').expect(401);
    });

    it('should reject unauthenticated requests to envelopes', () => {
      return request(app.getHttpServer()).get('/api/v1/envelopes').expect(401);
    });

    it('should reject unauthenticated requests to users', () => {
      return request(app.getHttpServer()).get('/api/v1/users').expect(401);
    });

    it('should reject unauthenticated requests to MFA status', () => {
      return request(app.getHttpServer()).get('/api/v1/mfa/status').expect(401);
    });

    it('should reject unauthenticated requests to super-admin', () => {
      return request(app.getHttpServer()).get('/api/v1/super-admin/tenants').expect(401);
    });
  });

  describe('Signing Redirect', () => {
    it('should reject invalid redirect tokens', () => {
      return request(app.getHttpServer()).get('/api/v1/signing/redirect/invalid-token').expect(401);
    });
  });

  describe('Forgot Password', () => {
    it('/api/v1/auth/forgot-password (POST) - should accept valid email', () => {
      return request(app.getHttpServer())
        .post('/api/v1/auth/forgot-password')
        .send({ email: 'test@example.com' })
        .expect(200);
    });

    it('/api/v1/auth/forgot-password (POST) - should reject invalid email', () => {
      return request(app.getHttpServer())
        .post('/api/v1/auth/forgot-password')
        .send({ email: 'not-an-email' })
        .expect(400);
    });
  });

  describe('Reset Password', () => {
    it('/api/v1/auth/reset-password (POST) - should reject invalid token', () => {
      return request(app.getHttpServer())
        .post('/api/v1/auth/reset-password')
        .send({ token: 'invalid-token', newPassword: 'NewPass123!' })
        .expect(400);
    });
  });

  describe('Verify MFA', () => {
    it('/api/v1/auth/verify-mfa (POST) - should reject invalid challenge', () => {
      return request(app.getHttpServer())
        .post('/api/v1/auth/verify-mfa')
        .send({ mfaChallengeToken: 'invalid', code: '123456' })
        .expect(401);
    });
  });
});
