import mongoose, { type Document, Schema } from 'mongoose';

export type PropertyPurpose = 'For Sale' | 'For Rent';
export type PropertyType = 'Apartment' | 'House' | 'Duplex' | 'Plot' | 'Land' | 'Commercial';
export type PropertyStatus = 'active' | 'sold' | 'rented' | 'archived';

export interface INearbyPlace {
  name: string;
  type: string;
  distance: string;
  flagOrIcon: string;
  category: string;
}

export interface IProperty {
  ownerId: mongoose.Types.ObjectId;
  refId: string;
  title: string;
  type: PropertyType;
  purpose: PropertyPurpose;
  price: number;
  isNegotiable: boolean;
  advanceDeposit?: number;
  serviceCharge: string;
  city: string;
  location: string;
  beds: number;
  baths: number;
  balconies: number;
  sqft: number;
  areaUnit: string;
  roadWidth?: string;
  description: string;
  image: string;
  images: string[];
  features: string[];
  developer: string;
  buildingName: string;
  floorLevel: string;
  facingView: string;
  parkingSpots: string;
  completionStatus: string;
  ownershipType: string;
  furnishing: string;
  availability: string;
  listedBy: string;
  agentName: string;
  agentRole: string;
  agentBadge: string;
  agentPhone: string;
  agentWhatsApp: string;
  nearbyPlaces: INearbyPlace[];
  isFeatured: boolean;
  status: PropertyStatus;
  viewsCount: number;
  favoritesCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface IPropertyDocument extends IProperty, Document {
  _id: mongoose.Types.ObjectId;
  id: string;
}

const nearbyPlaceSchema = new Schema<INearbyPlace>(
  {
    name: { type: String, required: true, trim: true },
    type: { type: String, default: '', trim: true },
    distance: { type: String, default: '', trim: true },
    flagOrIcon: { type: String, default: '', trim: true },
    category: { type: String, default: 'General', trim: true },
  },
  { _id: false },
);

const propertySchema = new Schema<IPropertyDocument>(
  {
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    refId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 160,
    },
    type: {
      type: String,
      enum: ['Apartment', 'House', 'Duplex', 'Plot', 'Land', 'Commercial'],
      required: true,
      index: true,
    },
    purpose: {
      type: String,
      enum: ['For Sale', 'For Rent'],
      required: true,
      index: true,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
      index: true,
    },
    isNegotiable: {
      type: Boolean,
      default: false,
    },
    advanceDeposit: {
      type: Number,
      min: 0,
    },
    serviceCharge: {
      type: String,
      default: 'Standard Community Rate',
      trim: true,
    },
    city: {
      type: String,
      default: 'Dhaka',
      trim: true,
      index: true,
    },
    location: {
      type: String,
      required: true,
      trim: true,
      maxlength: 250,
    },
    beds: {
      type: Number,
      default: 0,
      min: 0,
      max: 50,
      index: true,
    },
    baths: {
      type: Number,
      default: 0,
      min: 0,
      max: 50,
    },
    balconies: {
      type: Number,
      default: 0,
      min: 0,
      max: 30,
    },
    sqft: {
      type: Number,
      required: true,
      min: 1,
    },
    areaUnit: {
      type: String,
      default: 'Sq-ft',
      trim: true,
    },
    roadWidth: {
      type: String,
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 5000,
    },
    image: {
      type: String,
      default: '',
    },
    images: {
      type: [String],
      default: [],
    },
    features: {
      type: [String],
      default: [],
      index: true,
    },
    developer: {
      type: String,
      default: 'Ghorbari Verified Listing',
      trim: true,
    },
    buildingName: {
      type: String,
      default: '',
      trim: true,
    },
    floorLevel: {
      type: String,
      default: '',
      trim: true,
    },
    facingView: {
      type: String,
      default: 'South',
      trim: true,
    },
    parkingSpots: {
      type: String,
      default: '1 Space',
      trim: true,
    },
    completionStatus: {
      type: String,
      default: 'Ready to Move',
      trim: true,
    },
    ownershipType: {
      type: String,
      default: 'Freehold Ownership',
      trim: true,
    },
    furnishing: {
      type: String,
      default: 'Unfurnished',
      trim: true,
    },
    availability: {
      type: String,
      default: 'Available Now',
      trim: true,
    },
    listedBy: {
      type: String,
      default: 'Owner',
      trim: true,
    },
    agentName: {
      type: String,
      required: true,
      trim: true,
    },
    agentRole: {
      type: String,
      default: 'PROPERTY LISTER',
      trim: true,
    },
    agentBadge: {
      type: String,
      default: 'Verified Member',
      trim: true,
    },
    agentPhone: {
      type: String,
      required: true,
      trim: true,
    },
    agentWhatsApp: {
      type: String,
      default: '',
      trim: true,
    },
    nearbyPlaces: {
      type: [nearbyPlaceSchema],
      default: [],
    },
    isFeatured: {
      type: Boolean,
      default: false,
      index: true,
    },
    status: {
      type: String,
      enum: ['active', 'sold', 'rented', 'archived'],
      default: 'active',
      index: true,
    },
    viewsCount: {
      type: Number,
      default: 0,
    },
    favoritesCount: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  },
);

