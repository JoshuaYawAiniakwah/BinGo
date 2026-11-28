const mongoose = require('mongoose');
const Rating = require('../models/Rating');
const CollectorProfile = require('../models/CollectorProfile');

// Recompute a collector's average from the ratings themselves, so the stored
// numbers can never drift from the truth.
async function refreshCollectorRating(collectorUserId) {
  const [stats] = await Rating.aggregate([
    { $match: { to: new mongoose.Types.ObjectId(String(collectorUserId)) } },
    { $group: { _id: null, average: { $avg: '$score' }, count: { $sum: 1 } } },
  ]);
  if (!stats) return;
  await CollectorProfile.updateOne(
    { user: collectorUserId },
    { ratingAverage: Math.round(stats.average * 100) / 100, ratingCount: stats.count }
  );
}

module.exports = { refreshCollectorRating };
