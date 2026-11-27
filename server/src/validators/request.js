const { z } = require('zod');

const createRequestSchema = z.object({
  loadSize: z.enum(['small', 'half', 'full', 'extra_large']),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  address: z.string().trim().max(200).optional(),
  notes: z.string().trim().max(500).optional(),
  // In pesewas: 1500 = GH₵15.00. Capped at GH₵1,000.
  offeredPrice: z.number().int().positive().max(100000),
});

module.exports = { createRequestSchema };
