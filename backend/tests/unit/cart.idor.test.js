import { jest } from '@jest/globals';
import cartService from '../../src/services/cart.service.js';
import mockPrisma from '../helpers/mockDb.js';

describe('Cart IDOR protection', () => {
  it('updateItem scopes lookup to the requesting user and 404s otherwise', async () => {
    mockPrisma.cartItem.findFirst.mockSetValue(null);
    await expect(cartService.updateItem('user-123', 'item-x', 2)).rejects.toHaveProperty('statusCode', 404);
    expect(mockPrisma.cartItem.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ id: 'item-x', cart: { userId: 'user-123' } }) })
    );
  });

  it('removeItem scopes lookup to the requesting user and 404s otherwise', async () => {
    mockPrisma.cartItem.findFirst.mockSetValue(null);
    await expect(cartService.removeItem('user-123', 'item-x')).rejects.toHaveProperty('statusCode', 404);
    expect(mockPrisma.cartItem.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ id: 'item-x', cart: { userId: 'user-123' } }) })
    );
  });
});
