const CollectorProfile = require('../models/CollectorProfile');

// A collector who hasn't sent a location recently is treated as offline.
const STALE_MS = 2 * 60 * 1000;

function findNearbyCollectors({
  latitude,
  longitude,
  maxDistanceMeters = 5000,
  limit = 10,
  excludeUserIds = [],
}) {
  const filter = {
    isOnline: true,
    locationUpdatedAt: { $gte: new Date(Date.now() - STALE_MS) },
    location: {
      $near: {
        $geometry: { type: 'Point', coordinates: [longitude, latitude] },
        $maxDistance: maxDistanceMeters,
      },
    },
  };
  if (excludeUserIds.length > 0) {
    filter.user = { $nin: excludeUserIds };
  }
  return CollectorProfile.find(filter).limit(limit).populate('user', 'name phone');
}

module.exports = { findNearbyCollectors };
