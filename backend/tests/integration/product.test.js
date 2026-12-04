import request from 'supertest';
import { describe, it, expect } from '@jest/globals';
import jwt from 'jsonwebtoken';
import app from '../helpers/app-test.js';
import mockPrisma from '../helpers/mockDb.js';
import { mockProduct } from '../helpers/mockData.js';

const tokenFor = (role) =>
  jwt.sign({ id: 'user-123', role }, process.env.JWT_SECRET, { expiresIn: '1h' });

describe('Product Integration Tests', () => {
  describe('GET /api/products', () => {
    it('should return a paginated product list (200)', async () => {
      mockPrisma.product.findMany.mockSetValue([mockProduct()]);
      mockPrisma.product.count.mockSetValue(1);

      const res = await request(app).get('/api/products?page=1&limit=10');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.products)).toBe(true);
    });
  });

  describe('POST /api/products (authorization)', () => {
    it('should return 401 when no token is provided', async () => {
      const res = await request(app)
        .post('/api/products')
        .send({ name: 'Test', price: 100, sku: 'T-1', description: 'd' });
      expect(res.status).toBe(401);
    });

    it('should return 403 when a non-admin (CUSTOMER) tries to create', async () => {
      mockPrisma.user.findUnique.mockSetValue({ id: 'user-123', role: 'CUSTOMER' });
      const res = await request(app)
        .post('/api/products')
        .set('Authorization', `Bearer ${tokenFor('CUSTOMER')}`)
        .send({ name: 'Test', price: 100, sku: 'T-1', description: 'd' });
      expect(res.status).toBe(403);
    });

    it('should allow an ADMIN to create a product (201)', async () => {
      mockPrisma.user.findUnique.mockSetValue({ id: 'user-123', role: 'ADMIN' });
      mockPrisma.product.findUnique.mockSetValue(null); // no slug conflict
      mockPrisma.product.create.mockSetValue(mockProduct({ name: 'Test', slug: 'test' }));

      const res = await request(app)
        .post('/api/products')
        .set('Authorization', `Bearer ${tokenFor('ADMIN')}`)
        .send({ name: 'Test', price: 100, sku: 'T-1', description: 'd' });
      expect(res.status).toBe(201);
      expect(res.body.data.slug).toBe('test');
    });
  });
});
