import { asyncHandler } from '../utils/asyncHandler.js';
import { prisma } from '../config/database.js';
import { successResponse } from '../utils/ApiResponse.js';
import adminService from '../services/admin.service.js';
import { auditService } from '../services/audit.service.js';

export const getAllUsers = asyncHandler(async (req, res) => {
  const { search, role, page = 1, limit = 10 } = req.query;
  const result = await adminService.getAllUsers({ search, role, page: parseInt(page), limit: parseInt(limit) });
  return successResponse(res, { data: result, message: 'Users retrieved' });
});

export const getUserById = asyncHandler(async (req, res) => {
  const user = await adminService.getUserById(req.params.id);
  return successResponse(res, { data: user, message: 'User retrieved' });
});

export const updateUserRole = asyncHandler(async (req, res) => {
  const { role } = req.body;
  const user = await adminService.updateUserRole(req.params.id, role);
  await auditService.fromRequest(req, {
    action: 'ADMIN_USER_ROLE_CHANGED',
    entity: 'User',
    entityId: req.params.id,
    metadata: { newRole: role },
  });
  return successResponse(res, { data: user, message: 'User role updated' });
});

export const toggleUserActive = asyncHandler(async (req, res) => {
  const { isActive } = req.body;
  const user = await adminService.toggleUserActive(req.params.id, isActive);
  await auditService.fromRequest(req, {
    action: 'ADMIN_USER_STATUS_CHANGED',
    entity: 'User',
    entityId: req.params.id,
    metadata: { isActive },
  });
  return successResponse(res, { data: user, message: 'User status updated' });
});

export const getDashboardStats = asyncHandler(async (req, res) => {
  const { dateFrom, dateTo } = req.query;
  const stats = await adminService.getDashboardStats({ dateFrom, dateTo });
  return successResponse(res, { data: stats, message: 'Dashboard stats retrieved' });
});

export const getSalesAnalytics = asyncHandler(async (req, res) => {
  const { dateFrom, dateTo, granularity } = req.query;
  const analytics = await adminService.getSalesAnalytics({ dateFrom, dateTo, granularity });
  return successResponse(res, { data: analytics, message: 'Sales analytics retrieved' });
});

export const getTopProducts = asyncHandler(async (req, res) => {
  const { limit = 10 } = req.query;
  const products = await adminService.getTopProducts(parseInt(limit));
  return successResponse(res, { data: products, message: 'Top products retrieved' });
});

export const getTopCustomers = asyncHandler(async (req, res) => {
  const { limit = 10 } = req.query;
  const customers = await adminService.getTopCustomers(parseInt(limit));
  return successResponse(res, { data: customers, message: 'Top customers retrieved' });
});

export const getOrderStats = asyncHandler(async (req, res) => {
  const stats = await adminService.getOrderStats();
  return successResponse(res, { data: stats, message: 'Order stats retrieved' });
});

export const getRevenueByPaymentMethod = asyncHandler(async (req, res) => {
  const stats = await adminService.getRevenueByPaymentMethod();
  return successResponse(res, { data: stats, message: 'Revenue by payment method retrieved' });
});


export const getAdminProducts = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 12));
  const where = {};
  if (req.query.search) where.OR = [{ name: { contains: req.query.search, mode: 'insensitive' } }, { sku: { contains: req.query.search, mode: 'insensitive' } }];
  if (req.query.categoryId) where.categoryId = req.query.categoryId;
  if (req.query.isActive === 'true') where.isActive = true;
  if (req.query.isActive === 'false') where.isActive = false;
  const [items, total] = await prisma.$transaction([
    prisma.product.findMany({ where, include: { variants: true, category: true }, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
    prisma.product.count({ where }),
  ]);
  return successResponse(res, { data: { items, total, page, limit, totalPages: Math.ceil(total / limit) }, message: 'Products retrieved' });
});


export const getAdminCustomers = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 12));
  const where = {};
  if (req.query.search) where.OR = [
    { email: { contains: req.query.search, mode: 'insensitive' } },
    { firstName: { contains: req.query.search, mode: 'insensitive' } },
    { lastName: { contains: req.query.search, mode: 'insensitive' } },
  ];
  const [users, total] = await prisma.$transaction([
    prisma.user.findMany({ where, select: { id: true, email: true, firstName: true, lastName: true, role: true, createdAt: true }, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
    prisma.user.count({ where }),
  ]);
  const agg = users.length ? await prisma.order.groupBy({ by: ['userId'], where: { userId: { in: users.map((u) => u.id) }, status: { in: ['PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED'] } }, _sum: { totalAmount: true }, _count: { id: true } }) : [];
  const map = {}; agg.forEach((a) => { map[a.userId] = { spent: a._sum.totalAmount, orders: a._count.id }; });
  const items = users.map((u) => ({ ...u, orderCount: (map[u.id] || {}).orders || 0, totalSpent: (map[u.id] || {}).spent || 0 }));
  return successResponse(res, { data: { items, total, page, limit, totalPages: Math.ceil(total / limit) }, message: 'Customers retrieved' });
});
