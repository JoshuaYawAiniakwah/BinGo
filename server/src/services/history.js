// The pickups that belong in someone's history: the ones that are over
const FINISHED_STATUSES = ['completed', 'cancelled', 'no_collectors_found'];

// For each request, the score this person gave and the score they received
function summarizeRatings(ratings, viewerId) {
  const summary = new Map();
  for (const rating of ratings) {
    const key = String(rating.request);
    const entry = summary.get(key) ?? { given: null, received: null };
    if (String(rating.from) === viewerId) entry.given = rating.score;
    if (String(rating.to) === viewerId) entry.received = rating.score;
    summary.set(key, entry);
  }
  return summary;
}

// Shapes a request for the history list, from the point of view of a resident or a collector
function toHistoryItem(request, role, ratings) {
  const other = role === 'resident' ? request.collector : request.resident;
  return {
    id: String(request._id),
    status: request.status,
    loadSize: request.loadSize,
    address: request.address,
    price: request.agreedPrice ?? request.offeredPrice,
    paymentStatus: request.paymentStatus,
    createdAt: request.createdAt,
    counterpart: other ? { name: other.name } : null,
    rating: ratings ?? { given: null, received: null },
  };
}

module.exports = { FINISHED_STATUSES, summarizeRatings, toHistoryItem };
