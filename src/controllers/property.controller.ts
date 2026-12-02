import type { Request, Response } from 'express';
import * as propertyService from '../services/property.service';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/response';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const query = req.query as unknown as propertyService.ListPropertiesParams;
  const { items, meta } = await propertyService.listProperties(query, req.user?._id);
  return sendSuccess(res, items, 'Properties retrieved successfully', 200, meta);
});

export const featured = asyncHandler(async (req: Request, res: Response) => {
  const limit = Number(req.query.limit) || 10;
  const items = await propertyService.getFeaturedProperties(limit, req.user?._id);
  return sendSuccess(res, items, 'Featured properties retrieved successfully');
});

export const detail = asyncHandler(async (req: Request, res: Response) => {
  const property = await propertyService.getPropertyById(String(req.params.id), req.user?._id);
  return sendSuccess(res, property, 'Property retrieved successfully');
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  const files = Array.isArray(req.files) ? (req.files as Express.Multer.File[]) : [];
  const property = await propertyService.createProperty(req.user!, req.body, files);
  return sendSuccess(res, property, 'Property listed successfully', 201);
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  const files = Array.isArray(req.files) ? (req.files as Express.Multer.File[]) : [];
  const property = await propertyService.updateProperty(
    req.user!,
    String(req.params.id),
    req.body,
    files,
  );
  return sendSuccess(res, property, 'Property updated successfully');
});

export const remove = asyncHandler(async (req: Request, res: Response) => {
  await propertyService.deleteProperty(req.user!, String(req.params.id));
  return sendSuccess(res, null, 'Property deleted successfully');
});

export const toggleFavorite = asyncHandler(async (req: Request, res: Response) => {
  const result = await propertyService.toggleFavoriteProperty(req.user!, String(req.params.id));
  return sendSuccess(
    res,
    result,
    result.isFavorite ? 'Added to favorites' : 'Removed from favorites',
  );
});
