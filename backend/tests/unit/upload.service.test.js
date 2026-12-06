import { jest } from '@jest/globals';

jest.unstable_mockModule('../src/middlewares/upload.js', () => ({
  uploadToCloudinary: jest.fn(),
  deleteFromCloudinary: jest.fn(),
  assertImageSignature: jest.fn(),
  upload: {},
}));

const up = await import('../../src/middlewares/upload.js');
const { uploadService, isStorageConfigured } = await import('../../src/services/upload.service.js');
const config = (await import('../../src/config/env.js')).default;
const { ApiError } = await import('../../src/utils/ApiError.js');
const mockPrisma = (await import('../helpers/mockDb.js')).default;

describe('Upload service', () => {
  afterEach(() => jest.clearAllMocks());

  it('reports storage unconfigured for placeholder credentials', () => {
    config.cloudinary.cloudName = 'local_dev';
    expect(isStorageConfigured()).toBe(false);
  });

  it('rejects uploads with 503 when Cloudinary is not configured', async () => {
    config.cloudinary.cloudName = 'local_dev';
    await expect(uploadService.uploadImages([{ buffer: Buffer.from('x') }])).rejects.toMatchObject({ statusCode: 503 });
  });

  it('uploads multiple images when configured', async () => {
    config.cloudinary.cloudName = 'cosman'; config.cloudinary.apiKey = 'k'; config.cloudinary.apiSecret = 's';
    up.assertImageSignature.mockReturnValue(true);
    up.uploadToCloudinary.mockResolvedValue({ url: 'https://res.cloudinary.com/x.jpg', publicId: 'pub1' });
    const r = await uploadService.uploadImages([{ buffer: Buffer.from('a') }, { buffer: Buffer.from('b') }]);
    expect(r).toHaveLength(2);
    expect(r[0]).toHaveProperty('publicId', 'pub1');
  });

  it('rejects invalid image content (signature)', async () => {
    config.cloudinary.cloudName = 'cosman';
    up.assertImageSignature.mockImplementation(() => { throw new ApiError(400, 'signature mismatch'); });
    await expect(uploadService.uploadImages([{ buffer: Buffer.from('notimg') }])).rejects.toMatchObject({ statusCode: 400 });
  });

  it('propagates Cloudinary failure (never fakes success)', async () => {
    config.cloudinary.cloudName = 'cosman';
    up.assertImageSignature.mockReturnValue(true);
    up.uploadToCloudinary.mockRejectedValue(new ApiError(500, 'Cloudinary Upload Failed'));
    await expect(uploadService.uploadImages([{ buffer: Buffer.from('a') }])).rejects.toMatchObject({ statusCode: 500 });
  });

  it('refuses to delete an image still referenced by a product', async () => {
    config.cloudinary.cloudName = 'cosman';
    mockPrisma.product.count.mockSetValue(1);
    await expect(uploadService.deleteImage({ url: 'https://x/y.jpg', publicId: 'p1' })).rejects.toMatchObject({ statusCode: 409 });
  });
});
