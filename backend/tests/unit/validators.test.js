import { registerSchema, loginSchema, resetPasswordSchema } from '../../src/validators/auth.validator.js';

describe('Auth input validation (Zod)', () => {
  it('accepts a valid registration payload', () => {
    const r = registerSchema.safeParse({ email: 'a@b.com', password: 'StrongPass1', firstName: 'A', lastName: 'B' });
    expect(r.success).toBe(true);
  });

  it('rejects an invalid email', () => {
    const r = registerSchema.safeParse({ email: 'not-an-email', password: 'StrongPass1', firstName: 'A', lastName: 'B' });
    expect(r.success).toBe(false);
  });

  it('rejects a too-short password', () => {
    const r = registerSchema.safeParse({ email: 'a@b.com', password: '123', firstName: 'A', lastName: 'B' });
    expect(r.success).toBe(false);
  });

  it('rejects login without a password', () => {
    expect(loginSchema.safeParse({ email: 'a@b.com' }).success).toBe(false);
  });

  it('rejects reset when passwords do not match', () => {
    const r = resetPasswordSchema.safeParse({ password: 'StrongPass1', confirmPassword: 'DifferentPass1' });
    expect(r.success).toBe(false);
  });

  it('rejects reset with a short password', () => {
    const r = resetPasswordSchema.safeParse({ password: '123', confirmPassword: '123' });
    expect(r.success).toBe(false);
  });
});
