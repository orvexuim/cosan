import { jest } from '@jest/globals';
import { auditService } from '../../src/services/audit.service.js';
import mockPrisma from '../helpers/mockDb.js';

describe('AuditService', () => {
  it('writes an entry and scrubs sensitive fields', async () => {
    mockPrisma.auditLog.create.mockSetValue({ id: 'a1' });

    await auditService.log({
      action: 'LOGIN_SUCCESS',
      entity: 'User',
      entityId: 'u1',
      actorId: 'u1',
      actorEmail: 'a@b.com',
      metadata: { password: 'hunter2', token: 'abc', note: 'ok', nested: { refreshToken: 'r' } },
    });

    const data = mockPrisma.auditLog.create.mock.calls[0][0].data;
    expect(data.action).toBe('LOGIN_SUCCESS');
    expect(data.metadata.password).toBe('[REDACTED]');
    expect(data.metadata.token).toBe('[REDACTED]');
    expect(data.metadata.nested.refreshToken).toBe('[REDACTED]');
    expect(data.metadata.note).toBe('ok');
  });

  it('never throws when the write fails', async () => {
    mockPrisma.auditLog.create.mockImplementation(() => Promise.reject(new Error('db down')));
    await expect(auditService.log({ action: 'X', entity: 'Y' })).resolves.toBeUndefined();
  });
});