propertySchema.index({ title: 'text', location: 'text', city: 'text', description: 'text' });
propertySchema.index({ status: 1, createdAt: -1 });
propertySchema.index({ status: 1, purpose: 1, type: 1, price: 1 });

export function formatPropertyPrice(amount: number, purpose: PropertyPurpose): string {
  const rounded = Math.round(amount).toLocaleString('en-US');
  return purpose === 'For Rent' ? `৳ ${rounded}/mo` : `৳ ${rounded}`;
}

export function serializeProperty(
  doc: IPropertyDocument | (IProperty & { _id: mongoose.Types.ObjectId }),
  isFavorite = false,
): Record<string, unknown> {
  const raw = 'toObject' in doc ? doc.toObject() : doc;
  const images = Array.isArray(raw.images) ? raw.images : [];
  const primaryImage = raw.image || images[0] || '';

  return {
    id: String(raw._id),
    ownerId: String(raw.ownerId),
    refId: raw.refId,
    title: raw.title,
    type: raw.type,
    purpose: raw.purpose,
    price: raw.price,
    formattedPrice: formatPropertyPrice(raw.price, raw.purpose),
    isNegotiable: raw.isNegotiable,
    advanceDeposit: raw.advanceDeposit ?? null,
    serviceCharge: raw.serviceCharge,
    city: raw.city,
    location: raw.location,
    beds: raw.beds,
    baths: raw.baths,
    balconies: raw.balconies,
    sqft: raw.sqft,
    area: raw.sqft,
    areaUnit: raw.areaUnit,
    builtUpArea: `${raw.sqft.toLocaleString('en-US')} ${raw.areaUnit}`,
    roadWidth: raw.roadWidth ?? '',
    description: raw.description,
    image: primaryImage,
    images,
    features: raw.features,
    isFavorite,
    developer: raw.developer,
    buildingName: raw.buildingName,
    floorLevel: raw.floorLevel,
    facingView: raw.facingView,
    parkingSpots: raw.parkingSpots,
    completionStatus: raw.completionStatus,
    ownershipType: raw.ownershipType,
    furnishing: raw.furnishing,
    availability: raw.availability,
    listedBy: raw.listedBy,
    agentName: raw.agentName,
    agentRole: raw.agentRole,
    agentBadge: raw.agentBadge,
    agentPhone: raw.agentPhone,
    agentWhatsApp: raw.agentWhatsApp || raw.agentPhone,
    nearbyPlaces: raw.nearbyPlaces ?? [],
    isFeatured: raw.isFeatured,
    status: raw.status,
    viewsCount: raw.viewsCount,
    favoritesCount: raw.favoritesCount,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

export const Property = mongoose.model<IPropertyDocument>('Property', propertySchema);
