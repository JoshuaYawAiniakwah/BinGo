const { emitToUser } = require('./realtime');

const id = (value) => (value ? String(value) : null);

function offerSummary(offer) {
  return {
    id: id(offer._id),
    request: id(offer.request),
    round: offer.round,
    offeredBy: offer.offeredBy,
    price: offer.price,
    expiresAt: offer.expiresAt,
  };
}

function requestSummary(request) {
  return {
    id: id(request._id),
    status: request.status,
    loadSize: request.loadSize,
    address: request.address,
    notes: request.notes,
    location: request.location
      ? {
          type: request.location.type,
          coordinates: Array.from(request.location.coordinates || []),
        }
      : undefined,
    offeredPrice: request.offeredPrice,
    agreedPrice: request.agreedPrice,
    paymentStatus: request.paymentStatus,
    resident: id(request.resident),
    collector: id(request.collector),
  };
}

// A collector has a new job offer
function notifyNewOffer(offer, request) {
  emitToUser(offer.collector, 'offer:new', {
    offer: offerSummary(offer),
    request: requestSummary(request),
  });
}

// A counter-offer reaches whoever has to answer it
function notifyCounter(offer, request) {
  const recipient = offer.offeredBy === 'collector' ? request.resident : offer.collector;
  emitToUser(recipient, 'offer:updated', {
    offer: offerSummary(offer),
    request: requestSummary(request),
  });
}

// Whoever should have answered an offer is told it has lapsed
function notifyOfferExpired(offer, request) {
  const recipient = offer.offeredBy === 'resident' ? offer.collector : request.resident;
  emitToUser(recipient, 'offer:expired', {
    offerId: id(offer._id),
    requestId: id(offer.request),
  });
}

// Both people on a job are told when its status or price changes
function notifyRequestUpdated(request) {
  const payload = { request: requestSummary(request) };
  emitToUser(request.resident, 'request:updated', payload);
  if (request.collector) emitToUser(request.collector, 'request:updated', payload);
}

// The resident sees their collector move
function notifyCollectorLocation(job, { latitude, longitude }) {
  emitToUser(job.resident, 'collector:location', {
    requestId: id(job._id),
    location: { latitude, longitude },
    updatedAt: new Date().toISOString(),
  });
}

module.exports = {
  notifyNewOffer,
  notifyCounter,
  notifyOfferExpired,
  notifyRequestUpdated,
  notifyCollectorLocation,
};
