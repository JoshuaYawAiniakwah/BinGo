const { z } = require('zod');

const latitude = z.number().min(-90).max(90);
const longitude = z.number().min(-180).max(180);

const profileSchema = z.object({
  vehicleType: z.enum(['tricycle', 'truck', 'handcart']).default('tricycle'),
});

const statusSchema = z
  .object({
    isOnline: z.boolean(),
    latitude: latitude.optional(),
    longitude: longitude.optional(),
  })
  .refine(
    (d) => !d.isOnline || (d.latitude !== undefined && d.longitude !== undefined),
    { message: 'Location is required to go online', path: ['latitude'] }
  );

const locationSchema = z.object({ latitude, longitude });

const nearbySchema = z.object({
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  radiusKm: z.coerce.number().positive().max(50).default(5),
});

module.exports = { profileSchema, statusSchema, locationSchema, nearbySchema };
