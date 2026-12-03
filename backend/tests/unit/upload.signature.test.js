import { jest } from '@jest/globals';
import { assertImageSignature } from '../../src/middlewares/upload.js';

const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
const txt = Buffer.from('this is definitely not an image payload');

describe('Upload magic-byte validation (MIME spoofing)', () => {
  it('accepts a PNG signature', () => expect(() => assertImageSignature(png)).not.toThrow());
  it('accepts a JPEG signature', () => expect(() => assertImageSignature(jpg)).not.toThrow());
  it('rejects a text file spoofed as an image', () => expect(() => assertImageSignature(txt)).toThrow());
  it('rejects a too-short buffer', () => expect(() => assertImageSignature(Buffer.from([1, 2]))).toThrow());
});
