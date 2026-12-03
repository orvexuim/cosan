import { jest } from '@jest/globals';
import bcrypt from 'bcryptjs';
import { hashPassword, verifyPassword, isArgon2Hash, isBcryptHash } from '../../src/utils/password.js';

describe('Password utils (Argon2id + bcrypt legacy)', () => {
  it('hashes with Argon2id', async () => {
    const h = await hashPassword('Secret123!');
    expect(isArgon2Hash(h)).toBe(true);
    expect(h.startsWith('$argon2id$')).toBe(true);
  });

  it('verifies a correct Argon2id password', async () => {
    const h = await hashPassword('Secret123!');
    const r = await verifyPassword('Secret123!', h);
    expect(r.valid).toBe(true);
    expect(r.needsRehash).toBe(false);
  });

  it('rejects a wrong Argon2id password', async () => {
    const h = await hashPassword('Secret123!');
    const r = await verifyPassword('wrong', h);
    expect(r.valid).toBe(false);
  });

  it('verifies a legacy bcrypt password and flags rehash', async () => {
    const h = await bcrypt.hash('LegacyPass1', 10);
    expect(isBcryptHash(h)).toBe(true);
    const r = await verifyPassword('LegacyPass1', h);
    expect(r.valid).toBe(true);
    expect(r.needsRehash).toBe(true);
  });

  it('rejects a wrong legacy bcrypt password', async () => {
    const h = await bcrypt.hash('LegacyPass1', 10);
    const r = await verifyPassword('nope', h);
    expect(r.valid).toBe(false);
  });

  it('handles empty / null inputs safely', async () => {
    expect((await verifyPassword('', '')).valid).toBe(false);
    expect((await verifyPassword('x', null)).valid).toBe(false);
  });
});
