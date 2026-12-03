import argon2 from 'argon2';
import bcrypt from 'bcryptjs';

/**
 * Password hashing utilities — Argon2id primary, bcrypt legacy support.
 *
 * The application migrated from bcryptjs to Argon2id. To avoid locking out
 * existing users whose passwords were stored as bcrypt hashes, verification
 * transparently accepts both formats and signals when a rehash is needed
 * (rehash-on-login).
 */

// OWASP-recommended Argon2id baseline parameters.
const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 19456, // 19 MiB
  timeCost: 2,
  parallelism: 1,
};

export const hashPassword = (plainPassword) =>
  argon2.hash(plainPassword, ARGON2_OPTIONS);

export const isArgon2Hash = (hash) =>
  typeof hash === 'string' && hash.startsWith('$argon2');

export const isBcryptHash = (hash) =>
  typeof hash === 'string' &&
  (hash.startsWith('$2a$') || hash.startsWith('$2b$') || hash.startsWith('$2y$'));

/**
 * Verify a plaintext password against a stored hash of either format.
 * @returns {Promise<{ valid: boolean, needsRehash: boolean }>}
 *   needsRehash is true when the hash verified but is a legacy bcrypt hash
 *   that should be upgraded to Argon2id.
 */
export const verifyPassword = async (plainPassword, hash) => {
  if (!plainPassword || !hash) {
    return { valid: false, needsRehash: false };
  }

  if (isArgon2Hash(hash)) {
    try {
      const valid = await argon2.verify(hash, plainPassword);
      return { valid, needsRehash: false };
    } catch {
      return { valid: false, needsRehash: false };
    }
  }

  if (isBcryptHash(hash)) {
    const valid = await bcrypt.compare(plainPassword, hash);
    return { valid, needsRehash: valid };
  }

  return { valid: false, needsRehash: false };
};

export default { hashPassword, verifyPassword, isArgon2Hash, isBcryptHash };
