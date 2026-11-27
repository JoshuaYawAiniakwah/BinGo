const { z } = require('zod');

// Accepts 0241234567 or +233241234567, always stored as +233...
const phone = z
  .string()
  .regex(/^(\+233|0)\d{9}$/, 'Enter a valid Ghana phone number')
  .transform((p) => (p.startsWith('0') ? '+233' + p.slice(1) : p));

const signupSchema = z.object({
  name: z.string().trim().min(2, 'Name is too short'),
  phone,
  password: z.string().min(8, 'Password must be at least 8 characters'),
  role: z.enum(['resident', 'collector']),
});

const loginSchema = z.object({
  phone,
  password: z.string().min(1, 'Password is required'),
});

module.exports = { signupSchema, loginSchema };
