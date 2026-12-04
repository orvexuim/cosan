import jwt from 'jsonwebtoken';
import { prisma } from '../config/database.js';
import ApiError from '../utils/ApiError.js';

export const requireAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new ApiError(401, 'Unauthorized: Access token missing'));
  }

  const token = authHeader.split(' ')[1];
  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    return next(new ApiError(401, 'Unauthorized: Invalid access token'));
  }

  try {
    // Re-validate against the database on every request so role changes and
    // account deletion take effect immediately (privilege revocation), instead
    // of persisting until the access token expires. The token's role claim is
    // deliberately ignored in favour of the current database role.
    const dbUser = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: { id: true, role: true },
    });
    if (!dbUser) {
      return next(new ApiError(401, 'Unauthorized: Account no longer exists'));
    }
    req.user = { id: dbUser.id, role: dbUser.role };
    return next();
  } catch (err) {
    return next(err);
  }
};

export const requireAdmin = (req, res, next) => {
  if (!req.user || (req.user.role !== 'ADMIN' && req.user.role !== 'MODERATOR')) {
    return next(new ApiError(403, 'Forbidden: Admin access required'));
  }
  next();
};

// Aliases used by the route layer.
// `authenticate` verifies the access token; `authorize(...roles)` is a
// role-based guard factory (e.g. authorize('ADMIN')).
export const authenticate = requireAuth;

export const authorize = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return next(new ApiError(403, 'Forbidden: Insufficient permissions'));
  }
  return next();
};
