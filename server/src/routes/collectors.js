const express = require('express');
const CollectorProfile = require('../models/CollectorProfile');
const { PickupRequest, TRACKABLE_STATUSES } = require('../models/PickupRequest');
const { notifyCollectorLocation } = require('../services/notify');
const { requireAuth, requireRole } = require('../middleware/auth');
const {
  profileSchema,
  statusSchema,
  locationSchema,
  nearbySchema,
} = require('../validators/collector');
const { findNearbyCollectors } = require('../services/collectors');

const router = express.Router();
router.use(requireAuth);

const toPoint = ({ latitude, longitude }) => ({
  type: 'Point',
  coordinates: [longitude, latitude], // GeoJSON order is longitude first
});

// US-3: create or update my collector profile
router.put('/me/profile', requireRole('collector'), async (req, res) => {
  const parsed = profileSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ errors: parsed.error.flatten().fieldErrors });
  }
  const profile = await CollectorProfile.findOneAndUpdate(
    { user: req.user.id },
    { $set: parsed.data },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
  );
  res.json({ profile });
});

router.get('/me', requireRole('collector'), async (req, res) => {
  const profile = await CollectorProfile.findOne({ user: req.user.id });
  if (!profile) return res.status(404).json({ error: 'Collector profile not found' });
  res.json({ profile });
});

// US-4: go online or offline (going online needs a location)
router.patch('/me/status', requireRole('collector'), async (req, res) => {
  const parsed = statusSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ errors: parsed.error.flatten().fieldErrors });
  }
  const profile = await CollectorProfile.findOne({ user: req.user.id });
  if (!profile) {
    return res.status(404).json({ error: 'Create your collector profile first' });
  }

  const { isOnline, latitude, longitude } = parsed.data;
  profile.isOnline = isOnline;
  if (isOnline) {
    profile.location = toPoint({ latitude, longitude });
    profile.locationUpdatedAt = new Date();
  }
  await profile.save();
  res.json({ profile });
});

// US-5: share my location while online
router.put('/me/location', requireRole('collector'), async (req, res) => {
  const parsed = locationSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ errors: parsed.error.flatten().fieldErrors });
  }
  const profile = await CollectorProfile.findOne({ user: req.user.id });
  if (!profile) return res.status(404).json({ error: 'Collector profile not found' });
  if (!profile.isOnline) return res.status(409).json({ error: 'Go online first' });

  profile.location = toPoint(parsed.data);
  profile.locationUpdatedAt = new Date();
  await profile.save();

  // If this collector is on a job, tell that resident where they are
  const job = await PickupRequest.findOne(
    { collector: req.user.id, status: { $in: TRACKABLE_STATUSES } },
    'resident'
  );
  if (job) notifyCollectorLocation(job, parsed.data);
  res.json({ profile });
});

// TEMPORARY dev-only route to test the nearby search. Remove once dispatch exists.
if (process.env.NODE_ENV !== 'production') {
  router.get('/nearby', async (req, res) => {
    const parsed = nearbySchema.safeParse(req.query);
    if (!parsed.success) {
      return res.status(400).json({ errors: parsed.error.flatten().fieldErrors });
    }
    const { latitude, longitude, radiusKm } = parsed.data;
    const collectors = await findNearbyCollectors({
      latitude,
      longitude,
      maxDistanceMeters: radiusKm * 1000,
    });
    res.json({ collectors });
  });
}

module.exports = router;
