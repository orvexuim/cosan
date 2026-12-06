import { prisma } from '../config/database.js';
import { ApiError } from '../utils/ApiError.js';
import config from '../config/env.js';
import { uploadToCloudinary, deleteFromCloudinary, assertImageSignature } from '../middlewares/upload.js';

const cfg = config.cloudinary || {};
export const isStorageConfigured = () =>
  Boolean(cfg.cloudName && cfg.apiKey && cfg.apiSecret && !String(cfg.cloudName).startsWith('local_dev'));

export const uploadService = {
  async uploadImages(files, folder = 'cosman/products') {
    if (!isStorageConfigured()) throw new ApiError(503, 'Image storage is not configured (Cloudinary credentials missing).');
    if (!Array.isArray(files) || !files.length) throw new ApiError(400, 'No files uploaded');
    const out = [];
    for (const f of files) {
      assertImageSignature(f.buffer);
      const r = await uploadToCloudinary(f.buffer, folder);
      out.push({ url: r.url, publicId: r.publicId });
    }
    return out;
  },
  async deleteImage({ url, publicId }) {
    if (!isStorageConfigured()) throw new ApiError(503, 'Image storage is not configured (Cloudinary credentials missing).');
    if (!publicId) throw new ApiError(400, 'publicId is required');
    if (url) {
      const refs = await prisma.product.count({ where: { OR: [{ mainImage: url }, { images: { has: url } }] } });
      if (refs > 0) throw new ApiError(409, 'Image is still referenced by a product');
    }
    return deleteFromCloudinary(publicId);
  },
};

export default uploadService;
