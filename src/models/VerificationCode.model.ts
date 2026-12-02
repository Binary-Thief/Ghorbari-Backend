import mongoose, { type Document, Schema } from 'mongoose';

export type OtpPurpose = 'email_verification' | 'password_reset' | 'phone_verification';

export interface IVerificationCode {
  userId: mongoose.Types.ObjectId;
  purpose: OtpPurpose;
  target: string;
  codeHash: string;
  attempts: number;
  expiresAt: Date;
  consumedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface IVerificationCodeDocument extends IVerificationCode, Document {
  _id: mongoose.Types.ObjectId;
}

const verificationCodeSchema = new Schema<IVerificationCodeDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    purpose: {
      type: String,
      enum: ['email_verification', 'password_reset', 'phone_verification'],
      required: true,
    },
    target: {
      type: String,
      required: true,
    },
    codeHash: {
      type: String,
      required: true,
    },
    attempts: {
      type: Number,
      default: 0,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
    consumedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
);

verificationCodeSchema.index({ userId: 1, purpose: 1, createdAt: -1 });

export const VerificationCode = mongoose.model<IVerificationCodeDocument>(
  'VerificationCode',
  verificationCodeSchema,
);
