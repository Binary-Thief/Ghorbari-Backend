import { z } from 'zod';
import type { PropertyPurpose, PropertyType } from '../models/Property.model';

function parsePurpose(raw: string): PropertyPurpose | null {
  const val = raw.trim().toLowerCase();
  if (val === 'rent' || val === 'for rent') return 'For Rent';
  if (val === 'sale' || val === 'sell' || val === 'buy' || val === 'for sale') return 'For Sale';
  return null;
}

const PROPERTY_TYPE_MAP: Record<string, PropertyType> = {
  apartment: 'Apartment',
  house: 'House',
  duplex: 'Duplex',
  plot: 'Plot',
  land: 'Land',
  commercial: 'Commercial',
};

function parsePropertyType(raw: string): PropertyType | null {
  return PROPERTY_TYPE_MAP[raw.trim().toLowerCase()] ?? null;
}

const optionalNumber = z.preprocess((val) => {
  if (val === undefined || val === null || val === '') return undefined;
  const num = Number(val);
  return Number.isNaN(num) ? val : num;
}, z.number().min(0).optional());

const optionalInt = z.preprocess((val) => {
  if (val === undefined || val === null || val === '') return undefined;
  const num = Number(val);
  return Number.isNaN(num) ? val : Math.trunc(num);
}, z.number().int().min(0).optional());

const optionalBoolean = z.preprocess((val) => {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') {
    const lower = val.trim().toLowerCase();
    if (lower === 'true' || lower === '1') return true;
    if (lower === 'false' || lower === '0') return false;
  }
  return undefined;
}, z.boolean().optional());

const featuresPreprocessor = z.preprocess((val) => {
  if (Array.isArray(val)) {
    return val.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof val === 'string') {
    return val
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}, z.array(z.string().max(60)).max(30));

const imagesUrlPreprocessor = z.preprocess((val) => {
  if (Array.isArray(val)) {
    return val.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof val === 'string' && val.trim().length > 0) {
    return val
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}, z.array(z.string().url()).max(8));

export const createPropertySchema = z
  .object({
    title: z.string().trim().min(3, 'Title must be at least 3 characters').max(160),
    purpose: z.string().trim().min(1, 'Purpose is required'),
    type: z.string().trim().min(1, 'Property type is required'),
    price: z.coerce.number().positive('Price must be greater than 0'),
    isNegotiable: optionalBoolean.default(false),
    advanceDeposit: optionalNumber,
    serviceCharge: z.string().trim().max(120).optional(),
    city: z.string().trim().max(80).optional(),
    location: z.string().trim().min(2, 'Location is required').max(250),
    sqft: optionalNumber,
    area: optionalNumber,
    areaUnit: z.string().trim().max(30).optional(),
    beds: optionalInt.default(0),
    baths: optionalInt.default(0),
    balconies: optionalInt.default(0),
    floorLevel: z.string().trim().max(60).optional(),
    facing: z.string().trim().max(80).optional(),
    facingView: z.string().trim().max(80).optional(),
    parkingSpots: z.string().trim().max(60).optional(),
    furnishing: z.string().trim().max(60).optional(),
    completionStatus: z.string().trim().max(60).optional(),
    ownershipType: z.string().trim().max(80).optional(),
    availability: z.string().trim().max(80).optional(),
    developer: z.string().trim().max(120).optional(),
    buildingName: z.string().trim().max(120).optional(),
    roadWidth: z.string().trim().max(60).optional(),
    description: z.string().trim().max(5000).optional().default(''),
    features: featuresPreprocessor.optional().default([]),
    listedBy: z.string().trim().max(40).optional().default('Owner'),
    contactName: z.string().trim().max(100).optional(),
    agentName: z.string().trim().max(100).optional(),
    contactPhone: z.string().trim().max(30).optional(),
    agentPhone: z.string().trim().max(30).optional(),
    whatsappNumber: z.string().trim().max(30).optional(),
    agentWhatsApp: z.string().trim().max(30).optional(),
    images: imagesUrlPreprocessor.optional().default([]),
    isFeatured: optionalBoolean.default(false),
  })
  .superRefine((data, ctx) => {
    if (!parsePurpose(data.purpose)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['purpose'],
        message: 'Purpose must be sale/For Sale or rent/For Rent',
      });
    }
    if (!parsePropertyType(data.type)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['type'],
        message: 'Type must be Apartment, House, Duplex, Plot, Land, or Commercial',
      });
    }
    const resolvedArea = data.sqft ?? data.area;
    if (!resolvedArea || resolvedArea <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['area'],
        message: 'Area / sqft must be a positive number',
      });
    }
  })
  .transform((data) => ({
    title: data.title,
    purpose: parsePurpose(data.purpose)!,
    type: parsePropertyType(data.type)!,
    price: data.price,
    isNegotiable: data.isNegotiable ?? false,
    advanceDeposit: data.advanceDeposit,
    serviceCharge: data.serviceCharge || 'Standard Community Rate',
    city: data.city || 'Dhaka',
    location: data.location,
    sqft: (data.sqft ?? data.area)!,
    areaUnit: data.areaUnit || 'Sq-ft',
    beds: data.beds ?? 0,
    baths: data.baths ?? 0,
    balconies: data.balconies ?? 0,
    floorLevel: data.floorLevel || '',
    facingView: data.facingView || data.facing || 'South',
    parkingSpots: data.parkingSpots || '1 Space',
    furnishing: data.furnishing || 'Unfurnished',
    completionStatus: data.completionStatus || 'Ready to Move',
    ownershipType: data.ownershipType || 'Freehold Ownership',
    availability: data.availability || 'Available Now',
    developer: data.developer || 'Ghorbari Verified Listing',
    buildingName: data.buildingName || '',
    roadWidth: data.roadWidth,
    description: data.description,
    features: data.features,
    listedBy: data.listedBy || 'Owner',
    agentName: data.contactName || data.agentName || '',
    agentPhone: data.contactPhone || data.agentPhone || '',
    agentWhatsApp: data.whatsappNumber || data.agentWhatsApp || data.contactPhone || data.agentPhone || '',
    imageUrls: data.images,
    isFeatured: data.isFeatured ?? false,
  }));

