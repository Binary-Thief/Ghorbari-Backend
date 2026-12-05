import mongoose, { type Document, Schema } from 'mongoose';

export interface IMedia {
  folder: 'properties' | 'profiles';
  contentType: string;
  size: number;
  data: Buffer;
  createdAt: Date;
}

export interface IMediaDocument extends IMedia, Document {
  _id: mongoose.Types.ObjectId;
}

const mediaSchema = new Schema<IMediaDocument>(
  {
    folder: {
      type: String,
      enum: ['properties', 'profiles'],
      required: true,
    },
    contentType: {
      type: String,
      required: true,
    },
    size: {
      type: Number,
      required: true,
    },
    data: {
      type: Buffer,
      required: true,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const Media = mongoose.model<IMediaDocument>('Media', mediaSchema);
