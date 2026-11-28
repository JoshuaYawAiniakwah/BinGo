const { z } = require('zod');

// In pesewas: 2500 = GH₵25.00. Capped at GH₵1,000.
const counterSchema = z.object({
  price: z.number().int().positive().max(100000),
});

module.exports = { counterSchema };
