const { PickupRequest } = require('../models/PickupRequest');
const Offer = require('../models/Offer');
const { findNearbyCollectors } = require('./collectors');
const { notifyNewOffer, notifyOfferExpired, notifyRequestUpdated } = require('./notify');

const SEARCH_RADIUS_METERS = 5000;
const COLLECTOR_TTL_MS = 20 * 1000; // time a collector has to answer
const RESIDENT_TTL_MS = 60 * 1000; // time a resident has to answer a counter
const MAX_ROUNDS = 3;
// A collector with a job in one of these states is not offered new work.
const BUSY_STATUSES = ['accepted', 'on_the_way', 'arrived', 'collected'];

/**
 * Offer a searching request to the nearest collector who hasn't been asked yet.
 * If nobody is left, the request becomes "no_collectors_found".
 */
async function dispatchRequest(requestId) {
  const request = await PickupRequest.findById(requestId);
  if (!request || request.status !== 'searching') return null;

  const [alreadyAsked, busy] = await Promise.all([
    Offer.distinct('collector', { request: request._id }),
    PickupRequest.distinct('collector', { status: { $in: BUSY_STATUSES } }),
  ]);

  const [longitude, latitude] = request.location.coordinates;
  const candidates = await findNearbyCollectors({
    latitude,
    longitude,
    maxDistanceMeters: SEARCH_RADIUS_METERS,
    limit: 1,
    excludeUserIds: [...alreadyAsked, ...busy],
  });

  if (candidates.length === 0) {
    // Conditional update: don't overwrite a request that was cancelled meanwhile
    const updated = await PickupRequest.findOneAndUpdate(
      { _id: request._id, status: 'searching' },
      { status: 'no_collectors_found' },
      { returnDocument: 'after' }
    );
    if (updated) notifyRequestUpdated(updated);
    return null;
  }

  const offer = await Offer.create({
    request: request._id,
    collector: candidates[0].user._id,
    round: 1,
    offeredBy: 'resident',
    price: request.offeredPrice, // every new collector sees the resident's opening offer
    expiresAt: new Date(Date.now() + COLLECTOR_TTL_MS),
  });
  notifyNewOffer(offer, request);
  return offer;
}

/**
 * Expire offers nobody answered in time and move each request to the next collector.
 * Expiry is stored in the database, so a server restart doesn't lose it.
 */
async function sweepExpiredOffers() {
  const due = await Offer.find({
    status: 'pending',
    expiresAt: { $lte: new Date() },
  }).limit(50);

  for (const offer of due) {
    // Claim it atomically so overlapping sweeps can't process the same offer twice
    const claimed = await Offer.findOneAndUpdate(
      { _id: offer._id, status: 'pending' },
      { status: 'expired' }
    );
    if (claimed) {
      const request = await PickupRequest.findById(offer.request);
      if (request) notifyOfferExpired(claimed, request);
      await dispatchRequest(offer.request);
    }
  }
}

module.exports = {
  dispatchRequest,
  sweepExpiredOffers,
  MAX_ROUNDS,
  COLLECTOR_TTL_MS,
  RESIDENT_TTL_MS,
};
