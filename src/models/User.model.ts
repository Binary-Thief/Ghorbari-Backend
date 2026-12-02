import mongoose, { type Document, Schema } from 'mongoose';

export type AuthProvider = 'local' | 'google';
export type AccountStatus = 'active' | 'suspended';
export type PreferredLanguage = 'en' | 'bn';

export interface IUser {
  fullName: string;
  email: string;
  phone?: string;
  passwordHash?: string;
  authProvider: AuthProvider;
  googleId?: string;
  profilePhoto: string;
  language: PreferredLanguage;
  status: AccountStatus;
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
  failedLoginAttempts: number;
  lockedUntil: Date | null;
  lastLoginAt: Date | null;
  passwordChangedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface IUserDocument extends IUser, Document {
  _id: mongoose.Types.ObjectId;
  id: string;
  toSafeJSON(): Record<string, unknown>;
}

const userSchema = new Schema<IUserDocument>(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 255,
    },
    phone: {
      type: String,
      trim: true,
      sparse: true,
      unique: true,
      maxlength: 20,
    },
    passwordHash: {
      type: String,
      default: undefined,
    },
    authProvider: {
      type: String,
      enum: ['local', 'google'],
      default: 'local',
    },
    googleId: {
      type: String,
      sparse: true,
      unique: true,
    },
    profilePhoto: {
      type: String,
      default: '',
    },
    language: {
      type: String,
      enum: ['en', 'bn'],
      default: 'en',
    },
    status: {
      type: String,
      enum: ['active', 'suspended'],
      default: 'active',
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    isPhoneVerified: {
      type: Boolean,
      default: false,
    },
    failedLoginAttempts: {
      type: Number,
      default: 0,
    },
    lockedUntil: {
      type: Date,
      default: null,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
    passwordChangedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        const obj = ret as Record<string, unknown>;
        obj.id = String(obj._id);
        obj.name = obj.fullName;
        obj.isVerified = obj.isEmailVerified;
        delete obj._id;
        delete obj.__v;
        delete obj.passwordHash;
        delete obj.failedLoginAttempts;
        delete obj.lockedUntil;
        delete obj.googleId;
        return obj;
      },
    },
  },
);

userSchema.methods.toSafeJSON = function toSafeJSON(): Record<string, unknown> {
  return this.toJSON() as Record<string, unknown>;
};

export const User = mongoose.model<IUserDocument>('User', userSchema);
