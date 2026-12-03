import multer from 'multer';
import { v2 as cloudinary } from 'cloudinary';
import config from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

// Cloudinary Config
cloudinary.config({
  cloud_name: config.cloudinary.cloudName,
  api_key: config.cloudinary.apiKey,
  api_secret: config.cloudinary.apiSecret,
});

// Configure Multer memory storage
const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  if (file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    cb(new ApiError(400, 'Invalid file type. Only images are allowed!'), false);
  }
};

export const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
  fileFilter,
});


/**
 * Validate real image content by file signature (magic bytes).
 * Prevents MIME-type spoofing (e.g. a script uploaded with image/png mimetype).
 */
export const assertImageSignature = (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    throw new ApiError(400, 'Invalid image file');
  }
  const b = buffer;
  const isJpeg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  const isPng = b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 &&
    b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a;
  const isGif = b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38;
  const isWebp = b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP';
  const avifBrand = b.toString('ascii', 4, 12);
  const isAvif = avifBrand === 'ftypavif' || avifBrand === 'ftypavis';
  const isBmp = b[0] === 0x42 && b[1] === 0x4d;

  if (!(isJpeg || isPng || isGif || isWebp || isAvif || isBmp)) {
    throw new ApiError(400, 'File content is not a valid image (signature mismatch)');
  }
};

/**
 * Cloudinary Upload Helper
 * Expects a file buffer from multer memory storage
 */
export const uploadToCloudinary = (fileBuffer, folder = 'cosman') => {
  assertImageSignature(fileBuffer);
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'auto',
      },
      (error, result) => {
        if (error) {
          reject(new ApiError(500, `Cloudinary Upload Failed: ${error.message}`));
        } else {
          resolve({
            url: result.secure_url,
            publicId: result.public_id,
          });
        }
      }
    );

    uploadStream.end(fileBuffer);
  });
};

/**
 * Cloudinary Delete Helper
 */
export const deleteFromCloudinary = async (publicId) => {
  try {
    const result = await cloudinary.uploader.destroy(publicId);
    return result;
  } catch (error) {
    throw new ApiError(500, `Cloudinary Delete Failed: ${error.message}`);
  }
};
