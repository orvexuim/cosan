import { sanitizeInput } from '../../src/middlewares/sanitize.js';

const run = (body) => {
  const req = { body, params: {} };
  sanitizeInput(req, {}, () => {});
  return req.body;
};

describe('sanitizeInput (stored XSS)', () => {
  it('strips <script> blocks', () => {
    expect(run({ name: 'Hi <script>alert(1)</script> there' }).name).toBe('Hi  there');
  });

  it('strips inline event handlers', () => {
    const out = run({ bio: '<img src=x onerror="alert(1)">' });
    expect(out.bio).not.toContain('onerror');
  });

  it('preserves normal text with accents and punctuation', () => {
    const v = "Babouche d'été — Édition Or";
    expect(run({ name: v }).name).toBe(v);
  });

  it('recurses into nested objects and arrays', () => {
    const out = run({ items: [{ note: '<script>x</script>ok' }] });
    expect(out.items[0].note).toBe('ok');
  });
});
