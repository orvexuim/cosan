import { PrismaClient } from '@prisma/client';
import ApiError from '../utils/ApiError.js';
import cartService from './cart.service.js';
import couponService from './coupon.service.js';
import { isPaymentEnabled } from '../config/payments.js';
import { D, round2, minDec } from '../utils/money.js';
import { CURRENCY } from '../config/currency.js';

const prisma = new PrismaClient();

export class OrderService {
  generateOrderNumber() {
    const prefix = 'CSM';
    const timestamp = Date.now().toString().slice(-6);
    const random = Math.floor(1000 + Math.random() * 9000);
    return `${prefix}-${timestamp}-${random}`;
  }

  async createOrder(userId, data) {
    const { shippingAddressId, paymentMethod, couponCode, notes } = data;
    if (!isPaymentEnabled(paymentMethod)) {
      throw new ApiError(400, 'This payment method is not available');
    }

    // Get Cart
    const cart = await cartService.getCart(userId);
    if (!cart.items || !cart.items.length) {
      throw new ApiError(400, 'Cannot place an order with an empty cart');
    }

    // Check items stock and validity
    for (const item of cart.items) {
      const product = await prisma.product.findUnique({ where: { id: item.productId } });
      if (!product) {
        throw new ApiError(404, `Product not found: ${item.productId}`);
      }

      if (item.productVariantId) {
        const variant = await prisma.productVariant.findUnique({ where: { id: item.productVariantId } });
        if (!variant) {
          throw new ApiError(404, `Product variant not found: ${item.productVariantId}`);
        }
        if (variant.stock < item.quantity) {
          throw new ApiError(400, `Insufficient stock for product ${product.name} variant size ${variant.size}`);
        }
      }
    }

    // Verify Address
    const address = await prisma.address.findUnique({ where: { id: shippingAddressId } });
    if (!address) {
      throw new ApiError(404, 'Shipping address not found');
    }

    // Calculate subtotal with exact decimal arithmetic (MAD)
    const subtotal = cart.items.reduce((sum, item) => sum.add(D(item.price).mul(item.quantity)), D(0));

    // Apply Coupon if present
    let discount = D(0);
    let couponId = null;
    if (couponCode) {
      const coupon = await couponService.validateCoupon(couponCode, subtotal);
      couponId = coupon.id;

      if (coupon.type === 'PERCENTAGE') {
        discount = subtotal.mul(D(coupon.value)).div(100);
        if (coupon.maxDiscount) {
          discount = minDec(discount, coupon.maxDiscount);
        }
      } else if (coupon.type === 'FIXED_AMOUNT') {
        discount = D(coupon.value);
      }
      discount = minDec(discount, subtotal);
    }
    discount = round2(discount);

    const currency = CURRENCY.code; // server-side only; never from client
    const shippingCost = subtotal.sub(discount).gt(300) ? D(0) : D(15); // Free shipping on orders > 300
    const taxAmount = round2(subtotal.sub(discount).mul(D('0.1'))); // 10% VAT
    const totalAmount = round2(subtotal.sub(discount).add(shippingCost).add(taxAmount));

    const orderNumber = this.generateOrderNumber();

    // Create Order with Transaction to deduct stocks and clear cart
    const order = await prisma.$transaction(async (tx) => {
      // Deduct stock
      for (const item of cart.items) {
        if (item.productVariantId) {
          // Atomic guarded decrement: prevents oversell under concurrency and
          // never drives stock negative. If 0 rows match, stock was insufficient.
          const dec = await tx.productVariant.updateMany({
            where: { id: item.productVariantId, stock: { gte: item.quantity } },
            data: { stock: { decrement: item.quantity } },
          });
          if (!dec || dec.count === 0) {
            throw new ApiError(400, 'Insufficient stock for one or more items');
          }
        }
      }

      // Increment coupon usage if used
      if (couponId) {
        await tx.coupon.update({
          where: { id: couponId },
          data: {
            usedCount: {
              increment: 1
            }
          }
        });
      }

      // Create Order
      const newOrder = await tx.order.create({
        data: {
          userId,
          orderNumber,
          status: 'PENDING',
          subtotal,
          discount,
          shippingCost,
          taxAmount,
          totalAmount,
          currency,
          couponId,
          shippingAddressId,
          paymentMethod,
          paymentStatus: 'PENDING',
          notes,
          items: {
            create: cart.items.map(item => ({
              productId: item.productId,
              productVariantId: item.productVariantId,
              productName: item.product.name,
              productImage: item.product.mainImage,
              size: item.variant?.size || null,
              color: item.variant?.color || null,
              quantity: item.quantity,
              price: D(item.price)
            }))
          }
        },
        include: {
          items: true
        }
      });

      // Clear Cart Items
      await tx.cartItem.deleteMany({
        where: { cartId: cart.id }
      });

      return newOrder;
    });

    return order;
  }

