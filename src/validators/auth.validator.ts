import { z } from 'zod';

const passwordRule = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[a-zA-Z]/, 'Password must contain at least one letter')
  .regex(/[0-9]/, 'Password must contain at least one number');

const otpCodeRule = z
  .string()
  .trim()
  .regex(/^\d{6}$/, 'Verification code must be 6 digits');

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2).max(100).optional(),
    name: z.string().trim().min(2).max(100).optional(),
    email: z.string().trim().email('Please provide a valid email address'),
    phone: z.string().trim().min(10).max(20).optional(),
    password: passwordRule,
  })
  .refine((data) => Boolean(data.fullName || data.name), {
    message: 'Full name is required',
    path: ['fullName'],
  })
  .transform((data) => ({
    fullName: (data.fullName ?? data.name)!,
    email: data.email,
    phone: data.phone,
    password: data.password,
  }));

export const verifyEmailSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address'),
  code: otpCodeRule,
});

export const emailOnlySchema = z.object({
  email: z.string().trim().email('Please provide a valid email address'),
});

export const loginSchema = z
  .object({
    identifier: z.string().trim().min(3).optional(),
    email: z.string().trim().min(3).optional(),
    password: z.string().min(1, 'Password is required'),
  })
  .refine((data) => Boolean(data.identifier || data.email), {
    message: 'Email or phone number is required',
    path: ['identifier'],
  })
  .transform((data) => ({
    identifier: (data.identifier ?? data.email)!,
    password: data.password,
  }));

export const googleSignInSchema = z.object({
  idToken: z.string().trim().min(10, 'Google ID token is required'),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().trim().min(10, 'Refresh token is required'),
});

export const resetPasswordSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address'),
  code: otpCodeRule,
  newPassword: passwordRule,
});

export const codeOnlySchema = z.object({
  code: otpCodeRule,
});
