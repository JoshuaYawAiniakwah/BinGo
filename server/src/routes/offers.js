const express = require('express');
const mongoose = require('mongoose');
const Offer = require('../models/Offer');
const { PickupRequest } = require('../models/PickupRequest');
const { requireAuth, requireRole } = require('../middleware/auth');
const { counterSchema } = require('../validators/offer');
const { notifyCounter, notifyRequestUpdated } = require('../services/notify');
const {
  dispatchRequest,
  MAX_ROUNDS,
  COLLECTOR_TTL_MS,
  RESIDENT_TTL_MS,
} = require('../services/dispatch');

const router = express.Router();
router.use(requireAuth);

const notFound = (res) => res.status(404).json({ error: 'Offer not found' });
const unavailable = (res) =>
  res.status(409).json({ error: 'This offer is no longer available' });

// Loads an offer for the person who is allowed to answer it.
// An offer made by the resident is answered by the collector, and the other way round.
// Anyone else gets the same 404 as for a missing offer.
async function loadRespondableOffer(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return notFound(res), null;

  const offer = await Offer.findById(req.params.id);
  if (!offer) return notFound(res), null;
  const request = await PickupRequest.findById(offer.request);
  if (!request) return notFound(res), null;

  const responderId =
    offer.offeredBy === 'resident' ? String(offer.collector) : String(request.resident);
  if (req.user.id !== responderId) return notFound(res), null;

  if (
    offer.status !== 'pending' ||
    offer.expiresAt <= new Date() ||
    request.status !== 'searching'
  ) {
    return unavailable(res), null;
  }
  return { offer, request };
}

// Atomically take a pending, unexpired offer. Only one caller can win.
function claimOffer(offerId, newStatus) {
  return Offer.findOneAndUpdate(
    { _id: offerId, status: 'pending', expiresAt: { $gt: new Date() } },
    { status: newStatus },
    { returnDocument: 'after' }
  );
}

// US-8: a collector's inbox of offers waiting for an answer
router.get('/incoming', requireRole('collector'), async (req, res) => {
  const offers = await Offer.find({
    collector: req.user.id,
    offeredBy: 'resident',
    status: 'pending',
    expiresAt: { $gt: new Date() },
  })
    .sort({ createdAt: -1 })
    .populate('request', 'loadSize address notes location offeredPrice');
  res.json({ offers });
});

// A resident's view of the negotiation history on their own request
router.get('/request/:requestId', requireRole('resident'), async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.requestId)) return notFound(res);
  const request = await PickupRequest.findOne({
    _id: req.params.requestId,
    resident: req.user.id,
  });
  if (!request) return notFound(res);

  const offers = await Offer.find({ request: request._id })
    .sort({ createdAt: 1 })
    .populate('collector', 'name');
  res.json({ offers });
});

// US-9 / US-10: accept. The price is locked and the collector is assigned.
router.post('/:id/accept', async (req, res) => {
  const ctx = await loadRespondableOffer(req, res);
  if (!ctx) return;
  const { offer, request } = ctx;

  const claimed = await claimOffer(offer._id, 'accepted');
  if (!claimed) return unavailable(res);

  const updated = await PickupRequest.findOneAndUpdate(
    { _id: request._id, status: 'searching' },
    {
      status: 'accepted',
      collector: offer.collector,
      agreedPrice: offer.price,
      acceptedAt: new Date(),
    },
    { returnDocument: 'after' }
  );
  if (!updated) {
    // The request was cancelled at the same moment
    await Offer.updateOne({ _id: offer._id }, { status: 'expired' });
    return res.status(409).json({ error: 'This request is no longer available' });
  }
  notifyRequestUpdated(updated);
  res.json({ request: updated });
});

// Decline: the request moves on to the next collector.
router.post('/:id/decline', async (req, res) => {
  const ctx = await loadRespondableOffer(req, res);
  if (!ctx) return;
  const { offer, request } = ctx;

  const claimed = await claimOffer(offer._id, 'declined');
  if (!claimed) return unavailable(res);

  await dispatchRequest(request._id);
  res.json({ offer: claimed });
});

// Counter: answer with a different price. The other side now has to respond.
router.post('/:id/counter', async (req, res) => {
  const parsed = counterSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ errors: parsed.error.flatten().fieldErrors });
  }
  const ctx = await loadRespondableOffer(req, res);
  if (!ctx) return;
  const { offer, request } = ctx;

  if (offer.round >= MAX_ROUNDS) {
    return res
      .status(409)
      .json({ error: 'Maximum negotiation rounds reached. Accept or decline.' });
  }

  const claimed = await claimOffer(offer._id, 'countered');
  if (!claimed) return unavailable(res);

  const nextBy = offer.offeredBy === 'resident' ? 'collector' : 'resident';
  const ttl = nextBy === 'resident' ? RESIDENT_TTL_MS : COLLECTOR_TTL_MS;
  const counter = await Offer.create({
    request: request._id,
    collector: offer.collector,
    round: offer.round + 1,
    offeredBy: nextBy,
    price: parsed.data.price,
    expiresAt: new Date(Date.now() + ttl),
  });
  notifyCounter(counter, request);
  res.status(201).json({ offer: counter });
});

module.exports = router;
