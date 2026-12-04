import request from 'supertest';
import jwt from 'jsonwebtoken';
import { describe, it, expect } from '@jest/globals';
import app from '../helpers/app-test.js';
import mockPrisma from '../helpers/mockDb.js';

const tokenFor = (role, id = 'user-123') =>
  jwt.sign({ id, role }, process.env.JWT_SECRET, { expiresIn: '1h' });

describe('Immediate authorization revocation (DB-backed role check)', () => {
  it('denies an admin route when the token claims ADMIN but the DB role is CUSTOMER', async () => {
    mockPrisma.user.findUnique.mockSetValue({ id: 'user-123', role: 'CUSTOMER' });
    const res = await request(app)
      .get('/api/orders/all')
      .set('Authorization', `Bearer ${tokenFor('ADMIN')}`);
    expect(res.status).toBe(403);
  });

  it('allows an admin route when the DB role is ADMIN even if the token claims CUSTOMER', async () => {
    mockPrisma.user.findUnique.mockSetValue({ id: 'user-123', role: 'ADMIN' });
    mockPrisma.order.findMany.mockSetValue([]);
    mockPrisma.order.count.mockSetValue(0);
    const res = await request(app)
      .get('/api/orders/all')
      .set('Authorization', `Bearer ${tokenFor('CUSTOMER')}`);
    expect(res.status).toBe(200);
  });

  it('rejects a token whose user no longer exists (401)', async () => {
    mockPrisma.user.findUnique.mockSetValue(null);
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${tokenFor('CUSTOMER')}`);
    expect(res.status).toBe(401);
  });
});
