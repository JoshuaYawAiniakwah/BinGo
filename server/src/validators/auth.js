const { z } = require('zod');

// Accepts 0241234567 or +233241234567, always stored as +233...
const phone = z
  .string()
  .regex(/^(\+233|0)\d{9}$/, 'Enter a valid Ghana phone number')
  .transform((p) => (p.startsWith('0') ? '+233' + p.slice(1) : p));

// bcrypt only uses the first 72 bytes of a password, so longer ones are refused
const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters');

const signupSchema = z.object({
  name: z.string().trim().min(2, 'Name is too short').max(100, 'Name is too long'),
  phone,
  password,
  role: z.enum(['resident', 'collector']),
});

const loginSchema = z.object({
  phone,
  password: z.string().min(1, 'Password is required').max(72, 'Password is too long'),
});

module.exports = { signupSchema, loginSchema };
