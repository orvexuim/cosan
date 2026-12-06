import { uploadService } from '../services/upload.service.js';
import { successResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const uploadImages = asyncHandler(async (req, res) => {
  const files = req.files || (req.file ? [req.file] : []);
  const images = await uploadService.uploadImages(files);
  return res.status(201).json(successResponse(images, 'Images uploaded successfully'));
});

export const deleteImage = asyncHandler(async (req, res) => {
  const { url, publicId } = req.body || {};
  const result = await uploadService.deleteImage({ url, publicId });
  return res.status(200).json(successResponse(result, 'Image deleted successfully'));
});
