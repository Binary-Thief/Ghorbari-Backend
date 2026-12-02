const { z } = require('zod');
const { normalizeBdPhone } = require('../utils/phone');

const email = z.string().trim().toLowerCase().email('Enter a valid email').max(255);

const phone = z.string().transform((v, ctx) => {
  const normalized = normalizeBdPhone(v);
  if (!normalized) {
    ctx.addIssue({ code: 'custom', message: 'Enter a valid Bangladeshi mobile number (01XXXXXXXXX)' });
    return z.NEVER;
  }
  return normalized;
});

// bcrypt only reads the first 72 bytes, so longer passwords are rejected.
const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[A-Za-z]/, 'Password must include a letter')
  .regex(/\d/, 'Password must include a number');

const code = z.string().trim().regex(/^\d{6}$/, 'Code must be 6 digits');
const refreshToken = z.string().min(20).max(200);

exports.register = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name').max(100),
  email,
  phone,
  password,
  role: z.enum(['buyer', 'owner', 'agent']).default('buyer'),
});

exports.login = z.object({
  identifier: z.string().trim().min(3).max(255), // email or phone
  password: z.string().min(1).max(72),
});

exports.verifyEmail = z.object({ email, code });
exports.emailOnly = z.object({ email });
exports.resetPassword = z.object({ email, code, newPassword: password });
exports.refreshToken = z.object({ refreshToken });
exports.codeOnly = z.object({ code });
