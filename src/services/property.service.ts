import crypto from 'crypto';
import mongoose, { type FilterQuery, type SortOrder } from 'mongoose';
import { Favorite } from '../models/Favorite.model';
import {
  type IPropertyDocument,
  Property,
  type PropertyPurpose,
  type PropertyType,
  serializeProperty,
} from '../models/Property.model';
import type { IUserDocument } from '../models/User.model';
import { ApiError } from '../utils/ApiError';
import type { PaginationMeta } from '../utils/response';
import { createNotification } from './notification.service';
import { uploadImages } from './upload.service';

export interface ListPropertiesParams {
  page: number;
  limit: number;
  purpose?: string;
  type?: string;
  city?: string;
  search?: string;
  minPrice?: number;
  maxPrice?: number;
  minBeds?: number;
  features?: string;
  featured?: boolean;
  sortBy?: 'newest' | 'oldest' | 'price_asc' | 'price_desc' | 'area_desc';
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function generateRefId(): string {
  return `GHB-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function normalizeFilterPurpose(raw?: string): PropertyPurpose | null {
  if (!raw || raw.toLowerCase() === 'all') return null;
  const val = raw.trim().toLowerCase();
  if (val.includes('rent')) return 'For Rent';
  if (val.includes('sale') || val.includes('sell') || val.includes('buy')) return 'For Sale';
  return null;
}

const TYPE_MAP: Record<string, PropertyType> = {
  apartment: 'Apartment',
  house: 'House',
  duplex: 'Duplex',
  plot: 'Plot',
  land: 'Land',
  commercial: 'Commercial',
};

function getSortSpec(sortBy?: string): Record<string, SortOrder> {
  switch (sortBy) {
    case 'oldest':
      return { createdAt: 1 };
    case 'price_asc':
      return { price: 1, createdAt: -1 };
    case 'price_desc':
      return { price: -1, createdAt: -1 };
    case 'area_desc':
      return { sqft: -1, createdAt: -1 };
    case 'newest':
    default:
      return { createdAt: -1 };
  }
}

async function getFavoriteIdSet(
  userId: mongoose.Types.ObjectId | undefined,
  propertyIds: mongoose.Types.ObjectId[],
): Promise<Set<string>> {
  if (!userId || propertyIds.length === 0) return new Set();
  const favs = await Favorite.find({ userId, propertyId: { $in: propertyIds } })
    .select('propertyId')
    .lean();
  return new Set(favs.map((f) => String(f.propertyId)));
}

export async function listProperties(
  params: ListPropertiesParams,
  currentUserId?: mongoose.Types.ObjectId,
): Promise<{ items: Record<string, unknown>[]; meta: PaginationMeta }> {
  const filter: FilterQuery<IPropertyDocument> = { status: 'active' };

  const purpose = normalizeFilterPurpose(params.purpose);
  if (purpose) filter.purpose = purpose;

  if (params.type && params.type.toLowerCase() !== 'all') {
    const mapped = TYPE_MAP[params.type.trim().toLowerCase()];
    if (mapped) filter.type = mapped;
  }

  if (params.city) {
    filter.city = new RegExp(escapeRegex(params.city), 'i');
  }

  if (params.featured === true) {
    filter.isFeatured = true;
  }

  if (params.minPrice !== undefined || params.maxPrice !== undefined) {
    filter.price = {};
    if (params.minPrice !== undefined) filter.price.$gte = params.minPrice;
    if (params.maxPrice !== undefined) filter.price.$lte = params.maxPrice;
  }

  if (params.minBeds !== undefined && params.minBeds > 0) {
    filter.beds = { $gte: params.minBeds };
  }

  if (params.features) {
    const list = params.features
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    if (list.length > 0) {
      filter.features = {
        $all: list.map((feat) => new RegExp(`^${escapeRegex(feat)}$`, 'i')),
      };
    }
  }

  if (params.search && params.search.trim().length > 0) {
    const regex = new RegExp(escapeRegex(params.search.trim()), 'i');
    filter.$or = [
      { title: regex },
      { location: regex },
      { city: regex },
      { description: regex },
      { buildingName: regex },
    ];
  }

  const page = Math.max(1, params.page);
  const limit = Math.min(50, Math.max(1, params.limit));
  const skip = (page - 1) * limit;

  const [docs, total] = await Promise.all([
    Property.find(filter).sort(getSortSpec(params.sortBy)).skip(skip).limit(limit),
    Property.countDocuments(filter),
  ]);

  const favoriteSet = await getFavoriteIdSet(
    currentUserId,
    docs.map((d) => d._id),
  );

  const totalPages = Math.max(1, Math.ceil(total / limit));
  return {
    items: docs.map((doc) => serializeProperty(doc, favoriteSet.has(String(doc._id)))),
    meta: {
      page,
      limit,
      total,
      totalPages,
      hasMore: page < totalPages,
    },
  };
}

export async function getFeaturedProperties(
  limit = 10,
  currentUserId?: mongoose.Types.ObjectId,
): Promise<Record<string, unknown>[]> {
  const docs = await Property.find({ status: 'active' })
    .sort({ isFeatured: -1, createdAt: -1 })
    .limit(Math.min(20, Math.max(1, limit)));

  const favoriteSet = await getFavoriteIdSet(
    currentUserId,
    docs.map((d) => d._id),
  );

  return docs.map((doc) => serializeProperty(doc, favoriteSet.has(String(doc._id))));
}

export async function getPropertyById(
  propertyId: string,
  currentUserId?: mongoose.Types.ObjectId,
): Promise<Record<string, unknown>> {
  if (!mongoose.isValidObjectId(propertyId)) {
    throw new ApiError(400, 'Invalid property ID', 'INVALID_ID');
  }

  const doc = await Property.findByIdAndUpdate(
    propertyId,
    { $inc: { viewsCount: 1 } },
    { new: true },
  );

  if (!doc) {
    throw new ApiError(404, 'Property not found', 'NOT_FOUND');
  }

  let isFavorite = false;
  if (currentUserId) {
    const fav = await Favorite.exists({ userId: currentUserId, propertyId: doc._id });
    isFavorite = Boolean(fav);
  }

  return serializeProperty(doc, isFavorite);
}

export async function createProperty(
  user: IUserDocument,
  input: Record<string, unknown>,
  files: Express.Multer.File[] = [],
): Promise<Record<string, unknown>> {
  const uploadedUrls = files.length > 0 ? await uploadImages(files, 'properties') : [];
  const providedUrls = Array.isArray(input.imageUrls) ? (input.imageUrls as string[]) : [];
  const allImages = [...uploadedUrls, ...providedUrls];

  const agentName = (input.agentName as string) || user.fullName;
  const agentPhone = (input.agentPhone as string) || user.phone || '+880 1700-000000';
  const agentWhatsApp = (input.agentWhatsApp as string) || agentPhone;

  const doc = await Property.create({
    ...input,
    ownerId: user._id,
    refId: generateRefId(),
    image: allImages[0] ?? '',
    images: allImages,
    agentName,
    agentPhone,
    agentWhatsApp,
  });

  await createNotification({
    userId: user._id,
    title: 'Property Listing Published',
    body: `Your listing "${doc.title}" is now live on Ghorbari.`,
    type: 'listing_created',
    metadata: { propertyId: doc.id },
  });

  return serializeProperty(doc, false);
}

export async function updateProperty(
  user: IUserDocument,
  propertyId: string,
  updates: Record<string, unknown>,
  files: Express.Multer.File[] = [],
): Promise<Record<string, unknown>> {
  if (!mongoose.isValidObjectId(propertyId)) {
    throw new ApiError(400, 'Invalid property ID', 'INVALID_ID');
  }

  const doc = await Property.findById(propertyId);
  if (!doc) {
    throw new ApiError(404, 'Property not found', 'NOT_FOUND');
  }

  if (String(doc.ownerId) !== user.id) {
    throw new ApiError(403, 'You can only edit your own property listings', 'FORBIDDEN');
  }

  if (files.length > 0) {
    const uploadedUrls = await uploadImages(files, 'properties');
    doc.images = [...doc.images, ...uploadedUrls].slice(0, 8);
    if (!doc.image && doc.images.length > 0) {
      doc.image = doc.images[0];
    }
  }

  Object.assign(doc, updates);
  await doc.save();

  const isFavorite = Boolean(await Favorite.exists({ userId: user._id, propertyId: doc._id }));
  return serializeProperty(doc, isFavorite);
}

export async function deleteProperty(user: IUserDocument, propertyId: string): Promise<void> {
  if (!mongoose.isValidObjectId(propertyId)) {
    throw new ApiError(400, 'Invalid property ID', 'INVALID_ID');
  }

  const doc = await Property.findById(propertyId);
  if (!doc) {
    throw new ApiError(404, 'Property not found', 'NOT_FOUND');
  }

  if (String(doc.ownerId) !== user.id) {
    throw new ApiError(403, 'You can only delete your own property listings', 'FORBIDDEN');
  }

  await Promise.all([
    Property.deleteOne({ _id: doc._id }),
    Favorite.deleteMany({ propertyId: doc._id }),
  ]);
}

export async function toggleFavoriteProperty(
  user: IUserDocument,
  propertyId: string,
): Promise<{ propertyId: string; isFavorite: boolean; favoritesCount: number }> {
  if (!mongoose.isValidObjectId(propertyId)) {
    throw new ApiError(400, 'Invalid property ID', 'INVALID_ID');
  }

  const property = await Property.findById(propertyId);
  if (!property) {
    throw new ApiError(404, 'Property not found', 'NOT_FOUND');
  }

  const existing = await Favorite.findOne({ userId: user._id, propertyId: property._id });
  if (existing) {
    await Favorite.deleteOne({ _id: existing._id });
    property.favoritesCount = Math.max(0, property.favoritesCount - 1);
    await property.save();
    return {
      propertyId: property.id,
      isFavorite: false,
      favoritesCount: property.favoritesCount,
    };
  }

  await Favorite.create({ userId: user._id, propertyId: property._id });
  property.favoritesCount += 1;
  await property.save();

  return {
    propertyId: property.id,
    isFavorite: true,
    favoritesCount: property.favoritesCount,
  };
}

export async function listUserOwnProperties(
  userId: mongoose.Types.ObjectId,
  page = 1,
  limit = 10,
): Promise<{ items: Record<string, unknown>[]; meta: PaginationMeta }> {
  const skip = (page - 1) * limit;
  const [docs, total] = await Promise.all([
    Property.find({ ownerId: userId }).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Property.countDocuments({ ownerId: userId }),
  ]);

  const favoriteSet = await getFavoriteIdSet(
    userId,
    docs.map((d) => d._id),
  );
  const totalPages = Math.max(1, Math.ceil(total / limit));

  return {
    items: docs.map((doc) => serializeProperty(doc, favoriteSet.has(String(doc._id)))),
    meta: { page, limit, total, totalPages, hasMore: page < totalPages },
  };
}

export async function listUserFavoriteProperties(
  userId: mongoose.Types.ObjectId,
  page = 1,
  limit = 10,
): Promise<{ items: Record<string, unknown>[]; meta: PaginationMeta }> {
  const skip = (page - 1) * limit;
  const [favs, total] = await Promise.all([
    Favorite.find({ userId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('propertyId'),
    Favorite.countDocuments({ userId }),
  ]);

  const items = favs
    .map((f) => f.propertyId as unknown as IPropertyDocument | null)
    .filter((p): p is IPropertyDocument => Boolean(p))
    .map((doc) => serializeProperty(doc, true));

  const totalPages = Math.max(1, Math.ceil(total / limit));
  return {
    items,
    meta: { page, limit, total, totalPages, hasMore: page < totalPages },
  };
}
