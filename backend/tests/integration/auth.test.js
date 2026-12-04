import request from 'supertest';
import { describe, it, expect, beforeEach } from '@jest/globals';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import app from '../helpers/app-test.js';
import mockPrisma from '../helpers/mockDb.js';
import { mockUser } from '../helpers/mockData.js';

describe('Auth Integration Tests', () => {
  beforeEach(() => {
    // mockDb reset handled globally in setup beforeEach
  });

  describe('POST /api/auth/register', () => {
    it('should register a new user successfully (201)', async () => {
      mockPrisma.user.findUnique.mockSetValue(null);
      const created = mockUser({ email: 'new@cosman.com' });
      mockPrisma.user.create.mockSetValue(created);
      mockPrisma.user.update.mockSetValue(created);

      const res = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'new@cosman.com',
          password: 'securePassword123',
          firstName: 'Karim',
          lastName: 'Bennani',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe('new@cosman.com');
      expect(res.body.data.user.password).toBeUndefined();
    });
  });

  describe('POST /api/auth/login', () => {
    it('should login successfully with valid credentials (200)', async () => {
      const hashed = await bcrypt.hash('correctPassword123', 12);
      const user = mockUser({ password: hashed });
      mockPrisma.user.findUnique.mockSetValue(user);
      mockPrisma.user.update.mockSetValue(user);

      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: user.email, password: 'correctPassword123' });

      expect(res.status).toBe(200);
      expect(res.body.data.accessToken).toBeDefined();
      expect(res.body.data.user.email).toBe(user.email);
    });

    it('should return 401 for wrong password', async () => {
      const hashed = await bcrypt.hash('correctPassword123', 12);
      const user = mockUser({ password: hashed });
      mockPrisma.user.findUnique.mockSetValue(user);

      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: user.email, password: 'wrongPassword' });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });
  });

  describe('GET /api/auth/me', () => {
    it('should return 401 without a token', async () => {
      const res = await request(app).get('/api/auth/me');
      expect(res.status).toBe(401);
    });

    it('should return the decoded user with a valid token', async () => {
      const token = jwt.sign({ id: 'user-123', role: 'CUSTOMER' }, process.env.JWT_SECRET, { expiresIn: '1h' });
      mockPrisma.user.findUnique.mockSetValue({ id: 'user-123', role: 'CUSTOMER' });
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(res.body.data.id).toBe('user-123');
    });
  });
});