export const updatePropertySchema = z
  .object({
    title: z.string().trim().min(3).max(160).optional(),
    purpose: z.string().trim().optional(),
    type: z.string().trim().optional(),
    price: z.coerce.number().positive().optional(),
    isNegotiable: optionalBoolean,
    advanceDeposit: optionalNumber,
    serviceCharge: z.string().trim().max(120).optional(),
    city: z.string().trim().max(80).optional(),
    location: z.string().trim().min(2).max(250).optional(),
    sqft: optionalNumber,
    area: optionalNumber,
    areaUnit: z.string().trim().max(30).optional(),
    beds: optionalInt,
    baths: optionalInt,
    balconies: optionalInt,
    floorLevel: z.string().trim().max(60).optional(),
    facingView: z.string().trim().max(80).optional(),
    furnishing: z.string().trim().max(60).optional(),
    completionStatus: z.string().trim().max(60).optional(),
    description: z.string().trim().max(5000).optional(),
    features: featuresPreprocessor.optional(),
    status: z.enum(['active', 'sold', 'rented', 'archived']).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.purpose && !parsePurpose(data.purpose)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['purpose'],
        message: 'Purpose must be sale/For Sale or rent/For Rent',
      });
    }
    if (data.type && !parsePropertyType(data.type)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['type'],
        message: 'Invalid property type',
      });
    }
  })
  .transform((data) => {
    const out: Record<string, unknown> = { ...data };
    if (data.purpose) out.purpose = parsePurpose(data.purpose);
    if (data.type) out.type = parsePropertyType(data.type);
    if (data.area !== undefined && data.sqft === undefined) {
      out.sqft = data.area;
      delete out.area;
    }
    return out;
  });

export const listPropertiesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  purpose: z.string().trim().optional(),
  type: z.string().trim().optional(),
  city: z.string().trim().optional(),
  search: z.string().trim().max(120).optional(),
  minPrice: optionalNumber,
  maxPrice: optionalNumber,
  minBeds: optionalInt,
  features: z.string().trim().optional(),
  featured: optionalBoolean,
  sortBy: z
    .enum(['newest', 'oldest', 'price_asc', 'price_desc', 'area_desc'])
    .optional()
    .default('newest'),
});
