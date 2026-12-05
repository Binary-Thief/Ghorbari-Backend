import mongoose, { type Document, Schema } from 'mongoose';

export type MediaStorageProvider = 'cloudinary' | 'mongodb';

export interface IMedia {
  ownerId?: mongoose.Types.ObjectId;
  folder: 'properties' | 'profiles';
  storage: MediaStorageProvider;
  url: string;
  publicId?: string;
  contentType: string;
  size: number;
  data?: Buffer;
  createdAt: Date;
}

export interface IMediaDocument extends IMedia, Document {
  _id: mongoose.Types.ObjectId;
}

const mediaSchema = new Schema<IMediaDocument>(
  {
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    folder: {
      type: String,
      enum: ['properties', 'profiles'],
      required: true,
    },
    storage: {
      type: String,
      enum: ['cloudinary', 'mongodb'],
      required: true,
      default: 'mongodb',
    },
    url: {
      type: String,
      default: '',
    },
    publicId: {
      type: String,
      default: undefined,
    },
    contentType: {
      type: String,
      required: true,
    },
    size: {
      type: Number,
      required: true,
    },
    // Only populated when using MongoDB fallback storage; omitted for Cloudinary uploads
    data: {
      type: Buffer,
      required: false,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const Media = mongoose.model<IMediaDocument>('Media', mediaSchema);
