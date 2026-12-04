import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import config from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { hashPassword, verifyPassword } from '../utils/password.js';
import { userRepository } from '../repositories/user.repository.js';
import { emailService } from './email.service.js';

/**
 * Hash a refresh token for at-rest storage. Refresh tokens are high-entropy
 * JWTs, so a fast SHA-256 digest is sufficient. Storing only the hash means a
 * database leak cannot be replayed as live sessions.
 */
const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

const safeTokenEqual = (a, b) => {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
};

/**
 * Generate Access and Refresh JWT Tokens
 * @param {string} userId 
 * @param {string} role 
 * @returns {Object} Access & Refresh tokens
 */
const generateTokenPair = (userId, role) => {
  const accessToken = jwt.sign(
    { id: userId, role },
    config.jwt.secret,
    { expiresIn: config.jwt.expiresIn }
  );

  const refreshToken = jwt.sign(
    { id: userId },
    config.jwt.refreshSecret,
    { expiresIn: config.jwt.refreshExpiresIn }
  );

  return { accessToken, refreshToken };
};

export const authService = {
  /**
   * Register a new luxury boutique user
   * @param {Object} userData 
   * @returns {Promise<Object>} The registered user profile and JWT pair
   */
  async register(userData) {
    const existingUser = await userRepository.findByEmail(userData.email);
    if (existingUser) {
      throw new ApiError(400, 'A user with this email address already exists');
    }

    // Hash user password with Argon2id
    const hashedPassword = await hashPassword(userData.password);

    // Create the user
    const newUser = await userRepository.create({
      email: userData.email,
      password: hashedPassword,
      firstName: userData.firstName,
      lastName: userData.lastName,
      phone: userData.phone || null,
      role: 'CUSTOMER', // Default role
      isEmailVerified: false,
    });

    // Generate Verification Token (For simulation or simple validation, let's use a secure randomized hex)
    const verificationToken = crypto.randomBytes(32).toString('hex');
    const verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

    // We can reuse the reset token fields or rely on temporary setup in memory/redis. 
    // Let's store verification details securely as part of the user model's resetPasswordToken for simplicity,
    // or better, standardise on resetPasswordToken format if no other fields exist.
    // However, the cleanest way without extra migrations is to reuse the resetPasswordToken as temporary activation token.
    await userRepository.setResetToken(newUser.email, verificationToken, verificationExpires);

    // Send Verification Email
    await emailService.sendVerificationEmail(newUser.email, verificationToken, newUser.firstName);

    // Generate initial tokens
    const { accessToken, refreshToken } = generateTokenPair(newUser.id, newUser.role);
    await userRepository.setRefreshToken(newUser.id, hashToken(refreshToken));

    // Omit sensitive data
    const userWithoutPassword = { ...newUser };
    delete userWithoutPassword.password;
    delete userWithoutPassword.refreshToken;
    delete userWithoutPassword.resetPasswordToken;
    delete userWithoutPassword.resetPasswordExpiresAt;

    return {
      user: userWithoutPassword,
      tokens: { accessToken, refreshToken },
    };
  },

  /**
   * Authenticate a luxury boutique user
   * @param {string} email 
   * @param {string} password 
   * @returns {Promise<Object>}
   */
  async login(email, password) {
    const user = await userRepository.findByEmail(email);
    if (!user) {
      throw new ApiError(401, 'Invalid email or password');
    }

    // Verify password (supports Argon2id and legacy bcrypt)
    const { valid, needsRehash } = await verifyPassword(password, user.password);
    if (!valid) {
      throw new ApiError(401, 'Invalid email or password');
    }

    // Rehash-on-login: transparently upgrade legacy bcrypt hashes to Argon2id
    // without locking the user out.
    if (needsRehash) {
      try {
        const upgraded = await hashPassword(password);
        await userRepository.updatePassword(user.id, upgraded);
      } catch (err) {
        // Never fail login because of a rehash error.
      }
    }

    // Generate tokens
    const { accessToken, refreshToken } = generateTokenPair(user.id, user.role);
    await userRepository.setRefreshToken(user.id, hashToken(refreshToken));

    // Send Welcome Email if this is their first login (can check verified flag or simply login)
    // Avoid blocking flow
    if (user.isEmailVerified) {
      emailService.sendWelcomeEmail(user.email, user.firstName).catch(() => {});
    }

    const userWithoutPassword = { ...user };
    delete userWithoutPassword.password;
    delete userWithoutPassword.refreshToken;

    return {
      user: userWithoutPassword,
      tokens: { accessToken, refreshToken },
    };
  },

  /**
   * Refresh the access and refresh token pair
   * @param {string} oldRefreshToken 
   * @returns {Promise<Object>} New tokens
   */
  async refreshTokens(oldRefreshToken) {
    try {
      const decoded = jwt.verify(oldRefreshToken, config.jwt.refreshSecret);
      
      const user = await userRepository.findById(decoded.id);
      if (!user || !user.refreshToken || !safeTokenEqual(user.refreshToken, hashToken(oldRefreshToken))) {
        throw new ApiError(401, 'Invalid refresh token. Please sign in again.');
      }

      // Rotate: issue a new pair and persist only the hash of the new token
      const { accessToken, refreshToken } = generateTokenPair(user.id, user.role);
      await userRepository.setRefreshToken(user.id, hashToken(refreshToken));

      return { accessToken, refreshToken };
    } catch (error) {
      throw new ApiError(401, 'Refresh token has expired or is invalid. Please sign in again.');
    }
  },

  /**
   * Logout user by clearing their token
   * @param {string} userId 
   * @returns {Promise<void>}
   */
  async logout(userId) {
    await userRepository.setRefreshToken(userId, null);
  },

  /**
   * Generate password reset request
   * @param {string} email 
   * @returns {Promise<void>}
   */
  async forgotPassword(email) {
    const user = await userRepository.findByEmail(email);
    if (!user) {
      // For security, don't reveal if email exists. Just return successfully.
      return;
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await userRepository.setResetToken(email, resetToken, resetExpires);
    await emailService.sendPasswordResetEmail(email, resetToken, user.firstName);
  },

  /**
   * Reset user password with token
   * @param {string} token 
   * @param {string} newPassword 
   * @returns {Promise<void>}
   */
  async resetPassword(token, newPassword) {
    const user = await userRepository.findByResetToken(token);
    if (!user) {
      throw new ApiError(400, 'Password reset token is invalid or has expired');
    }

    const hashedPassword = await hashPassword(newPassword);

    await userRepository.updatePassword(user.id, hashedPassword);
    await emailService.sendPasswordChangedNotification(user.email, user.firstName);
  },

  /**
   * Change user password manually from profile settings
   * @param {string} userId 
   * @param {string} currentPassword 
   * @param {string} newPassword 
   * @returns {Promise<void>}
   */
  async changePassword(userId, currentPassword, newPassword) {
    const user = await userRepository.findById(userId);
    if (!user) {
      throw new ApiError(404, 'User account not found');
    }

    const { valid } = await verifyPassword(currentPassword, user.password);
    if (!valid) {
      throw new ApiError(400, 'Current password is incorrect');
    }

    const hashedPassword = await hashPassword(newPassword);

    await userRepository.updatePassword(userId, hashedPassword);
    await emailService.sendPasswordChangedNotification(user.email, user.firstName);
  },

  /**
   * Verify Email with Token
   * @param {string} token 
   * @returns {Promise<void>}
   */
  async verifyEmail(token) {
    // We are matching the token from resetPasswordToken used as verificationToken
    const user = await userRepository.findByResetToken(token);
    if (!user) {
      throw new ApiError(400, 'Verification token is invalid or has expired');
    }

    // Set isEmailVerified to true
    await userRepository.verifyEmail(user.id);

    // Clear the token
    await userRepository.setResetToken(user.email, null, null);

    // Send welcome email upon verification success
    await emailService.sendWelcomeEmail(user.email, user.firstName);
  },

  /**
   * Resend Verification Email
   * @param {string} email 
   * @returns {Promise<void>}
   */
  async resendVerification(email) {
    const user = await userRepository.findByEmail(email);
    if (!user) {
      throw new ApiError(404, 'User not found with this email');
    }

    if (user.isEmailVerified) {
      throw new ApiError(400, 'This account is already verified');
    }

    const verificationToken = crypto.randomBytes(32).toString('hex');
    const verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

    await userRepository.setResetToken(email, verificationToken, verificationExpires);
    await emailService.sendVerificationEmail(email, verificationToken, user.firstName);
  },

  /**
   * Get Current Authenticated User Profile without password
   * @param {string} userId 
   * @returns {Promise<Object>} User data
   */
  async getMe(userId) {
    const user = await userRepository.findById(userId);
    if (!user) {
      throw new ApiError(404, 'User not found');
    }

    const userWithoutPassword = { ...user };
    delete userWithoutPassword.password;
    delete userWithoutPassword.refreshToken;
    delete userWithoutPassword.resetPasswordToken;
    delete userWithoutPassword.resetPasswordExpiresAt;

    return userWithoutPassword;
  }
};

export default authService;
