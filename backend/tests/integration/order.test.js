import request from 'supertest';
import { describe, it, expect } from '@jest/globals';
import jwt from 'jsonwebtoken';
import app from '../helpers/app-test.js';
import mockPrisma from '../helpers/mockDb.js';

const tokenFor = (role) =>
  jwt.sign({ id: 'user-123', role }, process.env.JWT_SECRET, { expiresIn: '1h' });

describe('Order Integration Tests (authorization)', () => {
  describe('POST /api/orders', () => {
    it('should return 401 without a token', async () => {
      const res = await request(app).post('/api/orders').send({ items: [] });
      expect(res.status).toBe(401);
    });
  });

  describe('GET /api/orders/all (admin only)', () => {
    it('should return 401 without a token', async () => {
      const res = await request(app).get('/api/orders/all');
      expect(res.status).toBe(401);
    });

    it('should return 403 for a non-admin user', async () => {
      mockPrisma.user.findUnique.mockSetValue({ id: 'user-123', role: 'CUSTOMER' });
      const res = await request(app)
        .get('/api/orders/all')
        .set('Authorization', `Bearer ${tokenFor('CUSTOMER')}`);
      expect(res.status).toBe(403);
    });

    it('should return 200 for an admin', async () => {
      mockPrisma.user.findUnique.mockSetValue({ id: 'user-123', role: 'ADMIN' });
      const res = await request(app)
        .get('/api/orders/all')
        .set('Authorization', `Bearer ${tokenFor('ADMIN')}`);
      expect(res.status).toBe(200);
    });
  });
});
