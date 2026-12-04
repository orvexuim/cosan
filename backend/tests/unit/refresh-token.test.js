import { jest } from '@jest/globals';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import authService from '../../src/services/auth.service.js';
import mockPrisma from '../helpers/mockDb.js';
import { mockUser } from '../helpers/mockData.js';

const sha256 = (t) => crypto.createHash('sha256').update(t).digest('hex');

describe('Refresh tokens are hashed at rest', () => {
  it('stores only the SHA-256 hash of the refresh token on login', async () => {
    const { default: bcrypt } = await import('bcryptjs');
    const password = 'Str0ngPass!';
    const user = mockUser({ email: 'a@b.com', password: await bcrypt.hash(password, 8) });
    mockPrisma.user.findUnique.mockSetValue(user);
    mockPrisma.user.update.mockSetValue(user);

    const result = await authService.login('a@b.com', password);
    const stored = mockPrisma.user.update.mock.calls.at(-1)[0].data.refreshToken;

    expect(result.tokens.refreshToken).toBeDefined();
    expect(stored).not.toBe(result.tokens.refreshToken);      // never stored in plaintext
    expect(stored).toBe(sha256(result.tokens.refreshToken));  // exactly the hash
    expect(stored).toMatch(/^[a-f0-9]{64}$/);
  });

  it('rotates: persists the hash of the new refresh token, not the old one', async () => {
    const user = mockUser({ id: 'u1' });
    const oldToken = jwt.sign({ id: 'u1' }, process.env.JWT_REFRESH_SECRET, { expiresIn: '7d', jwtid: 'old' });
    mockPrisma.user.findUnique.mockSetValue(mockUser({ id: 'u1', refreshToken: sha256(oldToken) }));
    mockPrisma.user.update.mockSetValue(user);

    const result = await authService.refreshTokens(oldToken);
    const stored = mockPrisma.user.update.mock.calls.at(-1)[0].data.refreshToken;

    expect(result.refreshToken).not.toBe(oldToken);
    expect(stored).toBe(sha256(result.refreshToken));
    expect(stored).not.toBe(sha256(oldToken));
  });

  it('rejects a refresh token that does not match the stored hash (401)', async () => {
    const otherToken = jwt.sign({ id: 'u1' }, process.env.JWT_REFRESH_SECRET, { expiresIn: '7d', jwtid: 'other' });
    const providedToken = jwt.sign({ id: 'u1' }, process.env.JWT_REFRESH_SECRET, { expiresIn: '7d', jwtid: 'provided' });
    mockPrisma.user.findUnique.mockSetValue(mockUser({ id: 'u1', refreshToken: sha256(otherToken) }));
    await expect(authService.refreshTokens(providedToken)).rejects.toHaveProperty('statusCode', 401);
  });

  it('clears the stored refresh token on logout', async () => {
    mockPrisma.user.update.mockSetValue(mockUser());
    await authService.logout('u1');
    expect(mockPrisma.user.update).toHaveBeenCalledWith({ where: { id: 'u1' }, data: { refreshToken: null } });
  });
});
