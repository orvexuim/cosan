import { jest } from '@jest/globals';
import authService from '../../src/services/auth.service.js';
import mockPrisma from '../helpers/mockDb.js';
import { mockUser } from '../helpers/mockData.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';

const sha256 = (t) => crypto.createHash('sha256').update(t).digest('hex');
import ApiError from '../../src/utils/ApiError.js';

describe('AuthService Unit Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('register', () => {
    it('should successfully register a new user and return user + tokens', async () => {
      const userData = {
        email: 'luxury@cosman.com',
        password: 'securePassword123',
        firstName: 'Karim',
        lastName: 'Bennani',
        phone: '+212600000000',
      };

      mockPrisma.user.findUnique.mockSetValue(null);

      const createdUser = mockUser({
        email: userData.email,
        firstName: userData.firstName,
        lastName: userData.lastName,
        phone: userData.phone,
      });
      mockPrisma.user.create.mockSetValue(createdUser);
      mockPrisma.user.update.mockSetValue(createdUser);

      const result = await authService.register(userData);

      expect(mockPrisma.user.findUnique).toHaveBeenCalledWith({
        where: { email: userData.email },
      });
      expect(mockPrisma.user.create).toHaveBeenCalled();
      expect(result.user.email).toBe(userData.email);
      expect(result.user.password).toBeUndefined();
      expect(result.tokens.accessToken).toBeDefined();
      expect(result.tokens.refreshToken).toBeDefined();
    });

    it('should throw an ApiError if the email is already registered', async () => {
      const userData = {
        email: 'luxury@cosman.com',
        password: 'securePassword123',
        firstName: 'Karim',
        lastName: 'Bennani',
      };

      const existingUser = mockUser({ email: userData.email });
      mockPrisma.user.findUnique.mockSetValue(existingUser);

      await expect(authService.register(userData)).rejects.toThrow(ApiError);
      await expect(authService.register(userData)).rejects.toHaveProperty('statusCode', 400);
      expect(mockPrisma.user.create).not.toHaveBeenCalled();
    });
  });

  describe('login', () => {
    it('should successfully authenticate user with correct credentials', async () => {
      const plainPassword = 'correctPassword123';
      const hashedPassword = await bcrypt.hash(plainPassword, 12);
      const user = mockUser({ password: hashedPassword });

      mockPrisma.user.findUnique.mockSetValue(user);
      mockPrisma.user.update.mockSetValue(user);

      const result = await authService.login(user.email, plainPassword);

      expect(mockPrisma.user.findUnique).toHaveBeenCalledWith({
        where: { email: user.email },
      });
      expect(result.tokens.accessToken).toBeDefined();
      expect(result.tokens.refreshToken).toBeDefined();
      expect(result.user.email).toBe(user.email);
      expect(result.user.password).toBeUndefined();
    });

    it('should throw an ApiError if the password is wrong', async () => {
      const plainPassword = 'correctPassword123';
      const hashedPassword = await bcrypt.hash(plainPassword, 12);
      const user = mockUser({ password: hashedPassword });

      mockPrisma.user.findUnique.mockSetValue(user);

      await expect(authService.login(user.email, 'wrongPassword123')).rejects.toThrow(ApiError);
      await expect(authService.login(user.email, 'wrongPassword123')).rejects.toHaveProperty('statusCode', 401);
    });

    it('should throw an ApiError if the user is not found', async () => {
      mockPrisma.user.findUnique.mockSetValue(null);

      await expect(authService.login('nonexistent@cosman.com', 'somePass')).rejects.toThrow(ApiError);
      await expect(authService.login('nonexistent@cosman.com', 'somePass')).rejects.toHaveProperty('statusCode', 401);
    });
  });

  describe('forgotPassword', () => {
    it('should store a reset token for a registered user and resolve silently', async () => {
      const user = mockUser();
      mockPrisma.user.findUnique.mockSetValue(user);
      mockPrisma.user.update.mockSetValue(user);

      await expect(authService.forgotPassword(user.email)).resolves.toBeUndefined();

      expect(mockPrisma.user.findUnique).toHaveBeenCalledWith({
        where: { email: user.email },
      });
      expect(mockPrisma.user.update).toHaveBeenCalled();
    });

    it('should resolve silently (no throw) when user is not found, for security', async () => {
      mockPrisma.user.findUnique.mockSetValue(null);

      await expect(authService.forgotPassword('nonexistent@cosman.com')).resolves.toBeUndefined();
      expect(mockPrisma.user.update).not.toHaveBeenCalled();
    });
  });

  describe('resetPassword', () => {
    it('should reset user password with a valid token and resolve silently', async () => {
      const user = mockUser();
      const token = 'validResetToken123';

      mockPrisma.user.findFirst.mockSetValue(user);
      mockPrisma.user.update.mockSetValue(user);

      await expect(authService.resetPassword(token, 'newStrongPassword99')).resolves.toBeUndefined();

      expect(mockPrisma.user.findFirst).toHaveBeenCalled();
      expect(mockPrisma.user.update).toHaveBeenCalled();
    });

    it('should throw an ApiError if reset token is invalid or expired', async () => {
      mockPrisma.user.findFirst.mockSetValue(null);

      await expect(authService.resetPassword('invalidToken', 'newStrongPassword99')).rejects.toThrow(ApiError);
      await expect(authService.resetPassword('invalidToken', 'newStrongPassword99')).rejects.toHaveProperty('statusCode', 400);
      expect(mockPrisma.user.update).not.toHaveBeenCalled();
    });
  });

  describe('refreshTokens', () => {
    it('should generate new tokens with a valid refresh token', async () => {
      const user = mockUser();
      const token = jwt.sign({ id: user.id }, process.env.JWT_REFRESH_SECRET, { expiresIn: '7d' });

      mockPrisma.user.findUnique.mockSetValue(mockUser({ id: user.id, refreshToken: sha256(token) }));
      mockPrisma.user.update.mockSetValue(user);

      const result = await authService.refreshTokens(token);

      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
    });

    it('should throw an ApiError if refresh token is invalid', async () => {
      await expect(authService.refreshTokens('thisIsAnInvalidRefreshToken')).rejects.toThrow(ApiError);
      await expect(authService.refreshTokens('thisIsAnInvalidRefreshToken')).rejects.toHaveProperty('statusCode', 401);
    });
  });

  describe('verifyEmail', () => {
    it('should verify email with a valid verification token and resolve silently', async () => {
      const user = mockUser({ isEmailVerified: false });
      const token = 'validVerificationToken';

      mockPrisma.user.findFirst.mockSetValue(user);
      mockPrisma.user.update.mockSetValue(mockUser({ isEmailVerified: true }));

      await expect(authService.verifyEmail(token)).resolves.toBeUndefined();

      expect(mockPrisma.user.findFirst).toHaveBeenCalled();
      expect(mockPrisma.user.update).toHaveBeenCalled();
    });

    it('should throw an ApiError if verification token is invalid', async () => {
      mockPrisma.user.findFirst.mockSetValue(null);

      await expect(authService.verifyEmail('invalidVerificationToken')).rejects.toThrow(ApiError);
      await expect(authService.verifyEmail('invalidVerificationToken')).rejects.toHaveProperty('statusCode', 400);
    });
  });
});
