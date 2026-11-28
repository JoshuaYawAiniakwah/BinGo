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

const statusUpdateSchema = z.object({
  status: z.enum(['on_the_way', 'arrived', 'collected']),
});

const ratingSchema = z.object({
  score: z.number().int().min(1).max(5),
  comment: z.string().trim().max(300).optional(),
});

module.exports = { createRequestSchema, statusUpdateSchema, ratingSchema };
