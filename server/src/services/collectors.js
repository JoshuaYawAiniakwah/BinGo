const CollectorProfile = require('../models/CollectorProfile');

// A collector who hasn't sent a location recently is treated as offline.
const STALE_MS = 2 * 60 * 1000;

function findNearbyCollectors({ latitude, longitude, maxDistanceMeters = 5000, limit = 10 }) {
  return CollectorProfile.find({
    isOnline: true,
    locationUpdatedAt: { $gte: new Date(Date.now() - STALE_MS) },
    location: {
      $near: {
        $geometry: { type: 'Point', coordinates: [longitude, latitude] },
        $maxDistance: maxDistanceMeters,
      },
    },
  })
    .limit(limit)
    .populate('user', 'name phone');
}

module.exports = { findNearbyCollectors };