  async cancelOrder(userId, orderId, userRole = 'CUSTOMER') {
    const order = await prisma.order.findUnique({
      where: { id: orderId }
    });

    if (!order) {
      throw new ApiError(404, 'Order not found');
    }

    // Security check: must be owner or admin/mod
    if (userRole === 'CUSTOMER' && order.userId !== userId) {
      throw new ApiError(403, 'You are not authorized to cancel this order');
    }

    // Cancellation restrictions
    if (['SHIPPED', 'DELIVERED', 'CANCELLED', 'REFUNDED'].includes(order.status)) {
      throw new ApiError(400, `Cannot cancel order with status ${order.status}`);
    }

    // Cancel order and return items to stock
    const updatedOrder = await prisma.$transaction(async (tx) => {
      const items = await tx.orderItem.findMany({
        where: { orderId }
      });

      // Return stocks
      for (const item of items) {
        if (item.productVariantId) {
          await tx.productVariant.update({
            where: { id: item.productVariantId },
            data: {
              stock: {
                increment: item.quantity
              }
            }
          });
        }
      }

      // Update order status
      return tx.order.update({
        where: { id: orderId },
        data: { status: 'CANCELLED' },
        include: { items: true }
      });
    });

    return updatedOrder;
  }

  async updatePaymentStatus(orderId, status) {
    const allowed = ['PENDING', 'PAID', 'FAILED', 'REFUNDED'];
    if (!allowed.includes(status)) {
      throw new ApiError(400, `Invalid payment status: ${status}`);
    }

    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order) {
      throw new ApiError(404, 'Order not found');
    }

    // Idempotency & safe transitions: a settled state is never regressed.
    if (order.paymentStatus === status) return order;
    if (order.paymentStatus === 'REFUNDED') return order; // late/duplicate event
    if (order.paymentStatus === 'PAID' && status === 'FAILED') return order;

    const data = { paymentStatus: status };
    if (status === 'PAID' && order.status === 'PENDING') data.status = 'PAID';

    return prisma.order.update({ where: { id: orderId }, data, include: { items: true } });
  }

  async updateOrderStatus(orderId, status) {
    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order) {
      throw new ApiError(404, 'Order not found');
    }

    const updated = await prisma.order.update({
      where: { id: orderId },
      data: { status },
      include: { items: true }
    });

    return updated;
  }
  async getMyOrders(userId, { page = 1, limit = 10, status } = {}) {
    const skip = (page - 1) * limit;
    const where = { userId };
    if (status) where.status = status;
    const [items, total] = await prisma.$transaction([
      prisma.order.findMany({
        where,
        include: { items: true },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.order.count({ where }),
    ]);
    return { items, total, page, limit };
  }

  async getOrderById(orderId, userId, userRole = 'CUSTOMER') {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true, shippingAddress: true, user: { select: { id: true, email: true, firstName: true, lastName: true } } },
    });
    if (!order) throw new ApiError(404, 'Order not found');
    if (userRole !== 'ADMIN' && order.userId !== userId) throw new ApiError(403, 'You are not authorized to view this order');
    return order;
  }

  async getAllOrders({ page = 1, limit = 20, status, paymentStatus, dateFrom, dateTo } = {}) {
    const skip = (page - 1) * limit;
    const where = {};
    if (status) where.status = status;
    if (paymentStatus) where.paymentStatus = paymentStatus;
    if (dateFrom || dateTo) {
      where.createdAt = {};
      if (dateFrom) where.createdAt.gte = new Date(dateFrom);
      if (dateTo) where.createdAt.lte = new Date(dateTo);
    }
    const [items, total] = await prisma.$transaction([
      prisma.order.findMany({
        where,
        include: { items: true, user: { select: { id: true, email: true, firstName: true, lastName: true } } },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.order.count({ where }),
    ]);
    return { items, total, page, limit };
  }

  async updateTracking(orderId, trackingNumber, carrier) {
    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new ApiError(404, 'Order not found');
    const updated = await prisma.order.update({
      where: { id: orderId },
      data: { trackingNumber, carrier, status: 'SHIPPED' },
      include: { items: true },
    });
    return updated;
  }

}

export const orderService = new OrderService();
export default orderService;
