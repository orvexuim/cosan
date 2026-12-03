import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { authService } from '../services/auth.service.js';
import { auditService } from '../services/audit.service.js';
import { sessionCookieOptions } from '../config/cookies.js';

// Helper to set cookies securely
const setTokenCookies = (res, tokens) => {
  res.cookie('accessToken', tokens.accessToken, {
    ...sessionCookieOptions,
    maxAge: 15 * 60 * 1000, // 15 mins
  });

  res.cookie('refreshToken', tokens.refreshToken, {
    ...sessionCookieOptions,
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  });
};

// Helper to clear cookies on logout
const clearTokenCookies = (res) => {
  res.clearCookie('accessToken', sessionCookieOptions);
  res.clearCookie('refreshToken', sessionCookieOptions);
};

export const register = asyncHandler(async (req, res) => {
  const result = await authService.register(req.body);
  setTokenCookies(res, result.tokens);

  await auditService.log({
    action: 'USER_REGISTERED',
    entity: 'User',
    entityId: result.user.id,
    actorId: result.user.id,
    actorEmail: result.user.email,
    ip: req.ip,
    userAgent: req.headers['user-agent'] || null,
  });

  res.status(201).json(
    ApiResponse.success(
      { user: result.user, tokens: result.tokens },
      'Registration successful. Please verify your email.',
      201
    )
  );
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  let result;
  try {
    result = await authService.login(email, password);
  } catch (err) {
    await auditService.log({
      action: 'LOGIN_FAILED',
      entity: 'User',
      actorEmail: email || null,
      ip: req.ip,
      userAgent: req.headers['user-agent'] || null,
    });
    throw err;
  }
  setTokenCookies(res, result.tokens);

  await auditService.log({
    action: 'LOGIN_SUCCESS',
    entity: 'User',
    entityId: result.user.id,
    actorId: result.user.id,
    actorEmail: result.user.email,
    ip: req.ip,
    userAgent: req.headers['user-agent'] || null,
  });

  res.status(200).json(
    ApiResponse.success(
      { user: result.user, tokens: result.tokens },
      'Login successful'
    )
  );
});

export const refreshToken = asyncHandler(async (req, res) => {
  // Try retrieving refresh token from cookies, headers, or body
  let token = req.body.refreshToken || (req.cookies && req.cookies.refreshToken);

  if (!token && req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }

  const tokens = await authService.refreshTokens(token);
  setTokenCookies(res, tokens);

  res.status(200).json(
    ApiResponse.success(
      tokens,
      'Token refreshed successfully'
    )
  );
});

export const logout = asyncHandler(async (req, res) => {
  if (req.user) {
    await authService.logout(req.user.id);
    await auditService.fromRequest(req, { action: 'LOGOUT', entity: 'User', entityId: req.user.id });
  }
  clearTokenCookies(res);

  res.status(200).json(
    ApiResponse.success(
      null,
      'Logged out successfully'
    )
  );
});

export const forgotPassword = asyncHandler(async (req, res) => {
  await authService.forgotPassword(req.body.email);

  res.status(200).json(
    ApiResponse.success(
      null,
      'If your email is registered in our records, you will receive a secure password reset link shortly'
    )
  );
});

export const resetPassword = asyncHandler(async (req, res) => {
  // Token could be in query or body
  const token = req.query.token || req.body.token;
  const { password } = req.body;

  await authService.resetPassword(token, password);

  await auditService.fromRequest(req, { action: 'PASSWORD_RESET', entity: 'User' });

  res.status(200).json(
    ApiResponse.success(
      null,
      'Password reset successful. You can now login with your new credentials'
    )
  );
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  await authService.changePassword(req.user.id, currentPassword, newPassword);

  await auditService.fromRequest(req, { action: 'PASSWORD_CHANGED', entity: 'User', entityId: req.user.id });

  res.status(200).json(
    ApiResponse.success(
      null,
      'Password changed successfully'
    )
  );
});

export const verifyEmail = asyncHandler(async (req, res) => {
  const token = req.query.token || req.body.token;
  await authService.verifyEmail(token);

  await auditService.fromRequest(req, { action: 'EMAIL_VERIFIED', entity: 'User' });

  res.status(200).json(
    ApiResponse.success(
      null,
      'Email verification successful. Welcome to COSMAN Maison'
    )
  );
});

export const resendVerification = asyncHandler(async (req, res) => {
  await authService.resendVerification(req.body.email);

  res.status(200).json(
    ApiResponse.success(
      null,
      'Verification email has been resent successfully'
    )
  );
});

export const getMe = asyncHandler(async (req, res) => {
  const profile = await authService.getMe(req.user.id);

  res.status(200).json(
    ApiResponse.success(
      profile,
      'Profile retrieved successfully'
    )
  );
});
export default {
  register,
  login,
  refreshToken,
  logout,
  forgotPassword,
  resetPassword,
  changePassword,
  verifyEmail,
  resendVerification,
  getMe,
};
